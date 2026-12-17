import { isUserRaycastCalendarDay, isUserRaycastDateValue, userRaycastDate } from './user-raycast-date.ts'

export type UserRaycastDateParts = { year: number; month: number; day: number; hour: number; minute: number; second: number; millisecond: number }
/** Calendar conversion is supplied by the caller; parsing owns no clock or time zone. */
export type UserRaycastDateCalendar = {
  parts(instant: number): UserRaycastDateParts | undefined
  instant(parts: UserRaycastDateParts, fullDay: boolean, after?: number): number | undefined
  dateOrder: 'mdy' | 'dmy' | 'ymd'
  weekdayNames?: ReadonlyArray<Readonly<{ long: string; short: string }>>
}
export type UserRaycastDateExpressionContext = { now: number; calendar: UserRaycastDateCalendar; type: 'date' | 'date_time'; min?: string; max?: string }
export type UserRaycastDateSuggestion = { id: string; title: string; value: string | null }

const weekdays = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

function weekdayNamesForLocale(locale?: string) {
  const long = new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' })
  const short = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
  return Object.freeze(weekdays.map((_, index) => {
    const day = Date.UTC(2023, 0, 1 + index) // January 1, 2023 was a Sunday.
    return Object.freeze({ long: long.format(day), short: short.format(day) })
  }))
}

const localWeekdayNames = weekdayNamesForLocale()

/** The only production adapter that consults the local time zone. No clock is read here. */
export function createUserRaycastLocalDateCalendar(dateOrder?: UserRaycastDateCalendar['dateOrder'], locale?: string): UserRaycastDateCalendar {
  if (!dateOrder) {
    const order = new Intl.DateTimeFormat(locale, { year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date(2026, 10, 23)).filter(part => ['year', 'month', 'day'].includes(part.type)).map(part => part.type[0]).join('')
    dateOrder = order === 'dmy' || order === 'ymd' ? order : 'mdy'
  }
  return {
    dateOrder,
    weekdayNames: locale === undefined ? localWeekdayNames : weekdayNamesForLocale(locale),
    parts(instant) {
      const date = new Date(instant)
      return Number.isFinite(date.getTime()) ? { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate(), hour: date.getHours(), minute: date.getMinutes(), second: date.getSeconds(), millisecond: date.getMilliseconds() } : undefined
    },
    instant(parts, fullDay, after) {
      if (fullDay) { try { return userRaycastDate(dayText(parts)).getTime() } catch { return } }
      const date = new Date(0)
      date.setFullYear(parts.year, parts.month - 1, parts.day); date.setHours(parts.hour, parts.minute, parts.second, parts.millisecond)
      const matches = (instant: number): boolean => {
        const actual = this.parts(instant)
        return actual !== undefined && Object.keys(parts).every(key => parts[key as keyof UserRaycastDateParts] === actual[key as keyof UserRaycastDateParts])
      }
      const instant = date.getTime()
      if (!matches(instant)) return
      if (after === undefined || instant > after) return instant
      // Date picks the earlier side of a fold. For a time-only phrase, inspect nearby
      // transition offsets for a later matching wall time before advancing the day.
      const wall = (value: UserRaycastDateParts): number => {
        const date = civilDate(value); date.setUTCHours(value.hour, value.minute, value.second, value.millisecond); return date.getTime()
      }
      const wanted = wall(parts)
      let next: number | undefined
      for (let hours = -48; hours <= 48; hours += 6) {
        const probe = instant + hours * 3600000, local = this.parts(probe)
        if (!local) continue
        const candidate = wanted - (wall(local) - probe)
        if (candidate > after && (next === undefined || candidate < next) && matches(candidate)) next = candidate
      }
      return next
    },
  }
}

const dayText = (parts: UserRaycastDateParts): string => `${String(parts.year).padStart(4, '0')}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`
const civilDate = (parts: UserRaycastDateParts): Date => {
  const date = new Date(0)
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day); date.setUTCHours(0, 0, 0, 0)
  return date
}
const shiftDay = (parts: UserRaycastDateParts, count: number): UserRaycastDateParts | undefined => {
  const date = civilDate(parts); date.setUTCDate(date.getUTCDate() + count)
  return Number.isFinite(date.getTime()) ? { ...parts, year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() } : undefined
}
const parseTime = (text: string): Pick<UserRaycastDateParts, 'hour' | 'minute' | 'second' | 'millisecond'> | undefined => {
  if (text === 'noon' || text === 'midnight') return { hour: text === 'noon' ? 12 : 0, minute: 0, second: 0, millisecond: 0 }
  const match = /^(\d{1,2})(?::(\d{2}))?(?::(\d{2})(?:\.(\d{1,3}))?)?\s*(am|pm)?$/.exec(text)
  if (!match) return
  let hour = Number(match[1]); const minute = Number(match[2] ?? 0), second = Number(match[3] ?? 0), millisecond = Number((match[4] ?? '').padEnd(3, '0'))
  if (minute > 59 || second > 59 || (match[5] ? hour < 1 || hour > 12 : hour > 23)) return
  if (match[5]) hour = hour % 12 + (match[5] === 'pm' ? 12 : 0)
  return { hour, minute, second, millisecond }
}
const valueFor = (parts: UserRaycastDateParts, fullDay: boolean, context: UserRaycastDateExpressionContext): string | undefined => {
  const day = dayText(parts), instant = context.calendar.instant(parts, fullDay || context.type === 'date')
  if (!isUserRaycastCalendarDay(day) || instant === undefined || !Number.isFinite(instant)) return
  return fullDay || context.type === 'date' ? day : new Date(instant).toISOString()
}

const shiftMonth = (parts: UserRaycastDateParts, months: number): UserRaycastDateParts | undefined => {
  const first = civilDate({ ...parts, day: 1 }); first.setUTCMonth(first.getUTCMonth() + months)
  const last = new Date(first); last.setUTCMonth(last.getUTCMonth() + 1, 0)
  if (!Number.isFinite(first.getTime()) || !Number.isFinite(last.getTime())) return
  return { ...parts, year: first.getUTCFullYear(), month: first.getUTCMonth() + 1, day: Math.min(parts.day, last.getUTCDate()) }
}
const months = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']

/** Strict, bounded grammar; partial or unknown phrases produce no suggestion. */
function parse(text: string, context: UserRaycastDateExpressionContext, now: UserRaycastDateParts, allowClock = true): string | null | undefined {
  if (/^(?:no date|none|clear)$/.test(text)) return null
  if (text === 'now') return context.type === 'date' ? valueFor(now, true, context) : new Date(context.now).toISOString()
  // Canonical instants retain their exact offset-fold and subsecond identity.
  if (isUserRaycastDateValue(text) && text !== null) {
    if (isUserRaycastCalendarDay(text)) {
      const [year, month, day] = text.split('-').map(Number)
      return valueFor({ ...now, year: year!, month: month!, day: day! }, true, context)
    }
    const parts = context.calendar.parts(Date.parse(text))
    return context.type === 'date' ? parts && valueFor(parts, true, context) : text
  }
  const at = allowClock ? /^(.*?)\s+at\s*(.+)$/.exec(text) : null
  const local = at ? null : /^((?:[0-9]{4}|[1-9][0-9]{4,5})-[0-9]{2}-[0-9]{2})[t ](.+)$/.exec(text)
  if (local) {
    if (!allowClock) return
    const time = parseTime(local[2]!)
    if (!time || !isUserRaycastCalendarDay(local[1])) return
    const [year, month, day] = local[1]!.split('-').map(Number)
    return valueFor({ ...now, year: year!, month: month!, day: day!, ...time }, false, context)
  }
  const clockSuffix = /^(.+?)\s+(\d{1,2}(?::[\d:.]+(?:\s*(?:am|pm))?|\s*(?:am|pm)))$/
  const clock = at ?? (allowClock ? clockSuffix.exec(text) : null)
  if (clock) {
    const time = parseTime(clock[2]!)
    // The prefix may supply a day but never another clock. In date mode a
    // second time would otherwise silently replace the first one.
    const day = time && parse(clock[1]!, { ...context, type: at ? 'date' : 'date_time' }, now, false)
    if (!time || typeof day !== 'string' || !isUserRaycastCalendarDay(day)) return
    const [year, month, date] = day.split('-').map(Number)
    return valueFor({ ...now, year: year!, month: month!, day: date!, ...time }, false, context)
  }
  const relativeDay = /^(today|tomorrow|tmr|yesterday|day after tomorrow|day before yesterday)$/.exec(text)
  if (relativeDay) {
    const offset = relativeDay[1] === 'tomorrow' || relativeDay[1] === 'tmr' ? 1 : relativeDay[1] === 'yesterday' ? -1 : relativeDay[1] === 'day after tomorrow' ? 2 : relativeDay[1] === 'day before yesterday' ? -2 : 0
    const parts = shiftDay(now, offset); return parts && valueFor(parts, true, context)
  }
  const nextUnit = /^(next|last)\s+(day|week|month|year)$/.exec(text)
  const duration = nextUnit ? (nextUnit[1] === 'next' ? 'in 1 ' : '1 ') + nextUnit[2] + (nextUnit[1] === 'last' ? ' ago' : '') : text
  const relative = /^(?:in\s*(.+)|(.+?)\s+(ago|from now)|\d+\s*(?:day|week|month|year)s?)$/.exec(duration)
  if (relative) {
    const source = relative[1] ?? relative[2] ?? duration
    const sign = relative[3] === 'ago' ? -1 : 1
    let index = 0, count = 0, monthCount = 0, dayCount = 0, elapsed = 0, timed = false
    const token = /(\d+(?:\.\d{1,3})?)\s*(milliseconds?|ms|minutes?|mins?|months?|mos?|seconds?|secs?|hours?|hrs?|years?|yrs?|weeks?|wks?|days?|[ywdhms])/y
    while (index < source.length) {
      if (count > 0) {
        const separator = /^(?:\s*(?:and|,)\s*|\s*)/.exec(source.slice(index))![0]
        index += separator.length
      }
      if (++count > 32) return
      token.lastIndex = index; const found = token.exec(source)
      if (!found) return
      index = token.lastIndex
      const quantity = Number(found[1]) * sign, unit = found[2]!
      if (!Number.isFinite(quantity)) return
      if (/^(?:y|yr|year)/.test(unit)) { if (!Number.isSafeInteger(quantity)) return; monthCount += quantity * 12 }
      else if (/^(?:mo)/.test(unit)) { if (!Number.isSafeInteger(quantity)) return; monthCount += quantity }
      else if (/^(?:w|d)/.test(unit)) { if (!Number.isSafeInteger(quantity)) return; dayCount += quantity * (unit.startsWith('w') ? 7 : 1) }
      else {
        timed = true
        const factor = /^(?:millisecond|ms)/.test(unit) ? 1 : unit.startsWith('h') ? 3600000 : unit.startsWith('m') ? 60000 : 1000
        const scale = BigInt(10 ** (found[1]!.split('.')[1]?.length ?? 0)), scaled = BigInt(found[1]!.replace('.', '')) * BigInt(factor)
        if (scaled % scale !== 0n) return
        const delta = Number(scaled / scale) * sign
        if (!Number.isSafeInteger(delta)) return
        elapsed += delta
      }
    }
    if (!count || !Number.isSafeInteger(monthCount) || !Number.isSafeInteger(dayCount) || !Number.isSafeInteger(elapsed)) return
    let parts = monthCount ? shiftMonth(now, monthCount) : now
    parts = parts && shiftDay(parts, dayCount)
    if (!parts) return
    if (!timed) return valueFor(parts, true, context)
    const base = monthCount || dayCount ? context.calendar.instant(parts, false) : context.now
    const instant = base === undefined ? NaN : base + elapsed, result = context.calendar.parts(instant)
    return result && (context.type === 'date' ? valueFor(result, true, context) : Number.isFinite(new Date(instant).getTime()) ? new Date(instant).toISOString() : undefined)
  }
  const weekday = /^(?:(next|last|this) )?(.+)$/u.exec(text)
  if (weekday) {
    const name = weekday[2]!
    const index = weekdays.findIndex((english, i) => {
      const label = context.calendar.weekdayNames?.[i] ?? localWeekdayNames[i]!
      return english === name || english.slice(0, 3) === name
        || label.long.toLowerCase() === name || label.short.toLowerCase() === name
    })
    if (index >= 0) {
      const today = civilDate(now).getUTCDay(), direction = weekday[1]
      let offset = (index - today + 7) % 7
      if (direction === 'next' && !offset) offset = 7
      if (direction === 'last') offset = offset ? offset - 7 : -7
      const parts = shiftDay(now, offset); return parts && valueFor(parts, true, context)
    }
  }
  // An explicit time marker avoids interpreting a lone day number as an hour.
  const time = /[:]|(?:am|pm)$/.test(text) || text === 'noon' || text === 'midnight' ? parseTime(text) : undefined
  if (time) {
    if (!allowClock) return
    for (let offset = 0; offset <= 2; offset++) {
      const parts = shiftDay(now, offset), instant = parts && context.calendar.instant({ ...parts, ...time }, false, context.now)
      if (instant !== undefined && instant > context.now) return context.type === 'date' ? valueFor({ ...parts!, ...time }, true, context) : new Date(instant).toISOString()
    }
    return
  }
  const namedDay = /^(\d{1,2})(?:st|nd|rd|th)?\s*([a-z]+)(?:\s*,?\s*(\d{4,6}))?$/.exec(text)
  const namedMonth = /^([a-z]+)\s*(\d{1,2})(?:st|nd|rd|th)?(?:\s*,?\s*(\d{4,6}))?$/.exec(text)
  const numeric = /^(\d{1,6})([/.])(\d{1,2})(?:\2(\d{1,6}))?$/.exec(text)
  let year: number | undefined, month: number | undefined, day: number | undefined
  if (namedDay || namedMonth) {
    const match = namedDay ?? namedMonth!
    const name = match[namedDay ? 2 : 1]!
    month = name.length < 3 ? 0 : months.findIndex(item => item.startsWith(name)) + 1
    day = Number(match[namedDay ? 1 : 2]); if (match[3]) year = Number(match[3])
    const suffix = /\d(st|nd|rd|th)/.exec(text)?.[1]
    const ordinal = day % 100 >= 11 && day % 100 <= 13 ? 'th' : day % 10 === 1 ? 'st' : day % 10 === 2 ? 'nd' : day % 10 === 3 ? 'rd' : 'th'
    if (suffix && suffix !== ordinal) return
  } else if (numeric) {
    const first = Number(numeric[1]), second = Number(numeric[3]), third = numeric[4] ? Number(numeric[4]) : undefined
    if (context.calendar.dateOrder === 'ymd') {
      if (third === undefined || numeric[1]!.length < 4) return
      year = first; month = second; day = third
    } else {
      day = context.calendar.dateOrder === 'dmy' ? first : second
      month = context.calendar.dateOrder === 'dmy' ? second : first
      if (third !== undefined) { if (numeric[4]!.length < 4) return; year = third }
    }
  }
  if (month !== undefined && day !== undefined) {
    if (month < 1 || month > 12 || day < 1 || day > 31) return
    if (year !== undefined) return valueFor({ ...now, year, month, day }, true, context)
    // Search at most one Gregorian leap cycle for a future annual date.
    for (let offset = 0; offset <= 8; offset++) {
      const parts = { ...now, year: now.year + offset, month, day }
      if (civilDate(parts).getTime() < civilDate(now).getTime()) continue
      const value = valueFor(parts, true, context); if (value) return value
    }
    return
  }
}

export function parseUserRaycastDateExpression(text: string, context: UserRaycastDateExpressionContext): string | null | undefined {
  if (typeof text !== 'string' || text.length > 16384 || !Number.isFinite(context.now) || !Number.isFinite(new Date(context.now).getTime())) return
  const now = context.calendar.parts(context.now)
  if (!now || /[\u0000-\u001f\u007f]/.test(text)) return
  // Preserve canonical ISO case before case-folding natural language.
  const trimmed = text.trim()
  const normalized = trimmed.toLowerCase().replace(/\s+/g, ' ')
  const value = parse(isUserRaycastDateValue(trimmed) ? trimmed : normalized, context, now)
  if (value === undefined || value === null) return value
  // Suggestions must survive the current calendar editor's wall-clock representation.
  // The existing SDK wire may still contain other exact instants; never turn those into a clear.
  if (!isUserRaycastCalendarDay(value)) {
    const parts = context.calendar.parts(Date.parse(value))
    if (!parts || !isUserRaycastCalendarDay(dayText(parts))) return
    const wall = civilDate(parts); wall.setUTCHours(parts.hour, parts.minute, parts.second, parts.millisecond)
    if (!Number.isFinite(wall.getTime())) return
  }
  const key = (raw: string): number | undefined => {
    if (!isUserRaycastDateValue(raw)) return
    let parts: UserRaycastDateParts | undefined, instant: number | undefined
    if (isUserRaycastCalendarDay(raw)) {
      const [year, month, day] = raw.split('-').map(Number)
      parts = { ...now, year: year!, month: month!, day: day! }; instant = context.calendar.instant(parts, true)
    } else { instant = Date.parse(raw); parts = context.calendar.parts(instant) }
    if (instant === undefined || !Number.isFinite(instant) || !parts) return
    return context.type === 'date' ? civilDate(parts).getTime() : instant
  }
  const selected = key(value), min = context.min === undefined ? undefined : key(context.min), max = context.max === undefined ? undefined : key(context.max)
  if (selected === undefined || context.min !== undefined && (min === undefined || selected < min) || context.max !== undefined && (max === undefined || selected > max)) return
  return value
}

export function userRaycastDateSuggestions(context: UserRaycastDateExpressionContext): UserRaycastDateSuggestion[] {
  const choices = [{ id: 'none', title: 'No Date', expression: 'no date' }, ...context.type === 'date_time' ? [{ id: 'now', title: 'Now', expression: 'now' }] : [],
    { id: 'today', title: 'Today', expression: 'today' }, { id: 'tomorrow', title: 'Tomorrow', expression: 'tomorrow' }, { id: 'yesterday', title: 'Yesterday', expression: 'yesterday' }]
  const presets = choices.flatMap(({ id, title, expression }) => {
    const value = parseUserRaycastDateExpression(expression, context)
    return value === undefined ? [] : [{ id, title, value }]
  })
  if (!presets.length) return presets
  const today = context.calendar.parts(context.now)
  if (!today) return presets
  for (let offset = 2; offset <= 5; offset++) {
    const day = shiftDay(today, offset)
    if (!day) continue
    const value = parseUserRaycastDateExpression(dayText(day), context)
    if (typeof value === 'string') {
      const index = civilDate(day).getUTCDay()
      const title = (context.calendar.weekdayNames?.[index] ?? localWeekdayNames[index]!).long
      presets.push({ id: `weekday-${offset}`, title, value })
    }
  }
  return presets
}
