---
name: Votify project context
description: Overview of what the Votify app does and its current state
type: project
---

Votify is a React Native civic engagement app being built in /Users/u.hoitash/Desktop/votify/.

**What it does:**
- Scrapes local city council agenda data (starting with Berkeley)
- Onboards users with a political interest + demographic survey
- Uses an open-source LLM (Llama 3 via Groq API) to summarize and filter agenda items per user's interests
- Sends personalized feeds and push notifications before council meetings

**Current state (April 2026):**
- Python scraper already built (BeautifulSoup): fetches pending Berkeley city council items and ballot measures
- No backend, database, or React Native app yet
- Architecture doc written at votifyScrape/ARCHITECTURE.md

**Chosen stack:**
- Scraper: Python + BeautifulSoup (existing)
- Backend: FastAPI (Python)
- DB: PostgreSQL + pgvector (Supabase free tier)
- LLM: Groq API (Llama 3.3 70B) — no GPU needed
- Embeddings: nomic-embed-text
- Frontend: React Native via Expo (managed workflow)
- Auth: Clerk or Supabase Auth
- Push notifications: Expo Push Notifications

**Why:** Civic engagement app to help residents understand how city council decisions affect them personally.
