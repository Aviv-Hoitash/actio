"""
Scrape Berkeley City Council eAgenda HTML pages for past meetings.

Usage:
    scrape_council_meetings("past", 2)

Output: council_meetings_past.json  (overwritten every run)
"""

import json
import os
import re
from datetime import datetime, timezone

import requests
from bs4 import BeautifulSoup

BASE        = "https://berkeleyca.gov"
AGENDAS_URL = f"{BASE}/your-government/city-council/city-council-agendas"
OUTPUT_DIR = "meetings"
TODAY       = datetime.now(timezone.utc).date()

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/120.0.0.0 Safari/537.36"
    )
}

# ── Section config ─────────────────────────────────────────────────────────────

KEEP_SECTIONS = {
    "Urgent Item",
    "Consent Calendar",
    "Council Consent Items",
    "Action Calendar",
    "Council Action Items",
    "Council Action Items (New Business)",
}

# Ordered most-specific first. canonical=None means "skip this section".
SECTION_HEADERS: list[tuple[re.Pattern, str | None]] = [
    (re.compile(r"Council Consent Items",                  re.I), "Council Consent Items"),
    (re.compile(r"Consent Calendar",                       re.I), "Consent Calendar"),
    (re.compile(r"Council Action Items.*New Business",     re.I), "Council Action Items (New Business)"),
    (re.compile(r"Council Action Items",                   re.I), "Council Action Items"),
    (re.compile(r"Action Calendar",                        re.I), "Action Calendar"),
    (re.compile(r"Urgent Item",                            re.I), "Urgent Item"),
    (re.compile(r"Preliminary Matters",                    re.I), None),
    (re.compile(r"Ceremonial Matters",                     re.I), None),
    (re.compile(r"City Manager Comments",                  re.I), None),
    (re.compile(r"City Auditor Comments",                  re.I), None),
    (re.compile(r"Public Comment",                         re.I), None),
    (re.compile(r"Information Reports",                    re.I), None),
    (re.compile(r"^Communications$",                       re.I), None),
    (re.compile(r"Supplemental Communications",            re.I), None),
    (re.compile(r"Miscellaneous",                          re.I), None),
    (re.compile(r"Adjournment",                            re.I), None),
    (re.compile(r"Report on Litigation",                   re.I), None),
    (re.compile(r"Report from Closed Session",             re.I), None),
]

# Fields we extract from item text. Order matters for the lookahead stop.
_FIELDS     = ["From", "Recommendation", "Financial Implications?",
               "Contact", "First Reading Vote", "Action"]
_NEXT_FIELD = r"(?:From|Recommendation|Financial Implications?|Contact|First Reading Vote|Action):"

# ── HTTP helpers ───────────────────────────────────────────────────────────────

def _get_soup(url: str) -> BeautifulSoup | None:
    try:
        r = requests.get(url, headers=HEADERS, timeout=20)
        r.raise_for_status()
        return BeautifulSoup(r.text, "lxml")
    except requests.RequestException as e:
        print(f"  [error] {url}: {e}")
        return None

# ── Find meetings ──────────────────────────────────────────────────────────────

def _find_past_meetings(num: int) -> list[dict]:
    soup = _get_soup(AGENDAS_URL)
    if not soup:
        raise RuntimeError("Cannot fetch Berkeley agendas page.")

    main = soup.select_one("main") or soup.body
    meetings = []

    for row in main.find_all("tr"):
        text = row.get_text()
        m = re.search(r"(\d{2}/\d{2}/\d{4})", text)
        if not m:
            continue

        date = datetime.strptime(m.group(1), "%m/%d/%Y").date()
        if date >= TODAY:
            continue  # future meetings only

        # Grab the HTML eAgenda link
        html_url = None
        for a in row.find_all("a", href=True):
            if a.get_text(strip=True).upper() == "HTML":
                href = a["href"]
                html_url = href if href.startswith("http") else BASE + href
                break
        if not html_url:
            continue

        cells = row.find_all("td")
        title = cells[0].get_text(strip=True) if cells else ""

        # Only include regular City Council meetings
        if not re.search(r"- Regular", title, re.I):
            continue

        meetings.append({
            "meeting_title": title,
            "meeting_date":  date.isoformat(),
            "agenda_url":    html_url,
        })
        if len(meetings) >= num:
            break

    return meetings

# ── Parse HTML eAgenda ─────────────────────────────────────────────────────────

def _detect_section(text: str) -> tuple[bool, str | None]:
    """
    Returns (is_section_header, canonical_name).
    canonical_name is None for sections we skip, a string for ones we keep.
    """
    if len(text) > 120:
        return False, None
    for pattern, canonical in SECTION_HEADERS:
        if pattern.search(text):
            return True, canonical
    return False, None


def _extract_field(raw: str, label: str) -> str | None:
    m = re.search(
        rf"^{label}:\s*(.+?)(?=\n{_NEXT_FIELD}|\Z)",
        raw, re.S | re.M | re.I
    )
    if not m:
        return None
    return " ".join(m.group(1).split()) or None


def _parse_html_agenda(soup: BeautifulSoup, meeting: dict) -> list[dict]:
    main = soup.select_one("main") or soup.select_one("article") or soup.body
    if not main:
        return []

    items = []
    current_section: str | None = None   # None = in a skip-section

    for el in main.find_all(["p", "h1", "h2", "h3", "h4", "h5"]):
        text = el.get_text(" ", strip=True)

        # ── Section header? ────────────────────────────────────────────────
        is_header, canonical = _detect_section(text)
        if is_header:
            current_section = canonical
            continue

        # ── Skip unwanted sections ─────────────────────────────────────────
        if current_section not in KEEP_SECTIONS:
            continue

        # ── Agenda item? starts with <strong>N.</strong> ───────────────────
        strong = el.find("strong")
        if not strong:
            continue
        num_match = re.match(r"^(\d+)\.$", strong.get_text(strip=True))
        if not num_match:
            continue

        item_number = int(num_match.group(1))

        # Title: first <a> tag inside this element
        title_tag = el.find("a")
        title = title_tag.get_text(strip=True).lstrip("–-").strip() if title_tag else ""

        # Raw text of the whole element for field extraction
        raw = el.get_text("\n", strip=True)

        items.append({
            "item_number":            item_number,
            "calendar":               current_section,
            "title":                  title or None,
            "from":                   _extract_field(raw, "From"),
            "recommendation":         _extract_field(raw, "Recommendation"),
            "financial_implications": _extract_field(raw, "Financial Implications?"),
            "contact":                _extract_field(raw, "Contact"),
            "first_reading_vote":     _extract_field(raw, "First Reading Vote"),
            "action":                 None,  # eAgenda is pre-vote; no outcomes
            "meeting_date":           meeting["meeting_date"],
            "meeting_title":          meeting["meeting_title"],
            "agenda_url":             meeting["agenda_url"],
        })

    return items

# ── Public entry point ─────────────────────────────────────────────────────────

def scrape_council_meetings(direction: str, num_meetings: int) -> list[dict]:
    """
    direction   : "past"
    num_meetings: how many meetings to scrape (most recent first)

    Saves to council_meetings_past.json and returns the item list.
    """
    if direction.strip().lower() != "past":
        raise NotImplementedError("Only 'past' is supported right now.")

    os.makedirs(OUTPUT_DIR, exist_ok=True)

    print(f"Fetching agendas listing: {AGENDAS_URL}")
    meetings = _find_past_meetings(num_meetings)
    print(f"Found {len(meetings)} past meeting(s) with HTML agendas.\n")

    all_items: list[dict] = []
    for mtg in meetings:
        print(f"  {mtg['meeting_title']}  ({mtg['meeting_date']})")
        print(f"  {mtg['agenda_url']}")
        soup = _get_soup(mtg["agenda_url"])
        if not soup:
            print("  [skipped]\n")
            continue
        items = _parse_html_agenda(soup, mtg)
        print(f"  → {len(items)} items parsed\n")
        all_items.extend(items)

        # One file per meeting, named by date + slugified title
        slug = re.sub(r"[^\w]+", "_", mtg["meeting_title"]).strip("_").lower()
        filename = f"{mtg['meeting_date']}_{slug}.json"
        filepath = os.path.join(OUTPUT_DIR, filename)
        with open(filepath, "w") as f:
            json.dump(
                {
                    "fetched_at":    datetime.now(timezone.utc).isoformat(),
                    "meeting_title": mtg["meeting_title"],
                    "meeting_date":  mtg["meeting_date"],
                    "agenda_url":    mtg["agenda_url"],
                    "total_items":   len(items),
                    "items":         items,
                },
                f, indent=2, ensure_ascii=False,
            )
        print(f"  Saved → {filepath}\n")

    return all_items
