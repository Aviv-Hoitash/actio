import { useMemo } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useColors } from '../context/ThemeContext'
import type { AgendaItem } from '../types/database'

type Props = {
  item: AgendaItem
  onPress?: () => void
  onVote?: (sentiment: 'positive' | 'negative') => void
}

function formatDate(dateStr: string) {
  const [year, month, day] = dateStr.split('-')
  return new Date(Number(year), Number(month) - 1, Number(day)).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  })
}

export function AgendaItem({ item, onPress, onVote }: Props) {
  const Colors = useColors()
  const displayTitle = item.short_title ?? item.title
  const bullets = item.bullets ?? (item.summary ? [item.summary] : [])
  const date = item.meeting_date ? formatDate(item.meeting_date) : null

  const scale = useSharedValue(1)
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }))

  const styles = useMemo(() => StyleSheet.create({
    card: {
      backgroundColor: Colors.card,
      borderRadius: 16,
      marginBottom: 16,
      borderWidth: 1,
      borderColor: Colors.border,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.25,
      shadowRadius: 6,
      elevation: 4,
      overflow: 'hidden',
    },
    strip: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 10,
    },
    stripDate: {
      fontSize: 11,
      color: Colors.textMuted,
      fontFamily: 'Inter_400Regular',
    },
    detailsBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
    },
    detailsText: {
      fontSize: 11,
      fontFamily: 'Inter_700Bold',
      color: Colors.accent,
    },
    body: {
      padding: 18,
      paddingBottom: 16,
      gap: 12,
    },
    title: {
      fontSize: 17,
      fontFamily: 'Inter_700Bold',
      color: Colors.textPrimary,
      lineHeight: 25,
      letterSpacing: -0.3,
    },
    bullets: { gap: 8 },
    bulletRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
    },
    dot: {
      width: 4,
      height: 4,
      borderRadius: 2,
      marginTop: 10,
      flexShrink: 0,
      backgroundColor: Colors.accentDim,
      opacity: 0.35,
    },
    bulletText: {
      flex: 1,
      fontSize: 13,
      color: Colors.textSecondary,
      lineHeight: 20,
      fontFamily: 'Inter_400Regular',
    },
    actionBar: {
      flexDirection: 'row',
      borderTopWidth: 0.5,
      borderTopColor: Colors.border,
    },
    actionBtn: {
      flex: 1,
      paddingVertical: 13,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
    },
    supportBtn: { backgroundColor: Colors.cardDeep },
    opposeBtn:  { backgroundColor: Colors.cardDeep },
    actionDivider: {
      width: 0.5,
      backgroundColor: Colors.border,
    },
    supportText: {
      fontSize: 13,
      fontFamily: 'Inter_700Bold',
      color: Colors.textSecondary,
      lineHeight: 18,
      includeFontPadding: false,
    },
    opposeText: {
      fontSize: 13,
      fontFamily: 'Inter_700Bold',
      color: Colors.textSecondary,
      lineHeight: 18,
      includeFontPadding: false,
    },
  }), [Colors])

  return (
    <Animated.View style={[styles.card, cardStyle]}>
    <Pressable
      onPressIn={() => { scale.value = withSpring(0.975, { damping: 15, stiffness: 200 }) }}
      onPressOut={() => { scale.value = withSpring(1, { damping: 15, stiffness: 200 }) }}
      onPress={onPress}
    >
      {/* Header strip */}
      <View style={styles.strip}>
        <Text style={styles.stripDate}>{date ?? '—'}</Text>
        <Pressable onPress={onPress} style={styles.detailsBtn} hitSlop={8}>
          <Text style={styles.detailsText}>Details</Text>
          <Ionicons name="chevron-forward-outline" size={11} color={Colors.accent} />
        </Pressable>
      </View>

      {/* Card body */}
      <View style={styles.body}>
        <Text style={styles.title}>{displayTitle}</Text>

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
      </View>

      {/* Split action bar */}
      {onVote ? (
        <View style={styles.actionBar}>
          <Pressable
            style={({ pressed }) => [styles.actionBtn, styles.supportBtn, pressed && { opacity: 0.7 }]}
            onPress={() => onVote('positive')}
          >
            <Ionicons name="mail-outline" size={13} color={Colors.supportText} style={{ marginRight: 5 }} />
            <Text style={styles.supportText}>Support</Text>
          </Pressable>
          <View style={styles.actionDivider} />
          <Pressable
            style={({ pressed }) => [styles.actionBtn, styles.opposeBtn, pressed && { opacity: 0.7 }]}
            onPress={() => onVote('negative')}
          >
            <Ionicons name="mail-outline" size={13} color={Colors.opposeText} style={{ marginRight: 5 }} />
            <Text style={styles.opposeText}>Oppose</Text>
          </Pressable>
        </View>
      ) : null}
    </Pressable>
    </Animated.View>
  )
}
