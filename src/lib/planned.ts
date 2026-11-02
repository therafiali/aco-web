import type { Reminder } from '@/lib/types'

export const PLANNED_EXPENSE_PREFIX = 'planned-'
const NOTE_TAG = 'aco-planned-v1'

export interface PlannedExpense {
  id: string
  amount: number
  date: string
  note?: string
  category?: string
  createdAt: string
  updatedAt: string
}

type PackedNote = {
  tag?: string
  amount?: number
  category?: string | null
  memo?: string | null
}

export function isPlannedReminderId(id: string) {
  return id.startsWith(PLANNED_EXPENSE_PREFIX)
}

function packNote(amount: number, category?: string, memo?: string) {
  return JSON.stringify({
    tag: NOTE_TAG,
    amount,
    category: category?.trim() || null,
    memo: memo?.trim() || null,
  } satisfies PackedNote)
}

export function plannedFromReminder(reminder: Reminder): PlannedExpense | null {
  if (!isPlannedReminderId(reminder.id) || !reminder.isActive) return null
  let parsed: PackedNote
  try {
    parsed = JSON.parse(reminder.note ?? '') as PackedNote
  } catch {
    return null
  }
  if (parsed.tag !== NOTE_TAG || !Number.isFinite(parsed.amount) || (parsed.amount ?? 0) <= 0) return null
  return {
    id: reminder.id,
    amount: parsed.amount as number,
    date: reminder.fireAt || reminder.createdAt,
    note: parsed.memo?.trim() || undefined,
    category: parsed.category?.trim() || undefined,
    createdAt: reminder.createdAt,
    updatedAt: reminder.updatedAt,
  }
}

export function plannedToReminder(item: PlannedExpense, isActive = true): Reminder {
  return {
    id: item.id,
    title: item.note?.trim() || item.category?.trim() || 'Upcoming',
    note: packNote(item.amount, item.category, item.note),
    kind: 'once',
    time: '09:00',
    fireAt: item.date,
    enabled: false,
    isActive,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }
}

export function plannedForView(items: PlannedExpense[]) {
  return [...items].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )
}
