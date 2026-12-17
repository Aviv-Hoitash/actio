-- Table: item_emails
-- Stores LLM-drafted support and opposition emails for each agenda item.
-- One row per agenda item. Re-running draft_emails.py upserts in place.

CREATE TABLE IF NOT EXISTS item_emails (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agenda_item_id   UUID NOT NULL REFERENCES agenda_items(id) ON DELETE CASCADE,
    positive_email   TEXT,
    negative_email   TEXT,
    generated_at     TIMESTAMPTZ,
    UNIQUE (agenda_item_id)
);

-- Allow authenticated users to read emails
ALTER TABLE item_emails ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated users can read item_emails"
    ON item_emails FOR SELECT
    TO authenticated
    USING (true);
