"""
Run the full personalization algorithm for every user who has survey answers.
Writes results to personalize_live_output.txt in the same format as test_personalize_output.txt.

Usage:
    python run_personalize_all_users.py
    python run_personalize_all_users.py --model llama3.2:3b --limit 50
"""

import argparse
import textwrap
from datetime import datetime

import db
from personalize import pick_top_items, build_user_profile_natural

OUTPUT_FILE = "personalize_live_output.txt"


def format_user_block(user_id: str, answers: list[dict], picks: list[dict]) -> str:
    profile_text = build_user_profile_natural(answers)

    lines = [
        "=" * 70,
        f"USER:      {user_id}",
        "=" * 70,
        "",
        "SURVEY ANSWERS (raw):",
    ]
    for a in answers:
        lines.append(f"  {a['question_key']}: {a['answer']}")

    lines += ["", "PROFILE (natural language):", f"  {profile_text}", "", "TOP PICKS:"]

    for i, pick in enumerate(picks, 1):
        s = pick.get("scores", {})
        cats = ", ".join(s.get("categories", [])) or "—"
        lines.append(
            f"\n  #{i}  [score {s.get('final','?')} | relevance {s.get('relevance','?')} | "
            f"importance {s.get('importance','?')}/10 | cat_match {s.get('category_match','?')} | {cats}]"
        )
        lines.append(f"       {pick['title']}  ({pick['meeting_date']})")
        lines.append(f"  Why: {pick['reason']}")
        wrapped = textwrap.fill(
            pick.get("summary") or "",
            width=66,
            initial_indent="  ",
            subsequent_indent="  ",
        )
        lines.append(f"  Summary:\n{wrapped}")

    lines.append("")
    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="llama3.2:3b")
    parser.add_argument("--limit", type=int, default=50, help="Max agenda items to score against")
    parser.add_argument("--output", default=OUTPUT_FILE)
    args = parser.parse_args()

    client = db._get_client()

    print("Fetching all current survey responses...")
    responses = (
        client.table("survey_responses")
        .select("id,user_id")
        .eq("is_current", True)
        .execute()
    )
    if not responses.data:
        print("No users with survey responses found.")
        return

    print(f"Found {len(responses.data)} user(s).\n")

    print(f"Fetching up to {args.limit} summarized items...")
    all_items = db.fetch_summarized_items(args.limit)
    print(f"Loaded {len(all_items)} items.\n")

    output_lines = [
        f"Live Personalization — {datetime.now().strftime('%Y-%m-%d %H:%M')}",
        f"Model: {args.model}   Items in pool: {len(all_items)}",
        "",
    ]

    for i, row in enumerate(responses.data, 1):
        user_id = row["user_id"]
        response_id = row["id"]
        print(f"[{i}/{len(responses.data)}] User {user_id[:8]}...")

        answers = (
            client.table("survey_answers")
            .select("question_key,answer")
            .eq("survey_response_id", response_id)
            .execute()
        ).data or []

        if not answers:
            print("  No answers — skipping.\n")
            continue

        try:
            picks = pick_top_items(answers, all_items, args.model)
            block = format_user_block(user_id, answers, picks)
            top = picks[0]
            db.save_user_spotlight(user_id, top["item_id"], top["reason"])
            print(f"  saved spotlight → {top['item_id'][:8]}...\n")
        except Exception as e:
            block = f"{'=' * 70}\nUSER: {user_id}\nERROR: {e}\n"
            print(f"  ERROR: {e}\n")

        output_lines.append(block)

    output = "\n".join(output_lines)
    with open(args.output, "w") as f:
        f.write(output)

    print(f"Results written to {args.output}")


if __name__ == "__main__":
    main()
