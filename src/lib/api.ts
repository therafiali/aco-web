import { supabase } from '@/lib/supabase'
import {
  normalizeExpenseTag,
  type Goal,
  type GoalPeriod,
  type GoalProgressEntry,
  type GoalReminderSlot,
  type Reminder,
  type ReminderKind,
  type Transaction,
  type UserProfile,
} from '@/lib/types'

type Row = Record<string, unknown>

function fail(error: { message: string } | null) {
  if (error) throw new Error(error.message)
}

async function requireUserId() {
  const { data, error } = await supabase.auth.getSession()
  fail(error)
  const id = data.session?.user.id
  if (!id) throw new Error('Sign in to continue.')
  return id
}

function asNumber(value: unknown, fallback = 0) {
  const next = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(next) ? next : fallback
}

function asString(value: unknown, fallback = '') {
  return value == null ? fallback : String(value)
}

function optionalString(value: unknown) {
  if (value == null || value === '') return undefined
  return String(value)
}

let paidWithColumn: boolean | null = null
let expenseTagColumn: boolean | null = null

const TX_UPSERT_RPC = 'transactions_upsert_if_newer'
const GOALS_UPSERT_RPC = 'goals_upsert_if_newer'
const GOAL_PROGRESS_UPSERT_RPC = 'goal_progress_upsert_if_newer'
const REMINDERS_UPSERT_RPC = 'reminders_upsert_if_newer'

/** RPC names confirmed missing; those calls fall back to a plain upsert. */
const missingRpcNames = new Set<string>()

function missingNamedColumn(error: { message?: string; code?: string } | null, column: string) {
  if (!error) return false
  return new RegExp(column, 'i').test(error.message ?? '')
}

/** True when the error means the conditional upsert from the migration is not deployed yet. */
function missingUpsertRpc(error: { message?: string; code?: string } | null, rpc: string) {
  if (!error) return false
  if (error.code === 'PGRST202' || error.code === '42883') return true
  return new RegExp(rpc, 'i').test(error.message ?? '')
}

/**
 * Upload a row through the conditional upsert (applied only when it is newer
 * than the stored copy); falls back to a plain upsert until the migration that
 * creates the function is deployed.
 */
async function upsertIfNewer(rpc: string, table: string, row: Record<string, unknown>) {
  if (!missingRpcNames.has(rpc)) {
    const { error } = await supabase.rpc(rpc, { p_rows: [row] })
    if (!error) return null
    if (!missingUpsertRpc(error, rpc)) return error
    missingRpcNames.add(rpc)
  }
  const { error } = await supabase.from(table).upsert(row, { onConflict: 'id' })
  return error
}

export function expenseTagColumnAvailable() {
  return expenseTagColumn === true
}

export function transactionFromRow(row: Row): Transaction {
  const type = row.type === 'income' ? 'income' : 'expense'
  const paidRaw = row.paid_with ?? row.paidWith
  return {
    id: asString(row.id),
    amount: asNumber(row.amount),
    type,
    category: optionalString(row.category),
    note: optionalString(row.note),
    date: asString(row.date),
    paidWith: paidRaw === 'online' || paidRaw === 'cash' ? paidRaw : undefined,
    tag: type === 'expense' ? normalizeExpenseTag(row.expense_tag ?? row.tag) : undefined,
    updatedAt: optionalString(row.updated_at),
  }
}

export function goalFromRow(row: Row): Goal {
  const periodRaw = asString(row.period, 'daily')
  const period: GoalPeriod =
    periodRaw === 'weekly' || periodRaw === 'monthly' ? periodRaw : 'daily'
  const slots = Array.isArray(row.reminder_slots) ? (row.reminder_slots as GoalReminderSlot[]) : []
  return {
    id: asString(row.id),
    title: asString(row.title),
    emoji: optionalString(row.emoji),
    targetCount: asNumber(row.target_count, 1),
    completedCount: asNumber(row.completed_count),
    period,
    reminderEnabled: Boolean(row.reminder_enabled),
    remindersPerPeriod: asNumber(row.reminders_per_period, 1),
    reminderTime: asString(row.reminder_time, '09:00'),
    reminderSlots: slots,
    periodAnchor: asString(row.period_anchor, new Date().toISOString()),
    createdAt: asString(row.created_at, new Date().toISOString()),
    updatedAt: asString(row.updated_at, new Date().toISOString()),
    isActive: Boolean(row.is_active),
  }
}

export function progressFromRow(row: Row): GoalProgressEntry {
  return {
    id: asString(row.id),
    goalId: asString(row.goal_id),
    dateKey: asString(row.date_key),
    count: asNumber(row.count),
    updatedAt: asString(row.updated_at, new Date().toISOString()),
  }
}

export function reminderFromRow(row: Row): Reminder {
  const kindRaw = asString(row.kind, 'once')
  const kind: ReminderKind =
    kindRaw === 'monthly' || kindRaw === 'interval' || kindRaw === 'multi' ? kindRaw : 'once'
  return {
    id: asString(row.id),
    title: asString(row.title),
    note: optionalString(row.note),
    kind,
    time: asString(row.reminder_time, '09:00'),
    fireAt: optionalString(row.fire_at),
    monthDay: row.month_day == null ? undefined : asNumber(row.month_day),
    intervalDays: row.interval_days == null ? undefined : asNumber(row.interval_days),
    intervalStartAt: optionalString(row.interval_start_at),
    lastCompletedAt: optionalString(row.last_completed_at),
    fireDates: Array.isArray(row.fire_dates) ? (row.fire_dates as string[]) : undefined,
    enabled: Boolean(row.enabled),
    isActive: Boolean(row.is_active),
    createdAt: asString(row.created_at, new Date().toISOString()),
    updatedAt: asString(row.updated_at, new Date().toISOString()),
  }
}

export function goalToRow(userId: string, goal: Goal) {
  return {
    id: goal.id,
    user_id: userId,
    title: goal.title,
    emoji: goal.emoji ?? null,
    target_count: goal.targetCount,
    completed_count: goal.completedCount,
    period: goal.period,
    reminder_enabled: goal.reminderEnabled,
    reminders_per_period: goal.remindersPerPeriod,
    reminder_time: goal.reminderTime,
    reminder_slots: goal.reminderSlots ?? [],
    period_anchor: goal.periodAnchor,
    is_active: goal.isActive,
    created_at: goal.createdAt,
    // Edit time: the upsert applies this row only when it is newer than the stored copy.
    updated_at: goal.updatedAt ?? new Date().toISOString(),
  }
}

export function reminderToRow(userId: string, reminder: Reminder) {
  return {
    id: reminder.id,
    user_id: userId,
    title: reminder.title,
    note: reminder.note ?? null,
    kind: reminder.kind,
    reminder_time: reminder.time,
    fire_at: reminder.fireAt ?? null,
    month_day: reminder.monthDay ?? null,
    interval_days: reminder.intervalDays ?? null,
    interval_start_at: reminder.intervalStartAt ?? null,
    last_completed_at: reminder.lastCompletedAt ?? null,
    fire_dates: reminder.fireDates ?? null,
    enabled: reminder.enabled,
    is_active: reminder.isActive,
    created_at: reminder.createdAt,
    // Edit time: the upsert applies this row only when it is newer than the stored copy.
    updated_at: reminder.updatedAt ?? new Date().toISOString(),
  }
}

export async function fetchProfile(): Promise<UserProfile> {
  const userId = await requireUserId()
  const { data: userData } = await supabase.auth.getUser()
  const email = userData.user?.email
  const { data, error } = await supabase
    .from('profiles')
    .select('full_name, currency')
    .eq('id', userId)
    .maybeSingle()
  fail(error)
  return {
    name: asString(data?.full_name),
    email,
    currency: asString(data?.currency, 'USD') || 'USD',
  }
}

export async function saveProfile(profile: UserProfile) {
  const userId = await requireUserId()
  const { error } = await supabase.from('profiles').upsert({
    id: userId,
    full_name: profile.name.trim(),
    currency: profile.currency || 'USD',
    updated_at: new Date().toISOString(),
  })
  fail(error)
}

const TX_COLUMNS = ['id', 'amount', 'type', 'category', 'note', 'date', 'updated_at']

function txColumns() {
  const parts = [...TX_COLUMNS]
  if (paidWithColumn !== false) parts.push('paid_with')
  if (expenseTagColumn !== false) parts.push('expense_tag')
  return parts.join(', ')
}

function transactionQuery(userId: string, columns: string) {
  return supabase
    .from('transactions')
    .select(columns as 'id, amount, type, category, note, date, updated_at')
    .eq('user_id', userId)
    .order('date', { ascending: false })
}

function noteOptionalColumns(error: { message?: string; code?: string }) {
  if (paidWithColumn !== false && missingNamedColumn(error, 'paid_with')) {
    paidWithColumn = false
    return true
  }
  if (expenseTagColumn !== false && missingNamedColumn(error, 'expense_tag')) {
    expenseTagColumn = false
    return true
  }
  return false
}

function markOptionalColumnsReady() {
  if (paidWithColumn !== false) paidWithColumn = true
  if (expenseTagColumn !== false) expenseTagColumn = true
}

export async function fetchTransactions() {
  const userId = await requireUserId()
  let lastError: { message: string } | null = null
  for (let attempt = 0; attempt < 4; attempt++) {
    const result = await transactionQuery(userId, txColumns())
    if (!result.error) {
      markOptionalColumnsReady()
      return (result.data ?? []).map((row) => transactionFromRow(row as unknown as Row))
    }
    lastError = result.error
    if (!noteOptionalColumns(result.error)) break
  }
  fail(lastError)
  return []
}

function transactionRow(userId: string, tx: Transaction) {
  const row: Record<string, unknown> = {
    id: tx.id,
    user_id: userId,
    amount: tx.amount,
    type: tx.type,
    category: tx.category ?? null,
    note: tx.note ?? null,
    date: tx.date,
    // Edit time: the upsert applies this row only when it is newer than the stored copy.
    updated_at: tx.updatedAt ?? new Date().toISOString(),
  }
  if (paidWithColumn !== false) {
    row.paid_with = tx.type === 'expense' ? (tx.paidWith === 'online' ? 'online' : 'cash') : null
  }
  if (expenseTagColumn !== false) {
    row.expense_tag = tx.type === 'expense' ? (normalizeExpenseTag(tx.tag) ?? null) : null
  }
  return row
}

export async function upsertTransaction(tx: Transaction) {
  const userId = await requireUserId()
  let lastError: { message: string } | null = null
  for (let attempt = 0; attempt < 4; attempt++) {
    const row = transactionRow(userId, tx)
    if (!missingRpcNames.has(TX_UPSERT_RPC)) {
      // Conditional upsert: applied only when this edit is newer than the stored row,
      // so saving from a stale fetch cannot overwrite a newer edit made on the phone.
      const { error } = await supabase.rpc(TX_UPSERT_RPC, { p_rows: [row] })
      if (!error) {
        markOptionalColumnsReady()
        return
      }
      if (!missingUpsertRpc(error, TX_UPSERT_RPC)) {
        lastError = error
        if (!noteOptionalColumns(error)) break
        continue
      }
      missingRpcNames.add(TX_UPSERT_RPC)
    }
    const { error } = await supabase.from('transactions').upsert(row, { onConflict: 'id' })
    if (!error) {
      markOptionalColumnsReady()
      return
    }
    lastError = error
    if (!noteOptionalColumns(error)) break
  }
  fail(lastError)
}

export async function deleteTransaction(id: string) {
  const userId = await requireUserId()
  const { error } = await supabase.from('transactions').delete().eq('id', id).eq('user_id', userId)
  fail(error)
}

export async function fetchGoals() {
  const userId = await requireUserId()
  const { data, error } = await supabase
    .from('goals')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
  fail(error)
  return (data ?? []).map((row) => goalFromRow(row))
}

export async function saveGoal(goal: Goal) {
  const userId = await requireUserId()
  fail(await upsertIfNewer(GOALS_UPSERT_RPC, 'goals', goalToRow(userId, goal)))
}

export async function fetchGoalProgress() {
  const userId = await requireUserId()
  const { data, error } = await supabase
    .from('goal_progress')
    .select('*')
    .eq('user_id', userId)
  fail(error)
  return (data ?? []).map((row) => progressFromRow(row))
}

export async function saveGoalProgress(entry: GoalProgressEntry) {
  const userId = await requireUserId()
  const row = {
    id: entry.id,
    user_id: userId,
    goal_id: entry.goalId,
    date_key: entry.dateKey,
    count: entry.count,
    // Edit time: the upsert applies this row only when it is newer than the stored copy.
    updated_at: entry.updatedAt ?? new Date().toISOString(),
  }
  fail(await upsertIfNewer(GOAL_PROGRESS_UPSERT_RPC, 'goal_progress', row))
}

export async function fetchReminders() {
  const userId = await requireUserId()
  const { data, error } = await supabase
    .from('reminders')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
  fail(error)
  return (data ?? []).map((row) => reminderFromRow(row))
}

export async function saveReminder(reminder: Reminder) {
  const userId = await requireUserId()
  fail(await upsertIfNewer(REMINDERS_UPSERT_RPC, 'reminders', reminderToRow(userId, reminder)))
}
