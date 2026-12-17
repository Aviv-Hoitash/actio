import { useEffect, useMemo, useState } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated, {
  useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming, withDelay,
} from 'react-native-reanimated'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useAuth } from '../../hooks/useAuth'
import { useScreenFade } from '../../hooks/useScreenFade'
import { useColors } from '../../context/ThemeContext'

const MEETINGS = [
  { date: 'May 12, 2026',  time: '6:00 PM', iso: '2026-05-12T18:00:00' },
  { date: 'May 19, 2026',  time: '6:00 PM', iso: '2026-05-19T18:00:00' },
  { date: 'June 9, 2026',  time: '6:00 PM', iso: '2026-06-09T18:00:00' },
]

const COUNCIL = [
  { name: 'Adena Ishii',       role: 'Mayor',      email: 'mayor@berkeleyca.gov' },
  { name: 'Rashi Kesarwani',   role: 'District 1', email: 'rkesarwani@berkeleyca.gov' },
  { name: 'Terry Taplin',      role: 'District 2', email: 'ttaplin@berkeleyca.gov' },
  { name: 'Ben Bartlett',      role: 'District 3', email: 'bbartlett@berkeleyca.gov' },
  { name: 'Igor Tregub',       role: 'District 4', email: 'itregub@berkeleyca.gov' },
  { name: "Shoshana O'Keefe",  role: 'District 5', email: 'sokeefe@berkeleyca.gov' },
  { name: 'Brent Blackaby',    role: 'District 6', email: 'bblackaby@berkeleyca.gov' },
  { name: 'Cecilia Lunaparra', role: 'District 7', email: 'clunaparra@berkeleyca.gov' },
  { name: 'Mark Humbert',      role: 'District 8', email: 'mhumbert@berkeleyca.gov' },
]

type Countdown = { days: number; hours: number; mins: number; secs: number }

function getNextMeeting() {
  const now = Date.now()
  return MEETINGS.find(m => new Date(m.iso).getTime() > now) ?? null
}

function computeCountdown(iso: string): Countdown {
  const diff = Math.max(0, new Date(iso).getTime() - Date.now())
  const totalSecs = Math.floor(diff / 1000)
  const days  = Math.floor(totalSecs / 86400)
  const hours = Math.floor((totalSecs % 86400) / 3600)
  const mins  = Math.floor((totalSecs % 3600) / 60)
  const secs  = totalSecs % 60
  return { days, hours, mins, secs }
}

function useCountdown() {
  const next = getNextMeeting()
  const [countdown, setCountdown] = useState<Countdown | null>(
    next ? computeCountdown(next.iso) : null
  )

  useEffect(() => {
    if (!next) return
    const id = setInterval(() => setCountdown(computeCountdown(next.iso)), 1000)
    return () => clearInterval(id)
  }, [next?.iso])

  return { next, countdown }
}

function HourglassIcon() {
  const Colors = useColors()
  const rotation = useSharedValue(0)

  useEffect(() => {
    rotation.value = withRepeat(
      withSequence(
        withDelay(1800, withTiming(180, { duration: 400 })),
        withDelay(1800, withTiming(360, { duration: 400 })),
      ),
      -1,
    )
  }, [])

  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }))

  return (
    <Animated.View style={style}>
      <Ionicons name="hourglass-outline" size={14} color={Colors.textMuted} />
    </Animated.View>
  )
}

export default function CivicScreen() {
  const { profile } = useAuth()
  const Colors = useColors()
  const fadeStyle = useScreenFade()
  const { next, countdown } = useCountdown()

  const styles = useMemo(() => StyleSheet.create({
    bg:   { flex: 1, backgroundColor: Colors.bg },
    safe: { flex: 1 },
    flex: { flex: 1 },
    scroll: { paddingHorizontal: 20, paddingBottom: 60, paddingTop: 4 },
    header: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 12 },
    title: { fontSize: 26, fontFamily: 'Inter_800ExtraBold', color: Colors.textPrimary, letterSpacing: -0.5 },
    subtitle: { fontSize: 13, color: Colors.textMuted, marginTop: 2, fontFamily: 'Inter_400Regular' },
    sectionLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 28, marginBottom: 12 },
    sectionLabel: { fontSize: 10, fontFamily: 'Inter_800ExtraBold', color: Colors.accent, letterSpacing: 2, marginTop: 28, marginBottom: 12 },
    card: { backgroundColor: Colors.card, borderRadius: 14, borderWidth: 0.5, borderColor: Colors.border, overflow: 'hidden' },
    countdownCard: { backgroundColor: Colors.card, borderRadius: 14, borderWidth: 0.5, borderColor: Colors.border, paddingHorizontal: 20, paddingVertical: 18 },
    countdownTitle: { fontSize: 16, fontFamily: 'Inter_700Bold', color: Colors.textPrimary, marginBottom: 2 },
    countdownSub: { fontSize: 12, color: Colors.textMuted, fontFamily: 'Inter_400Regular', marginBottom: 18 },
    countdownRow: { flexDirection: 'row', alignItems: 'center' },
    countdownUnit: { alignItems: 'center', minWidth: 52 },
    countdownNum: { fontSize: 34, fontFamily: 'Inter_800ExtraBold', color: Colors.textPrimary, lineHeight: 38 },
    countdownLabel: { fontSize: 9, fontFamily: 'Inter_700Bold', color: Colors.textMuted, letterSpacing: 1.5, marginTop: 4 },
    countdownSep: { fontSize: 24, fontFamily: 'Inter_800ExtraBold', color: Colors.border, marginBottom: 14, marginHorizontal: 4 },
    row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
    rowDivider: { borderBottomWidth: 0.5, borderBottomColor: Colors.borderLight },
    meetingLeft: { flex: 1 },
    meetingDate: { fontSize: 14, fontFamily: 'Inter_700Bold', color: Colors.textPrimary },
    meetingLabel: { fontSize: 12, color: Colors.textMuted, marginTop: 2, fontFamily: 'Inter_400Regular' },
    memberInfo: { flex: 1 },
    memberName: { fontSize: 14, fontFamily: 'Inter_700Bold', color: Colors.textSecondary },
    memberRole: { fontSize: 12, color: Colors.textMuted, marginTop: 1, fontFamily: 'Inter_400Regular' },
  }), [Colors])

  return (
    <View style={styles.bg}>
      <View style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.title}>Berkeley</Text>
          <Text style={styles.subtitle}>City Council</Text>
        </View>

        <Animated.View style={[styles.flex, fadeStyle]}>
          <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
          >

            {/* Countdown to next meeting */}
            {next && countdown && (
              <>
                <View style={styles.sectionLabelRow}>
                  <Text style={[styles.sectionLabel, { marginTop: 0, marginBottom: 0 }]}>NEXT MEETING</Text>
                  <HourglassIcon />
                </View>
                <View style={styles.countdownCard}>
                  <Text style={styles.countdownTitle}>{next.date}</Text>
                  <Text style={styles.countdownSub}>{next.time} · Regular Session</Text>
                  <View style={styles.countdownRow}>
                    <View style={styles.countdownUnit}>
                      <Text style={styles.countdownNum}>{countdown.days}</Text>
                      <Text style={styles.countdownLabel}>DAYS</Text>
                    </View>
                    <Text style={styles.countdownSep}>:</Text>
                    <View style={styles.countdownUnit}>
                      <Text style={styles.countdownNum}>{String(countdown.hours).padStart(2, '0')}</Text>
                      <Text style={styles.countdownLabel}>HRS</Text>
                    </View>
                    <Text style={styles.countdownSep}>:</Text>
                    <View style={styles.countdownUnit}>
                      <Text style={styles.countdownNum}>{String(countdown.mins).padStart(2, '0')}</Text>
                      <Text style={styles.countdownLabel}>MIN</Text>
                    </View>
                    <Text style={styles.countdownSep}>:</Text>
                    <View style={styles.countdownUnit}>
                      <Text style={styles.countdownNum}>{String(countdown.secs).padStart(2, '0')}</Text>
                      <Text style={styles.countdownLabel}>SEC</Text>
                    </View>
                  </View>
                </View>
              </>
            )}

            {/* Upcoming Meetings */}
            <Text style={styles.sectionLabel}>UPCOMING MEETINGS</Text>
            <View style={styles.card}>
              {MEETINGS.map((m, i) => (
                <View key={i} style={[styles.row, i < MEETINGS.length - 1 && styles.rowDivider]}>
                  <View style={styles.meetingLeft}>
                    <Text style={styles.meetingDate}>{m.date}</Text>
                    <Text style={styles.meetingLabel}>{m.time} · Regular Session</Text>
                  </View>
                </View>
              ))}
            </View>

            {/* Council Members */}
            <Text style={styles.sectionLabel}>YOUR COUNCIL</Text>
            <View style={styles.card}>
              {COUNCIL.map((m, i) => (
                <Pressable
                  key={i}
                  style={({ pressed }) => [
                    styles.row,
                    i < COUNCIL.length - 1 && styles.rowDivider,
                    pressed && { opacity: 0.6 },
                  ]}
                  onPress={() => Linking.openURL(`mailto:${m.email}`)}
                >
                  <View style={styles.memberInfo}>
                    <Text style={styles.memberName}>{m.name}</Text>
                    <Text style={styles.memberRole}>{m.role}</Text>
                  </View>
                  <Ionicons name="mail-outline" size={16} color={Colors.textMuted} />
                </Pressable>
              ))}
            </View>

          </ScrollView>
        </Animated.View>
      </View>
    </View>
  )
}
