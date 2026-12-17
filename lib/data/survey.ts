import { supabase } from '../supabase'
import type { SurveyQuestion } from '../../types/database'
import type { AnswerMap, RpcAnswerItem, StableProfileFields } from '../../types/survey'

export async function getSurveyQuestions(): Promise<SurveyQuestion[]> {
  // Step 1: find the active survey definition
  const { data: def, error: defError } = await supabase
    .from('survey_definitions')
    .select('id')
    .eq('status', 'active')
    .maybeSingle()

  if (defError) throw defError
  if (!def) return []

  // Step 2: fetch its questions
  const { data, error } = await supabase
    .from('survey_questions')
    .select('*')
    .eq('survey_definition_id', def.id)
    .order('position', { ascending: true })

  if (error) throw error
  return data ?? []
}

export async function submitSurveyResponse(
  userId: string,
  questions: SurveyQuestion[],
  answers: AnswerMap
): Promise<void> {
  const surveyDefinitionId = questions[0]?.survey_definition_id
  if (!surveyDefinitionId) throw new Error('No questions provided')

  const rpcAnswers: RpcAnswerItem[] = questions
    .filter((q) => answers[q.id] !== undefined)
    .map((q) => {
      const raw = answers[q.id]
      if (q.question_type === 'multi_select') {
        return { question_id: q.id, question_key: q.question_key, answer: { values: raw as string[] } }
      }
      if (q.question_type === 'text') {
        return { question_id: q.id, question_key: q.question_key, answer: { text: raw as string } }
      }
      return { question_id: q.id, question_key: q.question_key, answer: { value: raw as string } }
    })

  const stableFields: StableProfileFields = {}
  for (const q of questions) {
    if (q.config?.maps_to_profile_field && answers[q.id] !== undefined) {
      const val = answers[q.id]
      if (typeof val === 'string') {
        stableFields[q.config.maps_to_profile_field] = val
      }
    }
  }

  const { error } = await supabase.rpc('submit_survey_response', {
    p_user_id: userId,
    p_survey_definition_id: surveyDefinitionId,
    p_answers: rpcAnswers,
    p_stable_fields: stableFields,
  })

  if (error) {
    console.error('RPC submit_survey_response error:', JSON.stringify(error))
    throw error
  }
}
