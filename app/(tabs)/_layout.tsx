import { Image, View } from 'react-native'
import { Tabs } from 'expo-router'
import Ionicons from '@expo/vector-icons/Ionicons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useColors, useTheme } from '../../context/ThemeContext'
import TopNav from '../../components/TopNav'

export default function TabsLayout() {
  const insets = useSafeAreaInsets()
  const Colors = useColors()
  const { isDark } = useTheme()

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bg }}>
      <TopNav />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor:   Colors.purple,
          tabBarInactiveTintColor: Colors.textMuted,
          tabBarShowLabel: false,
          tabBarStyle: {
            backgroundColor: Colors.card,
            borderTopWidth: 0.5,
            borderTopColor: Colors.border,
            height: 44 + insets.bottom,
            paddingTop: 8,
            paddingBottom: insets.bottom,
          },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            tabBarIcon: ({ focused }) => (
              <Image
                source={require('../../assets/images/logo.png')}
                style={{
                  width: 22, height: 22, resizeMode: 'contain',
                  tintColor: focused ? undefined : (isDark ? '#FFFFFF' : Colors.textMuted),
                  opacity: focused ? 1 : 0.5,
                }}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="feed"
          options={{
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'newspaper' : 'newspaper-outline'} size={18} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="civic"
          options={{
            tabBarIcon: ({ color, focused }) => (
              <Ionicons name={focused ? 'business' : 'business-outline'} size={18} color={color} />
            ),
          }}
        />
      </Tabs>
    </View>
  )
}
