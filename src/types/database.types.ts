export type ReminderStatus = 'pending' | 'completed' | 'cancelled'
export type NotificationStatus = 'pending' | 'processing' | 'sent' | 'failed'

export type Reminder = {
  id: string
  user_id: string
  title: string
  description: string | null
  scheduled_at: string
  timezone: string
  status: ReminderStatus
  created_at: string
  updated_at: string
}

export type ReminderInsert = {
  title: string
  description?: string | null
  scheduled_at: string
  timezone: string
}

export type ReminderUpdate = {
  title?: string
  description?: string | null
  scheduled_at?: string
  timezone?: string
  status?: ReminderStatus
}

export type ReminderNotification = {
  id: string
  reminder_id: string
  user_id: string
  scheduled_at: string
  status: NotificationStatus
  attempt_count: number
  provider_message_id: string | null
  last_error: string | null
  created_at: string
  updated_at: string
  sent_at: string | null
}

export type NotificationStatusSummary = {
  reminder_id: string
  status: NotificationStatus
  attempt_count: number
  last_error: string | null
  sent_at: string | null
}

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '13.0.5'
  }
  public: {
    Tables: {
      reminders: {
        Row: Reminder
        Insert: ReminderInsert & { user_id?: string }
        Update: ReminderUpdate
        Relationships: []
      }
      reminder_notifications: {
        Row: ReminderNotification
        Insert: Partial<ReminderNotification>
        Update: Partial<ReminderNotification>
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      list_my_notification_statuses: {
        Args: Record<string, never>
        Returns: NotificationStatusSummary[]
      }
      requeue_failed_notification: {
        Args: { p_reminder_id: string }
        Returns: undefined
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}

