# Votify

## Project Overview
Votify is a React Native mobile app that delivers personalized political digests to users, starting with local bills and legislation.

## Core Concept
- Users complete an onboarding survey to capture their background, interests, and political context (location, priorities, etc.)
- Based on survey results, the app surfaces only relevant bills, legislation, and political news
- Content is filtered and ranked to match each user's profile

## Tech Stack
- **Frontend**: React Native (Expo)
- **Backend/DB**: Supabase (auth, database, real-time)
- **Language**: TypeScript

## Key Features (Planned)
1. **Onboarding Survey** — collects user background (location, political interests, demographics)
2. **Personalized Feed** — bills and news filtered to user's relevance profile
3. **Bill Detail View** — summary, status, and plain-language explanation of local bills
4. **Digest Notifications** — periodic summaries of relevant activity

## Project Structure
- `app/` — Expo Router screens and navigation
- `components/` — reusable UI components
- `lib/` — Supabase client and utility helpers
- `hooks/` — custom React hooks
- `types/` — shared TypeScript types

## Supabase
- Used for authentication, user profiles, bill data, and personalization data
- Environment variables stored in `.env.local` (never committed)
