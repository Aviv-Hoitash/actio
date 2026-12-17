import { useCallback, useEffect, useState } from 'react'
import { getSurveyQuestions, submitSurveyResponse } from '../lib/data/survey'
import type { SurveyQuestion } from '../types/database'
import type { AnswerMap } from '../types/survey'

type SurveyState = {
  questions: SurveyQuestion[]
  answers: AnswerMap
  currentIndex: number
  loading: boolean
  submitting: boolean
  error: string | null
  setAnswer: (questionId: string, value: string | string[]) => void
  goNext: () => void
  goBack: () => void
  submit: (userId: string) => Promise<void>
  isLastQuestion: boolean
  isCurrentRequired: boolean
}

export function useSurvey(): SurveyState {
  const [questions, setQuestions] = useState<SurveyQuestion[]>([])
  const [answers, setAnswers] = useState<AnswerMap>({})
  const [currentIndex, setCurrentIndex] = useState(0)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    async function load() {
      try {
        const qs = await getSurveyQuestions()
        setQuestions(qs)
      } catch (e) {
        setError('Failed to load survey. Please try again.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [])

  const setAnswer = useCallback((questionId: string, value: string | string[]) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }))
  }, [])

  const goNext = useCallback(() => {
    setCurrentIndex((i) => Math.min(i + 1, questions.length - 1))
  }, [questions.length])

  const goBack = useCallback(() => {
    setCurrentIndex((i) => Math.max(i - 1, 0))
  }, [])

  const submit = useCallback(async (userId: string) => {
    setSubmitting(true)
    setError(null)
    try {
      await submitSurveyResponse(userId, questions, answers)
    } catch (e) {
      setError('Failed to submit. Please try again.')
      throw e
    } finally {
      setSubmitting(false)
    }
  }, [questions, answers])

  return {
    questions,
    answers,
    currentIndex,
    loading,
    submitting,
    error,
    setAnswer,
    goNext,
    goBack,
    submit,
    isLastQuestion: currentIndex === questions.length - 1,
    isCurrentRequired: questions[currentIndex]?.is_required ?? true,
  }
}
