-- Survey v2 seed — run in Supabase SQL editor
-- Replaces v1 with the full 6-section onboarding survey (18 questions)

INSERT INTO survey_definitions (name, version, title)
VALUES ('Getting to know you', '2', 'Getting to know you');

WITH def AS (
  SELECT id FROM survey_definitions WHERE version = '2'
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

  -- Section 1: Where You Live
  (
    'zip_code',
    'What is your ZIP code?',
    'text',
    '1',
    'true',
    '{"section_title":"Where You Live"}'
  ),
  (
    'time_in_area',
    'How long have you lived in your current area?',
    'single_select',
    '2',
    'false',
    '{"section_title":"Where You Live","options":["Less than 1 year","1\u20133 years","4\u201310 years","10+ years"]}'
  ),

  -- Section 2: Your Life Context
  (
    'age_range',
    'What is your age range?',
    'single_select',
    '3',
    'true',
    '{"section_title":"Your Life Context","options":["18\u201324","25\u201334","35\u201344","45\u201354","55\u201364","65+"]}'
  ),
  (
    'life_stage',
    'What is your current life stage?',
    'single_select',
    '4',
    'false',
    '{"section_title":"Your Life Context","options":["Student","Working full-time","Working part-time","Self-employed","Unemployed","Retired","Caregiver","Other"]}'
  ),
  (
    'occupation',
    'What is your current occupation?',
    'text',
    '5',
    'false',
    '{"section_title":"Your Life Context"}'
  ),
  (
    'housing_situation',
    'What is your housing situation?',
    'single_select',
    '6',
    'false',
    '{"section_title":"Your Life Context","options":["Rent","Own","Student housing","Live with family","Other"]}'
  ),
  (
    'has_dependents',
    'Do you have children or dependents?',
    'single_select',
    '7',
    'false',
    '{"section_title":"Your Life Context","options":["Yes","No","Prefer not to say"]}'
  ),
  (
    'education',
    'What is your highest level of education?',
    'single_select',
    '8',
    'false',
    '{"section_title":"Your Life Context","options":["High school or less","Some college","Bachelor\u2019s degree","Graduate degree","Prefer not to say"]}'
  ),

  -- Section 3: Financial & Stability Signals
  (
    'income_range',
    'What is your household income range?',
    'single_select',
    '9',
    'false',
    '{"section_title":"Financial & Stability","options":["Under $25k","$25k\u2013$49k","$50k\u2013$74k","$75k\u2013$99k","$100k\u2013$149k","$150k+","Prefer not to say"]}'
  ),
  (
    'financial_situation',
    'Which best describes your financial situation right now?',
    'single_select',
    '10',
    'false',
    '{"section_title":"Financial & Stability","options":["Very strained","Somewhat strained","Stable","Comfortable","Prefer not to say"]}'
  ),

  -- Section 4: Identity & Background
  (
    'gender',
    'What is your gender?',
    'single_select',
    '11',
    'false',
    '{"section_title":"Identity & Background","options":["Woman","Man","Nonbinary","Self-describe","Prefer not to say"]}'
  ),
  (
    'race_ethnicity',
    'What is your race or ethnicity?',
    'multi_select',
    '12',
    'false',
    '{"section_title":"Identity & Background","options":["Asian or Pacific Islander","Black or African American","Hispanic or Latino","Middle Eastern or North African","Native American or Alaska Native","White","Multiracial","Other","Prefer not to say"]}'
  ),
  (
    'religion',
    'What is your religion or faith tradition?',
    'single_select',
    '13',
    'false',
    '{"section_title":"Identity & Background","options":["Christian","Jewish","Muslim","Hindu","Buddhist","Secular / non-religious","Other","Prefer not to say"]}'
  ),

  -- Section 5: What Affects You
  (
    'recent_impacts',
    'Which of these have impacted you or your household recently?',
    'multi_select',
    '14',
    'false',
    '{"section_title":"What Affects You","options":["Housing costs","Medical bills / healthcare access","Student debt","Job or income instability","Crime or safety concerns","Immigration-related issues","Access to childcare or caregiving","Climate-related events (fires, floods, etc.)","Discrimination","None of these"]}'
  ),
  (
    'communities',
    'Which communities or perspectives do you most want represented in local decisions?',
    'multi_select',
    '15',
    'false',
    '{"section_title":"What Affects You","max_selections":2,"options":["Students","Working families","Renters","Homeowners","Small business owners","Immigrants","Parents","Retirees","Veterans","Religious communities","Environmental advocates","Labor/union workers","Other"]}'
  ),

  -- Section 6: Engagement Preferences
  (
    'politics_follow',
    'How closely do you currently follow local or national politics?',
    'single_select',
    '16',
    'false',
    '{"section_title":"Engagement Preferences","options":["Very closely","Somewhat closely","Occasionally","Rarely"]}'
  ),
  (
    'daily_time',
    'How much time would you realistically spend on this app per day?',
    'single_select',
    '17',
    'false',
    '{"section_title":"Engagement Preferences","options":["Less than 2 minutes","2\u20135 minutes","5\u201310 minutes","10+ minutes"]}'
  ),
  (
    'update_preference',
    'How would you prefer to receive updates?',
    'single_select',
    '18',
    'false',
    '{"section_title":"Engagement Preferences","options":["Short summaries only","Bullet points + key takeaways","Deeper breakdowns when relevant","Mix of all three"]}'
  )

) AS q(question_key, label, question_type, position, is_required, config);
