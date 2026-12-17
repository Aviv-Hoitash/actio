import { useEffect, useState } from 'react'
import { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { getProfile } from '../lib/data/profiles'
import type { Profile } from '../types/database'

type AuthState = {
  session: Session | null
  profile: Profile | null
  loading: boolean
  reloadProfile: () => Promise<void>
}

export function useAuth(): AuthState {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Load the initial session on mount
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      if (session?.user) {
        loadProfile(session.user.id)
      } else {
        setLoading(false)
      }
    })

    // Subscribe to auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setSession(session)
        if (session?.user) {
          loadProfile(session.user.id)
        } else {
          setProfile(null)
          setLoading(false)
        }
      }
    )

    return () => subscription.unsubscribe()
  }, [])

  async function loadProfile(userId: string) {
    try {
      const p = await getProfile(userId)
      setProfile(p)
    } catch {
      // Profile may not exist yet (right after sign-up, before createProfile runs)
      setProfile(null)
    } finally {
      setLoading(false)
    }
  }

  async function reloadProfile() {
    if (!session?.user?.id) return
    try {
      const p = await getProfile(session.user.id)
      setProfile(p)
    } catch {
      // keep existing profile on error
    }
  }

  return { session, profile, loading, reloadProfile }
}
