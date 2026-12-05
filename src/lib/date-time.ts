import { fromZonedTime, toZonedTime, formatInTimeZone, getTimezoneOffset } from 'date-fns-tz'

export class InvalidLocalTimeError extends Error {
  constructor() {
    super('This local time does not exist because of a daylight saving time change. Please choose a different time.')
  }
}

export class AmbiguousLocalTimeError extends Error {
  readonly earlierUtc: Date
  readonly laterUtc: Date

  constructor(earlierUtc: Date, laterUtc: Date) {
    super('This local time occurs twice because of a daylight saving time change. Please confirm which occurrence you mean.')
    this.earlierUtc = earlierUtc
    this.laterUtc = laterUtc
  }
}

const WALL_CLOCK_FORMAT = "yyyy-MM-dd'T'HH:mm"

/**
 * Converts a local date/time string (as entered in the form) interpreted in
 * `timezone` to a UTC Date. Throws InvalidLocalTimeError if the wall-clock
 * time does not exist (spring-forward gap), or AmbiguousLocalTimeError if it
 * occurs twice (fall-back overlap) and no explicit occurrence was chosen.
 *
 * `preferLaterOccurrence` lets the caller resolve an ambiguous time after the
 * user has confirmed which occurrence they mean.
 */
export function localWallTimeToUtc(
  localDateTime: string,
  timezone: string,
  options?: { preferLaterOccurrence?: boolean },
): Date {
  const naiveUtc = fromZonedTime(localDateTime, timezone)

  const roundTrip = formatInTimeZone(naiveUtc, timezone, WALL_CLOCK_FORMAT)
  if (roundTrip !== localDateTime) {
    throw new InvalidLocalTimeError()
  }

  // Check whether the same wall-clock time also maps to a different UTC
  // instant one hour away (the classic fall-back overlap).
  const oneHourMs = 60 * 60 * 1000
  const candidateOffsets = [naiveUtc.getTime() - oneHourMs, naiveUtc.getTime() + oneHourMs]

  for (const candidateMs of candidateOffsets) {
    const candidate = new Date(candidateMs)
    const candidateWallTime = formatInTimeZone(candidate, timezone, WALL_CLOCK_FORMAT)
    if (candidateWallTime === localDateTime && candidate.getTime() !== naiveUtc.getTime()) {
      if (options?.preferLaterOccurrence !== undefined) {
        const earlier = candidate.getTime() < naiveUtc.getTime() ? candidate : naiveUtc
        const later = candidate.getTime() < naiveUtc.getTime() ? naiveUtc : candidate
        return options.preferLaterOccurrence ? later : earlier
      }
      const earlier = candidate.getTime() < naiveUtc.getTime() ? candidate : naiveUtc
      const later = candidate.getTime() < naiveUtc.getTime() ? naiveUtc : candidate
      throw new AmbiguousLocalTimeError(earlier, later)
    }
  }

  return naiveUtc
}

export function formatReminderDateTime(utcIso: string, timezone: string): string {
  return formatInTimeZone(new Date(utcIso), timezone, "MMMM d, yyyy 'at' h:mm a")
}

export function utcToZonedWallTime(utcIso: string, timezone: string): { date: string; time: string } {
  const zoned = toZonedTime(new Date(utcIso), timezone)
  const date = formatInTimeZone(zoned, timezone, 'yyyy-MM-dd')
  const time = formatInTimeZone(zoned, timezone, 'HH:mm')
  return { date, time }
}

export function detectBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    return 'UTC'
  }
}

export function listSupportedTimezones(): string[] {
  if (typeof Intl.supportedValuesOf === 'function') {
    return Intl.supportedValuesOf('timeZone')
  }
  return [detectBrowserTimezone(), 'UTC']
}

export function currentUtcOffsetLabel(timezone: string): string {
  const offsetMinutes = getTimezoneOffset(timezone) / 60000
  const sign = offsetMinutes >= 0 ? '+' : '-'
  const abs = Math.abs(offsetMinutes)
  const hours = Math.floor(abs / 60)
  const minutes = abs % 60
  return `UTC${sign}${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}
