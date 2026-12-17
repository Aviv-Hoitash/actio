-- Run this in the Supabase SQL editor (or add it to your migrations).
-- Each user has one survey_response. Re-submitting upserts their answers in place.

CREATE OR REPLACE FUNCTION submit_survey_response(
  p_user_id             UUID,
  p_survey_definition_id UUID,
  p_answers             JSONB,   -- [{question_id: uuid, question_key: text, answer: {value/values/text: ...}}]
  p_stable_fields       JSONB    -- {state_code: "CA", city: "LA", ...} — only non-null fields sent
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_response_id UUID;
BEGIN
  -- 1. Get or create a single survey_response for this user
  SELECT id INTO v_response_id
  FROM survey_responses
  WHERE user_id = p_user_id
  LIMIT 1;

  IF v_response_id IS NULL THEN
    INSERT INTO survey_responses (user_id, survey_definition_id, is_current)
    VALUES (p_user_id, p_survey_definition_id, true)
    RETURNING id INTO v_response_id;
  END IF;

  -- 2. Upsert answers — update in place if the question was already answered
  INSERT INTO survey_answers (survey_response_id, question_id, question_key, answer)
  SELECT
    v_response_id,
    (ans->>'question_id')::uuid,
    ans->>'question_key',
    ans->'answer'
  FROM jsonb_array_elements(p_answers) AS ans
  ON CONFLICT (survey_response_id, question_id)
  DO UPDATE SET
    answer      = EXCLUDED.answer,
    question_key = EXCLUDED.question_key;

  -- 3. Upsert profile: stable fields + mark onboarding complete.
  -- INSERT handles the edge case where profile creation failed during registration.
  INSERT INTO profiles (id, onboarding_completed, last_survey_submitted_at, survey_version,
                        state_code, city, district_code, display_name)
  VALUES (
    p_user_id, true, now(), p_survey_definition_id::text,
    p_stable_fields->>'state_code',
    p_stable_fields->>'city',
    p_stable_fields->>'district_code',
    p_stable_fields->>'display_name'
  )
  ON CONFLICT (id) DO UPDATE SET
    onboarding_completed     = true,
    last_survey_submitted_at = now(),
    survey_version           = p_survey_definition_id::text,
    state_code               = COALESCE(EXCLUDED.state_code,    profiles.state_code),
    city                     = COALESCE(EXCLUDED.city,           profiles.city),
    district_code            = COALESCE(EXCLUDED.district_code,  profiles.district_code),
    display_name             = COALESCE(EXCLUDED.display_name,   profiles.display_name);
END;
$$;
