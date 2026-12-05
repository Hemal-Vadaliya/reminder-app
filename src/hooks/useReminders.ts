import { useCallback, useEffect, useState } from 'react'
import type {
  NotificationStatusSummary,
  Reminder,
  ReminderInsert,
  ReminderUpdate,
} from '../types/database.types'
import {
  cancelReminder,
  completeReminder,
  createReminder,
  deleteReminder,
  listNotificationStatuses,
  listReminders,
  retryFailedNotification,
  updateReminder,
} from '../services/reminder.service'

export function useReminders() {
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [notificationStatuses, setNotificationStatuses] = useState<
    Record<string, NotificationStatusSummary>
  >({})
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      setReminders(await listReminders())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load reminders')
    } finally {
      setIsLoading(false)
    }

    // Notification delivery status is a secondary, non-critical signal shown
    // on each card. A failure here (e.g. a transient RPC hiccup) must never
    // block or falsely error-flag the reminder list itself.
    try {
      const statusList = await listNotificationStatuses()
      setNotificationStatuses(
        Object.fromEntries(statusList.map((status) => [status.reminder_id, status])),
      )
    } catch {
      // Ignored: notification status is best-effort and simply stays stale.
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  async function create(input: ReminderInsert) {
    const created = await createReminder(input)
    setReminders((prev) => [...prev, created].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at)))
    return created
  }

  async function update(id: string, input: ReminderUpdate) {
    const updated = await updateReminder(id, input)
    setReminders((prev) => prev.map((r) => (r.id === id ? updated : r)))
    return updated
  }

  async function complete(id: string) {
    const updated = await completeReminder(id)
    setReminders((prev) => prev.map((r) => (r.id === id ? updated : r)))
  }

  async function cancel(id: string) {
    const updated = await cancelReminder(id)
    setReminders((prev) => prev.map((r) => (r.id === id ? updated : r)))
  }

  async function remove(id: string) {
    await deleteReminder(id)
    setReminders((prev) => prev.filter((r) => r.id !== id))
  }

  async function retryNotification(reminderId: string) {
    await retryFailedNotification(reminderId)
    const statusList = await listNotificationStatuses()
    setNotificationStatuses(
      Object.fromEntries(statusList.map((status) => [status.reminder_id, status])),
    )
  }

  return {
    reminders,
    notificationStatuses,
    isLoading,
    error,
    refresh,
    create,
    update,
    complete,
    cancel,
    remove,
    retryNotification,
  }
}
