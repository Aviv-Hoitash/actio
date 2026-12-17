import { useEffect, useMemo, useState } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import Animated from 'react-native-reanimated'
import { useRouter } from 'expo-router'
import { useAuth } from '../../hooks/useAuth'
import { getRandomSummaries } from '../../lib/data/summaries'
import { AgendaItem } from '../../components/AgendaItem'
import { useScreenFade } from '../../hooks/useScreenFade'
import { useColors } from '../../context/ThemeContext'
import type { AgendaItem as AgendaItemType } from '../../types/database'

export default function FeedScreen() {
  const { profile } = useAuth()
  const router = useRouter()
  const Colors = useColors()
  const [items, setItems] = useState<AgendaItemType[]>([])
  const [loading, setLoading] = useState(false)
  const fadeStyle = useScreenFade()

  useEffect(() => {
    if (!profile?.onboarding_completed) return
    setLoading(true)
    getRandomSummaries(5)
      .then(setItems)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [profile?.onboarding_completed])

  const styles = useMemo(() => StyleSheet.create({
    bg:   { flex: 1, backgroundColor: Colors.bg },
    safe: { flex: 1, backgroundColor: 'transparent' },
    header: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 },
    heading: { fontSize: 26, fontFamily: 'Inter_800ExtraBold', color: Colors.textPrimary, letterSpacing: -0.5 },
    subtitle: { fontSize: 13, color: Colors.textMuted, marginTop: 2, fontFamily: 'Inter_400Regular' },
    scrollContainer: { flex: 1 },
    flex: { flex: 1 },
    scroll: { flexGrow: 1, paddingBottom: 60 },
    feed: { padding: 16, paddingTop: 20 },
    sectionLabel: { fontSize: 10, fontFamily: 'Inter_800ExtraBold', color: Colors.accent, letterSpacing: 2, marginBottom: 14, paddingHorizontal: 2 },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
    mutedText: { fontSize: 14, color: Colors.textMuted, fontFamily: 'Inter_400Regular' },
  }), [Colors])

  return (
    <View style={styles.bg}>
      <View style={styles.safe}>
        <View style={styles.header}>
          <Text style={styles.heading}>Feed</Text>
          <Text style={styles.subtitle}>More items from your area</Text>
        </View>
        <View style={styles.scrollContainer}>
          <Animated.View style={[styles.flex, fadeStyle]}>
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
              {loading ? (
                <View style={styles.center}>
                  <Text style={styles.mutedText}>Loading…</Text>
                </View>
              ) : items.length === 0 ? (
                <View style={styles.center}>
                  <Text style={styles.mutedText}>No items available yet.</Text>
                </View>
              ) : (
                <View style={styles.feed}>
                  <Text style={styles.sectionLabel}>RECENT ITEMS</Text>
                  {items.map((item) => (
                    <AgendaItem
                      key={item.id}
                      item={item}
                      onPress={() => router.push(`/item/${item.id}`)}
                      onVote={(sentiment) => router.push(`/draft-email?item_id=${item.id}&sentiment=${sentiment}`)}
                    />
                  ))}
                </View>
              )}
            </ScrollView>
          </Animated.View>
        </View>
      </View>
    </View>
  )
}
