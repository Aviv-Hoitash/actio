import { createContext, useContext, useEffect, useState } from 'react'
import { useColorScheme } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { DarkColors, LightColors } from '../constants/theme'

type Colors = typeof DarkColors

type ThemeContextType = {
  colors: Colors
  isDark: boolean
  toggleTheme: () => void
}

const ThemeContext = createContext<ThemeContextType>({
  colors: DarkColors,
  isDark: true,
  toggleTheme: () => {},
})

const STORAGE_KEY = '@theme'

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme()
  const [isDark, setIsDark] = useState(system !== 'light')

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((val) => {
      if (val === 'light') setIsDark(false)
      else if (val === 'dark') setIsDark(true)
    })
  }, [])

  function toggleTheme() {
    setIsDark((prev) => {
      const next = !prev
      AsyncStorage.setItem(STORAGE_KEY, next ? 'dark' : 'light')
      return next
    })
  }

  return (
    <ThemeContext.Provider value={{ colors: isDark ? DarkColors : LightColors, isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useColors(): Colors {
  return useContext(ThemeContext).colors
}

export function useTheme() {
  return useContext(ThemeContext)
}
