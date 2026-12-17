import { useEffect, useMemo, useState } from 'react'
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated from 'react-native-reanimated'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { getSurveyQuestions } from '../lib/data/survey'
import { useScreenFade } from '../hooks/useScreenFade'
import { useColors } from '../context/ThemeContext'
import type { SurveyQuestion, SurveyAnswer } from '../types/database'

type QA = { label: string; answer: string }

function formatAnswer(answer: SurveyAnswer['answer']): string {
  const clean = (s: string) => s.replace(/_/g, ' ')
  if ('values' in answer) return answer.values.map(clean).join(', ')
  if ('text'   in answer) return answer.text
  if ('value'  in answer) return clean(answer.value)
  return '—'
}

async function fetchUserAnswers(userId: string): Promise<SurveyAnswer[]> {
  const { data: response } = await supabase
    .from('survey_responses')
    .select('id')
    .eq('user_id', userId)
    .eq('is_current', true)
    .maybeSingle()

  if (!response) return []

  const { data: answers } = await supabase
    .from('survey_answers')
    .select('*')
    .eq('survey_response_id', response.id)

  return answers ?? []
}

export default function ProfileScreen() {
  const Colors = useColors()
  const { profile, session } = useAuth()
  const router = useRouter()
  const [qaPairs, setQaPairs] = useState<QA[]>([])
  const [loading, setLoading] = useState(true)
  const fadeStyle = useScreenFade()

  useEffect(() => {
    if (!session?.user.id) return

    Promise.all([
      fetchUserAnswers(session.user.id),
      getSurveyQuestions(),
    ]).then(([answers, questions]) => {
      const questionMap = new Map<string, SurveyQuestion>(
        questions.map((q) => [q.id, q])
      )
      const pairs: QA[] = answers
        .map((a) => {
          const q = questionMap.get(a.question_id)
          if (!q) return null
          return { label: q.label, answer: formatAnswer(a.answer) }
        })
        .filter((x): x is QA => x !== null)

      const positionMap = new Map<string, number>(
        questions.map((q) => [q.id, q.position])
      )
      answers.sort((a, b) => (positionMap.get(a.question_id) ?? 0) - (positionMap.get(b.question_id) ?? 0))

      setQaPairs(pairs)
    }).catch(console.error).finally(() => setLoading(false))
  }, [session?.user.id])

  const location = profile?.city && profile?.state_code
    ? `${profile.city}, ${profile.state_code}`
    : profile?.state_code ?? null

  const styles = useMemo(() => StyleSheet.create({
    safe: { flex: 1, backgroundColor: Colors.bg },
    flex: { flex: 1 },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 14,
      backgroundColor: Colors.cardDeep,
      borderBottomWidth: 0.5,
      borderBottomColor: Colors.border,
    },
    backBtn: { width: 36, alignItems: 'flex-start' },
    headerTitle: {
      fontSize: 16,
      fontFamily: 'Inter_700Bold',
      color: Colors.textPrimary,
    },

    scroll: {
      padding: 20,
      paddingBottom: 60,
      gap: 16,
    },

    identityCard: {
      backgroundColor: Colors.card,
      borderRadius: 16,
      padding: 20,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      borderWidth: 0.5,
      borderColor: Colors.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.25,
      shadowRadius: 6,
      elevation: 4,
    },
    avatar: {
      width: 50,
      height: 50,
      borderRadius: 25,
      backgroundColor: Colors.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      fontSize: 20,
      fontFamily: 'Inter_800ExtraBold',
      color: Colors.textInverse,
    },
    identityText: { flex: 1 },
    displayName: {
      fontSize: 17,
      fontFamily: 'Inter_700Bold',
      color: Colors.textPrimary,
    },
    locationText: {
      fontSize: 13,
      color: Colors.textMuted,
      marginTop: 2,
      fontFamily: 'Inter_400Regular',
    },

    sectionLabel: {
      fontSize: 10,
      fontFamily: 'Inter_800ExtraBold',
      color: Colors.accent,
      letterSpacing: 2,
      marginTop: 4,
    },

    center: { paddingVertical: 24, alignItems: 'center' },
    loadingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.textMuted },
    emptyText: {
      fontSize: 14,
      color: Colors.textMuted,
      fontFamily: 'Inter_400Regular',
      textAlign: 'center',
      paddingVertical: 16,
    },

    answersList: {
      backgroundColor: Colors.card,
      borderRadius: 16,
      overflow: 'hidden',
      borderWidth: 0.5,
      borderColor: Colors.border,
    },
    answerRow: {
      paddingHorizontal: 18,
      paddingVertical: 14,
      gap: 4,
    },
    answerDivider: {
      borderBottomWidth: 0.5,
      borderBottomColor: Colors.borderLight,
    },
    questionLabel: {
      fontSize: 11,
      fontFamily: 'Inter_700Bold',
      color: Colors.textMuted,
      letterSpacing: 0.2,
    },
    answerText: {
      fontSize: 15,
      color: Colors.textPrimary,
      fontFamily: 'Inter_400Regular',
      lineHeight: 21,
    },

    retakeBtn: {
      borderRadius: 12,
      paddingVertical: 14,
      alignItems: 'center',
      marginTop: 8,
      borderWidth: 0.5,
      borderColor: Colors.border,
      backgroundColor: Colors.card,
    },
    retakeBtnText: {
      fontSize: 15,
      fontFamily: 'Inter_700Bold',
      color: Colors.textSecondary,
    },
  }), [Colors])

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back-outline" size={18} color={Colors.textSecondary} />
        </Pressable>
        <Text style={styles.headerTitle}>My Profile</Text>
        <View style={styles.backBtn} />
      </View>

      <Animated.View style={[styles.flex, fadeStyle]}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {/* Identity card */}
        <View style={styles.identityCard}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {profile?.display_name?.[0]?.toUpperCase() ?? '?'}
            </Text>
          </View>
          <View style={styles.identityText}>
            <Text style={styles.displayName}>{profile?.display_name ?? 'Anonymous'}</Text>
            {location ? <Text style={styles.locationText}>{location}</Text> : null}
          </View>
        </View>

        {/* Survey answers */}
        <Text style={styles.sectionLabel}>YOUR SURVEY ANSWERS</Text>

        {loading ? (
          <View style={styles.center}>
            <View style={styles.loadingDot} />
          </View>
        ) : qaPairs.length === 0 ? (
          <Text style={styles.emptyText}>No survey answers on file.</Text>
        ) : (
          <View style={styles.answersList}>
            {qaPairs.map((qa, i) => (
              <View key={i} style={[styles.answerRow, i < qaPairs.length - 1 && styles.answerDivider]}>
                <Text style={styles.questionLabel}>{qa.label}</Text>
                <Text style={styles.answerText}>{qa.answer}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Retake button */}
        <Pressable
          style={({ pressed }) => [styles.retakeBtn, pressed && { opacity: 0.6 }]}
          onPress={() => router.push('/(onboarding)/survey')}
        >
          <Text style={styles.retakeBtnText}>Retake Survey</Text>
        </Pressable>
      </ScrollView>
      </Animated.View>
    </SafeAreaView>
  )
}
