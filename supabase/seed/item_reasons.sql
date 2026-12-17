-- Table: item_reasons
-- Stores pre-generated reason + drafted email pairs for each agenda item.
-- 3 positive + 3 negative rows per item (position 1-3).
-- Used to give users instant email drafts; custom reasons are generated on demand.

CREATE TABLE IF NOT EXISTS item_reasons (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agenda_item_id  UUID NOT NULL REFERENCES agenda_items(id) ON DELETE CASCADE,
    sentiment       TEXT NOT NULL CHECK (sentiment IN ('positive', 'negative')),
    position        INTEGER NOT NULL CHECK (position BETWEEN 1 AND 3),
    reason          TEXT NOT NULL,
    email           TEXT NOT NULL,
    generated_at    TIMESTAMPTZ,
    UNIQUE (agenda_item_id, sentiment, position)
);

ALTER TABLE item_reasons ENABLE ROW LEVEL SECURITY;

CREATE POLICY "authenticated users can read item_reasons"
    ON item_reasons FOR SELECT
    TO authenticated
    USING (true);
