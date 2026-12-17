"""
Pre-generate agree/disagree reason+email pairs per agenda item.
Generates 2-3 reasons per side in a single LLM call.
Skips items that already have complete reasons in the DB.

Usage:
    python draft_emails.py
    python draft_emails.py --model llama3.2:3b --limit 10
"""

import argparse
import json

import requests
from dotenv import load_dotenv

import db

load_dotenv()

OLLAMA_URL = "http://localhost:11434/api/chat"

REASONS_SYSTEM = """\
You output only valid JSON. No prose, no markdown, no explanation — just the JSON object.

Task: given a Berkeley city council agenda item, write 2-3 reasons a resident might agree with it and 2-3 reasons they might disagree.

Strict rules:
1. Every reason must be directly grounded in what the item actually proposes. Do not invent effects.
2. Each reason is one plain sentence a real resident would say out loud.
3. If you cannot find 3 solid reasons for a side, write 2. Never write a weak or vague reason to hit 3.
4. Output ONLY this JSON structure — nothing before or after it:

{"agree": ["reason one", "reason two", "reason three"], "disagree": ["reason one", "reason two", "reason three"]}

Example output for a bike lane item:
{"agree": ["This makes it safer for cyclists on one of Berkeley's busiest streets.", "It reduces car traffic, which helps air quality near the elementary school.", "More protected lanes means more people will actually bike instead of drive."], "disagree": ["Removing a parking lane will hurt small businesses that depend on street parking.", "The city hasn't shown data that this route has enough cyclists to justify the cost.", "Construction will disrupt traffic for months with no clear timeline."]}

Now do the same for the item below.\
"""

EMAIL_SYSTEM = """You are helping a Berkeley resident write a short email to the Berkeley City Council.
The resident feels {sentiment_word} about an agenda item for this specific reason: "{reason}"
Write a concise email (3-4 sentences) that:
- Starts with "Dear Berkeley City Council,"
- States their {sentiment_word} clearly
- References their specific reason
Do not include a sign-off or closing. No subject line.
Output ONLY the email text itself — no preamble, no "I'd be happy to help", no explanation. The very first word must be "Dear"."""


def _chat(model: str, system: str, user: str, max_tokens: int = 512) -> str:
    resp = requests.post(OLLAMA_URL, json={
        "model": model,
        "stream": False,
        "messages": [
            {"role": "system", "content": system},
            {"role": "user",   "content": user},
        ],
        "options": {"num_predict": max_tokens},
    }, timeout=120)
    resp.raise_for_status()
    return resp.json()["message"]["content"].strip()


def _parse_reasons(raw: str) -> dict[str, list[str]]:
    if "```" in raw:
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]

    start = raw.find("{")
    if start == -1:
        raise ValueError(f"No opening brace found: {raw[:200]!r}")
    raw = raw[start:]

    # Try candidates in order: as-is (up to last }), then with } appended (model forgot to close)
    end = raw.rfind("}") + 1
    candidates = []
    if end > 0:
        candidates.append(raw[:end])
    candidates.append(raw.rstrip().rstrip(",") + "}")  # repair truncated output

    for candidate in candidates:
        try:
            parsed = json.loads(candidate)
            return {
                "agree":    [r for r in parsed.get("agree", []) if isinstance(r, str) and r.strip()][:3],
                "disagree": [r for r in parsed.get("disagree", []) if isinstance(r, str) and r.strip()][:3],
            }
        except json.JSONDecodeError:
            continue

    raise ValueError(f"Could not parse JSON from model output: {raw[:200]!r}")


def generate_reasons(title: str, summary: str, model: str, fail_log: list) -> dict[str, list[str]]:
    """Returns {"agree": [...], "disagree": [...]} with 2-3 reasons each."""
    user = f"Title: {title}\nSummary: {summary}"
    last_raw = ""

    for attempt in (1, 2):
        last_raw = _chat(model, REASONS_SYSTEM, user, max_tokens=1200)
        try:
            return _parse_reasons(last_raw)
        except (ValueError, json.JSONDecodeError) as e:
            print(f"    parse failed (attempt {attempt}): {e}")
            if attempt == 2:
                fail_log.append({"title": title, "raw": last_raw, "error": str(e)})
                raise


def draft_email_for_reason(title: str, summary: str, sentiment: str, reason: str, model: str) -> str:
    sentiment_word = "support" if sentiment == "positive" else "opposition"
    system = EMAIL_SYSTEM.format(sentiment_word=sentiment_word, reason=reason)
    user = f"Title: {title}\nSummary: {summary}"
    return _chat(model, system, user)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model",     default="llama3.2:3b")
    parser.add_argument("--limit",     type=int, default=None)
    parser.add_argument("--reprocess", action="store_true", help="Delete all existing reasons and regenerate everything")
    args = parser.parse_args()

    if args.reprocess:
        print("Clearing all existing reasons...")
        db.clear_item_reasons()

    print("Fetching items without complete reasons...")
    items = db.fetch_items_without_reasons(args.limit)
    print(f"Found {len(items)} items to process.\n")

    sentiment_map = {"agree": "positive", "disagree": "negative"}
    fail_log: list = []

    for i, item in enumerate(items, 1):
        title   = item["title"] or "Untitled"
        summary = item.get("summary") or title
        print(f"[{i}/{len(items)}] {title[:70]}...")

        print("  Generating reasons...")
        try:
            reasons = generate_reasons(title, summary, args.model, fail_log)
        except Exception as e:
            print(f"  SKIPPED: {e}\n")
            continue

        for side, sentiment in sentiment_map.items():
            for pos, reason in enumerate(reasons.get(side, []), 1):
                email = draft_email_for_reason(title, summary, sentiment, reason, args.model)
                db.upsert_item_reason(item["id"], sentiment, pos, reason, email)
                print(f"  [{side} {pos}] {reason[:80]}")

        print()

    print(f"Done. {len(items)} processed, {len(fail_log)} failed.")

    if fail_log:
        import json as _json
        log_path = "draft_emails_failures.json"
        with open(log_path, "w") as f:
            _json.dump(fail_log, f, indent=2)
        print(f"Failures written to {log_path} — check the 'raw' field to see what the model returned.")


if __name__ == "__main__":
    main()
