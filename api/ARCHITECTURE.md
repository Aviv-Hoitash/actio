# Votify — App Architecture

## What the App Does

1. Scrapes city council agendas (Berkeley first, then other cities)
2. Onboards users via a political interest + demographic survey
3. Feeds scraped agenda items to a local/hosted open-source LLM (Llama 3)
4. Returns personalized, plain-language summaries ranked by relevance to each user

---

## Stack Overview

| Layer | Choice | Why |
|---|---|---|
| Scraper | Python + BeautifulSoup (already built) | Already working, easy to schedule |
| Backend API | FastAPI (Python) | Shares code with scraper, great async support |
| Database | PostgreSQL + pgvector | Stores items + embeddings for semantic search |
| LLM Inference | Groq API (Llama 3.3 70B) | Free tier, fast, no GPU needed to start |
| Embeddings | `nomic-embed-text` via Ollama or Nomic API | Free, open-source, good for semantic similarity |
| React Native | Expo (managed workflow) | Fastest path to iOS + Android |
| Auth | Clerk or Supabase Auth | Easy social login, free tier |

---

## Architecture Diagram

```
[Berkeley City Council Website]
          |
          v
[Python Scraper — runs on cron]
   fetch_pending_city_council.py
   fetch_upcoming_ballot_measures.py
          |
          v
[PostgreSQL DB]
   tables: agenda_items, meetings, users, survey_responses, summaries
          |
     +----+----+
     |         |
     v         v
[Embedding    [FastAPI Backend]
 Pipeline]         |
(pgvector)    REST API endpoints
                   |
                   v
           [React Native App]
           - Onboarding Survey
           - Personalized Feed
           - Agenda Item Detail
           - Push Notifications
```

---

## Part 1: Scraper (Already Started)

You have `fetch_pending_city_council.py` which correctly:
- Hits the Berkeley agendas listing
- Identifies upcoming (not-yet-voted) meetings
- Parses agenda items by calendar section (Consent, Action, Information)
- Extracts title, sponsor, recommendation, financial implications

### What to add to the scraper

**PDF text extraction** — many full agenda packets are PDFs. Add `pdfplumber` to parse them for richer item bodies:

```python
pip install pdfplumber
```

```python
import pdfplumber

def extract_pdf_text(pdf_url: str) -> str:
    resp = requests.get(pdf_url, headers=HEADERS, timeout=30)
    with pdfplumber.open(io.BytesIO(resp.content)) as pdf:
        return "\n".join(page.extract_text() or "" for page in pdf.pages)
```

**Scheduling** — run the scraper automatically. Two options:

- **Simple:** Add a cron job on a Mac/Linux box:
  ```
  0 6 * * * cd /path/to/project && python fetch_pending_city_council.py
  ```
- **Better:** Deploy as a Vercel Cron Job or a GitHub Actions workflow that runs nightly and pushes results to your DB.

**Multi-city scaling** — wrap city-specific logic behind an interface so adding Oakland, SF, etc. is just a new config entry, not new code.

---

## Part 2: Database Schema

Use **PostgreSQL**. The key tables:

```sql
-- Scraped agenda items
CREATE TABLE agenda_items (
    id          SERIAL PRIMARY KEY,
    city        TEXT NOT NULL,           -- 'Berkeley'
    meeting_date DATE NOT NULL,
    calendar    TEXT,                    -- 'Consent Calendar', 'Action Calendar'
    item_number INT,
    title       TEXT NOT NULL,
    sponsor     TEXT,
    recommendation TEXT,
    financial_implications TEXT,
    full_text   TEXT,                    -- full PDF text if available
    report_pdf  TEXT,                    -- URL
    agenda_url  TEXT,
    embedding   VECTOR(768),             -- pgvector embedding for semantic search
    scraped_at  TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(city, meeting_date, item_number)
);

-- Users
CREATE TABLE users (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email       TEXT UNIQUE,
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Survey responses
CREATE TABLE survey_responses (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID REFERENCES users(id),
    -- Demographics
    zip_code    TEXT,
    age_range   TEXT,        -- '18-24', '25-34', etc.
    housing     TEXT,        -- 'renter', 'homeowner', 'other'
    -- Political interests (1-5 importance scores)
    interest_housing        INT,
    interest_transit        INT,
    interest_environment    INT,
    interest_public_safety  INT,
    interest_budget         INT,
    interest_education      INT,
    interest_homelessness   INT,
    interest_business       INT,
    -- Free-form
    custom_interests        TEXT[],     -- e.g. ['bike lanes', 'tree removal']
    updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- LLM-generated summaries (cached per item + user profile hash)
CREATE TABLE summaries (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agenda_item_id  INT REFERENCES agenda_items(id),
    profile_hash    TEXT,        -- hash of the user's interests for cache keying
    summary         TEXT,
    relevance_score FLOAT,       -- 0-1, how relevant to this user
    relevance_reason TEXT,       -- one sentence why it's relevant
    generated_at    TIMESTAMPTZ DEFAULT NOW()
);
```

**Hosted Postgres options:**
- Supabase (free tier, has pgvector built-in, easiest)
- Neon (free tier, serverless)
- Railway (simple $5/mo)

---

## Part 3: LLM Pipeline

### Recommended: Groq API (Llama 3.3 70B)

Groq runs Llama 3.3 70B at ~500 tokens/second for free (generous free tier). No GPU required, no self-hosting complexity. This is the fastest path.

```python
pip install groq
```

```python
from groq import Groq

client = Groq(api_key=os.environ["GROQ_API_KEY"])

def summarize_for_user(item: dict, user_interests: dict) -> dict:
    interest_str = ", ".join(
        f"{k.replace('interest_', '')} (importance: {v}/5)"
        for k, v in user_interests.items()
        if k.startswith("interest_") and v > 0
    )

    prompt = f"""You are a civic information assistant. A Berkeley resident wants to understand their city council agenda.

RESIDENT PROFILE:
- Housing status: {user_interests.get('housing', 'unknown')}
- Top concerns: {interest_str}

AGENDA ITEM:
Title: {item['title']}
Calendar: {item['calendar']}
Sponsor: {item['sponsor']}
Recommendation: {item['recommendation']}
Financial Implications: {item['financial_implications']}

Tasks:
1. Write a 2-3 sentence plain-English summary of what this item proposes.
2. Rate relevance to this resident 0.0–1.0 based on their interests.
3. If relevance > 0.4, write one sentence explaining why it affects them.

Respond as JSON:
{{"summary": "...", "relevance_score": 0.0, "relevance_reason": "..."}}"""

    response = client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[{"role": "user", "content": prompt}],
        response_format={"type": "json_object"},
        temperature=0.3,
    )

    return json.loads(response.choices[0].message.content)
```

### Alternative: Self-hosted via Ollama (for development/privacy)

```bash
# Install Ollama, then pull a model
ollama pull llama3.2:3b      # fast, good for dev
ollama pull llama3.3:70b     # slower but better quality
```

Use the same OpenAI-compatible endpoint: `http://localhost:11434/v1`

### Smart caching strategy

Don't call the LLM per user — group users by interest profile similarity:

1. Hash each user's interest vector into a bucket (e.g., top 3 interests)
2. Generate one summary per item per bucket
3. ~80% cache hit rate even with diverse users

---

## Part 4: FastAPI Backend

```python
# main.py
from fastapi import FastAPI
from pydantic import BaseModel
import uuid

app = FastAPI()

class SurveyResponse(BaseModel):
    zip_code: str
    age_range: str
    housing: str
    interest_housing: int
    interest_transit: int
    interest_environment: int
    interest_public_safety: int
    interest_budget: int
    interest_education: int
    interest_homelessness: int
    interest_business: int
    custom_interests: list[str] = []

@app.post("/users/{user_id}/survey")
async def save_survey(user_id: uuid.UUID, survey: SurveyResponse):
    # Save to DB, trigger background summarization
    ...

@app.get("/users/{user_id}/feed")
async def get_feed(user_id: uuid.UUID, city: str = "Berkeley"):
    # 1. Load user's survey responses
    # 2. Fetch upcoming agenda items for the city
    # 3. Return pre-generated summaries sorted by relevance_score DESC
    ...

@app.get("/cities")
async def list_cities():
    # Return supported cities with next meeting dates
    ...
```

**Deploy options:**
- Railway or Render (simple, $5-7/mo, auto-deploy from GitHub)
- Vercel (works for Python via Fluid Compute, free tier)

---

## Part 5: React Native App (Expo)

### Setup

```bash
npx create-expo-app votify --template blank-typescript
cd votify
npx expo install expo-router react-native-safe-area-context react-native-screens
```

### Screen Structure

```
app/
  (auth)/
    login.tsx          # Social login via Clerk/Supabase
    onboarding.tsx     # Survey flow
  (tabs)/
    index.tsx          # Feed — personalized agenda items
    explore.tsx        # Browse all items unfiltered
    profile.tsx        # Edit survey, notification prefs
  item/[id].tsx        # Full agenda item detail + original PDF link
```

### Survey Screen

Design the survey as a multi-step flow (not one long form):

**Step 1 — Quick demo (30 seconds)**
```
Where do you live? [ZIP code]
How do you describe your housing? [Renter / Homeowner / Other]
Your age range? [18-24 / 25-34 / 35-44 / 45-54 / 55+]
```

**Step 2 — What matters to you? (sliders, 1 min)**
```
Rate how much each topic affects you personally (1-5):
  Housing & Rent Control      ○ ○ ○ ○ ○
  Public Transit              ○ ○ ○ ○ ○
  Environment & Climate       ○ ○ ○ ○ ○
  Public Safety / Police      ○ ○ ○ ○ ○
  City Budget & Taxes         ○ ○ ○ ○ ○
  Public Schools              ○ ○ ○ ○ ○
  Homelessness & Housing      ○ ○ ○ ○ ○
  Small Business              ○ ○ ○ ○ ○
```

**Step 3 — Anything else? (optional)**
```
Any specific topics you want to track?
[Add topics...] e.g. "bike lanes", "Ashby BART development"
```

### Feed Screen

```tsx
// Each card shows:
// - Meeting date badge
// - Calendar type (Action = decisions being made, Consent = routine)
// - Plain-English summary
// - Relevance pill: "Relevant to: Housing, Environment"
// - "Read full item" → links to official agenda PDF
```

Key UX note: **Action Calendar items** deserve a "Vote happening soon" badge — these are the items where the council actually decides something. Consent Calendar items are routine approvals.

---

## Part 6: Push Notifications

Send a notification before each meeting (e.g., 3 days before) with a summary of items relevant to the user.

Use **Expo Push Notifications** — it's free and works on both iOS/Android:

```tsx
import * as Notifications from 'expo-notifications';

// Register device token on signup, store in DB
// Backend sends push via Expo's push API before each meeting
```

Backend trigger (run as a cron, 3 days before each meeting):
```python
import httpx

async def notify_users_before_meeting(meeting_date):
    # Get all users with relevant items for this meeting
    # Group by relevance threshold (score > 0.5)
    # Send batch push via https://exp.host/--/api/v2/push/send
```

---

## Development Order (Recommended)

### Phase 1 — Data pipeline (done/in progress)
- [x] Scrape Berkeley agenda items
- [ ] Store to PostgreSQL (Supabase free tier)
- [ ] Add embedding pipeline (nomic-embed-text)
- [ ] Add PDF text extraction for richer item content

### Phase 2 — LLM summarization
- [ ] Groq API integration + prompt tuning
- [ ] Summary caching by profile bucket
- [ ] FastAPI endpoint: `GET /items?city=Berkeley`

### Phase 3 — Backend + Auth
- [ ] User signup/login (Clerk or Supabase Auth)
- [ ] Survey save/update endpoint
- [ ] Personalized feed endpoint

### Phase 4 — React Native app
- [ ] Expo project + navigation
- [ ] Survey onboarding flow
- [ ] Feed screen with personalized summaries
- [ ] Item detail screen
- [ ] Push notification registration

### Phase 5 — Polish
- [ ] Add Oakland, SF, San Jose scrapers
- [ ] Notification cron job
- [ ] App Store submission

---

## Key Technical Decisions & Tradeoffs

### Why Groq over self-hosted Llama?

Self-hosting Llama 3.3 70B requires a GPU (~$0.50/hr on Lambda Labs). For early development, Groq's free tier (14,400 requests/day) is more than enough and eliminates infrastructure complexity. You can switch to self-hosted later if costs become an issue at scale.

### Why pgvector over Pinecone/Weaviate?

Keeping embeddings in the same Postgres database as your structured data lets you do hybrid queries: "agenda items from Berkeley, after 2025-01-01, semantically similar to 'rent control'" in a single SQL query. Supabase makes this zero-config.

### Why Expo over bare React Native?

Expo managed workflow handles push notifications, updates, and app store submission without Xcode/Android Studio complexity. You can always eject if you hit a native limitation.

### Handling agenda item changes

Berkeley sometimes updates agenda items before the meeting. Your scraper should:
1. Use `UPSERT` (not `INSERT`) keyed on `(city, meeting_date, item_number)`
2. Detect text changes and invalidate cached summaries for affected items
3. Send a "this item was updated" notification to affected users

---

## Environment Variables

```bash
# .env
DATABASE_URL=postgresql://user:pass@host/votify
GROQ_API_KEY=gsk_...
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
EXPO_ACCESS_TOKEN=...       # for push notifications
```

---

## Estimated Costs at Launch (< 1,000 users)

| Service | Cost |
|---|---|
| Supabase (DB + Auth) | Free |
| Groq API (LLM) | Free (generous limits) |
| Railway/Render (API server) | ~$5-7/mo |
| Expo (push notifications) | Free |
| **Total** | **~$5-7/mo** |
