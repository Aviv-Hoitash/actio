import { useEffect } from 'react'
import { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated'

export function useScreenFade() {
  const opacity = useSharedValue(0)
  useEffect(() => {
    opacity.value = withTiming(1, { duration: 350 })
  }, [])
  return useAnimatedStyle(() => ({ opacity: opacity.value }))
}
