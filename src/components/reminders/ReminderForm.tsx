import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { reminderFormSchema, type ReminderFormValues } from '../../lib/validation'
import {
  AmbiguousLocalTimeError,
  InvalidLocalTimeError,
  detectBrowserTimezone,
  listSupportedTimezones,
  localWallTimeToUtc,
} from '../../lib/date-time'
import type { Reminder } from '../../types/database.types'

export interface ReminderFormSubmitValues {
  title: string
  description: string | null
  scheduledAtUtc: string
  timezone: string
}

interface ReminderFormProps {
  initialReminder?: Reminder
  onSubmit: (values: ReminderFormSubmitValues) => Promise<void>
  onCancel: () => void
}

const inputClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100'
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300'

export function ReminderForm({ initialReminder, onSubmit, onCancel }: ReminderFormProps) {
  const timezones = useMemo(() => listSupportedTimezones(), [])
  const [serverError, setServerError] = useState<string | null>(null)
  const [ambiguity, setAmbiguity] = useState<{
    values: ReminderFormValues
    earlierUtc: Date
    laterUtc: Date
  } | null>(null)

  const defaultTimezone = initialReminder?.timezone ?? detectBrowserTimezone()
  const defaultDate = initialReminder
    ? initialReminder.scheduled_at.slice(0, 10)
    : ''
  const defaultTime = initialReminder
    ? new Date(initialReminder.scheduled_at).toISOString().slice(11, 16)
    : ''

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ReminderFormValues>({
    resolver: zodResolver(reminderFormSchema),
    defaultValues: {
      title: initialReminder?.title ?? '',
      description: initialReminder?.description ?? '',
      date: defaultDate,
      time: defaultTime,
      timezone: defaultTimezone,
    },
  })

  async function resolveAndSubmit(values: ReminderFormValues, preferLaterOccurrence?: boolean) {
    setServerError(null)
    try {
      const localDateTime = `${values.date}T${values.time}`
      const utcDate = localWallTimeToUtc(localDateTime, values.timezone, {
        preferLaterOccurrence,
      })
      await onSubmit({
        title: values.title,
        description: values.description?.trim() ? values.description.trim() : null,
        scheduledAtUtc: utcDate.toISOString(),
        timezone: values.timezone,
      })
    } catch (error) {
      if (error instanceof InvalidLocalTimeError) {
        setServerError(error.message)
        return
      }
      if (error instanceof AmbiguousLocalTimeError) {
        setAmbiguity({ values, earlierUtc: error.earlierUtc, laterUtc: error.laterUtc })
        return
      }
      setServerError(error instanceof Error ? error.message : 'Unable to save reminder')
    }
  }

  if (ambiguity) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-700 dark:text-slate-300">
          This local time occurs twice today because of a daylight saving time change. Which
          occurrence did you mean?
        </p>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            onClick={() => {
              const values = ambiguity.values
              setAmbiguity(null)
              void resolveAndSubmit(values, false)
            }}
          >
            Earlier occurrence ({ambiguity.earlierUtc.toLocaleString()})
          </button>
          <button
            type="button"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            onClick={() => {
              const values = ambiguity.values
              setAmbiguity(null)
              void resolveAndSubmit(values, true)
            }}
          >
            Later occurrence ({ambiguity.laterUtc.toLocaleString()})
          </button>
          <button
            type="button"
            className="rounded-lg px-4 py-2 text-sm text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800"
            onClick={() => setAmbiguity(null)}
          >
            Cancel
          </button>
        </div>
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit((values) => resolveAndSubmit(values))}
      className="space-y-4"
      noValidate
    >
      <div>
        <label htmlFor="title" className={labelClasses}>
          Title
        </label>
        <input id="title" maxLength={200} className={inputClasses} {...register('title')} />
        {errors.title && <p className="mt-1 text-sm text-red-600">{errors.title.message}</p>}
      </div>

      <div>
        <label htmlFor="description" className={labelClasses}>
          Description
        </label>
        <textarea
          id="description"
          rows={3}
          className={inputClasses}
          {...register('description')}
        />
        {errors.description && (
          <p className="mt-1 text-sm text-red-600">{errors.description.message}</p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="date" className={labelClasses}>
            Date
          </label>
          <input id="date" type="date" className={inputClasses} {...register('date')} />
          {errors.date && <p className="mt-1 text-sm text-red-600">{errors.date.message}</p>}
        </div>
        <div>
          <label htmlFor="time" className={labelClasses}>
            Time
          </label>
          <input id="time" type="time" className={inputClasses} {...register('time')} />
          {errors.time && <p className="mt-1 text-sm text-red-600">{errors.time.message}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="timezone" className={labelClasses}>
          Timezone
        </label>
        <select id="timezone" className={inputClasses} {...register('timezone')}>
          {timezones.map((tz) => (
            <option key={tz} value={tz}>
              {tz}
            </option>
          ))}
        </select>
        {errors.timezone && (
          <p className="mt-1 text-sm text-red-600">{errors.timezone.message}</p>
        )}
      </div>

      {serverError && <p className="text-sm text-red-600">{serverError}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? 'Saving...' : 'Save reminder'}
        </button>
      </div>
    </form>
  )
}
