import { useEffect, useMemo, useState } from 'react'
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { supabase } from '../../lib/supabase'
import { useColors } from '../../context/ThemeContext'
import type { AgendaItem } from '../../types/database'

function formatDate(dateStr: string) {
  const [year, month, day] = dateStr.split('-')
  return new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric',
  })
}

export default function ItemDetailScreen() {
  const Colors = useColors()
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const [item, setItem] = useState<AgendaItem | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase
      .from('agenda_items')
      .select('*')
      .eq('id', id)
      .single()
      .then(({ data, error }) => {
        if (!error && data) setItem(data as AgendaItem)
        setLoading(false)
      })
  }, [id])

  const styles = useMemo(() => StyleSheet.create({
    safe:   { flex: 1, backgroundColor: Colors.bg },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    loadingDot: {
      width: 8, height: 8, borderRadius: 4,
      backgroundColor: Colors.textMuted,
    },

    strip: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      backgroundColor: Colors.cardDeep,
      borderBottomWidth: 0.5,
      borderBottomColor: Colors.border,
    },
    backBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
      paddingRight: 8,
    },
    backText: {
      fontSize: 14,
      fontFamily: 'Inter_700Bold',
      color: Colors.textSecondary,
    },
    stripDate: {
      fontSize: 11,
      color: Colors.textMuted,
      fontFamily: 'Inter_400Regular',
    },

    scrollContainer: { flex: 1 },
    scroll: {
      padding: 20,
      paddingBottom: 80,
      gap: 18,
    },

    actionBar: {
      flexDirection: 'row',
      borderRadius: 12,
      overflow: 'hidden',
      borderWidth: 0.5,
      borderColor: Colors.border,
    },
    actionBtn: {
      flex: 1,
      paddingVertical: 15,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
    },
    supportBtn: { backgroundColor: Colors.cardDeep },
    opposeBtn:  { backgroundColor: Colors.cardDeep },
    actionDivider: { width: 0.5, backgroundColor: Colors.border },
    supportText: {
      fontSize: 14,
      fontFamily: 'Inter_700Bold',
      color: Colors.textSecondary,
      lineHeight: 20,
      includeFontPadding: false,
    },
    opposeText: {
      fontSize: 14,
      fontFamily: 'Inter_700Bold',
      color: Colors.textSecondary,
      lineHeight: 20,
      includeFontPadding: false,
    },

    shortTitle: {
      fontSize: 24,
      fontFamily: 'Inter_800ExtraBold',
      color: Colors.textPrimary,
      lineHeight: 32,
      letterSpacing: -0.5,
    },

    bullets: { gap: 10 },
    bulletRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
    },
    dot: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      marginTop: 9,
      flexShrink: 0,
      backgroundColor: Colors.border,
    },
    bulletText: {
      flex: 1,
      fontSize: 15,
      color: Colors.textSecondary,
      lineHeight: 24,
      fontFamily: 'Inter_400Regular',
    },

    section: { gap: 6 },
    sectionLabel: {
      fontSize: 10,
      fontFamily: 'Inter_800ExtraBold',
      color: Colors.accent,
      letterSpacing: 2,
    },
    sectionBody: {
      fontSize: 14,
      color: Colors.textSecondary,
      lineHeight: 22,
      fontFamily: 'Inter_400Regular',
    },
    officialTitle: {
      fontStyle: 'italic',
      color: Colors.textMuted,
    },
  }), [Colors])

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <View style={styles.loadingDot} />
        </View>
      </SafeAreaView>
    )
  }

  if (!item) return null

  const bullets = item.bullets ?? []
  const showFinancial =
    !!item.financial_implications &&
    item.financial_implications !== 'None' &&
    item.financial_implications !== 'See report'

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header strip */}
      <View style={styles.strip}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back-outline" size={18} color={Colors.textSecondary} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.stripDate}>
          {item.meeting_date ? formatDate(item.meeting_date) : '—'}
        </Text>
      </View>

      <View style={styles.scrollContainer}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          {/* Vote buttons */}
          <View style={styles.actionBar}>
            <Pressable
              style={({ pressed }) => [styles.actionBtn, styles.supportBtn, pressed && { opacity: 0.7 }]}
              onPress={() => router.push(`/draft-email?item_id=${item.id}&sentiment=positive`)}
            >
              <Ionicons name="mail-outline" size={14} color={Colors.supportText} style={{ marginRight: 5 }} />
              <Text style={styles.supportText}>Support</Text>
            </Pressable>
            <View style={styles.actionDivider} />
            <Pressable
              style={({ pressed }) => [styles.actionBtn, styles.opposeBtn, pressed && { opacity: 0.7 }]}
              onPress={() => router.push(`/draft-email?item_id=${item.id}&sentiment=negative`)}
            >
              <Ionicons name="mail-outline" size={14} color={Colors.opposeText} style={{ marginRight: 5 }} />
              <Text style={styles.opposeText}>Oppose</Text>
            </Pressable>
          </View>

          {/* Short title */}
          <Text style={styles.shortTitle}>{item.short_title ?? item.title}</Text>

          {/* Bullets */}
          {bullets.length > 0 && (
            <View style={styles.bullets}>
              {bullets.map((bullet, i) => (
                <View key={i} style={styles.bulletRow}>
                  <View style={styles.dot} />
                  <Text style={styles.bulletText}>{bullet}</Text>
                </View>
              ))}
            </View>
          )}

          {item.summary ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>FULL SUMMARY</Text>
              <Text style={styles.sectionBody}>{item.summary}</Text>
            </View>
          ) : null}

          {item.recommendation ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>COUNCIL RECOMMENDATION</Text>
              <Text style={styles.sectionBody}>{item.recommendation}</Text>
            </View>
          ) : null}

          {showFinancial ? (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>FINANCIAL IMPACT</Text>
              <Text style={styles.sectionBody}>{item.financial_implications}</Text>
            </View>
          ) : null}

          <View style={styles.section}>
            <Text style={styles.sectionLabel}>OFFICIAL TITLE</Text>
            <Text style={[styles.sectionBody, styles.officialTitle]}>{item.title}</Text>
          </View>

        </ScrollView>
      </View>
    </SafeAreaView>
  )
}
