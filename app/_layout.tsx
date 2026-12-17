import 'react-native-reanimated'
import 'react-native-url-polyfill/auto'
import { LogBox } from 'react-native'
LogBox.ignoreAllLogs()
import { useEffect } from 'react'
import { Stack, useRouter, useSegments } from 'expo-router'
import { useFonts, Inter_400Regular, Inter_700Bold, Inter_800ExtraBold } from '@expo-google-fonts/inter'
import { useAuth } from '../hooks/useAuth'
import { ThemeProvider, useColors } from '../context/ThemeContext'

function RootLayoutInner() {
  const { session, profile, loading } = useAuth()
  const router = useRouter()
  const segments = useSegments()
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_700Bold, Inter_800ExtraBold })
  const Colors = useColors()

  useEffect(() => {
    if (loading || !fontsLoaded) return

    const inAuthGroup = segments[0] === '(auth)'
    const inOnboardingGroup = segments[0] === '(onboarding)'

    if (!session) {
      if (!inAuthGroup) router.replace('/(auth)/login')
    } else if (!profile?.onboarding_completed) {
      if (!inOnboardingGroup) router.replace('/(onboarding)/survey')
    } else {
      if (inAuthGroup || inOnboardingGroup) router.replace('/(tabs)/')
    }
  }, [session, profile, loading, fontsLoaded])

  if (loading || !fontsLoaded) return null

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.bg } }}>
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(onboarding)" />
      <Stack.Screen name="(tabs)" />
    </Stack>
  )
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <RootLayoutInner />
    </ThemeProvider>
  )
}
