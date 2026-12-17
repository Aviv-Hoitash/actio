import { supabase } from '../supabase'
import type { ItemReason } from '../../types/database'

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000'

export async function getItemReasons(
  itemId: string,
): Promise<{ positive: ItemReason[]; negative: ItemReason[] }> {
  const { data, error } = await supabase
    .from('item_reasons')
    .select('sentiment,position,reason,email')
    .eq('agenda_item_id', itemId)
    .order('sentiment')
    .order('position')

  if (error) throw error

  const result: { positive: ItemReason[]; negative: ItemReason[] } = { positive: [], negative: [] }
  for (const row of data ?? []) {
    result[row.sentiment as 'positive' | 'negative'].push(row as ItemReason)
  }
  return result
}

export async function draftCustomEmail(
  itemId: string,
  sentiment: 'positive' | 'negative',
  reason: string,
): Promise<string> {
  const res = await fetch(`${API_URL}/items/draft-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ item_id: itemId, sentiment, reason }),
  })
  if (!res.ok) throw new Error(`Failed to draft email: ${res.status}`)
  const data = await res.json()
  return data.email
}
