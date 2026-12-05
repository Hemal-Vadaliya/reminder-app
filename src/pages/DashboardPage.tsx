import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { Header } from '../components/layout/Header'
import { Modal } from '../components/ui/Modal'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { ReminderForm, type ReminderFormSubmitValues } from '../components/reminders/ReminderForm'
import { ReminderCard } from '../components/reminders/ReminderCard'
import { SummaryCards } from '../components/reminders/SummaryCards'
import { useReminders } from '../hooks/useReminders'
import type { Reminder } from '../types/database.types'

type Filter = 'all' | 'upcoming' | 'overdue' | 'completed' | 'cancelled'

function matchesFilter(reminder: Reminder, filter: Filter): boolean {
  const isOverdue = reminder.status === 'pending' && new Date(reminder.scheduled_at) < new Date()
  switch (filter) {
    case 'all':
      return true
    case 'upcoming':
      return reminder.status === 'pending' && !isOverdue
    case 'overdue':
      return isOverdue
    case 'completed':
      return reminder.status === 'completed'
    case 'cancelled':
      return reminder.status === 'cancelled'
  }
}

export function DashboardPage() {
  const { reminders, notificationStatuses, isLoading, error, create, update, complete, cancel, remove, retryNotification } =
    useReminders()
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [formState, setFormState] = useState<'closed' | 'create' | Reminder>('closed')
  const [pendingDelete, setPendingDelete] = useState<Reminder | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const filteredReminders = useMemo(() => {
    const query = search.trim().toLowerCase()
    return reminders.filter((reminder) => {
      if (!matchesFilter(reminder, filter)) return false
      if (!query) return true
      return (
        reminder.title.toLowerCase().includes(query) ||
        (reminder.description ?? '').toLowerCase().includes(query)
      )
    })
  }, [reminders, filter, search])

  async function handleCreateOrEdit(values: ReminderFormSubmitValues) {
    setActionError(null)
    try {
      if (formState !== 'closed' && formState !== 'create') {
        await update(formState.id, {
          title: values.title,
          description: values.description,
          scheduled_at: values.scheduledAtUtc,
          timezone: values.timezone,
        })
      } else {
        await create({
          title: values.title,
          description: values.description,
          scheduled_at: values.scheduledAtUtc,
          timezone: values.timezone,
        })
      }
      setFormState('closed')
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to save reminder')
    }
  }

  async function handleAction(action: 'complete' | 'cancel', reminder: Reminder) {
    setActionError(null)
    try {
      if (action === 'complete') await complete(reminder.id)
      else await cancel(reminder.id)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to update reminder')
    }
  }

  async function handleDeleteConfirmed() {
    if (!pendingDelete) return
    setActionError(null)
    try {
      await remove(pendingDelete.id)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to delete reminder')
    } finally {
      setPendingDelete(null)
    }
  }

  async function handleRetryNotification(reminder: Reminder) {
    setActionError(null)
    try {
      await retryNotification(reminder.id)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to retry notification')
    }
  }

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: 'All' },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'overdue', label: 'Overdue' },
    { key: 'completed', label: 'Completed' },
    { key: 'cancelled', label: 'Cancelled' },
  ]

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950">
      <Header onCreateReminder={() => setFormState('create')} />

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6">
        <SummaryCards reminders={reminders} />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1 overflow-x-auto">
            {filters.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                  filter === f.key
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden
            />
            <input
              type="search"
              placeholder="Search reminders"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 sm:w-64 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>
        </div>

        {actionError && <p className="text-sm text-red-600">{actionError}</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}

        {isLoading ? (
          <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Loading reminders...
          </p>
        ) : filteredReminders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white py-16 text-center dark:border-slate-700 dark:bg-slate-900">
            <p className="text-slate-500 dark:text-slate-400">
              {reminders.length === 0
                ? 'No reminders yet. Create your first reminder to get started.'
                : 'No reminders match this filter or search.'}
            </p>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {filteredReminders.map((reminder) => (
              <ReminderCard
                key={reminder.id}
                reminder={reminder}
                notificationStatus={notificationStatuses[reminder.id]}
                onEdit={() => setFormState(reminder)}
                onComplete={() => handleAction('complete', reminder)}
                onCancel={() => handleAction('cancel', reminder)}
                onDelete={() => setPendingDelete(reminder)}
                onRetryNotification={() => handleRetryNotification(reminder)}
              />
            ))}
          </div>
        )}
      </main>

      {formState !== 'closed' && (
        <Modal
          title={formState === 'create' ? 'New reminder' : 'Edit reminder'}
          onClose={() => setFormState('closed')}
        >
          <ReminderForm
            initialReminder={formState === 'create' ? undefined : formState}
            onSubmit={handleCreateOrEdit}
            onCancel={() => setFormState('closed')}
          />
        </Modal>
      )}

      {pendingDelete && (
        <ConfirmDialog
          title="Delete reminder"
          message={`Are you sure you want to delete "${pendingDelete.title}"? This cannot be undone.`}
          confirmLabel="Delete"
          danger
          onConfirm={handleDeleteConfirmed}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </div>
  )
}
