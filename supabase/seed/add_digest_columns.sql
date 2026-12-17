ALTER TABLE agenda_items
  ADD COLUMN IF NOT EXISTS short_title text,
  ADD COLUMN IF NOT EXISTS bullets     jsonb;
