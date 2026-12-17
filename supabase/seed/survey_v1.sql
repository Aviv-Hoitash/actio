-- Survey v1 seed — run in Supabase SQL editor
-- Inserts 1 survey_definition and 5 survey_questions

INSERT INTO survey_definitions (name, version, title)
VALUES ('Getting to know you', '1', 'Getting to know you');

WITH def AS (
  SELECT id FROM survey_definitions WHERE version = '1'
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
    'What''s your ZIP code?',
    'text',
    '1',
    'true',
    '{}'
  ),
  (
    'age_range',
    'What''s your age range?',
    'single_select',
    '2',
    'true',
    '{"options":["Under 18","18\u201329","30\u201344","45\u201359","60+"]}'
  ),
  (
    'community_type',
    'How would you describe where you live?',
    'single_select',
    '3',
    'true',
    '{"options":["Urban (city)","Suburban","Small town","Rural"]}'
  ),
  (
    'top_issues',
    'Which issues matter most to you?',
    'multi_select',
    '4',
    'true',
    '{"options":["Economy / cost of living","Housing","Healthcare","Immigration","Education","Crime / public safety","Abortion / reproductive rights","Climate / environment","Taxes","Jobs","Gun policy","Foreign policy","Civil rights","Government corruption","Transportation"]}'
  ),
  (
    'political_help',
    'What kind of political information helps you most?',
    'multi_select',
    '5',
    'true',
    '{"options":["Understanding candidates","Understanding ballot measures","Comparing policies","How issues affect me personally","Finding what matches my values","Local election guidance"]}'
  )
) AS q(question_key, label, question_type, position, is_required, config);
