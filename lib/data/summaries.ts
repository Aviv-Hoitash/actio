import { supabase } from '../supabase'
import type { AgendaItem } from '../../types/database'

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000'

export async function getRandomSummaries(count = 3): Promise<AgendaItem[]> {
  const { data, error } = await supabase
    .from('agenda_items')
    .select('*')
    .not('summary', 'is', null)
    .limit(50)

  if (error) throw error
  if (!data || data.length === 0) return []

  const shuffled = [...data].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, count) as AgendaItem[]
}

export type SpotlightResult = { item: AgendaItem; reason: string }

export async function getSpotlightItem(itemId: string): Promise<AgendaItem | null> {
  const { data, error } = await supabase.from('agenda_items').select('*').eq('id', itemId).single()
  if (error) return null
  return data as AgendaItem
}
