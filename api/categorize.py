"""
Assign topic categories to agenda items using the local LLM.

Each item gets 1–3 categories from the fixed vocabulary below, saved to the
`categories` column in agenda_items.

Usage:
    python categorize.py
    python categorize.py --model llama3.2:3b --limit 20
"""

import argparse
import json
import re

import requests
from dotenv import load_dotenv

import db

load_dotenv()

OLLAMA_CHAT_URL = "http://localhost:11434/api/chat"

CATEGORIES = [
    "housing_development",
    "public_safety",
    "environment",
    "transportation",
    "city_spending",
    "civil_rights",
    "public_health",
    "technology_privacy",
    "arts_culture",
    "administrative",
]

SYSTEM_PROMPT = f"""You are a civic agenda classifier. Assign 1–3 topic categories to a city council agenda item.

Valid categories (use ONLY these exact strings):
{json.dumps(CATEGORIES, indent=2)}

RULE #1 — ADMINISTRATIVE FIRST: The following item types are ALWAYS "administrative" only, regardless of their subject matter. Do not assign any other category:
- Letters of support, opposition, or gratitude (to other agencies, state/federal bodies, etc.)
- Relinquishment of council office budget funds / discretionary fund grants
- Minutes for approval
- Board or commission appointments and reappointments
- Pay schedule approvals
- Formal bid solicitations / RFP notices
- Routine contract amendments (dollar amount changes, term extensions) with no policy change
- Revenue contracts for ongoing routine services (animal services, towing, painting, etc.)
- Proclamations, resolutions of congratulation, honorary items

RULE #2 — SUBSTANTIVE ITEMS: Only assign policy categories to items that involve an actual decision, new policy, ordinance, or significant spending authorization:
- housing_development: zoning, rezoning, affordable housing, density, development projects, BIDs
- public_safety: police, crime, use of force, weapons policy, surveillance policy
- environment: climate, green energy, solar, sustainability, parks, wildlife, oil/gas leasing
- transportation: roads, sidewalks, bike lanes, transit, pedestrian safety, micromobility
- city_spending: budget decisions, audits, major new contracts (not routine amendments), assessments
- civil_rights: immigration policy, free speech, equity ordinances, voting rights
- public_health: mental health, behavioral health, substance abuse, tobacco, school health programs
- technology_privacy: AI policy, data privacy, surveillance oversight (not hardware purchases)
- arts_culture: arts funding decisions, place naming, historic landmark designations

Respond with ONLY a JSON array of 1–3 category strings. No explanation.
Example: ["housing_development", "city_spending"]"""


def classify_item(item: dict, model: str) -> list[str]:
    bullets = item.get("bullets") or []
    item_text = item.get("title", "")
    if bullets:
        item_text += "\n" + "\n".join(f"- {b}" for b in bullets)

    resp = requests.post(OLLAMA_CHAT_URL, json={
        "model": model,
        "stream": False,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user",   "content": item_text},
        ],
    }, timeout=60)
    resp.raise_for_status()

    raw = resp.json()["message"]["content"].strip()
    # Extract JSON array from response
    match = re.search(r'\[.*?\]', raw, re.DOTALL)
    if not match:
        return ["administrative"]
    try:
        parsed = json.loads(match.group())
        valid = [c for c in parsed if c in CATEGORIES]
        return valid if valid else ["administrative"]
    except (json.JSONDecodeError, TypeError):
        return ["administrative"]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model",  default="llama3.2:3b")
    parser.add_argument("--limit",  type=int, default=None)
    parser.add_argument("--rerun",  action="store_true", help="Re-categorize items that already have categories")
    args = parser.parse_args()

    if args.rerun:
        items = db.fetch_summarized_items(args.limit)
    else:
        items = db.fetch_items_without_categories(args.limit)

    print(f"Categorizing {len(items)} items with {args.model}...\n")

    for i, item in enumerate(items, 1):
        cats = classify_item(item, args.model)
        db.update_categories(item["id"], cats)
        print(f"[{i}/{len(items)}] {cats}  —  {item['title'][:80]}")

    print(f"\nDone. {len(items)} items categorized.")


if __name__ == "__main__":
    main()
