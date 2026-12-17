# Actio

**Your city council, made personal.** Actio is a mobile app that turns dense local government agendas into a short, personalized feed. It shows each resident the decisions that will affect them, explains why in plain language, and helps them email their council members about it.

## Walkthrough

[![Watch the Actio walkthrough](https://img.youtube.com/vi/qSRPsU4KGKw/maxresdefault.jpg)](https://youtu.be/qSRPsU4KGKw)

▶️ [Watch the app walkthrough on YouTube](https://youtu.be/qSRPsU4KGKw)

## Features

- **Onboarding survey:** a short survey covering where you live and what you care about, so your feed starts out relevant.
- **Personalized feed:** upcoming city council agenda items (starting with Berkeley), ranked by how much they matter to *you*.
- **Plain-language summaries:** each item is summarized by an LLM, with a short "why this matters to you" reason.
- **Item detail view:** the full context of each item, including its meeting date, its category and how it could affect you.
- **Draft an email:** pick a stance and a reason, and Actio drafts a message to your council members.
- **Civic tab:** quick access to local civic information.

## How it works

```
City council website ──► Python scraper ──► Supabase (Postgres)
                                                  │
                         Local LLM (Ollama) ◄── FastAPI backend
                    summarize · categorize ·      │
                    personalize · draft emails    ▼
                                         Expo / React Native app
```

1. **Scrape:** `api/scrape_council_meetings.py` pulls upcoming agenda items from the city council site.
2. **Summarize and categorize:** `summarize.py` and `categorize.py` use a local LLM to write plain-language summaries and tag topics.
3. **Personalize:** `personalize.py` combines embedding similarity (`nomic-embed-text`) with LLM scoring to rank items against each user's survey answers and explain each pick.
4. **Serve:** a FastAPI backend (`api/api.py`) exposes the personalized feed, the per-item reasons and the email drafting to the app.

## Tech stack

| Layer | Tech |
|---|---|
| Mobile app | React Native, Expo (Expo Router), TypeScript |
| Auth and database | Supabase (Auth + Postgres) |
| Backend API | Python, FastAPI |
| Scraping | Requests, BeautifulSoup |
| AI | Ollama: `llama3.2:3b` for text, `nomic-embed-text` for embeddings |

## Project structure

```
app/          Expo Router screens (auth, onboarding survey, tabs, item detail, email draft)
components/   Reusable UI components
context/      React context providers
hooks/        Custom React hooks
lib/          Supabase client and data helpers
types/        Shared TypeScript types
api/          FastAPI backend, scraper, and LLM pipeline
supabase/     SQL migrations, seed data, and database functions
```

## Getting started

### Prerequisites

- Node.js and npm
- Python 3.12+
- [Ollama](https://ollama.com), with the two models pulled:
  ```bash
  ollama pull llama3.2:3b
  ollama pull nomic-embed-text
  ```
- A [Supabase](https://supabase.com) project, with the SQL in `supabase/` applied

### 1. Environment variables

```bash
cp .env.example .env.local        # app: Supabase URL, anon key, API URL
cp api/.env.example api/.env      # backend: Supabase URL, service key, database URL
```

Fill in the values from your Supabase project. Never commit these files: they are gitignored.

### 2. Backend

```bash
cd api
python -m venv .venv && source .venv/bin/activate
pip install fastapi uvicorn requests beautifulsoup4 python-dotenv numpy supabase
uvicorn api:app --reload
```

### 3. Mobile app

```bash
npm install
npx expo start
```

Then open the app in Expo Go, or in an iOS or Android simulator.
