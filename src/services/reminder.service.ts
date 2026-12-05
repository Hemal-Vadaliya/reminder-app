import { supabase } from '../lib/supabase'
import type {
  NotificationStatusSummary,
  Reminder,
  ReminderInsert,
  ReminderUpdate,
} from '../types/database.types'

// Row Level Security enforces that a user can only read/write their own
// reminders (auth.uid() = user_id), so plain CRUD operations are safe to run
// directly against PostgREST through the authenticated Supabase client. This
// keeps the implementation simple; privileged operations that RLS cannot
// express (the scheduled processor, and emailing via Resend) are handled by
// Edge Functions instead.

export async function listReminders(): Promise<Reminder[]> {
  const { data, error } = await supabase
    .from('reminders')
    .select('*')
    .order('scheduled_at', { ascending: true })
  if (error) throw error
  return data
}

export async function createReminder(input: ReminderInsert): Promise<Reminder> {
  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('Not authenticated')

  const { data, error } = await supabase
    .from('reminders')
    .insert({ ...input, user_id: userData.user.id })
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function updateReminder(id: string, input: ReminderUpdate): Promise<Reminder> {
  const { data, error } = await supabase
    .from('reminders')
    .update(input)
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw error
  return data
}

export async function completeReminder(id: string): Promise<Reminder> {
  return updateReminder(id, { status: 'completed' })
}

export async function cancelReminder(id: string): Promise<Reminder> {
  return updateReminder(id, { status: 'cancelled' })
}

export async function deleteReminder(id: string): Promise<void> {
  const { error } = await supabase.from('reminders').delete().eq('id', id)
  if (error) throw error
}

export async function listNotificationStatuses(): Promise<NotificationStatusSummary[]> {
  const { data, error } = await supabase.rpc('list_my_notification_statuses')
  if (error) throw error
  return data
}

export async function retryFailedNotification(reminderId: string): Promise<void> {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw sessionError
  const accessToken = sessionData.session?.access_token
  if (!accessToken) throw new Error('Not authenticated')

  const { error } = await supabase.functions.invoke('resend-notification', {
    body: { reminderId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) throw error
}
