import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, withDelay, withRepeat, withSequence,
} from 'react-native-reanimated'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { useAuth } from '../../hooks/useAuth'
import { getSpotlightItem } from '../../lib/data/summaries'
import { useColors } from '../../context/ThemeContext'
import type { AgendaItem } from '../../types/database'

function formatVoteDate(dateStr: string) {
  const [year, month, day] = dateStr.split('-')
  return new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString('en-US', {
    month: 'long', day: 'numeric', year: 'numeric',
  })
}

function PulsingDots() {
  const Colors = useColors()
  const a = useSharedValue(0.3)
  const b = useSharedValue(0.3)
  const c = useSharedValue(0.3)

  useEffect(() => {
    const cfg = { duration: 420 }
    a.value = withRepeat(withSequence(withTiming(1, cfg), withTiming(0.3, cfg)), -1)
    setTimeout(() => { b.value = withRepeat(withSequence(withTiming(1, cfg), withTiming(0.3, cfg)), -1) }, 140)
    setTimeout(() => { c.value = withRepeat(withSequence(withTiming(1, cfg), withTiming(0.3, cfg)), -1) }, 280)
  }, [])

  const sa = useAnimatedStyle(() => ({ opacity: a.value }))
  const sb = useAnimatedStyle(() => ({ opacity: b.value }))
  const sc = useAnimatedStyle(() => ({ opacity: c.value }))
  const dotStyle = { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.textMuted }

  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
      <Animated.View style={[dotStyle, sa]} />
      <Animated.View style={[dotStyle, sb]} />
      <Animated.View style={[dotStyle, sc]} />
    </View>
  )
}

export default function SpotlightScreen() {
  const { profile } = useAuth()
  const router = useRouter()
  const Colors = useColors()
  const [item, setItem] = useState<AgendaItem | null>(null)
  const [loading, setLoading] = useState(false)

  const eyebrowOpacity  = useSharedValue(0)
  const markX           = useSharedValue(-12)
  const markOpacity     = useSharedValue(0)
  const headlineOpacity = useSharedValue(0)
  const headlineY       = useSharedValue(8)
  const bulletsOpacity  = useSharedValue(0)
  const ctaOpacity      = useSharedValue(0)

  useEffect(() => {
    if (!item) return
    eyebrowOpacity.value  = withDelay(0,   withTiming(1, { duration: 300 }))
    markOpacity.value     = withDelay(80,  withTiming(1, { duration: 250 }))
    markX.value           = withDelay(80,  withTiming(0, { duration: 300 }))
    headlineOpacity.value = withDelay(160, withTiming(1, { duration: 350 }))
    headlineY.value       = withDelay(160, withTiming(0, { duration: 350 }))
    bulletsOpacity.value  = withDelay(280, withTiming(1, { duration: 350 }))
    ctaOpacity.value      = withDelay(400, withTiming(1, { duration: 350 }))
  }, [item])

  useEffect(() => {
    if (!profile?.onboarding_completed || !profile?.spotlight_item_id) return
    setLoading(true)
    getSpotlightItem(profile.spotlight_item_id)
      .then(setItem)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [profile?.onboarding_completed, profile?.spotlight_item_id])

  const eyebrowStyle  = useAnimatedStyle(() => ({ opacity: eyebrowOpacity.value }))
  const markStyle     = useAnimatedStyle(() => ({ opacity: markOpacity.value, transform: [{ translateX: markX.value }] }))
  const headlineStyle = useAnimatedStyle(() => ({ opacity: headlineOpacity.value, transform: [{ translateY: headlineY.value }] }))
  const bulletsStyle  = useAnimatedStyle(() => ({ opacity: bulletsOpacity.value }))
  const ctaStyle      = useAnimatedStyle(() => ({ opacity: ctaOpacity.value }))

  const styles = useMemo(() => StyleSheet.create({
    bg:   { flex: 1, backgroundColor: Colors.bg },
    safe: { flex: 1 },
    scrollContainer: { flex: 1 },
    scroll: { paddingBottom: 80 },
    loadingState: { paddingTop: 120, alignItems: 'center' },
    emptyState:   { paddingHorizontal: 32, paddingTop: 80, alignItems: 'center' },
    emptyText: { fontSize: 15, color: Colors.textMuted, textAlign: 'center', lineHeight: 24, fontFamily: 'Inter_400Regular' },
    topGradient: { paddingTop: 6, paddingBottom: 4 },
    eyebrow: { flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 20, marginBottom: 12 },
    eyebrowSpotlight: { fontSize: 10, fontFamily: 'Inter_800ExtraBold', color: Colors.purple, letterSpacing: 2 },
    eyebrowSep:      { fontSize: 10, color: Colors.border, fontFamily: 'Inter_400Regular' },
    eyebrowLocation: { fontSize: 10, color: Colors.textMuted, letterSpacing: 1.5, fontFamily: 'Inter_700Bold' },
    accentMark: { width: 28, height: 2, backgroundColor: Colors.purple, marginHorizontal: 20, borderRadius: 1, marginBottom: 18 },
    headline: { fontSize: 26, fontFamily: 'Inter_800ExtraBold', color: Colors.textPrimary, lineHeight: 34, letterSpacing: -0.5, paddingHorizontal: 20, marginBottom: 10 },
    date: { fontSize: 13, color: Colors.textMuted, paddingHorizontal: 20, marginBottom: 24, fontFamily: 'Inter_400Regular' },
    bullets: { paddingHorizontal: 20, gap: 10, marginBottom: 22 },
    bulletRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    bulletDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: Colors.accentDim, marginTop: 10, flexShrink: 0, opacity: 0.4 },
    bulletText: { flex: 1, fontSize: 15, color: Colors.textSecondary, lineHeight: 24, fontFamily: 'Inter_400Regular' },
    briefingLink: { paddingHorizontal: 20, marginBottom: 28, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center' },
    briefingLinkText: { fontSize: 13, fontFamily: 'Inter_700Bold', color: Colors.purple },
    divider: { height: 0.5, backgroundColor: Colors.border, marginHorizontal: 20, marginBottom: 20 },
    cta: { paddingHorizontal: 20, gap: 8, flexDirection: 'row' },
    ctaBtn: { flex: 1, borderRadius: 12, paddingVertical: 15, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', borderWidth: 1 },
    supportBtn: { backgroundColor: Colors.card, borderColor: Colors.border },
    opposeBtn:  { backgroundColor: Colors.card, borderColor: Colors.border },
    ctaBtnText: { fontSize: 14, fontFamily: 'Inter_700Bold', color: Colors.textSecondary },
  }), [Colors])

  return (
    <View style={styles.bg}>
      <View style={styles.safe}>
        <View style={styles.scrollContainer}>
          <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

            {!profile?.onboarding_completed ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>Complete your survey to see what's happening near you.</Text>
              </View>

            ) : loading ? (
              <View style={styles.loadingState}>
                <PulsingDots />
              </View>

            ) : item ? (
              <>
                <View style={styles.topGradient}>
                  <Animated.View style={[styles.eyebrow, eyebrowStyle]}>
                    <Text style={styles.eyebrowSpotlight}>ACTIO ITEM</Text>
                    <Text style={styles.eyebrowSep}>·</Text>
                    <Text style={styles.eyebrowLocation}>BERKELEY</Text>
                  </Animated.View>
                  <Animated.View style={[styles.accentMark, markStyle]} />
                </View>

                <Animated.Text style={[styles.headline, headlineStyle]}>
                  {item.short_title ?? item.title}
                </Animated.Text>

                {item.meeting_date && (
                  <Text style={styles.date}>{formatVoteDate(item.meeting_date)}</Text>
                )}

                {(item.bullets ?? []).length > 0 && (
                  <Animated.View style={[styles.bullets, bulletsStyle]}>
                    {(item.bullets ?? []).map((bullet, i) => (
                      <View key={i} style={styles.bulletRow}>
                        <View style={styles.bulletDot} />
                        <Text style={styles.bulletText}>{bullet}</Text>
                      </View>
                    ))}
                  </Animated.View>
                )}

                <Pressable
                  style={({ pressed }) => [styles.briefingLink, pressed && { opacity: 0.5 }]}
                  onPress={() => router.push(`/item/${item.id}`)}
                >
                  <Text style={styles.briefingLinkText}>Full briefing</Text>
                  <Ionicons name="arrow-forward" size={12} color={Colors.purple} style={{ marginLeft: 4 }} />
                </Pressable>

                <View style={styles.divider} />

                <Animated.View style={[styles.cta, ctaStyle]}>
                  <Pressable
                    style={({ pressed }) => [styles.ctaBtn, styles.supportBtn, pressed && { opacity: 0.75 }]}
                    onPress={() => router.push(`/draft-email?item_id=${item.id}&sentiment=positive`)}
                  >
                    <Ionicons name="mail-outline" size={14} color={Colors.supportText} style={{ marginRight: 6 }} />
                    <Text style={styles.ctaBtnText}>I Support This</Text>
                  </Pressable>
                  <Pressable
                    style={({ pressed }) => [styles.ctaBtn, styles.opposeBtn, pressed && { opacity: 0.75 }]}
                    onPress={() => router.push(`/draft-email?item_id=${item.id}&sentiment=negative`)}
                  >
                    <Ionicons name="mail-outline" size={14} color={Colors.opposeText} style={{ marginRight: 6 }} />
                    <Text style={styles.ctaBtnText}>I Oppose This</Text>
                  </Pressable>
                </Animated.View>
              </>

            ) : (
              <View style={styles.emptyState}>
                <Text style={styles.emptyText}>No spotlight item available.</Text>
              </View>
            )}

          </ScrollView>
        </View>
      </View>
    </View>
  )
}
