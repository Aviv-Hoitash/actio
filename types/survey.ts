import type { SurveyQuestion, SingleAnswerPayload, MultiAnswerPayload, TextAnswerPayload } from './database'

export type AnswerValue = string | string[]

export type AnswerMap = Record<string, AnswerValue> // keyed by question UUID

export type RpcAnswerItem = {
  question_id: string // UUID
  question_key: string
  answer: SingleAnswerPayload | MultiAnswerPayload | TextAnswerPayload
}

export type StableProfileFields = {
  state_code?: string
  city?: string
  district_code?: string
  display_name?: string
}

export type SurveyQuestionWithAnswer = SurveyQuestion & {
  currentAnswer: AnswerValue | undefined
}
