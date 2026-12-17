-- Survey v3 — aligned with the personalization algorithm
-- Run survey_v3.sql first, then migrate_v2_to_v3.sql to activate it.

INSERT INTO survey_definitions (name, version, title, status)
VALUES ('Getting to know you', '3', 'Getting to know you', 'draft');

WITH def AS (
  SELECT id FROM survey_definitions WHERE version = '3'
)
INSERT INTO survey_questions
  (survey_definition_id, question_key, label, question_type, position, is_required, config)
SELECT
  def.id,
  q.question_key,
  q.label,
  q.question_type,
  q.position::integer,
  q.is_required::boolean,
  q.config::jsonb
FROM def, (VALUES

  (
    'zip_code',
    'What is your ZIP code?',
    'text',
    '1',
    'true',
    '{"section_title":"Where You Live","maps_to_profile_field":"city"}'
  ),

  (
    'top_issues',
    'What are your top local priorities? (pick up to 3)',
    'multi_select',
    '2',
    'true',
    '{"section_title":"Your Priorities","max_selections":3,"options":["housing_development","public_safety","environment","transportation","city_spending","civil_rights","public_health","technology_privacy","arts_culture"],"option_labels":{"housing_development":"Housing Development & Affordability","public_safety":"Public Safety & Policing","environment":"Environmental Sustainability","transportation":"Transportation & Infrastructure","city_spending":"City Spending & Contracts","civil_rights":"Civil Rights & Immigration","public_health":"Public Health & Social Services","technology_privacy":"Technology & Data Privacy","arts_culture":"Local Arts & Culture"}}'
  ),

  (
    'neighborhood_change',
    'How do you feel about development in your neighborhood?',
    'single_select',
    '3',
    'false',
    '{"section_title":"Your Priorities","options":["prefer stability","open to some change","welcome significant change"]}'
  ),

  (
    'housing_situation',
    'What is your housing situation?',
    'single_select',
    '4',
    'false',
    '{"section_title":"About You","options":["rent","own","neither"],"option_labels":{"rent":"I rent","own":"I own my home","neither":"Neither / unsheltered"}}'
  ),

  (
    'has_school_children',
    'Do you have school-age children?',
    'single_select',
    '5',
    'false',
    '{"section_title":"About You","options":["yes","no"],"option_labels":{"yes":"Yes","no":"No"}}'
  ),

  (
    'govt_transparency',
    'How important is government transparency and accountability to you?',
    'single_select',
    '6',
    'false',
    '{"section_title":"What Matters to You","options":["not important","somewhat important","very important"]}'
  ),

  (
    'city_budget_interest',
    'How much do you care about city spending decisions?',
    'single_select',
    '7',
    'false',
    '{"section_title":"What Matters to You","options":["don''t care","somewhat","care a lot"]}'
  ),

  (
    'surveillance_concern',
    'How concerned are you about surveillance technology and data privacy?',
    'single_select',
    '8',
    'false',
    '{"section_title":"What Matters to You","options":["not concerned","somewhat concerned","very concerned"]}'
  ),

  (
    'immigration_importance',
    'How important are immigration-related local policies to you?',
    'single_select',
    '9',
    'false',
    '{"section_title":"What Matters to You","options":["not important","somewhat important","very important"]}'
  )

) AS q(question_key, label, question_type, position, is_required, config);
