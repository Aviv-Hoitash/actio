import { supabase } from '../supabase'
import type { Profile } from '../../types/database'

export async function createProfile(
  userId: string,
  data: Partial<Omit<Profile, 'id' | 'created_at' | 'updated_at'>> = {}
): Promise<Profile> {
  const { data: profile, error } = await supabase
    .from('profiles')
    .insert({ id: userId, ...data })
    .select()
    .single()

  if (error) throw error
  return profile
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw error
  return data
}

const DEFAULT_SPOTLIGHT_ID = '72e20bfb-5cf3-45a4-b3aa-922f5782dab6'

export async function markOnboardingComplete(userId: string): Promise<void> {
  const { error } = await supabase
    .from('profiles')
    .update({ onboarding_completed: true, spotlight_item_id: DEFAULT_SPOTLIGHT_ID })
    .eq('id', userId)

  if (error) throw error
}
