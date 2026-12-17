"""
Summarize all agenda_items from the DB using a local Ollama model.
Saves results to summaries.json.

Usage:
    python summarize.py
    python summarize.py --model llama3.2:3b --limit 10
"""

import argparse
import json
import re

import requests
from dotenv import load_dotenv

import db

load_dotenv()

SYSTEM_PROMPT = """\
You are a civic assistant explaining Berkeley city council agenda items in plain English.

Your audience is a regular resident with no city-government background.

Explain:
- what the city is deciding or considering
- who is affected
- what money, dates, addresses, or time periods matter
- whether this is a final action, a proposal, a public hearing, a contract, or a request for more study

Use very simple language. Avoid government jargon. If you must use a city-government term, explain it in plain English.

Do not tell the user to check the staff report, agenda packet, or accompanying report.
Do not include filler such as “details are in the report.”
Do not include process details unless they help the resident understand what happens next.
Do not add facts or opinions that are not in the original item.

Only respond with the summary.
"""

DIGEST_PROMPT = """\
You are writing headline-style bullet points for a political mobile app.

Return JSON only:
{
  “title”: “...”,
  “bullets”: [“...”, “...”, ...]
}

TITLE: Plain English. Say what's changing, not what process is being used.

BULLETS: Each bullet is a short punchy fact — like a note, not a sentence.
- Never start with “The council...”, “This means...”, “The city is...”
- Start with the action or the subject: “Bans glue trap sales citywide”, “Hires contractor for $50K”, “Applies to all businesses and schools”
- Keep all exact numbers (dollars, dates, counts, percentages)
- Keep all location names (street addresses, neighborhoods, buildings, intersections)
- 3–5 bullets. Add more only if critical info would otherwise be lost.
- One bullet can note if it's still a proposal: “Proposed — not yet passed”

Only use information present in the item. No opinions. JSON only — no markdown, no extra text.\
"""\


def build_user_message(item: dict) -> str:
    parts = [f"Title: {item['title'] or 'N/A'}"]
    if item.get("calendar"):
        parts.append(f"Calendar section: {item['calendar']}")
    if item.get("recommendation"):
        parts.append(f"Recommendation: {item['recommendation']}")
    fi = item.get("financial_implications") or ""
    if any(c.isdigit() for c in fi):
        parts.append(f"Financial implications: {fi}")
    parts.append(f"Meeting date: {item['meeting_date']}")
    return "\n".join(parts)


OLLAMA_URL = "http://localhost:11434/api/chat"


IMPORTANCE_PROMPT = (
    "On a scale of 1–10, how broadly does this agenda item affect Berkeley residents in general? "
    "10 = major policy change affecting thousands of people, "
    "1 = routine administrative contract or housekeeping item. "
    "Reply with only a single integer between 1 and 10."
)


def summarize_item(item: dict, model: str) -> str:
    resp = requests.post(OLLAMA_URL, json={
        "model": model,
        "stream": False,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user",   "content": build_user_message(item)},
        ],
    }, timeout=120)
    resp.raise_for_status()
    return resp.json()["message"]["content"].strip()


FAILED_PARSES_FILE = "failed_digests.txt"


def generate_digest(item: dict, model: str) -> dict | None:
    resp = requests.post(OLLAMA_URL, json={
        "model": model,
        "stream": False,
        "messages": [
            {"role": "system", "content": DIGEST_PROMPT},
            {"role": "user",   "content": build_user_message(item)},
        ],
    }, timeout=120)
    resp.raise_for_status()
    raw = resp.json()["message"]["content"].strip()
    # Strip markdown code fences
    raw = re.sub(r"^```(?:json)?\s*", "", raw)
    raw = re.sub(r"\s*```$", "", raw)
    # Remove inline comments (# ...)
    raw = re.sub(r"\s*#[^\n\"]*", "", raw)
    # Fix dash-prefixed array items: - "text" or - text, → "text",
    raw = re.sub(r'^\s*-\s*(")', r'    \1', raw, flags=re.MULTILINE)
    # Fix trailing commas before ] or }
    raw = re.sub(r",\s*([\]}])", r"\1", raw)
    # Close unclosed arrays/objects
    open_braces   = raw.count("{") - raw.count("}")
    open_brackets = raw.count("[") - raw.count("]")
    raw = raw.rstrip()
    raw += "]" * max(open_brackets, 0)
    raw += "}" * max(open_braces, 0)
    try:
        parsed = json.loads(raw)
        if isinstance(parsed.get("title"), str) and isinstance(parsed.get("bullets"), list):
            return parsed
    except (json.JSONDecodeError, AttributeError):
        pass
    # Log the raw response so we can inspect why it failed
    with open(FAILED_PARSES_FILE, "a") as f:
        f.write(f"=== FAILED: {item['meeting_date']} item {item['item_number']} ===\n")
        f.write(f"Title: {item['title']}\n")
        f.write(f"Raw response:\n{raw}\n\n")
    return None


def score_importance(item: dict, summary: str, model: str) -> int | None:
    resp = requests.post(OLLAMA_URL, json={
        "model": model,
        "stream": False,
        "messages": [
            {"role": "system", "content": IMPORTANCE_PROMPT},
            {"role": "user",   "content": f"Title: {item['title']}\nSummary: {summary}"},
        ],
    }, timeout=60)
    resp.raise_for_status()
    raw = resp.json()["message"]["content"].strip()
    try:
        score = int("".join(c for c in raw if c.isdigit())[:2])
        return max(1, min(10, score))
    except (ValueError, IndexError):
        return None


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model",        default="llama3.2:3b")
    parser.add_argument("--limit",        type=int, default=None, help="Max items to process per pass")
    parser.add_argument("--reset",        action="store_true", help="Clear all summaries and digests, then rerun everything")
    parser.add_argument("--reset-digest", action="store_true", help="Clear only short_title/bullets, then rerun digests")
    args = parser.parse_args()

    if args.reset:
        print("Resetting all summaries and digests...")
        db.reset_all_summaries()
        print("Done. Rerunning everything.\n")
    elif args.reset_digest:
        print("Resetting all digests (short_title + bullets)...")
        db.reset_all_digests()
        print("Done. Rerunning digests only.\n")

    # Pass 1: items with no summary yet → generate summary + importance + digest
    print("Pass 1: fetching unsummarized items...")
    items = db.fetch_items(args.limit, unsummarized_only=True)
    print(f"Found {len(items)} items. Running with {args.model}...\n")

    for i, item in enumerate(items, 1):
        print(f"[{i}/{len(items)}] {item['meeting_date']} — item {item['item_number']}: {item['title'][:60]}...")
        summary = summarize_item(item, args.model)
        importance = score_importance(item, summary, args.model)
        db.update_summary(item["id"], summary, importance)
        print(f"  summary → {summary[:100]}...")
        print(f"  importance → {importance}/10")

        digest = generate_digest(item, args.model)
        if digest:
            db.update_digest(item["id"], digest["title"], digest["bullets"])
            print(f"  digest title → {digest['title']}")
            print(f"  bullets → {len(digest['bullets'])} bullets")
        else:
            print(f"  digest → failed to parse")
        print()

    # Pass 2: items with a summary but no digest yet (existing items)
    print("Pass 2: fetching items missing digest...")
    backfill = db.fetch_items_without_digest(args.limit)
    print(f"Found {len(backfill)} items to backfill.\n")

    for i, item in enumerate(backfill, 1):
        print(f"[{i}/{len(backfill)}] {item['meeting_date']} — item {item['item_number']}: {item['title'][:60]}...")
        digest = generate_digest(item, args.model)
        if digest:
            db.update_digest(item["id"], digest["title"], digest["bullets"])
            print(f"  digest title → {digest['title']}")
            print(f"  bullets → {len(digest['bullets'])} bullets")
        else:
            print(f"  digest → failed to parse")
        print()

    print("Done.")


if __name__ == "__main__":
    main()
