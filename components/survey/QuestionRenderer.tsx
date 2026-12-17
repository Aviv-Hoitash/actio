import type { SurveyQuestion } from '../../types/database'
import type { AnswerValue } from '../../types/survey'
import { SingleChoiceQuestion } from './SingleChoiceQuestion'
import { MultiChoiceQuestion } from './MultiChoiceQuestion'
import { TextQuestion } from './TextQuestion'

type Props = {
  question: SurveyQuestion
  answer: AnswerValue | undefined
  onChange: (questionId: string, value: AnswerValue) => void
}

export function QuestionRenderer({ question, answer, onChange }: Props) {
  switch (question.question_type) {
    case 'single_select':
    case 'number':
    case 'boolean':
      return (
        <SingleChoiceQuestion
          options={question.config?.options ?? []}
          selected={answer as string | undefined}
          onSelect={(val) => onChange(question.id, val)}
          optionLabels={question.config?.option_labels}
        />
      )

    case 'multi_select': {
      const maxSelections = question.config?.max_selections
      return (
        <MultiChoiceQuestion
          options={question.config?.options ?? []}
          selected={(answer as string[] | undefined) ?? []}
          maxSelections={maxSelections}
          optionLabels={question.config?.option_labels}
          onToggle={(val) => {
            const current = (answer as string[] | undefined) ?? []
            const next = current.includes(val)
              ? current.filter((v) => v !== val)
              : [...current, val]
            onChange(question.id, next)
          }}
        />
      )
    }

    case 'text':
      return (
        <TextQuestion
          value={(answer as string | undefined) ?? ''}
          onChangeText={(text) => onChange(question.id, text)}
        />
      )
  }
}
