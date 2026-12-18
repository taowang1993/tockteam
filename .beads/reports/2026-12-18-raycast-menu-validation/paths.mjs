import { join } from 'node:path'

export function locations(parent, name) {
  const width = 227 - Buffer.byteLength(join(parent, 'carrier', name, 'catalog')) - 1
  const six = 'd/'.repeat(6)
  return ['s'.repeat(width), six + 'l'.repeat(width - six.length)]
    .map(prefix => join(parent, prefix, 'carrier', name, 'catalog'))
}
