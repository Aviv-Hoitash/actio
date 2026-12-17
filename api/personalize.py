"""
Pick the 3 most relevant agenda items for a user based on their survey responses.

Usage:
    python personalize.py --survey survey.json
    python personalize.py --survey survey.json --model llama3.2:3b --limit 50

survey.json shape — a list of survey_answers rows (from Supabase):
    [
      {"question_key": "top_issues", "answer": {"values": ["housing", "transit"]}},
      {"question_key": "zip_code",   "answer": {"value": "94710"}},
      {"question_key": "bio",        "answer": {"text": "I'm a renter in South Berkeley."}}
    ]

Outputs the 3 chosen items (title + summary + reasoning) to stdout.
"""

import argparse
import json

import numpy as np
import requests
from dotenv import load_dotenv

import db

load_dotenv()

OLLAMA_CHAT_URL = "http://localhost:11434/api/chat"
OLLAMA_EMBED_URL = "http://localhost:11434/api/embeddings"
EMBED_MODEL = "nomic-embed-text"

RELEVANCE_WEIGHT  = 0.7  # user-specific embedding similarity
CATEGORY_WEIGHT   = 0.3  # explicit topic match against user's stated top_issues
MIN_IMPORTANCE    = 4    # filter out trivial items before scoring
CANDIDATE_COUNT   = 10   # items passed to LLM for reason generation


ISSUE_LABELS = {
    "housing_development": "housing development and affordability",
    "public_safety":       "public safety and policing",
    "environment":         "environmental sustainability",
    "transportation":      "transportation and infrastructure",
    "city_spending":       "city spending and government contracts",
    "civil_rights":        "civil rights and immigration",
    "public_health":       "public health and social services",
    "technology_privacy":  "technology and data privacy",
    "arts_culture":        "local arts and culture",
}

CHANGE_LABELS = {
    "prefer stability":          "I prefer my neighborhood stays as it is.",
    "open to some change":       "I am open to some new development in my neighborhood.",
    "welcome significant change":"I welcome significant new development and change in my neighborhood.",
}

IMPORTANCE_LABELS = {
    "not important":      "not important to me",
    "somewhat important": "somewhat important to me",
    "very important":     "very important to me",
}

TRANSPARENCY_LABELS = {
    "not important": "I don't pay much attention to how the city spends money or manages contracts.",
    "somewhat important": "I somewhat care about government transparency and spending.",
    "very important": "Government transparency, accountability, and how the city spends money are very important to me.",
}

SURVEILLANCE_LABELS = {
    "not concerned":      "I am not particularly concerned about surveillance or data privacy.",
    "somewhat concerned": "I am somewhat concerned about surveillance technology and privacy.",
    "very concerned":     "I am very concerned about surveillance technology and data privacy.",
}


def build_user_profile_natural(answers: list[dict]) -> str:
    """Convert structured survey answers into a natural language profile for embedding."""
    by_key = {}
    for a in answers:
        key = a.get("question_key", "")
        raw = a.get("answer", {})
        if "values" in raw:
            by_key[key] = raw["values"]
        elif "value" in raw:
            by_key[key] = raw["value"]
        elif "text" in raw:
            by_key[key] = raw["text"]

    sentences = []

    # Location + housing
    zip_code = by_key.get("zip_code", "")
    housing = by_key.get("housing_situation", "")
    if housing == "own":
        sentences.append(f"I am a homeowner{' in zip code ' + zip_code if zip_code else ''}.")
    elif housing == "rent":
        sentences.append(f"I am a renter{' in zip code ' + zip_code if zip_code else ''}.")
    elif housing == "neither":
        sentences.append(f"I do not have stable housing{' (zip code ' + zip_code + ')' if zip_code else ''}.")
    elif zip_code:
        sentences.append(f"I live in zip code {zip_code}.")

    # Top issues
    issues = by_key.get("top_issues", [])
    if isinstance(issues, list) and issues:
        labels = [ISSUE_LABELS.get(i, i) for i in issues]
        if len(labels) == 1:
            sentences.append(f"My top priority is {labels[0]}.")
        else:
            sentences.append(f"My top priorities are {', '.join(labels[:-1])}, and {labels[-1]}.")

    # Neighborhood change
    change = by_key.get("neighborhood_change", "")
    if change in CHANGE_LABELS:
        sentences.append(CHANGE_LABELS[change])

    # Government transparency
    transparency = by_key.get("govt_transparency", "")
    if transparency in TRANSPARENCY_LABELS:
        sentences.append(TRANSPARENCY_LABELS[transparency])

    # Surveillance
    surveillance = by_key.get("surveillance_concern", "")
    if surveillance in SURVEILLANCE_LABELS:
        sentences.append(SURVEILLANCE_LABELS[surveillance])

    # Immigration
    immigration = by_key.get("immigration_importance", "")
    if immigration in IMPORTANCE_LABELS:
        sentences.append(f"Immigration-related local policies are {IMPORTANCE_LABELS[immigration]}.")

    # School children
    kids = by_key.get("has_school_children", "")
    if kids == "yes":
        sentences.append("I have children in local public schools.")
    elif kids == "no":
        sentences.append("I do not have school-age children.")

    return " ".join(sentences)


def build_items_text(items: list[dict]) -> str:
    lines = []
    for i, item in enumerate(items):
        summary = item.get("summary") or item.get("title") or "(no summary)"
        lines.append(f"[{i}] {item.get('title', 'Untitled')} ({item.get('meeting_date', '')})\n    {summary}")
    return "\n\n".join(lines)


REASON_SYSTEM = (
    "You are a civic assistant. In one sentence, explain why this specific agenda item "
    "is relevant to this user. Reference what the item is actually about."
)


def _embed(text: str) -> list[float]:
    resp = requests.post(OLLAMA_EMBED_URL, json={"model": EMBED_MODEL, "prompt": text}, timeout=60)
    resp.raise_for_status()
    return resp.json()["embedding"]


def _cosine(a: list[float], b: list[float]) -> float:
    va, vb = np.array(a), np.array(b)
    return float(np.dot(va, vb) / (np.linalg.norm(va) * np.linalg.norm(vb) + 1e-9))


def _ask_reason(survey_text: str, item: dict, model: str) -> str:
    summary = item.get("summary") or item.get("title") or ""
    resp = requests.post(OLLAMA_CHAT_URL, json={
        "model": model,
        "stream": False,
        "messages": [
            {"role": "system", "content": REASON_SYSTEM},
            {"role": "user",   "content": (
                f"User profile:\n{survey_text}\n\n"
                f"Agenda item: {item.get('title')}\n{summary}\n\n"
                "Why is this item relevant to this user?"
            )},
        ],
    }, timeout=120)
    resp.raise_for_status()
    return resp.json()["message"]["content"].strip()


def _extract_top_issues(answers: list[dict]) -> set[str]:
    for a in answers:
        if a.get("question_key") == "top_issues":
            raw = a.get("answer", {})
            return set(raw.get("values", []))
    return set()


def pick_top_items(answers: list[dict], items: list[dict], model: str) -> list[dict]:
    profile_text = build_user_profile_natural(answers)
    user_issues = _extract_top_issues(answers)

    # Step 1: embed user profile
    print("  Embedding user profile...")
    user_vec = _embed(profile_text)

    # Filter out trivial items before scoring
    candidate_items = [
        i for i in items
        if (i.get("importance_score") or 0) >= MIN_IMPORTANCE
    ]

    # Step 2: score each item — relevance + category match only
    scored = []
    for item in candidate_items:
        # Embed title + bullets (concise keywords) rather than the full prose summary
        bullets = item.get("bullets") or []
        item_text = item.get("title") or ""
        if bullets:
            item_text += ". " + " ".join(bullets)
        item_vec = _embed(item_text)
        relevance = _cosine(user_vec, item_vec)                            # 0.0–1.0
        item_cats = set(item.get("categories") or [])
        category_match = 1.0 if (user_issues and item_cats & user_issues) else 0.0
        final = RELEVANCE_WEIGHT * relevance + CATEGORY_WEIGHT * category_match
        scored.append((final, relevance, category_match, item))

    scored.sort(key=lambda x: x[0], reverse=True)
    candidates = scored[:CANDIDATE_COUNT]

    # Step 3: take top 3 from candidates — already ranked by math, just need reasons
    results = []
    for final, relevance, category_match, item in candidates[:3]:
        reason = _ask_reason(profile_text, item, model)
        results.append({
            "item_id":      item.get("id"),
            "title":        item.get("title"),
            "meeting_date": item.get("meeting_date"),
            "summary":      item.get("summary") or item.get("title"),
            "reason":       reason,
            "scores": {
                "final":          round(final, 3),
                "relevance":      round(relevance, 3),
                "importance":     item.get("importance_score"),
                "category_match": int(category_match),
                "categories":     item.get("categories") or [],
            },
        })
    return results


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--survey", required=True, help="Path to survey answers JSON file")
    parser.add_argument("--model",  default="llama3.2:3b")
    parser.add_argument("--limit",  type=int, default=50, help="Max agenda items to consider")
    args = parser.parse_args()

    with open(args.survey) as f:
        answers = json.load(f)

    print(f"Fetching up to {args.limit} summarized items from DB...")
    all_items = db.fetch_summarized_items(args.limit)
    print(f"Loaded {len(all_items)} items. Asking {args.model} to personalize...\n")

    print("User profile text:")
    print(build_user_profile_natural(answers))
    print()

    picks = pick_top_items(answers, all_items, args.model)

    print("Top 3 personalized items:\n")
    for i, pick in enumerate(picks, 1):
        s = pick["scores"]
        print(f"{i}. [{s['final']} score | {s['relevance']} relevance | {s['importance']}/10 importance]")
        print(f"   {pick['title']} ({pick['meeting_date']})")
        print(f"   Why: {pick['reason']}")
        print(f"   Summary: {pick['summary']}\n")


if __name__ == "__main__":
    main()
