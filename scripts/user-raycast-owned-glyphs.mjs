const root = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24">'
const finish = body => `${root}${body}</svg>`
const invalid = () => { throw new TypeError('Invalid user-owned Raycast glyph') }
const integer = (value, min, max) => Number.isInteger(value) && value >= min && value <= max
const undefinedOnly = value => value === undefined
const centeredSystemText = (value, size) => `<text x="12" y="12" text-anchor="middle" dominant-baseline="central" font-family="system-ui" font-size="${size}" font-weight="700" fill="currentColor">${value}</text>`

function filledCircleSymbol(value) {
  const symbols = {
    'arrow-down': 'M12 6V18 M6.5 12.5L12 18L17.5 12.5',
    'arrow-up': 'M12 18V6 M6.5 11.5L12 6L17.5 11.5',
    'arrow-left': 'M18 12H6 M11.5 6.5L6 12L11.5 17.5',
    'arrow-right': 'M6 12H18 M12.5 6.5L18 12L12.5 17.5',
    plus: 'M12 6V18 M6 12H18',
    minus: 'M6 12H18',
    x: 'M7 7L17 17 M17 7L7 17',
  }
  if (typeof value !== 'string' || !Object.hasOwn(symbols, value)) return invalid()
  return finish(`<defs><mask id="circle-symbol-knockout" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="white"/><path d="${symbols[value]}" fill="none" stroke="black" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></mask></defs><circle cx="12" cy="12" r="10" fill="currentColor" mask="url(#circle-symbol-knockout)"/>`)
}

function windowFrame(body) {
  return finish(`<rect x="2.5" y="3.5" width="19" height="17" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M3 7.5H21" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="5.2" cy="5.5" r="0.5" fill="currentColor"/><circle cx="7.5" cy="5.5" r="0.5" fill="currentColor"/><circle cx="9.8" cy="5.5" r="0.5" fill="currentColor"/>${body}`)
}

function monogram(value) {
  if (value === 'positive') return finish('<defs><mask id="raycast-monogram-knockout" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="white"/><text x="12" y="12" text-anchor="middle" dominant-baseline="central" font-family="system-ui" font-size="14" font-weight="700" fill="black">R</text></mask></defs><rect x="2.5" y="2.5" width="19" height="19" rx="4" fill="currentColor" mask="url(#raycast-monogram-knockout)"/>')
  if (value === 'negative') return finish(`<rect x="2.75" y="2.75" width="18.5" height="18.5" rx="4.1" fill="none" stroke="currentColor" stroke-width="1.7"/>${centeredSystemText('R', 14)}`)
  return invalid()
}

function windowGrid(value) {
  if (!integer(value, 2, 3)) return invalid()
  const gap = value === 2 ? 1.1 : 0.8
  const width = (14.8 - gap * (value - 1)) / value
  const height = (10 - gap * (value - 1)) / value
  const cells = Array.from({ length: value * value }, (_, index) => {
    const column = index % value, row = Math.floor(index / value)
    const x = (4.6 + column * (width + gap)).toFixed(2), y = (9 + row * (height + gap)).toFixed(2)
    return `<rect x="${x}" y="${y}" width="${width.toFixed(2)}" height="${height.toFixed(2)}" rx="0.7" fill="currentColor"/>`
  }).join('')
  return windowFrame(cells)
}

function raycastGlyph(kind, value) {
  switch (kind) {
    case 'number':
      if (!integer(value, 0, 99)) return invalid()
      return finish(centeredSystemText(value, value < 10 ? 15 : 11))
    case 'exclamation': {
      if (!integer(value, 1, 3)) return invalid()
      const marks = Array.from({ length: value }, (_, index) => {
        const offset = ((index - (value - 1) / 2) * 4.6).toFixed(1)
        return `<g transform="translate(${offset} 0)"><rect x="10.9" y="5.2" width="2.2" height="9.3" rx="1.1" fill="currentColor"/><circle cx="12" cy="18" r="1.25" fill="currentColor"/></g>`
      }).join('')
      return finish(marks)
    }
    case 'progress': {
      if (![0, 25, 50, 75, 100].includes(value)) return invalid()
      const circumference = 54.035
      const active = Number((circumference * value / 100).toFixed(3))
      const cap = value === 0 ? 'butt' : 'round'
      return finish(`<circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="2.4" opacity="0.2"/><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="${cap}" stroke-dasharray="${active} ${Number((circumference - active).toFixed(3))}" transform="rotate(-90 12 12)"/>`)
    }
    case 'stacked-bars': {
      if (!integer(value, 1, 4)) return invalid()
      const bars = Array.from({ length: 4 }, (_, index) => `<rect x="4" y="${3 + index * 5}" width="16" height="3" rx="1.5" fill="currentColor"${index < 4 - value ? ' opacity="0.2"' : ''}/>`).join('')
      return finish(bars)
    }
    case 'filled-circle-symbol': return filledCircleSymbol(value)
    case 'star-circle':
      if (!undefinedOnly(value)) return invalid()
      return finish('<circle cx="12" cy="12" r="9.3" fill="none" stroke="currentColor" stroke-width="1.8"/><polygon points="12,5.2 13.9,9.4 18.5,9.9 15.1,13 16,17.7 12,15.3 8,17.7 8.9,13 5.5,9.9 10.1,9.4" fill="currentColor"/>')
    case 'earbuds':
      if (!undefinedOnly(value)) return invalid()
      return finish('<ellipse cx="7.5" cy="6.8" rx="2.5" ry="3.2" fill="currentColor"/><ellipse cx="16.5" cy="6.8" rx="2.5" ry="3.2" fill="currentColor"/><rect x="6" y="8.5" width="3" height="8.5" rx="1.5" fill="currentColor"/><rect x="15" y="8.5" width="3" height="8.5" rx="1.5" fill="currentColor"/>')
    case 'american-football':
      if (!undefinedOnly(value)) return invalid()
      return finish('<g transform="rotate(-35 12 12)"><ellipse cx="12" cy="12" rx="9.5" ry="5.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M3.5 12H20.5 M8 10.4V13.6 M10.7 10.4V13.6 M13.4 10.4V13.6 M16.1 10.4V13.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/></g>')
    case 'chess-knight':
      if (!undefinedOnly(value)) return invalid()
      return finish('<path d="M4 20H20L17.2 17.4V14.2L19.6 11.8L18.2 8.8L15.2 7.8L14.2 4.6L11.6 3.1L8.4 4.4L6.2 7.2L7.8 10.4L6.1 12.1L4.9 16.2V18.4Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="11.2" cy="7.1" r="0.7" fill="currentColor"/>')
    case 'racket':
      if (!undefinedOnly(value)) return invalid()
      return finish('<defs><clipPath id="racket-head" clipPathUnits="userSpaceOnUse"><ellipse cx="9" cy="8" rx="4.5" ry="6.5"/></clipPath></defs><g transform="rotate(-32 9 8)" clip-path="url(#racket-head)"><path d="M5 3H13 M4 6H14 M3 9H15 M4 12H14 M6 15H12 M6 2V14 M9 1V15 M12 2V14" fill="none" stroke="currentColor" stroke-width="0.8"/></g><ellipse cx="9" cy="8" rx="4.5" ry="6.5" transform="rotate(-32 9 8)" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M11.5 13.8L19.5 21" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>')
    case 'cricket-ball':
      if (!undefinedOnly(value)) return invalid()
      return finish('<circle cx="12" cy="12" r="9.3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 3.9C14.5 6 14.5 18 8 20.1" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M8.8 5.5L10.6 6.1 M10 8.8L11.8 9.3 M10.2 12L12.2 12 M10 15.2L11.8 14.7 M8.8 18.5L10.6 17.9" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>')
    case 'tennis-ball':
      if (!undefinedOnly(value)) return invalid()
      return finish('<circle cx="12" cy="12" r="9.3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M7.2 4.1C13 6.7 13 17.3 7.2 19.9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M16.8 4.1C11 6.7 11 17.3 16.8 19.9" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>')
    case 'soccer-ball':
      if (!undefinedOnly(value)) return invalid()
      return finish('<circle cx="12" cy="12" r="9.4" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 7L12 2.6" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><path d="M16.8 10.5L20.1 7.3" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><path d="M15 16L16.7 20.1" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><path d="M9 16L7.3 20.1" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><path d="M7.2 10.5L3.9 7.3" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/><polygon points="12,7 16.8,10.5 15,16 9,16 7.2,10.5" fill="currentColor"/>')
    case 'window-grid': return windowGrid(value)
    case 'window-list': {
      if (!undefinedOnly(value)) return invalid()
      const rows = [9.4, 13, 16.6].map((y, index) => `<circle cx="5" cy="${y + 0.65}" r="0.65" fill="currentColor"/><rect x="7" y="${y}" width="${[12, 10, 13][index]}" height="1.3" rx="0.65" fill="currentColor"/>`).join('')
      return windowFrame(rows)
    }
    case 'raycast-monogram': return monogram(value)
    case 'eject':
      if (!undefinedOnly(value)) return invalid()
      return finish('<polygon points="12,4 20,14 4,14" fill="currentColor"/><rect x="4" y="17" width="16" height="3" rx="1.5" fill="currentColor"/>')
    case 'gender':
      if (value === 'female') return finish('<circle cx="12" cy="8" r="4.5" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 12.5V20 M8.5 17H15.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>')
      if (value === 'male') return finish('<circle cx="9" cy="15" r="5.1" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12.6 11.4L20 4 M14.8 4H20V9.2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>')
      return invalid()
    case 'mug': {
      if (!['plain', 'steam'].includes(value)) return invalid()
      const steam = value === 'steam' ? '<path d="M7.5 5.4C5.8 4.4 8.8 3.6 7.2 2.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M12 5.4C10.3 4.4 13.3 3.6 11.7 2.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><path d="M16.5 5.4C14.8 4.4 17.8 3.6 16.2 2.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>' : ''
      return finish(`${steam}<path d="M5 7H17V16A4 4 0 0 1 13 20H9A4 4 0 0 1 5 16Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M17 9H18A2.5 2.5 0 0 1 18 14H17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`)
    }
    case 'germ':
      if (!undefinedOnly(value)) return invalid()
      return finish('<circle cx="12" cy="12" r="4.6" fill="none" stroke="currentColor" stroke-width="1.6"/><line x1="12" y1="7" x2="12" y2="3.1" stroke="currentColor" stroke-width="1.2"/><line x1="12" y1="17" x2="12" y2="20.9" stroke="currentColor" stroke-width="1.2"/><line x1="7" y1="12" x2="3.1" y2="12" stroke="currentColor" stroke-width="1.2"/><line x1="17" y1="12" x2="20.9" y2="12" stroke="currentColor" stroke-width="1.2"/><line x1="8.5" y1="8.5" x2="5.7" y2="5.7" stroke="currentColor" stroke-width="1.2"/><line x1="15.5" y1="8.5" x2="18.3" y2="5.7" stroke="currentColor" stroke-width="1.2"/><line x1="15.5" y1="15.5" x2="18.3" y2="18.3" stroke="currentColor" stroke-width="1.2"/><line x1="8.5" y1="15.5" x2="5.7" y2="18.3" stroke="currentColor" stroke-width="1.2"/><circle cx="12" cy="2.5" r="0.6" fill="currentColor"/><circle cx="12" cy="21.5" r="0.6" fill="currentColor"/><circle cx="2.5" cy="12" r="0.6" fill="currentColor"/><circle cx="21.5" cy="12" r="0.6" fill="currentColor"/><circle cx="5.2" cy="5.2" r="0.6" fill="currentColor"/><circle cx="18.8" cy="5.2" r="0.6" fill="currentColor"/><circle cx="18.8" cy="18.8" r="0.6" fill="currentColor"/><circle cx="5.2" cy="18.8" r="0.6" fill="currentColor"/>')
    case 'windsock':
      if (!undefinedOnly(value)) return invalid()
      return finish('<line x1="4" y1="3" x2="4" y2="21" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M4 7L21 10V14L4 17Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 7.9V16.1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M14 8.8V15.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>')
    case 'crossed-tools':
      if (!undefinedOnly(value)) return invalid()
      return finish('<g transform="rotate(-42 12 12)"><path d="M12 9V20 M12 9L8 4 M12 9L16 4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 4L6.5 2.5 M16 4L17.5 2.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></g><g transform="rotate(42 12 12)"><path d="M9 3H15V7H9Z M12 7V18 M9.5 18H14.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>')
    case 'text-lines': {
      if (![2, 4].includes(value)) return invalid()
      const start = value === 2 ? 7 : 4.7, gap = value === 2 ? 7 : 4.5
      const lines = Array.from({ length: value }, (_, index) => `<rect x="4" y="${(start + gap * index).toFixed(1)}" width="${index === value - 1 ? 10 : 16}" height="1.5" rx="0.75" fill="currentColor"/>`).join('')
      return finish(lines)
    }
    default: return invalid()
  }
}

export function userRaycastOwnedGlyph(kind, value) {
  return raycastGlyph(kind, value)
}
