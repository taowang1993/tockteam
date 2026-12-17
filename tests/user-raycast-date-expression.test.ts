import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseUserRaycastDateExpression, userRaycastDateSuggestions, type UserRaycastDateCalendar, type UserRaycastDateExpressionContext } from '../src/user-raycast-date-expression.ts'

// A deliberately non-local calendar proves that the parser receives its calendar and clock.
const utc: UserRaycastDateCalendar = {
  dateOrder: 'dmy',
  parts(instant) {
    const date = new Date(instant)
    return Number.isFinite(date.getTime()) ? { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate(), hour: date.getUTCHours(), minute: date.getUTCMinutes(), second: date.getUTCSeconds(), millisecond: date.getUTCMilliseconds() } : undefined
  },
  instant(parts, fullDay) {
    const date = new Date(0)
    date.setUTCFullYear(parts.year, parts.month - 1, parts.day)
    date.setUTCHours(fullDay ? 0 : parts.hour, fullDay ? 0 : parts.minute, fullDay ? 0 : parts.second, fullDay ? 0 : parts.millisecond)
    const actual = this.parts(date.getTime())
    return actual && actual.year === parts.year && actual.month === parts.month && actual.day === parts.day ? date.getTime() : undefined
  },
}
const context = (overrides: Partial<UserRaycastDateExpressionContext> = {}): UserRaycastDateExpressionContext => ({ now: Date.parse('2026-10-19T10:35:15.123Z'), calendar: utc, type: 'date_time', ...overrides })

test('date phrases distinguish an all-day tomorrow from tomorrow at an explicit time', () => {
  assert.equal(parseUserRaycastDateExpression('tomorrow', context()), '2026-10-20')
  assert.equal(parseUserRaycastDateExpression('tomorrow at10am', context()), '2026-10-20T10:00:00.000Z')
})

test('documented relative, weekday, month-name and future-time phrases use the supplied clock', () => {
  for (const [phrase, expected] of [
    ['in3days', '2026-10-22'], ['next friday', '2026-10-23'], ['25dec', '2026-12-25'],
    ['in1h and10min', '2026-10-19T11:45:15.123Z'], ['8am', '2026-10-20T08:00:00.000Z'],
    ['10:36', '2026-10-19T10:36:00.000Z'], ['tomorrow at10', '2026-10-20T10:00:00.000Z'],
    ['in 1 month', '2026-11-19'], ['2 weeks ago', '2026-10-05'],
  ]) assert.equal(parseUserRaycastDateExpression(phrase!, context()), expected, phrase)
})

test('shorthand dates mean Tomorrow with or without an explicit time', () => {
  assert.equal(parseUserRaycastDateExpression('tmr', context()), '2026-10-20')
  assert.equal(parseUserRaycastDateExpression('tmr at10am', context()), '2026-10-20T10:00:00.000Z')
})

test('month names accept unambiguous prefixes of at least three letters in either order', () => {
  for (const [phrase, expected] of [
    ['5 Sept', '2027-09-05'],
    ['Novem 4', '2026-11-04'],
    ['5 Sept 2027 at 7pm', '2027-09-05T19:00:00.000Z'],
  ] as const) assert.equal(parseUserRaycastDateExpression(phrase, context()), expected, phrase)

  for (const phrase of ['Se 5', '5 Septx', 'next Frid']) {
    assert.equal(parseUserRaycastDateExpression(phrase, context()), undefined, phrase)
  }
})

test('calendar durations without a preposition are forward dates and can carry a clock', () => {
  for (const [phrase, expected] of [
    ['3 days', '2026-10-22'], ['1 week', '2026-10-26'], ['2 months', '2026-12-19'], ['1 year', '2027-10-19'],
    ['3 days at 9am', '2026-10-22T09:00:00.000Z'], ['2 weeks 15:30', '2026-11-02T15:30:00.000Z'],
  ] as const) assert.equal(parseUserRaycastDateExpression(phrase, context()), expected, phrase)
  assert.equal(parseUserRaycastDateExpression('3 days at 9am', context({ type: 'date' })), '2026-10-22')
  assert.equal(parseUserRaycastDateExpression('3 days', context({ max: '2026-10-21' })), undefined)
  for (const phrase of ['3', '1.5 days', '3 dayz', '3 days later today']) {
    assert.equal(parseUserRaycastDateExpression(phrase, context()), undefined, phrase)
  }
})

test('a trailing clock retains the named calendar day and the exact time', () => {
  for (const [phrase, expected] of [
    ['tomorrow 10am', '2026-10-20T10:00:00.000Z'], ['25 Dec 10:30 pm', '2026-12-25T22:30:00.000Z'],
    ['next Friday 08:30:15.123', '2026-10-23T08:30:15.123Z'],
  ] as const) assert.equal(parseUserRaycastDateExpression(phrase, context()), expected, phrase)
  assert.equal(parseUserRaycastDateExpression('tmr 10am', context({ type: 'date' })), '2026-10-20')
  assert.equal(parseUserRaycastDateExpression('tomorrow 10am', context({ min: '2026-10-20T10:01:00.000Z' })), undefined)
  for (const phrase of ['tomorrow 10', 'tomorrow 8am 9am', 'tomorrow 8am at9am', '8am 9am', 'tomorrow 13pm', 'tomorrow 12:70']) {
    assert.equal(parseUserRaycastDateExpression(phrase, context()), undefined, phrase)
  }
})

test('local ISO date-times work when only timed calendar conversion is available', () => {
  const calendar: UserRaycastDateCalendar = {
    ...utc,
    instant(parts, fullDay) { return fullDay ? undefined : utc.instant(parts, false) },
  }
  for (const phrase of ['2026-10-20 08:30', '2026-10-20T08:30']) {
    assert.equal(parseUserRaycastDateExpression(phrase, context({ calendar })), '2026-10-20T08:30:00.000Z', phrase)
  }
})

test('quick choices share the parser clock, day intent and inclusive range limits', () => {
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' })
  const upcoming = ['2026-10-21', '2026-10-22', '2026-10-23', '2026-10-24'].map((value, index) => ({
    id: `weekday-${index + 2}`, title: weekday.format(new Date(value)), value,
  }))
  assert.deepEqual(userRaycastDateSuggestions(context()), [
    { id: 'none', title: 'No Date', value: null },
    { id: 'now', title: 'Now', value: '2026-10-19T10:35:15.123Z' },
    { id: 'today', title: 'Today', value: '2026-10-19' },
    { id: 'tomorrow', title: 'Tomorrow', value: '2026-10-20' },
    { id: 'yesterday', title: 'Yesterday', value: '2026-10-18' },
    ...upcoming,
  ])
  assert.deepEqual(userRaycastDateSuggestions(context({ type: 'date' })).map(item => item.id), ['none', 'today', 'tomorrow', 'yesterday', ...upcoming.map(item => item.id)])
  const bounded = context({ min: '2026-10-19T10:35:15.123Z', max: '2026-10-20' })
  assert.deepEqual(userRaycastDateSuggestions(bounded).map(item => item.id), ['none', 'now', 'tomorrow'])
  const fridayOnly = context({ type: 'date', min: '2026-10-23', max: '2026-10-23' })
  assert.deepEqual(userRaycastDateSuggestions(fridayOnly), [{ id: 'none', title: 'No Date', value: null }, upcoming[2]])
  assert.equal(parseUserRaycastDateExpression('today', bounded), undefined)
  assert.equal(parseUserRaycastDateExpression('now', bounded), bounded.min)
  assert.equal(parseUserRaycastDateExpression('tomorrow', bounded), bounded.max)
  assert.equal(parseUserRaycastDateExpression('yesterday', bounded), undefined)
  assert.equal(parseUserRaycastDateExpression('no date', bounded), null)
  assert.equal(parseUserRaycastDateExpression('in1h', context({ min: 'invalid' })), undefined)
  assert.equal(parseUserRaycastDateExpression('tomorrow', context({ min: '2026-10-21', max: '2026-10-19' })), undefined)
  const dated = context({ type: 'date', min: '2026-10-19T20:00:00.000Z', max: '2026-10-20T00:00:00.000Z' })
  assert.equal(parseUserRaycastDateExpression('today at8am', dated), '2026-10-19')
})

test('common explicit dates, civil arithmetic and clock notation remain strict and predictable', () => {
  const vectors = [
    [' Today ', '2026-10-19'], ['day after tomorrow', '2026-10-21'], ['day before yesterday', '2026-10-17'],
    ['next monday', '2026-10-26'], ['last mon', '2026-10-12'], ['fri', '2026-10-23'],
    ['next week', '2026-10-26'], ['last month', '2026-09-19'], ['1 day from now', '2026-10-20'],
    ['December 25th, 2027', '2027-12-25'], ['25th dec 2027', '2027-12-25'], ['01jan', '2027-01-01'],
    ['29feb', '2028-02-29'], ['2026-10-20', '2026-10-20'], ['10000-01-01', '10000-01-01'],
    ['tomorrow at noon', '2026-10-20T12:00:00.000Z'], ['tomorrow at midnight', '2026-10-20T00:00:00.000Z'],
    ['today at12am', '2026-10-19T00:00:00.000Z'], ['today at12pm', '2026-10-19T12:00:00.000Z'],
    ['today at23:59:58.123', '2026-10-19T23:59:58.123Z'], ['2026-10-20T08:30', '2026-10-20T08:30:00.000Z'],
    ['8am', '2026-10-20T08:00:00.000Z'], ['noon', '2026-10-19T12:00:00.000Z'],
    ['in1.5hours', '2026-10-19T12:05:15.123Z'], ['10min ago', '2026-10-19T10:25:15.123Z'],
    ['in1h,10m', '2026-10-19T11:45:15.123Z'], ['in2days and1h', '2026-10-21T11:35:15.123Z'],
    ['in0ms', '2026-10-19T10:35:15.123Z'], ['in0.001seconds', '2026-10-19T10:35:15.124Z'],
    ['in1.001seconds', '2026-10-19T10:35:16.124Z'],
  ]
  for (const [phrase, value] of vectors) assert.equal(parseUserRaycastDateExpression(phrase!, context()), value, phrase)
  assert.equal(parseUserRaycastDateExpression('29feb', context({ now: Date.parse('2097-03-01T12:00:00.000Z') })), '2104-02-29')
  assert.equal(parseUserRaycastDateExpression('in1h', context({ type: 'date' })), '2026-10-19')
  assert.equal(parseUserRaycastDateExpression('2026-10-20T08:30:15.123Z', context()), '2026-10-20T08:30:15.123Z')
  assert.equal(parseUserRaycastDateExpression('2026-10-20T08:30:15.123Z', context({ type: 'date' })), '2026-10-20')
  assert.equal(parseUserRaycastDateExpression('10:35:15.123', context()), '2026-10-20T10:35:15.123Z', 'an already reached time prefers the future')
})

test('unrecognized, partial, impossible and oversized phrases never become guessed dates', () => {
  for (const phrase of [
    '', ' ', 'tomo', 'next', '25', '2026', 'maybe tomorrow', 'tomorrow eventually', 'tomorrow at',
    'tomorrow at24:00', 'tomorrow at0am', 'tomorrow at13pm', 'tomorrow at12:60', 'tomorrow at12:30:60',
    'tomorrow at12:30:30.1234', '2026-02-29', '2026-04-31', '0000-01-01', '010000-01-01',
    '0000-01-01T00:00:00.000Z', '-000001-01-01T00:00:00.000Z',
    '31apr', '30feb', '12/13/2026', '12/12/26', 'Dec25 26', 'tomorrow at8am at9am',
    '2st dec', '11st dec', '12nd dec', '13rd dec', 'dec 21th', 'no\0date',
    'in', 'in-1day', 'in1.1day', 'in1e3days', 'in99999999999999999999999years',
    'in1h and', 'in1h and and2m', 'in1h garbage', 'in.5h', 'in0.0001s', 'in0.1ms',
    'no\\0date', 'today\n', '\ttoday', 'new Date()', 'now; process.exit()', 'x'.repeat(16385),
    'in' + '1h'.repeat(33), 'in' + '9'.repeat(16000) + 'days',
  ]) assert.equal(parseUserRaycastDateExpression(phrase, context()), undefined, phrase.slice(0, 80))
  for (const now of [NaN, Infinity, -Infinity, 8640000000000001]) assert.equal(parseUserRaycastDateExpression('tomorrow', context({ now })), undefined)
  assert.deepEqual(userRaycastDateSuggestions(context({ now: NaN })), [])
})

for (const type of ['date', 'date_time'] as const) {
  test('competing clocks cannot turn a time-only phrase into a day for ' + type, () => {
    for (const phrase of ['8am at 9am', '19:30 at10', 'noon at midnight', 'midnight at11pm', '8:30:15.123 pm at 7']) {
      assert.equal(parseUserRaycastDateExpression(phrase, context({ type })), undefined, phrase)
    }
  })

  test('competing clocks cannot overwrite a local timestamp for ' + type, () => {
    for (const phrase of ['2026-10-20T08:30 at 9am', '2026-10-20 08:30:15.123 at noon', '2026-10-20 8pm at 9']) {
      assert.equal(parseUserRaycastDateExpression(phrase, context({ type })), undefined, phrase)
    }
    for (const phrase of ['2026-10-20 at 9am', '2026-10-20 09:00', 'tomorrow 9am', 'tomorrow at9']) {
      assert.equal(parseUserRaycastDateExpression(phrase, context({ type })), type === 'date' ? '2026-10-20' : '2026-10-20T09:00:00.000Z', phrase)
    }
  })
}
