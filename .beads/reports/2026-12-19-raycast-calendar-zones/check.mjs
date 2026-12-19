// Compare the launcher's pure local calendar with independent Date constructors.
// TZ changes apply only to this Node process. No clock or system setting is changed.
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { hash } from 'node:crypto'
const sources = Object.fromEntries(
  ['date', 'date-expression'].map((name) => {
    const file = 'src/user-raycast-' + name + '.ts'
    return [file, hash('sha256', readFileSync(file))]
  }),
)
const moduleAt = (filename) => import(pathToFileURL(process.cwd() + '/src/' + filename).href)
const { createUserRaycastLocalDateCalendar, parseUserRaycastDateExpression: parse } = await moduleAt(
  'user-raycast-date-expression.ts',
)
const { userRaycastDate, userRaycastDateKey } = await moduleAt('user-raycast-date.ts')
const zones = [...new Set([...Intl.supportedValuesOf('timeZone'), 'UTC'])]
const unit = 86400000,
  start = Date.UTC(2000, 0, 1),
  end = Date.UTC(2036, 0, 1)
const count = {
  days: 0,
  skippedDates: 0,
  differentMidnights: 0,
  offsetChanges: 0,
  gaps: 0,
  folds: 0,
  instants: 0,
  mismatches: 0,
}
const fmt = (v) => new Date(v).toISOString()
const day = (v) => fmt(v).slice(0, 10)
const matches = (d, y, m, n) => d.getFullYear() === y && d.getMonth() === m && d.getDate() === n
const parts = (d) => ({
  year: d.getUTCFullYear(),
  month: d.getUTCMonth() + 1,
  day: d.getUTCDate(),
  hour: d.getUTCHours(),
  minute: d.getUTCMinutes(),
  second: d.getUTCSeconds(),
  millisecond: d.getUTCMilliseconds(),
})
const omitted = []
const errors = []
const tzBefore = process.env.TZ
const dates = []
for (let ms = start; ms < end; ms += unit) {
  const d = new Date(ms)
  dates.push({ key: day(ms), y: d.getUTCFullYear(), m: d.getUTCMonth(), n: d.getUTCDate() })
}
try {
  for (const zone of zones) {
    process.env.TZ = zone
    // Refuse a runtime that silently ignores the requested time zone.
    const expectedZone = new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone
    assert.equal(new Intl.DateTimeFormat('en').resolvedOptions().timeZone, expectedZone)
    const calendar = createUserRaycastLocalDateCalendar('ymd')
    const context = { calendar, type: 'date_time', now: Date.UTC(2026, 2, 5, 12) }
    const compare = (kind, expected, actual) => {
      if (Object.is(expected, actual)) return
      if (++count.mismatches <= 24) errors.push({ kind, zone, expected: expected ?? null, actual: actual ?? null })
    }
    let lastKey = -Infinity
    for (const { key, y, m, n } of dates) {
      const d = new Date(y, m, n)
      const valid = matches(d, y, m, n)
      let actual
      try {
        actual = userRaycastDate(key).getTime()
      } catch (err) {
        if (!String(err).includes('does not exist')) throw err
      }
      compare('day ' + key, valid ? +d : undefined, actual)
      if (!valid) {
        count.skippedDates++
        omitted.push({ zone, key })
      } else if (d.getHours() || d.getMinutes()) count.differentMidnights++
      if (n === 1 || n === 29 || !valid || d.getHours() || d.getMinutes()) {
        compare('parse ' + key, valid ? key : undefined, parse(key, context))
        if (valid && actual !== undefined) {
          const value = userRaycastDateKey(key, 'date')
          compare('order ' + key, true, value > lastKey)
          compare('same calendar day ' + key, value, userRaycastDateKey(fmt(actual), 'date'))
          lastKey = value
        }
      }
      count.days++
    }
    // Sample successive UTC midnights, then locate a change to the millisecond.
    // This does not claim to find offset changes that cancel within one sampling interval.
    const offset = (instant) => new Date(instant).getTimezoneOffset()
    let prior = offset(start)
    for (let stop = start + unit; stop <= end; stop += unit) {
      const next = offset(stop)
      if (prior === next) continue
      let low = stop - unit,
        high = stop
      while (high - low > 1) {
        const mid = low + Math.floor((high - low) / 2)
        if (offset(mid) === prior) low = mid
        else high = mid
      }
      count.offsetChanges++
      const calendarGap = Math.abs(next - prior) * 60000,
        midpoint = Math.floor(calendarGap / 2) + 123
      const label = fmt(high)
      // Project a point inside the affected wall-clock range independently of the adapter.
      const wall = parts(new Date(high - Math.max(prior, next) * 60000 + midpoint))
      if (next > prior) {
        count.folds++
        compare('first ' + label, high - calendarGap + midpoint, calendar.instant(wall, false))
        compare('second ' + label, high + midpoint, calendar.instant(wall, false, high - 1))
      } else {
        count.gaps++
        compare('gap ' + label, undefined, calendar.instant(wall, false))
      }
      for (const instant of [low, high, high + 123]) {
        const iso = fmt(instant)
        compare('instant ' + label, iso, parse(iso, context))
        compare('value ' + label, instant, userRaycastDate(iso).getTime())
        compare('inclusive ' + label, iso, parse(iso, { ...context, min: iso, max: iso }))
        compare('early ' + label, undefined, parse(iso, { ...context, min: fmt(instant + 1) }))
        compare('late ' + label, undefined, parse(iso, { ...context, max: fmt(instant - 1) }))
        count.instants++
      }
      prior = next
    }
  }
} finally {
  if (tzBefore === undefined) delete process.env.TZ
  else process.env.TZ = tzBefore
}
console.log(
  JSON.stringify(
    {
      sources,
      from: day(start),
      untilExclusive: day(end),
      node: process.version,
      icu: process.versions.icu,
      tz: process.versions.tz,
      zones: zones.length,
      zoneListHash: hash('sha256', JSON.stringify(zones)),
      count,
      omitted,
      errors,
    },
    null,
    2,
  ),
)
assert.equal(count.days, dates.length * zones.length)
assert.ok(count.skippedDates && count.differentMidnights && count.gaps && count.folds)
assert.equal(count.mismatches, 0)
