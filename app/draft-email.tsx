import { useEffect, useMemo, useState } from 'react'
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { supabase } from '../lib/supabase'
import { useAuth } from '../hooks/useAuth'
import { draftCustomEmail, getItemReasons } from '../lib/data/emails'
import { useColors } from '../context/ThemeContext'
import type { AgendaItem, ItemReason } from '../types/database'

type Sentiment = 'positive' | 'negative'

export default function DraftEmailScreen() {
  const Colors = useColors()
  const router = useRouter()
  const { profile } = useAuth()
  const { item_id, sentiment } = useLocalSearchParams<{ item_id: string; sentiment: Sentiment }>()

  const [item, setItem] = useState<AgendaItem | null>(null)
  const [reasons, setReasons] = useState<ItemReason[]>([])
  const [loadingReasons, setLoadingReasons] = useState(true)
  const [councilEmail, setCouncilEmail] = useState<string | null>(null)

  const [selectedReason, setSelectedReason] = useState<string | null>(null)
  const [emailBody, setEmailBody] = useState('')
  const [customMode, setCustomMode] = useState(false)
  const [customReason, setCustomReason] = useState('')
  const [generatingEmail, setGeneratingEmail] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isPositive = sentiment === 'positive'
  const displayName = profile?.display_name ?? ''
  const sendoff = `\n\nBest,\n${displayName}`

  useEffect(() => {
    supabase
      .from('agenda_items')
      .select('*')
      .eq('id', item_id)
      .single()
      .then(({ data }) => { if (data) setItem(data) })
  }, [item_id])

  useEffect(() => {
    setLoadingReasons(true)
    getItemReasons(item_id)
      .then((data) => setReasons(data[sentiment] ?? []))
      .catch(() => setError('Could not load reasons.'))
      .finally(() => setLoadingReasons(false))
  }, [item_id, sentiment])

  useEffect(() => {
    supabase
      .from('council_emails')
      .select('email')
      .eq('city', 'Berkeley')
      .single()
      .then(({ data }) => { if (data) setCouncilEmail(data.email) })
  }, [])

  function withSendoff(body: string) {
    return body.trimEnd() + sendoff
  }

  function handleSelectReason(reason: ItemReason) {
    setCustomMode(false)
    setCustomReason('')
    setError(null)
    setSelectedReason(reason.reason)
    setEmailBody(withSendoff(reason.email))
  }

  async function handleGenerateCustom() {
    if (!customReason.trim()) return
    setGeneratingEmail(true)
    setError(null)
    try {
      const email = await draftCustomEmail(item_id, sentiment, customReason.trim())
      setSelectedReason(customReason.trim())
      setEmailBody(withSendoff(email))
      setCustomMode(false)
    } catch {
      setError('Failed to generate email. Is the API server running?')
    } finally {
      setGeneratingEmail(false)
    }
  }

  function handleSend() {
    if (!councilEmail || !emailBody) return
    const subject = encodeURIComponent(
      `Re: ${item?.short_title ?? item?.title ?? 'City Council Agenda Item'}`
    )
    const body = encodeURIComponent(emailBody)
    Linking.openURL(`mailto:${councilEmail}?subject=${subject}&body=${body}`)
  }

  const styles = useMemo(() => StyleSheet.create({
    safe: { flex: 1, backgroundColor: Colors.bg },
    flex: { flex: 1 },
    scroll: { padding: 20, paddingBottom: 40, gap: 16 },

    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: Colors.cardDeep,
      borderBottomWidth: 0.5,
      borderBottomColor: Colors.border,
    },
    backBtn: { paddingRight: 8 },
    sentimentBadge: {
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 20,
      borderWidth: 0.5,
    },
    sentimentText: {
      fontSize: 12,
      fontFamily: 'Inter_700Bold',
    },

    itemTitle: {
      fontSize: 17,
      fontFamily: 'Inter_700Bold',
      color: Colors.textPrimary,
      lineHeight: 24,
    },
    titleSkeleton: {
      height: 48,
      backgroundColor: Colors.card,
      borderRadius: 8,
    },

    sectionLabel: {
      fontSize: 13,
      fontFamily: 'Inter_700Bold',
      color: Colors.textSecondary,
      letterSpacing: 0.2,
    },
    spinnerRow: { alignItems: 'center', paddingVertical: 12 },
    loadingDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.textMuted },

    chips: { gap: 8 },
    chip: {
      borderWidth: 0.5,
      borderColor: Colors.border,
      borderRadius: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: Colors.card,
      flexDirection: 'row',
      alignItems: 'center',
    },
    chipCustom: { borderStyle: 'dashed' },
    chipActiveSupport: { backgroundColor: Colors.supportBg, borderColor: Colors.support },
    chipActiveOppose:  { backgroundColor: Colors.opposeBg,  borderColor: Colors.oppose  },
    chipText:       { fontSize: 14, color: Colors.textSecondary, lineHeight: 20, fontFamily: 'Inter_400Regular' },
    chipTextActive: { color: Colors.textPrimary, fontFamily: 'Inter_700Bold' },

    customBox: { gap: 10 },
    customInput: {
      borderWidth: 0.5,
      borderColor: Colors.border,
      borderRadius: 12,
      padding: 14,
      fontSize: 14,
      color: Colors.textPrimary,
      backgroundColor: Colors.card,
      minHeight: 80,
      fontFamily: 'Inter_400Regular',
    },
    generateBtn: { borderRadius: 12, overflow: 'hidden' },
    gradientBtn: {
      padding: 14,
      alignItems: 'center',
      flexDirection: 'row',
      justifyContent: 'center',
    },
    generateBtnText: { color: '#fff', fontFamily: 'Inter_700Bold', fontSize: 15 },
    btnDisabled: { opacity: 0.45 },

    error: { fontSize: 13, color: Colors.opposeText, fontFamily: 'Inter_400Regular' },

    emailBox:   { gap: 8 },
    emailLabel: {
      fontSize: 11,
      fontFamily: 'Inter_700Bold',
      color: Colors.textMuted,
      letterSpacing: 0.3,
    },
    emailInput: {
      borderWidth: 0.5,
      borderColor: Colors.border,
      borderRadius: 12,
      padding: 16,
      fontSize: 14,
      color: Colors.textPrimary,
      backgroundColor: Colors.card,
      minHeight: 220,
      lineHeight: 22,
      fontFamily: 'Inter_400Regular',
    },

    sendBar: {
      padding: 16,
      paddingBottom: 24,
      backgroundColor: Colors.cardDeep,
      borderTopWidth: 0.5,
      borderTopColor: Colors.border,
    },
    sendBtn: { borderRadius: 14, overflow: 'hidden' },
    sendBtnText: { color: '#fff', fontFamily: 'Inter_800ExtraBold', fontSize: 16 },
  }), [Colors])

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>

        {/* Header */}
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
            <Ionicons name="chevron-back-outline" size={18} color={Colors.textSecondary} />
          </Pressable>
          <View style={[styles.sentimentBadge, { backgroundColor: isPositive ? Colors.supportBg : Colors.opposeBg, borderColor: isPositive ? Colors.support : Colors.oppose }]}>
            <Text style={[styles.sentimentText, { color: isPositive ? Colors.supportText : Colors.opposeText }]}>
              {isPositive ? 'Supporting' : 'Opposing'}
            </Text>
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {item ? (
            <Text style={styles.itemTitle} numberOfLines={3}>{item.title}</Text>
          ) : (
            <View style={styles.titleSkeleton} />
          )}

          <Text style={styles.sectionLabel}>Why do you {isPositive ? 'support' : 'oppose'} this?</Text>

          {loadingReasons ? (
            <View style={styles.spinnerRow}>
              <View style={styles.loadingDot} />
            </View>
          ) : (
            <View style={styles.chips}>
              {reasons.map((r, i) => {
                const active = selectedReason === r.reason && !customMode
                return (
                  <Pressable
                    key={r.position ?? i}
                    style={[
                      styles.chip,
                      active && (isPositive ? styles.chipActiveSupport : styles.chipActiveOppose),
                    ]}
                    onPress={() => handleSelectReason(r)}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {r.reason}
                    </Text>
                  </Pressable>
                )
              })}

              <Pressable
                style={[styles.chip, styles.chipCustom, customMode && { borderColor: isPositive ? Colors.support : Colors.oppose }]}
                onPress={() => {
                  setCustomMode(true)
                  setSelectedReason(null)
                  setEmailBody('')
                }}
              >
                <Ionicons name="pencil-outline" size={13} color={Colors.textMuted} style={{ marginRight: 6 }} />
                <Text style={[styles.chipText, customMode && { color: isPositive ? Colors.supportText : Colors.opposeText }]}>
                  Write my own reason
                </Text>
              </Pressable>
            </View>
          )}

          {customMode && (
            <View style={styles.customBox}>
              <TextInput
                style={styles.customInput}
                placeholder="e.g. This will make parking worse in my neighborhood"
                placeholderTextColor={Colors.textMuted}
                value={customReason}
                onChangeText={setCustomReason}
                multiline
                autoFocus
              />
              <Pressable
                style={[styles.generateBtn, (!customReason.trim() || generatingEmail) && styles.btnDisabled]}
                onPress={handleGenerateCustom}
                disabled={!customReason.trim() || generatingEmail}
              >
                <View style={[styles.gradientBtn, { backgroundColor: isPositive ? Colors.support : Colors.oppose }]}>
                  <Text style={styles.generateBtnText}>
                    {generatingEmail ? 'Generating…' : 'Generate email'}
                  </Text>
                </View>
              </Pressable>
            </View>
          )}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {emailBody ? (
            <View style={styles.emailBox}>
              <Text style={styles.emailLabel}>Your draft — edit freely</Text>
              <TextInput
                style={styles.emailInput}
                value={emailBody}
                onChangeText={setEmailBody}
                multiline
                textAlignVertical="top"
              />
            </View>
          ) : null}
        </ScrollView>

        {emailBody ? (
          <View style={styles.sendBar}>
            <Pressable
              style={[styles.sendBtn, !councilEmail && styles.btnDisabled]}
              onPress={handleSend}
              disabled={!councilEmail}
            >
              <View style={[styles.gradientBtn, { backgroundColor: isPositive ? Colors.support : Colors.oppose }]}>
                <Text style={styles.sendBtnText}>
                  {councilEmail ? 'Send to City Council' : 'Loading…'}
                </Text>
                {councilEmail && <Ionicons name="arrow-forward" size={15} color="#fff" style={{ marginLeft: 6 }} />}
              </View>
            </Pressable>
          </View>
        ) : null}

      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}
