-- Migration: wipe v2 data and activate v3
-- Run survey_v3.sql first to create the v3 definition and questions.
-- Safe to run in dev — removes all v2 responses, answers, questions, and the definition.

DO $$
DECLARE
  v2_id UUID;
BEGIN
  SELECT id INTO v2_id FROM survey_definitions WHERE version = '2';
  IF v2_id IS NULL THEN RETURN; END IF;

  DELETE FROM survey_answers
  WHERE survey_response_id IN (
    SELECT id FROM survey_responses WHERE survey_definition_id = v2_id
  );

  DELETE FROM survey_responses WHERE survey_definition_id = v2_id;
  DELETE FROM survey_questions WHERE survey_definition_id = v2_id;
  DELETE FROM survey_definitions WHERE id = v2_id;
END;
$$;

-- Activate v3
UPDATE survey_definitions SET status = 'active' WHERE version = '3';
