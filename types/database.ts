export type Profile = {
  id: string // references auth.users.id
  display_name: string | null
  state_code: string | null
  district_code: string | null
  city: string | null
  onboarding_completed: boolean
  survey_version: string | null
  last_survey_submitted_at: string | null
  spotlight_item_id: string | null
  spotlight_reason: string | null
  spotlight_scored_at: string | null
  created_at: string
  updated_at: string
}

export type SurveyDefinition = {
  id: string // UUID
  name: string
  version: string // text in DB
  status: string
  title: string | null
  created_at: string
}

export type QuestionType = 'single_select' | 'multi_select' | 'text' | 'number' | 'boolean'

export type SurveyQuestion = {
  id: string // UUID
  survey_definition_id: string // UUID
  question_key: string
  label: string
  question_type: QuestionType
  position: number
  is_required: boolean
  config: {
    options?: string[]
    option_labels?: Record<string, string>
    maps_to_profile_field?: keyof Pick<Profile, 'state_code' | 'district_code' | 'city' | 'display_name'>
    section_title?: string
    max_selections?: number
  }
  created_at: string
}

export type SurveyResponse = {
  id: string
  user_id: string
  survey_definition_id: string // UUID
  is_current: boolean
  created_at: string
}

export type SurveyAnswer = {
  id: string
  survey_response_id: string
  question_id: string // UUID
  question_key: string
  answer: SingleAnswerPayload | MultiAnswerPayload | TextAnswerPayload
  created_at: string
}

export type SingleAnswerPayload = { value: string }
export type MultiAnswerPayload = { values: string[] }
export type TextAnswerPayload = { text: string }

export type ItemReason = {
  sentiment: 'positive' | 'negative'
  position: number
  reason: string
  email: string
}

export type AgendaItem = {
  id: string // UUID
  city: string
  meeting_date: string
  calendar: string | null
  item_number: number | null
  title: string
  recommendation: string | null
  financial_implications: string | null
  agenda_url: string | null
  scraped_at: string
  summary: string | null
  summarized_at: string | null
  short_title: string | null
  bullets: string[] | null
  importance_score: number | null
  categories: string[] | null
}
