import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastFieldValue, isUserRaycastEvent } from '../src/user-raycast-contract.ts'
import { isUserRaycastCalendarDay, userRaycastDate, userRaycastDateKey } from '../src/user-raycast-date.ts'

test('date wires accept exact calendar days and existing ISO instants without accepting date normalization', () => {
  for (const day of ['0001-01-01', '0099-02-28', '2000-02-29', '2026-10-20', '9999-12-31', '10000-01-01', '100000-02-28', '275760-09-13']) {
    assert.equal(isUserRaycastCalendarDay(day), true, day)
    assert.equal(isUserRaycastFieldValue('date', day), true, day)
    assert.equal(isUserRaycastEvent({ sessionId: 'owned', revision: 0, eventId: 'pick', kind: 'datePicked', value: day }), true)
  }
  for (const instant of ['0000-01-01T00:00:00.000Z', '2026-11-01T06:30:15.123Z', '+010000-01-01T00:00:00.000Z']) {
    assert.equal(isUserRaycastCalendarDay(instant), false)
    assert.equal(isUserRaycastFieldValue('date', instant), true)
    assert.equal(userRaycastDate(instant).toISOString(), instant)
  }
  for (const value of [undefined, false, 0, {}, [], ['2026-10-20'], new Date(), '', '0000-01-01', '1900-02-29', '2026-02-29', '2026-04-31', '2026-13-01', '2026-00-10', '2026-10-00', '2026-1-20', '+010000-01-01', '010000-01-01', '275760-09-14', '275761-01-01', '100000-02-30', '999999-01-01', '2026-10-20\n', '2026-10-20\0', ' 2026-10-20', '2026-10-20T00:00:00Z', '2026-10-20T00:00:00.000+00:00']) {
    assert.equal(isUserRaycastFieldValue('date', value), false, String(value))
    assert.throws(() => userRaycastDate(value as string), /Invalid date field value/)
  }
  assert.equal(isUserRaycastFieldValue('date', null), true)
  assert.throws(() => userRaycastDate(null as unknown as string), /Invalid date field value/)
})

test('calendar days decode locally across offsets, DST and two-digit years without changing exact instants', () => {
  const previous = process.env.TZ
  try {
    for (const [zone, iso] of [['UTC', '2026-10-20T00:00:00.000Z'], ['America/Los_Angeles', '2026-10-20T07:00:00.000Z'], ['Asia/Shanghai', '2026-10-19T16:00:00.000Z']]) {
      process.env.TZ = zone
      const date = userRaycastDate('2026-10-20')
      assert.equal(date.toISOString(), iso)
      assert.equal(date.getFullYear(), 2026); assert.equal(date.getMonth(), 9); assert.equal(date.getDate(), 20)
      assert.equal(userRaycastDate('0099-02-28').getFullYear(), 99)
      assert.equal(userRaycastDateKey('2026-10-20', 'date'), userRaycastDateKey(iso!, 'date'))
      assert.equal(userRaycastDateKey('2026-10-20', 'date_time'), Date.parse(iso!))
      assert.equal(userRaycastDate('2026-11-01T06:30:15.123Z').toISOString(), '2026-11-01T06:30:15.123Z')
    }
    process.env.TZ = 'America/New_York'
    assert.equal(userRaycastDateKey('2026-03-09', 'date_time') - userRaycastDateKey('2026-03-08', 'date_time'), 23 * 3600000)
    process.env.TZ = 'America/Sao_Paulo'
    assert.equal(userRaycastDate('2018-11-04').getDate(), 4)
    assert.equal(userRaycastDate('2018-11-04').getHours(), 1, 'A skipped midnight still belongs to the selected calendar day')
    process.env.TZ = 'Pacific/Apia'
    assert.equal(isUserRaycastCalendarDay('2011-12-30'), true)
    assert.throws(() => userRaycastDate('2011-12-30'), /calendar day does not exist/)
    assert.throws(() => userRaycastDateKey('2011-12-30', 'date_time'), /calendar day does not exist/)
  } finally { if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
})
