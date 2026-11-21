import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createUserRaycastLocalDateCalendar,
  parseUserRaycastDateExpression,
  userRaycastDateSuggestions,
  type UserRaycastDateExpressionContext,
} from '../src/user-raycast-date-expression.ts'

function inZone<T>(zone: string, run: () => T): T {
  const previous = process.env.TZ
  try {
    process.env.TZ = zone
    return run()
  } finally {
    if (previous === undefined) delete process.env.TZ
    else process.env.TZ = previous
  }
}

const context = (now: string, dateOrder?: 'mdy' | 'dmy' | 'ymd', type: 'date' | 'date_time' = 'date_time'): UserRaycastDateExpressionContext => ({
  now: Date.parse(now),
  calendar: createUserRaycastLocalDateCalendar(dateOrder),
  type,
})

test('relative calendar days cross spring DST by date while elapsed hours preserve duration', () => inZone('America/New_York', () => {
  const current = context('2026-03-07T17:00:00.000Z')
  assert.equal(parseUserRaycastDateExpression('in 1 day', current), '2026-03-08')
  assert.equal(parseUserRaycastDateExpression('in 24h', current), '2026-03-08T17:00:00.000Z')
  assert.equal(parseUserRaycastDateExpression('tomorrow at02:30', current), undefined, 'a wall time skipped by the spring-forward transition is not normalized')
}))

test('a skipped midnight resolves a full day to the first local instant but rejects timed midnight', () => inZone('America/Sao_Paulo', () => {
  const current = context('2018-11-03T15:00:00.000Z')
  assert.equal(parseUserRaycastDateExpression('tomorrow', current), '2018-11-04')
  assert.equal(current.calendar.instant({ year: 2018, month: 11, day: 4, hour: 0, minute: 0, second: 0, millisecond: 0 }, true), Date.parse('2018-11-04T03:00:00.000Z'))
  assert.equal(parseUserRaycastDateExpression('tomorrow at00:00', current), undefined)
}))

test('a whole skipped local calendar day has no date-only or timed suggestion', () => inZone('Pacific/Apia', () => {
  const current = context('2011-12-29T22:00:00.000Z')
  assert.equal(parseUserRaycastDateExpression('tomorrow', current), undefined)
  assert.equal(parseUserRaycastDateExpression('tomorrow at12:00', current), undefined)
}))

test('canonical ISO instants keep the exact instant during a repeated fall-back hour', () => inZone('America/New_York', () => {
  const current = context('2026-10-31T16:00:00.000Z')
  const repeatedHour = '2026-11-01T06:30:15.123Z'
  assert.equal(parseUserRaycastDateExpression(repeatedHour, current), repeatedHour)
}))

test('a time-only phrase uses the still-future occurrence in a repeated hour before moving to tomorrow', () => inZone('America/New_York', () => {
  assert.equal(parseUserRaycastDateExpression('1:30', context('2026-11-01T05:45:00.000Z')), '2026-11-01T06:30:00.000Z')
  assert.equal(parseUserRaycastDateExpression('1:30', context('2026-11-01T06:45:00.000Z')), '2026-11-02T06:30:00.000Z')
  assert.equal(parseUserRaycastDateExpression('today at1:30', context('2026-11-01T05:45:00.000Z')), '2026-11-01T05:30:00.000Z', 'an explicit calendar date keeps the normal earlier-fold interpretation')
}))

test('date fields parse the long and short weekday names displayed by the local calendar', () => inZone('UTC', () => {
  const now = Date.parse('2026-10-19T10:00:00Z')
  for (const [locale, long, short] of [
    ['zh-CN', '星期三', '周三'],
    ['fr-FR', 'mercredi', 'mer.'],
    ['he-IL', 'יום רביעי', 'יום ד׳'],
  ] as const) {
    const current: UserRaycastDateExpressionContext = { now, type: 'date_time', calendar: createUserRaycastLocalDateCalendar('dmy', locale) }
    const option = userRaycastDateSuggestions(current).find(choice => choice.value === '2026-10-21')
    assert.equal(option?.title, long, locale)
    for (const name of [long, short, 'Wed']) {
      assert.equal(parseUserRaycastDateExpression(name, current), '2026-10-21', name)
      assert.equal(parseUserRaycastDateExpression('next ' + name + ' 7pm', current), '2026-10-21T19:00:00.000Z', name)
    }
  }
}))

test('numeric dates use the injected order and month or year increments clamp to month end', () => inZone('UTC', () => {
  assert.equal(parseUserRaycastDateExpression('03/04/2026', context('2026-01-01T12:00:00.000Z', 'mdy')), '2026-03-04')
  assert.equal(parseUserRaycastDateExpression('03/04/2026', context('2026-01-01T12:00:00.000Z', 'dmy')), '2026-04-03')
  assert.equal(parseUserRaycastDateExpression('2026/03/04', context('2026-01-01T12:00:00.000Z', 'ymd')), '2026-03-04')
  assert.equal(parseUserRaycastDateExpression('in 1 month', context('2026-01-31T12:00:00.000Z')), '2026-02-28')
  assert.equal(parseUserRaycastDateExpression('in 1 year', context('2024-02-29T12:00:00.000Z')), '2025-02-28')
}))
