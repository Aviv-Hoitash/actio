import { useEffect } from 'react'
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated'
import { useRouter } from 'expo-router'
import { useSurvey } from '../../hooks/useSurvey'
import { useAuth } from '../../hooks/useAuth'
import { markOnboardingComplete } from '../../lib/data/profiles'
import { QuestionRenderer } from '../../components/survey/QuestionRenderer'
import { LightColors as Colors } from '../../constants/theme'

export default function SurveyScreen() {
  const router = useRouter()
  const { session, reloadProfile } = useAuth()
  const {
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
    isLastQuestion,
    isCurrentRequired,
  } = useSurvey()

  const currentQuestion = questions[currentIndex]
  const progress = questions.length > 0 ? (currentIndex + 1) / questions.length : 0
  const currentAnswer = currentQuestion ? answers[currentQuestion.id] : undefined
  const hasAnswer =
    currentAnswer !== undefined &&
    currentAnswer !== '' &&
    !(Array.isArray(currentAnswer) && currentAnswer.length === 0)
  const canAdvance = hasAnswer || !isCurrentRequired

  const progressWidth = useSharedValue(0)
  const barStyle = useAnimatedStyle(() => ({ width: `${progressWidth.value * 100}%` as any }))

  useEffect(() => {
    progressWidth.value = withTiming(progress, { duration: 300 })
  }, [progress])

  async function handleFinish() {
    if (!session?.user?.id) return
    try {
      await submit(session.user.id)
      await markOnboardingComplete(session.user.id)
      await reloadProfile()
      router.replace('/(tabs)/')
    } catch {
      // error shown via useSurvey error state
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <View style={styles.loadingDot} />
      </View>
    )
  }

  if (!currentQuestion) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>No survey available right now.</Text>
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.progressContainer}>
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, barStyle]} />
        </View>
        <Text style={styles.progressLabel}>
          {currentIndex + 1} of {questions.length}
        </Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        {currentQuestion.config?.section_title && (
          <Text style={styles.sectionTitle}>{currentQuestion.config.section_title}</Text>
        )}

        <View style={styles.questionRow}>
          <Text style={styles.questionText}>{currentQuestion.label}</Text>
          {!isCurrentRequired && (
            <Text style={styles.optionalLabel}>Optional</Text>
          )}
        </View>

        {currentQuestion.question_type === 'multi_select' && (
          <Text style={styles.hint}>
            {currentQuestion.config?.max_selections
              ? `Pick up to ${currentQuestion.config.max_selections}`
              : 'Select all that apply'}
          </Text>
        )}

        <QuestionRenderer
          question={currentQuestion}
          answer={currentAnswer}
          onChange={setAnswer}
        />

        {error && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
      </ScrollView>

      <View style={styles.nav}>
        {currentIndex > 0 && (
          <Pressable style={styles.backButton} onPress={goBack}>
            <Text style={styles.backText}>Back</Text>
          </Pressable>
        )}
        <Pressable
          style={[
            styles.nextButton,
            !canAdvance && styles.nextButtonDisabled,
            currentIndex === 0 && styles.nextButtonFull,
          ]}
          onPress={isLastQuestion ? handleFinish : goNext}
          disabled={!canAdvance || submitting}
        >
          <Text style={styles.nextText}>
            {submitting ? 'Saving…' : isLastQuestion ? 'Finish' : 'Continue'}
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: Colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.bg },
  loadingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.purple },

  progressContainer: {
    paddingHorizontal: 24,
    paddingTop: 16,
    paddingBottom: 8,
    gap: 6,
  },
  progressTrack: {
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.border,
  },
  progressFill: {
    height: 3,
    borderRadius: 2,
    backgroundColor: Colors.purple,
  },
  progressLabel: {
    fontSize: 12,
    color: Colors.textMuted,
    textAlign: 'right',
    fontFamily: 'Inter_400Regular',
  },

  scroll: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 16,
    gap: 20,
  },

  sectionTitle: {
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
    color: Colors.purple,
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    marginBottom: -8,
  },
  questionRow: { gap: 4 },
  questionText: {
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
    color: Colors.textPrimary,
    lineHeight: 30,
  },
  optionalLabel: {
    fontSize: 12,
    color: Colors.textMuted,
    fontFamily: 'Inter_400Regular',
  },
  hint: {
    fontSize: 13,
    color: Colors.textMuted,
    marginTop: -12,
    fontFamily: 'Inter_400Regular',
  },

  errorBox: {
    backgroundColor: Colors.opposeBg,
    borderRadius: 10,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.oppose,
    marginTop: 8,
  },
  errorText: { color: Colors.opposeText, fontSize: 14, fontFamily: 'Inter_400Regular' },

  nav: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderTopWidth: 0.5,
    borderTopColor: Colors.border,
    backgroundColor: Colors.bg,
  },
  backButton: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    backgroundColor: Colors.card,
    borderWidth: 0.5,
    borderColor: Colors.border,
  },
  backText: {
    color: Colors.textSecondary,
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
  },
  nextButton: {
    flex: 2,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    backgroundColor: Colors.purple,
  },
  nextButtonFull: { flex: 1 },
  nextButtonDisabled: { opacity: 0.35 },
  nextText: { color: '#fff', fontSize: 16, fontFamily: 'Inter_700Bold' },
})
