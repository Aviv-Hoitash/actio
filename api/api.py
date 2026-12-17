import textwrap
from datetime import datetime, timezone
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

import db
from draft_emails import draft_email_for_reason
from personalize import pick_top_items, build_user_profile_natural
from scrape_council_meetings import OUTPUT_DIR, scrape_council_meetings

PERSONALIZE_LOG = Path(__file__).parent / "personalize_live_output.txt"


def _log_personalization(user_id: str, answers: list[dict], picks: list[dict]) -> None:
    profile_text = build_user_profile_natural(answers)
    lines = [
        "=" * 70,
        f"USER:      {user_id}",
        f"TIMESTAMP: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}",
        "=" * 70,
        "",
        "SURVEY ANSWERS (raw):",
    ]
    for a in answers:
        lines.append(f"  {a['question_key']}: {a['answer']}")
    lines += ["", "PROFILE (natural language):", f"  {profile_text}", ""]

    lines.append("TOP PICKS:")
    for i, pick in enumerate(picks, 1):
        s = pick.get("scores", {})
        cats = ", ".join(s.get("categories", [])) or "—"
        lines.append(
            f"\n  #{i}  [score {s.get('final','?')} | relevance {s.get('relevance','?')} | "
            f"importance {s.get('importance','?')}/10 | cat_match {s.get('category_match','?')} | {cats}]"
        )
        lines.append(f"       {pick['title']}  ({pick['meeting_date']})")
        lines.append(f"  Why: {pick['reason']}")
        wrapped = textwrap.fill(pick.get("summary") or "", width=66, initial_indent="  ", subsequent_indent="  ")
        lines.append(f"  Summary:\n{wrapped}")

    lines.append("")
    entry = "\n".join(lines) + "\n"

    with open(PERSONALIZE_LOG, "a") as f:
        f.write(entry)

app = FastAPI(title="Votify API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/personalize/{user_id}")
def personalize_for_user(user_id: str, model: str = "llama3.2:3b", limit: int = 50):
    """Run the full personalization algorithm for a logged-in user."""
    answers = db.fetch_user_survey_answers(user_id)
    if not answers:
        raise HTTPException(status_code=404, detail="No survey answers found for this user.")

    items = db.fetch_summarized_items(limit)
    if not items:
        raise HTTPException(status_code=404, detail="No items available.")

    picks = pick_top_items(answers, items, model)
    if not picks:
        raise HTTPException(status_code=404, detail="Could not rank items.")

    _log_personalization(user_id, answers, picks)

    top = picks[0]
    return {
        "item_id": top["item_id"],
        "reason":  top["reason"],
        "score":   top["scores"]["final"],
    }


@app.post("/scrape")
def scrape(num_meetings: int = 5):
    """Scrape the N most recent regular Berkeley City Council meetings."""
    if num_meetings < 1 or num_meetings > 20:
        raise HTTPException(status_code=400, detail="num_meetings must be between 1 and 20")

    items = scrape_council_meetings("past", num_meetings)
    saved = db.upsert_agenda_items(items)

    return {
        "fetched_at":   datetime.now(timezone.utc).isoformat(),
        "num_meetings": num_meetings,
        "total_items":  len(items),
        "saved_to_db":  saved,
        "output_dir":   OUTPUT_DIR,
        "items":        items,
    }


@app.get("/items/{item_id}/reasons")
def get_item_reasons(item_id: str):
    """
    Return pre-generated positive and negative reasons (with drafted emails) for an agenda item.
    Shape: { "positive": [{reason, email}, ...], "negative": [{reason, email}, ...] }
    """
    rows = db.fetch_item_reasons(item_id)
    if not rows:
        raise HTTPException(status_code=404, detail="No pre-generated reasons found for this item.")

    result: dict = {"positive": [], "negative": []}
    for row in rows:
        result[row["sentiment"]].append({
            "position": row["position"],
            "reason":   row["reason"],
            "email":    row["email"],
        })
    return result


class CustomEmailRequest(BaseModel):
    item_id:   str
    sentiment: str   # "positive" or "negative"
    reason:    str
    model:     str = "llama3.2:3b"


@app.post("/items/draft-email")
def draft_custom_email(body: CustomEmailRequest):
    """
    Generate a one-off email for a user-written reason. Not cached.
    """
    if body.sentiment not in ("positive", "negative"):
        raise HTTPException(status_code=400, detail="sentiment must be 'positive' or 'negative'")
    if not body.reason.strip():
        raise HTTPException(status_code=400, detail="reason cannot be empty")

    item_rows = (
        db._get_client()
        .table("agenda_items")
        .select("title,summary")
        .eq("id", body.item_id)
        .single()
        .execute()
    )
    if not item_rows.data:
        raise HTTPException(status_code=404, detail="Item not found")

    item = item_rows.data
    email = draft_email_for_reason(
        title=item["title"],
        summary=item["summary"] or item["title"],
        sentiment=body.sentiment,
        reason=body.reason,
        model=body.model,
    )
    return {"email": email}
