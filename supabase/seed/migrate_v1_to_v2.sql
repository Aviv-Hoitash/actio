-- Migration: wipe v1 data and activate v2
-- Safe to run in dev — removes all v1 responses, answers, questions, and the definition.

DO $$
DECLARE
  v1_id UUID;
BEGIN
  SELECT id INTO v1_id FROM survey_definitions WHERE version = '1';
  IF v1_id IS NULL THEN RETURN; END IF;

  -- Answers reference survey_responses; delete responses first (cascades to answers if FK is CASCADE, otherwise delete answers explicitly)
  DELETE FROM survey_answers
  WHERE survey_response_id IN (
    SELECT id FROM survey_responses WHERE survey_definition_id = v1_id
  );

  DELETE FROM survey_responses WHERE survey_definition_id = v1_id;

  DELETE FROM survey_questions WHERE survey_definition_id = v1_id;

  DELETE FROM survey_definitions WHERE id = v1_id;
END;
$$;

-- Activate v2
UPDATE survey_definitions SET status = 'active' WHERE version = '2';
