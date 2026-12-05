import { describe, expect, it } from 'vitest'
import {
  AmbiguousLocalTimeError,
  InvalidLocalTimeError,
  currentUtcOffsetLabel,
  localWallTimeToUtc,
} from '../lib/date-time'

describe('localWallTimeToUtc', () => {
  it('converts a normal local time to the correct UTC instant', () => {
    // 2026-06-15 09:00 America/Chicago (CDT, UTC-5) => 14:00 UTC
    const utc = localWallTimeToUtc('2026-06-15T09:00', 'America/Chicago')
    expect(utc.toISOString()).toBe('2026-06-15T14:00:00.000Z')
  })

  it('throws InvalidLocalTimeError for a spring-forward gap', () => {
    // US clocks spring forward on 2026-03-08: 02:00-03:00 does not exist.
    expect(() => localWallTimeToUtc('2026-03-08T02:30', 'America/Chicago')).toThrow(
      InvalidLocalTimeError,
    )
  })

  it('throws AmbiguousLocalTimeError for a fall-back overlap without a preference', () => {
    // US clocks fall back on 2026-11-01: 01:30 occurs twice.
    expect(() => localWallTimeToUtc('2026-11-01T01:30', 'America/Chicago')).toThrow(
      AmbiguousLocalTimeError,
    )
  })

  it('resolves the ambiguous fall-back time using the given preference', () => {
    const earlier = localWallTimeToUtc('2026-11-01T01:30', 'America/Chicago', {
      preferLaterOccurrence: false,
    })
    const later = localWallTimeToUtc('2026-11-01T01:30', 'America/Chicago', {
      preferLaterOccurrence: true,
    })
    expect(later.getTime() - earlier.getTime()).toBe(60 * 60 * 1000)
  })

  it('handles UTC date boundaries correctly', () => {
    // 2026-01-01 00:30 in a UTC+5:30 zone should fall on the previous UTC day.
    const utc = localWallTimeToUtc('2026-01-01T00:30', 'Asia/Kolkata')
    expect(utc.toISOString()).toBe('2025-12-31T19:00:00.000Z')
  })

  it('computes the current UTC offset label for a timezone', () => {
    expect(currentUtcOffsetLabel('UTC')).toBe('UTC+00:00')
  })
})
