import { Calendar, CheckCircle2, Mail, Pencil, RotateCcw, Trash2, XCircle } from 'lucide-react'
import type { NotificationStatusSummary, Reminder } from '../../types/database.types'
import { formatReminderDateTime } from '../../lib/date-time'

const STATUS_STYLES: Record<Reminder['status'] | 'overdue', string> = {
  pending: 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300',
  overdue: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300',
  completed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300',
  cancelled: 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400',
}

function deriveDisplayStatus(reminder: Reminder): Reminder['status'] | 'overdue' {
  if (reminder.status === 'pending' && new Date(reminder.scheduled_at) < new Date()) {
    return 'overdue'
  }
  return reminder.status
}

export function ReminderCard({
  reminder,
  notificationStatus,
  onEdit,
  onComplete,
  onCancel,
  onDelete,
  onRetryNotification,
}: {
  reminder: Reminder
  notificationStatus?: NotificationStatusSummary
  onEdit: () => void
  onComplete: () => void
  onCancel: () => void
  onDelete: () => void
  onRetryNotification: () => void
}) {
  const displayStatus = deriveDisplayStatus(reminder)
  const isActionable = reminder.status === 'pending'

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-medium text-slate-900 dark:text-slate-100">{reminder.title}</h3>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[displayStatus]}`}
        >
          {displayStatus}
        </span>
      </div>

      {reminder.description && (
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{reminder.description}</p>
      )}

      <div className="mt-3 flex items-center gap-1.5 text-sm text-slate-500 dark:text-slate-400">
        <Calendar className="h-4 w-4" aria-hidden />
        <span>{formatReminderDateTime(reminder.scheduled_at, reminder.timezone)}</span>
      </div>

      {notificationStatus && (
        <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <Mail className="h-3.5 w-3.5" aria-hidden />
          <span className="capitalize">Email: {notificationStatus.status}</span>
          {notificationStatus.status === 'failed' && (
            <button
              type="button"
              onClick={onRetryNotification}
              className="flex items-center gap-1 text-indigo-600 hover:underline dark:text-indigo-400"
            >
              <RotateCcw className="h-3 w-3" aria-hidden />
              Retry
            </button>
          )}
        </div>
      )}

      <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        {isActionable && (
          <>
            <button
              type="button"
              onClick={onEdit}
              className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden />
              Edit
            </button>
            <button
              type="button"
              onClick={onComplete}
              className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-500/10"
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
              Complete
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-500/10"
            >
              <XCircle className="h-3.5 w-3.5" aria-hidden />
              Cancel
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onDelete}
          className="ml-auto flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
          Delete
        </button>
      </div>
    </div>
  )
}
