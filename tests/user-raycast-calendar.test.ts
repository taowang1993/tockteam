import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastLocalDateCalendar, type UserRaycastDateExpressionContext } from '../src/user-raycast-date-expression.ts'
import {
  userRaycastCalendarDate,
  userRaycastCalendarDays,
  userRaycastCalendarSelection,
  userRaycastCalendarShift,
  userRaycastCalendarValue,
} from '../src/user-raycast-calendar.ts'

function inZone<T>(zone: string, run: () => T): T {
  const previous = process.env.TZ
  try { process.env.TZ = zone; return run() }
  finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
}

function context(now: string, type: 'date' | 'date_time' = 'date_time', min?: string, max?: string): UserRaycastDateExpressionContext {
  return { now: Date.parse(now), calendar: createUserRaycastLocalDateCalendar('ymd'), type, ...(min ? { min } : {}), ...(max ? { max } : {}) }
}

test('civil arithmetic clamps month ends and respects Gregorian and JavaScript date limits', () => {
  assert.equal(userRaycastCalendarDate('0001-01-01')?.toISOString(), '0001-01-01T00:00:00.000Z')
  assert.equal(userRaycastCalendarDate('0000-01-01'), undefined)
  assert.equal(userRaycastCalendarShift('2024-01-31', 1, 'month'), '2024-02-29')
  assert.equal(userRaycastCalendarShift('2023-01-31', 1, 'month'), '2023-02-28')
  assert.equal(userRaycastCalendarShift('2024-03-31', -1, 'month'), '2024-02-29')
  assert.equal(userRaycastCalendarShift('0001-01-31', 1, 'month'), '0001-02-28')
  assert.equal(userRaycastCalendarShift('0001-12-31', 1, 'day'), '0002-01-01')
  assert.equal(userRaycastCalendarShift('10000-12-31', 1, 'day'), '10001-01-01')
  assert.equal(userRaycastCalendarShift('275760-08-31', 1, 'month'), '275760-09-13')
  assert.equal(userRaycastCalendarShift('275760-09-13', 1, 'day'), undefined)
  assert.equal(userRaycastCalendarShift('275760-09-13', 1, 'month'), undefined)
  assert.equal(userRaycastCalendarShift('2024-01-01', 1.5, 'day'), undefined)
})

test('calendar weeks are six complete rows aligned to the requested weekday', () => {
  const sunday = userRaycastCalendarDays('2026-10-19')
  const monday = userRaycastCalendarDays('2026-10-19', 1)
  assert.equal(sunday.length, 42)
  assert.equal(monday.length, 42)
  assert.equal(sunday[0], '2026-09-27')
  assert.equal(sunday[41], '2026-11-07')
  assert.equal(monday[0], '2026-09-28')
  assert.equal(monday[41], '2026-11-08')
  assert.deepEqual(sunday.slice(0, 7), ['2026-09-27', '2026-09-28', '2026-09-29', '2026-09-30', '2026-10-01', '2026-10-02', '2026-10-03'])
  assert.deepEqual(userRaycastCalendarDays('2026-10-19', 7), [])
  assert.deepEqual(userRaycastCalendarDays('not-a-day'), [])
})

test('selection is derived from the injected value or clock without reading the machine clock', () => {
  let partsCalls = 0
  const fixed: UserRaycastDateExpressionContext = {
    now: Date.parse('2001-02-03T04:05:06.000Z'), type: 'date_time',
    calendar: {
      dateOrder: 'ymd',
      parts(instant) {
        partsCalls++
        const date = new Date(instant)
        return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate(), hour: date.getUTCHours(), minute: date.getUTCMinutes(), second: date.getUTCSeconds(), millisecond: date.getUTCMilliseconds() }
      },
      instant: () => undefined,
    },
  }
  assert.equal(userRaycastCalendarSelection(undefined, fixed), '2001-02-03')
  assert.equal(userRaycastCalendarSelection(null, fixed), '2001-02-03')
  assert.equal(userRaycastCalendarSelection('2024-02-29T23:59:58.321Z', fixed), '2024-02-29')
  assert.equal(userRaycastCalendarSelection('2024-02-29', fixed), '2024-02-29')
  assert.equal(userRaycastCalendarSelection('invalid', fixed), '2001-02-03')
  assert.equal(partsCalls, 4)
})

test('date, timed, and all-day values keep their distinct forms and inclusive bounds', () => inZone('UTC', () => {
  const dateContext = context('2026-10-19T14:15:16.000Z', 'date', '2026-10-19', '2026-10-20')
  assert.equal(userRaycastCalendarValue('2026-10-19', undefined, dateContext), '2026-10-19')
  assert.equal(userRaycastCalendarValue('2026-10-20', undefined, dateContext), '2026-10-20')
  assert.equal(userRaycastCalendarValue('2026-10-21', undefined, dateContext), undefined)
  const timed = context('2026-10-19T14:15:16.000Z', 'date_time', '2026-10-19T14:15:16.000Z', '2026-10-20T14:15:16.000Z')
  assert.equal(userRaycastCalendarValue('2026-10-19', '2026-10-19T14:15:16.000Z', timed, false), '2026-10-19T14:15:16.000Z')
  assert.equal(userRaycastCalendarValue('2026-10-20', '2026-10-19T14:15:16.000Z', timed, false), '2026-10-20T14:15:16.000Z')
  assert.equal(userRaycastCalendarValue('2026-10-18', '2026-10-19T14:15:16.000Z', timed, false), undefined)
  assert.equal(userRaycastCalendarValue('2026-10-21', '2026-10-19T14:15:16.000Z', timed, false), undefined)
  const allDay = context('2026-10-19T14:15:16.000Z', 'date_time')
  assert.equal(userRaycastCalendarValue('2026-10-20', '2026-10-19T14:15:16.000Z', allDay, true), '2026-10-20')
}))

test('same-day fold and subseconds are preserved while changed days retain wall time safely', () => inZone('America/New_York', () => {
  const repeated = context('2024-11-03T05:45:00.000Z')
  const laterFold = '2024-11-03T06:30:15.123Z'
  assert.equal(userRaycastCalendarValue('2024-11-03', laterFold, repeated, false), laterFold)
  assert.equal(userRaycastCalendarValue('2024-11-04', '2024-11-02T05:30:00.456Z', repeated, false), '2024-11-04T06:30:00.456Z')
  assert.equal(userRaycastCalendarValue('2024-03-10', '2024-03-09T07:30:00.456Z', context('2024-03-09T12:00:00.000Z'), false), undefined, 'a nonexistent 02:30 local wall time is rejected')
}))

test('a whole skipped local day cannot be selected as either timed or all-day', () => inZone('Pacific/Apia', () => {
  const ctx = context('2011-12-29T22:00:00.000Z')
  assert.equal(userRaycastCalendarValue('2011-12-30', '2011-12-29T22:00:00.000Z', ctx, false), undefined)
  assert.equal(userRaycastCalendarValue('2011-12-30', '2011-12-29T22:00:00.000Z', ctx, true), undefined)
}))
