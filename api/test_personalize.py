"""
Test personalization across 10 distinct personas.
Writes results to test_personalize_output.txt.

Usage:
    python test_personalize.py
    python test_personalize.py --model llama3.2:3b --limit 50
"""

import argparse
import textwrap
from datetime import datetime

import db
from personalize import pick_top_items

PERSONAS = [
    {
        "name": "College Student Renter",
        "answers": [
            {"question_key": "zip_code",              "answer": {"value": "94720"}},
            {"question_key": "top_issues",            "answer": {"values": ["civil_rights", "technology_privacy", "housing_development"]}},
            {"question_key": "neighborhood_change",   "answer": {"value": "welcome significant change"}},
            {"question_key": "govt_transparency",     "answer": {"value": "somewhat important"}},
            {"question_key": "city_budget_interest",  "answer": {"value": "don't care"}},
            {"question_key": "surveillance_concern",  "answer": {"value": "very concerned"}},
            {"question_key": "immigration_importance","answer": {"value": "very important"}},
            {"question_key": "housing_situation",     "answer": {"value": "rent"}},
            {"question_key": "has_school_children",   "answer": {"value": "no"}},
        ],
    },
    {
        "name": "Working Parent, Low Income",
        "answers": [
            {"question_key": "zip_code",              "answer": {"value": "94703"}},
            {"question_key": "top_issues",            "answer": {"values": ["public_health", "housing_development", "civil_rights"]}},
            {"question_key": "neighborhood_change",   "answer": {"value": "open to some change"}},
            {"question_key": "govt_transparency",     "answer": {"value": "somewhat important"}},
            {"question_key": "city_budget_interest",  "answer": {"value": "somewhat"}},
            {"question_key": "surveillance_concern",  "answer": {"value": "somewhat concerned"}},
            {"question_key": "immigration_importance","answer": {"value": "very important"}},
            {"question_key": "housing_situation",     "answer": {"value": "rent"}},
            {"question_key": "has_school_children",   "answer": {"value": "yes"}},
        ],
    },
    {
        "name": "Longtime Homeowner, Retired",
        "answers": [
            {"question_key": "zip_code",              "answer": {"value": "94705"}},
            {"question_key": "top_issues",            "answer": {"values": ["city_spending", "transportation", "public_safety"]}},
            {"question_key": "neighborhood_change",   "answer": {"value": "prefer stability"}},
            {"question_key": "govt_transparency",     "answer": {"value": "very important"}},
            {"question_key": "city_budget_interest",  "answer": {"value": "care a lot"}},
            {"question_key": "surveillance_concern",  "answer": {"value": "not concerned"}},
            {"question_key": "immigration_importance","answer": {"value": "not important"}},
            {"question_key": "housing_situation",     "answer": {"value": "own"}},
            {"question_key": "has_school_children",   "answer": {"value": "no"}},
        ],
    },
    {
        "name": "Young Tech Worker, New to Berkeley",
        "answers": [
            {"question_key": "zip_code",              "answer": {"value": "94710"}},
            {"question_key": "top_issues",            "answer": {"values": ["technology_privacy", "housing_development", "environment"]}},
            {"question_key": "neighborhood_change",   "answer": {"value": "welcome significant change"}},
            {"question_key": "govt_transparency",     "answer": {"value": "somewhat important"}},
            {"question_key": "city_budget_interest",  "answer": {"value": "don't care"}},
            {"question_key": "surveillance_concern",  "answer": {"value": "very concerned"}},
            {"question_key": "immigration_importance","answer": {"value": "somewhat important"}},
            {"question_key": "housing_situation",     "answer": {"value": "rent"}},
            {"question_key": "has_school_children",   "answer": {"value": "no"}},
        ],
    },
    {
        "name": "Small Business Owner, Downtown",
        "answers": [
            {"question_key": "zip_code",              "answer": {"value": "94704"}},
            {"question_key": "top_issues",            "answer": {"values": ["city_spending", "transportation", "public_safety"]}},
            {"question_key": "neighborhood_change",   "answer": {"value": "open to some change"}},
            {"question_key": "govt_transparency",     "answer": {"value": "very important"}},
            {"question_key": "city_budget_interest",  "answer": {"value": "care a lot"}},
            {"question_key": "surveillance_concern",  "answer": {"value": "somewhat concerned"}},
            {"question_key": "immigration_importance","answer": {"value": "somewhat important"}},
            {"question_key": "housing_situation",     "answer": {"value": "own"}},
            {"question_key": "has_school_children",   "answer": {"value": "yes"}},
        ],
    },
    {
        "name": "Unhoused or Housing-Unstable",
        "answers": [
            {"question_key": "zip_code",              "answer": {"value": "94608"}},
            {"question_key": "top_issues",            "answer": {"values": ["public_health", "housing_development", "civil_rights"]}},
            {"question_key": "neighborhood_change",   "answer": {"value": "welcome significant change"}},
            {"question_key": "govt_transparency",     "answer": {"value": "somewhat important"}},
            {"question_key": "city_budget_interest",  "answer": {"value": "don't care"}},
            {"question_key": "surveillance_concern",  "answer": {"value": "very concerned"}},
            {"question_key": "immigration_importance","answer": {"value": "very important"}},
            {"question_key": "housing_situation",     "answer": {"value": "neither"}},
            {"question_key": "has_school_children",   "answer": {"value": "no"}},
        ],
    },
    {
        "name": "Environmentally-Focused Professional",
        "answers": [
            {"question_key": "zip_code",              "answer": {"value": "94702"}},
            {"question_key": "top_issues",            "answer": {"values": ["environment", "transportation", "technology_privacy"]}},
            {"question_key": "neighborhood_change",   "answer": {"value": "open to some change"}},
            {"question_key": "govt_transparency",     "answer": {"value": "very important"}},
            {"question_key": "city_budget_interest",  "answer": {"value": "somewhat"}},
            {"question_key": "surveillance_concern",  "answer": {"value": "very concerned"}},
            {"question_key": "immigration_importance","answer": {"value": "somewhat important"}},
            {"question_key": "housing_situation",     "answer": {"value": "rent"}},
            {"question_key": "has_school_children",   "answer": {"value": "no"}},
        ],
    },
    {
        "name": "Recent Immigrant, Service Worker",
        "answers": [
            {"question_key": "zip_code",              "answer": {"value": "94710"}},
            {"question_key": "top_issues",            "answer": {"values": ["civil_rights", "public_health", "housing_development"]}},
            {"question_key": "neighborhood_change",   "answer": {"value": "open to some change"}},
            {"question_key": "govt_transparency",     "answer": {"value": "somewhat important"}},
            {"question_key": "city_budget_interest",  "answer": {"value": "don't care"}},
            {"question_key": "surveillance_concern",  "answer": {"value": "very concerned"}},
            {"question_key": "immigration_importance","answer": {"value": "very important"}},
            {"question_key": "housing_situation",     "answer": {"value": "rent"}},
            {"question_key": "has_school_children",   "answer": {"value": "yes"}},
        ],
    },
    {
        "name": "Engaged Civic Activist, Middle-Aged",
        "answers": [
            {"question_key": "zip_code",              "answer": {"value": "94703"}},
            {"question_key": "top_issues",            "answer": {"values": ["public_safety", "civil_rights", "city_spending"]}},
            {"question_key": "neighborhood_change",   "answer": {"value": "open to some change"}},
            {"question_key": "govt_transparency",     "answer": {"value": "very important"}},
            {"question_key": "city_budget_interest",  "answer": {"value": "care a lot"}},
            {"question_key": "surveillance_concern",  "answer": {"value": "very concerned"}},
            {"question_key": "immigration_importance","answer": {"value": "very important"}},
            {"question_key": "housing_situation",     "answer": {"value": "own"}},
            {"question_key": "has_school_children",   "answer": {"value": "yes"}},
        ],
    },
    {
        "name": "Wealthy Homeowner, Conservative-Leaning",
        "answers": [
            {"question_key": "zip_code",              "answer": {"value": "94705"}},
            {"question_key": "top_issues",            "answer": {"values": ["public_safety", "city_spending", "transportation"]}},
            {"question_key": "neighborhood_change",   "answer": {"value": "prefer stability"}},
            {"question_key": "govt_transparency",     "answer": {"value": "very important"}},
            {"question_key": "city_budget_interest",  "answer": {"value": "care a lot"}},
            {"question_key": "surveillance_concern",  "answer": {"value": "not concerned"}},
            {"question_key": "immigration_importance","answer": {"value": "not important"}},
            {"question_key": "housing_situation",     "answer": {"value": "own"}},
            {"question_key": "has_school_children",   "answer": {"value": "yes"}},
        ],
    },
]


def format_persona_block(persona_name: str, picks: list[dict]) -> str:
    lines = [
        "=" * 70,
        f"PERSONA: {persona_name}",
        "=" * 70,
    ]
    for i, pick in enumerate(picks, 1):
        s = pick.get("scores", {})
        cats = ", ".join(s.get("categories", [])) or "—"
        score_str = f"[score {s.get('final','?')} | relevance {s.get('relevance','?')} | importance {s.get('importance','?')}/10 | cat_match {s.get('category_match','?')} | {cats}]"
        lines.append(f"\n  #{i}  {score_str}")
        lines.append(f"       {pick['title']}  ({pick['meeting_date']})")
        lines.append(f"  Why: {pick['reason']}")
        summary = pick.get("summary") or ""
        wrapped = textwrap.fill(summary, width=66, initial_indent="  ", subsequent_indent="  ")
        lines.append(f"  Summary:\n{wrapped}")
    lines.append("")
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="llama3.2:3b")
    parser.add_argument("--limit", type=int, default=50)
    parser.add_argument("--output", default="test_personalize_output.txt")
    args = parser.parse_args()

    print(f"Fetching up to {args.limit} summarized items from DB...")
    all_items = db.fetch_summarized_items(args.limit)
    print(f"Loaded {len(all_items)} items.\n")

    output_lines = [
        f"Personalization Test — {datetime.now().strftime('%Y-%m-%d %H:%M')}",
        f"Model: {args.model}   Items in pool: {len(all_items)}",
        "",
    ]

    for i, persona in enumerate(PERSONAS, 1):
        name = persona["name"]
        print(f"[{i}/{len(PERSONAS)}] {name}...")
        try:
            picks = pick_top_items(persona["answers"], all_items, args.model)
            block = format_persona_block(name, picks)
        except Exception as e:
            block = f"{'=' * 70}\nPERSONA: {name}\nERROR: {e}\n"
        output_lines.append(block)
        print(f"  done.\n")

    output = "\n".join(output_lines)

    with open(args.output, "w") as f:
        f.write(output)

    print(f"Results written to {args.output}")


if __name__ == "__main__":
    main()
