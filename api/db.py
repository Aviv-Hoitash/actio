import os
from datetime import datetime, timezone

from dotenv import load_dotenv
from supabase import create_client, Client

load_dotenv()

_client: Client | None = None


def _get_client() -> Client:
    global _client
    if _client is None:
        _client = create_client(
            os.environ["SUPABASE_URL"],
            os.environ["SUPABASE_KEY"],
        )
    return _client


def save_user_spotlight(user_id: str, item_id: str, reason: str) -> None:
    """Write the pre-computed spotlight result onto the user's profile."""
    _get_client().table("profiles").update({
        "spotlight_item_id":   item_id,
        "spotlight_reason":    reason,
        "spotlight_scored_at": datetime.now(timezone.utc).isoformat(),
    }).eq("id", user_id).execute()


def fetch_user_survey_answers(user_id: str) -> list[dict]:
    """Return the logged-in user's current survey answers as [{question_key, answer}]."""
    client = _get_client()
    resp = (
        client.table("survey_responses")
        .select("id")
        .eq("user_id", user_id)
        .eq("is_current", True)
        .maybeSingle()
        .execute()
    )
    if not resp.data:
        return []
    answers = (
        client.table("survey_answers")
        .select("question_key,answer")
        .eq("survey_response_id", resp.data["id"])
        .execute()
    )
    return answers.data or []


def upsert_agenda_items(items: list[dict]) -> int:
    """
    Upsert scraped agenda items into the agenda_items table.
    Keyed on (city, meeting_date, item_number).
    Does NOT touch summary or summarized_at so re-scraping preserves summaries.
    Returns the number of rows upserted.
    """
    if not items:
        return 0

    rows = [
        {
            "city":                   "Berkeley",
            "meeting_date":           item["meeting_date"],
            "calendar":               item.get("calendar"),
            "item_number":            item.get("item_number"),
            "title":                  item.get("title") or "",
            "recommendation":         item.get("recommendation"),
            "financial_implications": item.get("financial_implications"),
            "agenda_url":             item.get("agenda_url"),
        }
        for item in items
    ]

    result = (
        _get_client()
        .table("agenda_items")
        .upsert(rows, on_conflict="city,meeting_date,item_number", ignore_duplicates=False)
        .execute()
    )
    return len(result.data)


def fetch_items(limit: int | None = None, unsummarized_only: bool = False) -> list[dict]:
    """Fetch agenda items ordered by meeting_date DESC, item_number ASC."""
    query = (
        _get_client()
        .table("agenda_items")
        .select("id,city,meeting_date,calendar,item_number,title,recommendation,financial_implications,agenda_url")
        .order("meeting_date", desc=True)
        .order("item_number", desc=False)
    )
    if unsummarized_only:
        query = query.is_("importance_score", "null")
    if limit:
        query = query.limit(limit)

    result = query.execute()
    return result.data


def fetch_summarized_items(limit: int | None = None) -> list[dict]:
    """Fetch agenda items that already have a summary, newest first."""
    query = (
        _get_client()
        .table("agenda_items")
        .select("id,city,meeting_date,calendar,item_number,title,recommendation,summary,importance_score,short_title,bullets,categories")
        .not_.is_("summary", "null")
        .order("meeting_date", desc=True)
        .order("item_number", desc=False)
    )
    if limit:
        query = query.limit(limit)
    result = query.execute()
    return result.data


def fetch_items_without_digest(limit: int | None = None) -> list[dict]:
    """Fetch items that have a summary but are missing short_title/bullets."""
    query = (
        _get_client()
        .table("agenda_items")
        .select("id,city,meeting_date,calendar,item_number,title,recommendation,financial_implications")
        .not_.is_("summary", "null")
        .is_("bullets", "null")
        .order("meeting_date", desc=True)
        .order("item_number", desc=False)
    )
    if limit:
        query = query.limit(limit)
    result = query.execute()
    return result.data


def fetch_items_without_categories(limit: int | None = None) -> list[dict]:
    """Fetch summarized items that haven't been categorized yet."""
    query = (
        _get_client()
        .table("agenda_items")
        .select("id,title,bullets,summary")
        .not_.is_("summary", "null")
        .is_("categories", "null")
        .order("meeting_date", desc=True)
    )
    if limit:
        query = query.limit(limit)
    result = query.execute()
    return result.data


def update_categories(item_id: str, categories: list[str]) -> None:
    """Write categories onto an agenda_items row."""
    _get_client().table("agenda_items").update({
        "categories": categories,
    }).eq("id", item_id).execute()


def update_digest(item_id: str, short_title: str, bullets: list[str]) -> None:
    """Write short_title and bullets onto an agenda_items row."""
    _get_client().table("agenda_items").update({
        "short_title": short_title,
        "bullets":     bullets,
    }).eq("id", item_id).execute()


def reset_all_summaries() -> None:
    """Clear summary, importance_score, short_title, and bullets on every row."""
    _get_client().table("agenda_items").update({
        "summary":          None,
        "summarized_at":    None,
        "importance_score": None,
        "short_title":      None,
        "bullets":          None,
    }).neq("id", "00000000-0000-0000-0000-000000000000").execute()


def reset_all_digests() -> None:
    """Clear only short_title and bullets on every row."""
    _get_client().table("agenda_items").update({
        "short_title": None,
        "bullets":     None,
    }).neq("id", "00000000-0000-0000-0000-000000000000").execute()


def clear_item_reasons() -> None:
    """Delete all rows from item_reasons."""
    _get_client().table("item_reasons").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()


def fetch_items_without_reasons(limit: int | None = None) -> list[dict]:
    """Fetch summarized items that don't have exactly 3 positive AND 3 negative reasons."""
    all_reasons = (
        _get_client()
        .table("item_reasons")
        .select("agenda_item_id,sentiment")
        .execute()
    )

    # Count reasons per item per sentiment
    from collections import defaultdict
    counts: dict[str, dict[str, int]] = defaultdict(lambda: {"positive": 0, "negative": 0})
    for row in all_reasons.data:
        counts[row["agenda_item_id"]][row["sentiment"]] += 1

    # Items with fewer than 3 for either sentiment need reprocessing
    incomplete_ids = {
        item_id
        for item_id, c in counts.items()
        if c["positive"] < 3 or c["negative"] < 3
    }

    query = (
        _get_client()
        .table("agenda_items")
        .select("id,meeting_date,item_number,title,summary,recommendation")
        .not_.is_("summary", "null")
        .order("meeting_date", desc=True)
        .order("item_number", desc=False)
    )
    if limit:
        query = query.limit(limit)
    result = query.execute()

    # Include items with no reasons at all OR incomplete reasons
    all_with_reasons = set(counts.keys())
    return [
        item for item in result.data
        if item["id"] not in all_with_reasons or item["id"] in incomplete_ids
    ]


def upsert_item_reason(
    agenda_item_id: str,
    sentiment: str,
    position: int,
    reason: str,
    email: str,
) -> None:
    """Insert or overwrite a single reason+email pair for an agenda item."""
    _get_client().table("item_reasons").upsert({
        "agenda_item_id": agenda_item_id,
        "sentiment":      sentiment,
        "position":       position,
        "reason":         reason,
        "email":          email,
        "generated_at":   datetime.now(timezone.utc).isoformat(),
    }, on_conflict="agenda_item_id,sentiment,position").execute()


def fetch_item_reasons(agenda_item_id: str) -> list[dict]:
    """Fetch all pre-generated reasons for an agenda item."""
    result = (
        _get_client()
        .table("item_reasons")
        .select("sentiment,position,reason,email")
        .eq("agenda_item_id", agenda_item_id)
        .order("sentiment")
        .order("position")
        .execute()
    )
    return result.data


def update_summary(item_id: str, summary: str, importance_score: int | None = None) -> None:
    """Write a summary (and optional importance score) onto an agenda_items row."""
    payload: dict = {
        "summary":       summary,
        "summarized_at": datetime.now(timezone.utc).isoformat(),
    }
    if importance_score is not None:
        payload["importance_score"] = importance_score
    _get_client().table("agenda_items").update(payload).eq("id", item_id).execute()
