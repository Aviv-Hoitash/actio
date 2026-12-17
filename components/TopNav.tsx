import { useMemo } from 'react'
import { Image, Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useRouter } from 'expo-router'
import { supabase } from '../lib/supabase'
import { useColors, useTheme } from '../context/ThemeContext'

export default function TopNav() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const Colors = useColors()
  const { isDark, toggleTheme } = useTheme()

  const styles = useMemo(() => StyleSheet.create({
    container: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingTop: insets.top + 16,
      paddingBottom: 18,
      backgroundColor: Colors.bg,
    },
    logo:    { width: 34, height: 34, resizeMode: 'contain' },
    actions: { flexDirection: 'row', gap: 4 },
    iconBtn: { padding: 8 },
  }), [Colors, insets.top])

  return (
    <View style={styles.container}>
      <Image source={require('../assets/images/logo.png')} style={styles.logo} />
      <View style={styles.actions}>
        <Pressable
          onPress={toggleTheme}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.5 }]}
        >
          <Ionicons
            name={isDark ? 'sunny-outline' : 'moon-outline'}
            size={18}
            color={Colors.textSecondary}
          />
        </Pressable>
        <Pressable
          onPress={() => router.push('/profile')}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.5 }]}
        >
          <Ionicons name="person-outline" size={18} color={Colors.textSecondary} />
        </Pressable>
        <Pressable
          onPress={() => supabase.auth.signOut()}
          style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.5 }]}
        >
          <Ionicons name="log-out-outline" size={18} color={Colors.textMuted} />
        </Pressable>
      </View>
    </View>
  )
}
