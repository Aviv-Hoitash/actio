-- Add pre-computed spotlight fields to profiles
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS spotlight_item_id UUID REFERENCES agenda_items(id),
  ADD COLUMN IF NOT EXISTS spotlight_reason  TEXT,
  ADD COLUMN IF NOT EXISTS spotlight_scored_at TIMESTAMPTZ;
