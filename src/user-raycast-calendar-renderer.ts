import { userRaycastCalendarDate, userRaycastCalendarDays, userRaycastCalendarSelection, userRaycastCalendarShift, userRaycastCalendarValue } from './user-raycast-calendar.ts'
import type { UserRaycastDateExpressionContext } from './user-raycast-date-expression.ts'

type Options = {
  label(): string; context(): UserRaycastDateExpressionContext; value(): string | null | undefined; fullDay(): boolean
  current(): boolean; disabled(): boolean; choose(value: string): boolean; close(restore: boolean): void; highlight(id: string | undefined): void
  reposition(): void
}
let sequence = 0
export function createUserRaycastCalendar(document: Document, options: Options) {
  const element = document.createElement('div'), header = document.createElement('div'), previous = document.createElement('button'), next = document.createElement('button'), heading = document.createElement('h3')
  const grid = document.createElement('table'), help = document.createElement('p'), status = document.createElement('p'), id = 'user-calendar-' + ++sequence
  element.className = 'flex min-w-0 flex-col gap-1'; element.dataset.slot = 'date-calendar'
  header.className = 'flex min-w-0 items-center justify-between gap-2'
  for (const button of [previous, next]) {
    button.type = 'button'; button.tabIndex = -1; button.className = 'shrink-0 rounded-md border-0 bg-transparent px-2 py-1 text-xs text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
    for (const name of ['pointerdown', 'mousedown']) button.addEventListener(name, event => event.preventDefault())
  }
  previous.textContent = 'Previous'; previous.setAttribute('aria-label', 'Previous Month'); next.textContent = 'Next'; next.setAttribute('aria-label', 'Next Month')
  heading.className = 'm-0 min-w-0 text-center text-sm font-semibold'; heading.setAttribute('aria-live', 'polite')
  grid.id = id; grid.setAttribute('role', 'grid'); grid.className = 'w-full table-fixed border-collapse text-center text-sm'
  help.id = id + '-help'; help.className = 'm-0 text-xs text-muted-foreground'; help.textContent = 'Arrows move by day or week. Page Up/Down changes months. Hold Shift for years. Enter selects. Esc closes.'
  status.className = 'm-0 text-xs text-muted-foreground'; status.setAttribute('role', 'status'); status.hidden = true
  grid.setAttribute('aria-describedby', help.id); header.append(previous, heading, next); element.append(header, grid, help, status)
  const monthFormat = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', calendar: 'gregory', timeZone: 'UTC' })
  const dayFormat = new Intl.DateTimeFormat(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric', calendar: 'gregory', timeZone: 'UTC' })
  const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' }), fullWeekday = new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' })
  let firstWeekday = 0
  try {
    const locale = new Intl.Locale(weekday.resolvedOptions().locale) as Intl.Locale & { getWeekInfo?(): { firstDay: number }; weekInfo?: { firstDay: number } }
    const first = (locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay
    if (Number.isInteger(first) && first! >= 1 && first! <= 7) firstWeekday = first! % 7
  } catch { /* Older Intl implementations use the Sunday-first fallback. */ }
  let opened = false, disposed = false, cursor: string | undefined, generation = 0, lastValue: string | null | undefined
  const current = () => !disposed && opened && element.isConnected && options.current() && !options.disabled()
  const choose = (day: string): boolean => {
    if (!current()) return false
    const value = userRaycastCalendarValue(day, options.value(), options.context(), options.fullDay())
    if (value === undefined) {
      if (status.hidden) {
        status.textContent = 'This date is outside the allowed range or unavailable at the selected time.'
        status.hidden = false
        options.reposition()
      }
      return false
    }
    return options.choose(value)
  }
  const paint = (): void => {
    if (!opened || !cursor || disposed) return
    const captured = ++generation, context = options.context(), value = options.value(), fullDay = options.fullDay()
    // An empty field opens on today, but the cursor alone does not select a date.
    const today = userRaycastCalendarSelection(null, context)
    const selected = value == null ? undefined : userRaycastCalendarSelection(value, context)
    if (userRaycastCalendarValue(cursor, value, context, fullDay) !== undefined) status.hidden = true
    const month = cursor.slice(0, -3), days = userRaycastCalendarDays(cursor, firstWeekday), thead = document.createElement('thead'), labels = document.createElement('tr'), body = document.createElement('tbody')
    heading.textContent = monthFormat.format(userRaycastCalendarDate(cursor)!); grid.setAttribute('aria-label', options.label() + ' Calendar')
    for (let index = 0; index < 7; index++) {
      const th = document.createElement('th'), date = new Date(Date.UTC(2026, 0, 4 + (firstWeekday + index) % 7))
      th.scope = 'col'; th.abbr = fullWeekday.format(date); th.textContent = weekday.format(date); th.className = 'px-0 py-0.5 text-xs font-normal text-muted-foreground'; labels.append(th)
    }
    thead.append(labels)
    for (let week = 0; week < 6; week++) {
      const row = document.createElement('tr')
      for (let column = 0; column < 7; column++) {
        const day = days[week * 7 + column], cell = document.createElement('td'); cell.className = 'p-0'
        if (day) {
          const button = document.createElement('button'), disabled = !current() || userRaycastCalendarValue(day, value, context, fullDay) === undefined
          cell.id = id + '-' + captured + '-' + day; cell.setAttribute('aria-selected', String(day === selected)); cell.setAttribute('aria-label', dayFormat.format(userRaycastCalendarDate(day)!)); cell.setAttribute('aria-disabled', String(disabled))
          if (day === today) cell.setAttribute('aria-current', 'date')
          button.type = 'button'; button.tabIndex = -1; button.textContent = String(Number(day.slice(-2))); button.disabled = disabled
          button.className = 'inline-flex h-[30px] w-8 max-w-full items-center justify-center rounded-md border-0 bg-transparent p-0 font-[family-name:inherit] text-sm text-foreground hover:launcher-date-choice-highlight focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
          if (day.slice(0, -3) !== month) button.classList.replace('text-foreground', 'text-muted-foreground')
          if (day === selected) { button.classList.replace('bg-transparent', 'launcher-date-choice-highlight'); button.classList.remove('text-muted-foreground', 'text-foreground'); button.classList.add('text-accent-foreground') }
          if (day === today) button.classList.add('underline', 'decoration-2')
          if (day === cursor) { button.classList.add('outline-2', 'outline-foreground', '-outline-offset-2'); options.highlight(cell.id) }
          for (const name of ['pointerdown', 'mousedown']) button.addEventListener(name, event => event.preventDefault())
          button.addEventListener('click', () => { if (generation === captured && button.isConnected && !button.disabled) choose(day) })
          cell.append(button)
        }
        row.append(cell)
      }
      body.append(row)
    }
    grid.replaceChildren(thead, body)
    previous.disabled = !current() || !userRaycastCalendarShift(cursor, -1, 'month'); next.disabled = !current() || !userRaycastCalendarShift(cursor, 1, 'month')
  }
  const move = (count: number, unit: 'day' | 'month'): void => {
    if (!current() || !cursor) return
    const next = userRaycastCalendarShift(cursor, count, unit)
    if (next) {
      const hadFeedback = !status.hidden
      cursor = next; status.hidden = true; paint()
      if (hadFeedback) options.reposition()
    }
  }
  previous.addEventListener('click', () => move(-1, 'month')); next.addEventListener('click', () => move(1, 'month'))
  return {
    element, id,
    open(): void { if (disposed) return; opened = true; lastValue = options.value(); cursor = userRaycastCalendarSelection(lastValue, options.context()); status.hidden = true; paint() },
    update(): void { if (disposed || !opened) return; const value = options.value(); if (value !== lastValue) { lastValue = value; cursor = userRaycastCalendarSelection(value, options.context()) ?? cursor; status.hidden = true }; paint() },
    close(): void { opened = false; generation++; options.highlight(undefined) },
    key(event: KeyboardEvent): boolean {
      if (!current() || !cursor || event.isComposing || event.keyCode === 229 || event.getModifierState('AltGraph') || event.metaKey || event.ctrlKey || event.altKey) return false
      const key = event.key, date = userRaycastCalendarDate(cursor)!
      if (key === 'Tab') { options.close(false); return false }
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', 'Enter', ' ', 'Escape'].includes(key) || event.shiftKey && key !== 'PageUp' && key !== 'PageDown') return false
      event.preventDefault(); event.stopPropagation()
      if (key === 'Enter' || key === ' ') { if (!event.repeat) choose(cursor) }
      else if (key === 'Escape') options.close(true)
      else if (key === 'PageUp' || key === 'PageDown') move((key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1), 'month')
      else move(key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : key === 'ArrowUp' ? -7 : key === 'ArrowDown' ? 7 : (key === 'Home' ? 0 : 6) - (date.getUTCDay() - firstWeekday + 7) % 7, 'day')
      return true
    },
    dispose(): void { disposed = true; opened = false; generation++; options.highlight(undefined) },
  }
}
