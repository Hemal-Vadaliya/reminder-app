import type { Reminder } from '../../types/database.types'

function isOverdue(reminder: Reminder) {
  return reminder.status === 'pending' && new Date(reminder.scheduled_at) < new Date()
}

function isDueToday(reminder: Reminder) {
  if (reminder.status !== 'pending') return false
  const now = new Date()
  const scheduled = new Date(reminder.scheduled_at)
  return (
    scheduled.getFullYear() === now.getFullYear() &&
    scheduled.getMonth() === now.getMonth() &&
    scheduled.getDate() === now.getDate()
  )
}

export function SummaryCards({ reminders }: { reminders: Reminder[] }) {
  const upcoming = reminders.filter((r) => r.status === 'pending' && !isOverdue(r)).length
  const dueToday = reminders.filter(isDueToday).length
  const overdue = reminders.filter(isOverdue).length
  const completed = reminders.filter((r) => r.status === 'completed').length

  const cards = [
    { label: 'Upcoming', value: upcoming },
    { label: 'Due today', value: dueToday },
    { label: 'Overdue', value: overdue },
    { label: 'Completed', value: completed },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {cards.map((card) => (
        <div key={card.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <p className="text-sm text-slate-500 dark:text-slate-400">{card.label}</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">{card.value}</p>
        </div>
      ))}
    </div>
  )
}
