import { parseUserRaycastDateExpression, type UserRaycastDateExpressionContext } from './user-raycast-date-expression.ts'
import { isUserRaycastCalendarDay, isUserRaycastDateValue } from './user-raycast-date.ts'

const text = (date: Date): string => `${String(date.getUTCFullYear()).padStart(4, '0')}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`
/** A civil date uses UTC only for Gregorian arithmetic and formatting, never as a selected instant. */
export function userRaycastCalendarDate(day: string): Date | undefined {
  if (!isUserRaycastCalendarDay(day)) return
  const [year, month, date] = day.split('-').map(Number), result = new Date(0)
  result.setUTCFullYear(year!, month! - 1, date!); result.setUTCHours(0, 0, 0, 0)
  return result
}
export function userRaycastCalendarShift(day: string, count: number, unit: 'day' | 'month'): string | undefined {
  const date = userRaycastCalendarDate(day)
  if (!date || !Number.isSafeInteger(count)) return
  if (unit === 'day') {
    date.setUTCDate(date.getUTCDate() + count)
    return Number.isFinite(date.getTime()) && isUserRaycastCalendarDay(text(date)) ? text(date) : undefined
  }
  const wanted = date.getUTCDate(); date.setUTCMonth(date.getUTCMonth() + count, 1)
  if (!Number.isFinite(date.getTime()) || !isUserRaycastCalendarDay(text(date))) return
  const year = date.getUTCFullYear(), month = date.getUTCMonth()
  // Clamp both short months and the final partial month of JavaScript's date range.
  for (let last = wanted; last > 0; last--) {
    const result = new Date(date); result.setUTCDate(last)
    if (result.getUTCFullYear() === year && result.getUTCMonth() === month && isUserRaycastCalendarDay(text(result))) return text(result)
  }
}
export function userRaycastCalendarDays(day: string, firstWeekday = 0): ReadonlyArray<string | undefined> {
  const date = userRaycastCalendarDate(day)
  if (!date || !Number.isInteger(firstWeekday) || firstWeekday < 0 || firstWeekday > 6) return []
  date.setUTCDate(1)
  const first = text(date), offset = (date.getUTCDay() - firstWeekday + 7) % 7
  return Array.from({ length: 42 }, (_, index) => userRaycastCalendarShift(first, index - offset, 'day'))
}
export function userRaycastCalendarSelection(value: string | null | undefined, context: UserRaycastDateExpressionContext): string | undefined {
  if (isUserRaycastCalendarDay(value)) return value as string
  const parts = context.calendar.parts(typeof value === 'string' && isUserRaycastDateValue(value) ? Date.parse(value) : context.now)
  if (!parts) return
  const result = `${String(parts.year).padStart(4, '0')}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`
  return isUserRaycastCalendarDay(result) ? result : undefined
}
/** Preserve time intent, exact same-day folds/subseconds, and the existing inclusive range gate. */
export function userRaycastCalendarValue(day: string, value: string | null | undefined, context: UserRaycastDateExpressionContext, fullDay = context.type === 'date' || isUserRaycastCalendarDay(value)): string | undefined {
  if (!isUserRaycastCalendarDay(day)) return
  if (fullDay || context.type === 'date') return parseUserRaycastDateExpression(day, context) ?? undefined
  if (typeof value === 'string' && !isUserRaycastCalendarDay(value) && isUserRaycastDateValue(value) && userRaycastCalendarSelection(value, context) === day) return parseUserRaycastDateExpression(value, context) ?? undefined
  const clock = context.calendar.parts(typeof value === 'string' && !isUserRaycastCalendarDay(value) && isUserRaycastDateValue(value) ? Date.parse(value) : context.now)
  if (!clock) return
  const [year, month, date] = day.split('-').map(Number), instant = context.calendar.instant({ ...clock, year: year!, month: month!, day: date! }, false)
  if (instant === undefined || !Number.isFinite(instant)) return
  return parseUserRaycastDateExpression(new Date(instant).toISOString(), context) ?? undefined
}
