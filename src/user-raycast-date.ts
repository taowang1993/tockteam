/** Private picker values distinguish a local calendar day from an exact instant. */
export const isUserRaycastCalendarDay = (value: unknown): boolean => {
  if (typeof value !== 'string' || !/^(?:[0-9]{4}|[1-9][0-9]{4,5})-[0-9]{2}-[0-9]{2}$/.test(value) || value.startsWith('0000-')) return false
  const [year, month, day] = value.split('-').map(Number), date = new Date(0)
  date.setUTCFullYear(year!, month! - 1, day!); date.setUTCHours(0, 0, 0, 0)
  return date.getUTCFullYear() === year && date.getUTCMonth() === month! - 1 && date.getUTCDate() === day
}

export const isUserRaycastDateValue = (value: unknown): value is string | null => value === null || typeof value === 'string'
  && (isUserRaycastCalendarDay(value) || value.length <= 27 && Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value)

/** Date-only wire values never use the UTC interpretation of new Date('YYYY-MM-DD'). */
export function userRaycastDate(value: string): Date {
  if (typeof value !== 'string' || !isUserRaycastDateValue(value)) throw new Error('Invalid date field value')
  if (!isUserRaycastCalendarDay(value)) return new Date(value)
  const [year, month, day] = value.split('-').map(Number), date = new Date(0)
  date.setFullYear(year!, month! - 1, day!); date.setHours(0, 0, 0, 0)
  // Some timezone transitions skip a whole calendar day; never substitute its neighbour.
  if (date.getFullYear() !== year || date.getMonth() !== month! - 1 || date.getDate() !== day) throw new Error('The calendar day does not exist in this time zone.')
  return date
}

export function userRaycastDateKey(value: string, type: unknown): number {
  const date = userRaycastDate(value)
  return type === 'date' ? date.getFullYear() * 10000 + date.getMonth() * 100 + date.getDate() : date.getTime()
}
