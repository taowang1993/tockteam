import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { VaultProperties } from '../src/vault-properties.tsx'
import type { VaultFacetsResult } from '../src/types.ts'

afterEach(cleanup)

const sortableProperties: VaultFacetsResult['properties'] = [
  { key: 'status', count: 4, types: ['string'] },
  { key: 'area', count: 2, types: ['string'] },
  { key: 'unused', count: 0, types: ['string'] },
  { key: 'aliases', count: 2, types: ['list'] },
  { key: 'title', count: 1, types: ['string'] },
]
const propertyNames = () => within(screen.getByRole('table', { name: 'Vault Properties' })).getAllByRole('button').map(button => button.textContent)
const chooseSort = (label: string) => {
  const option = screen.getByRole('option', { name: label }) as HTMLOptionElement
  fireEvent.change(screen.getByRole('combobox', { name: 'Sort Properties' }), { target: { value: option.value } })
}

it('offers Obsidian’s four property sort choices and defaults to descending frequency', () => {
  render(<VaultProperties properties={sortableProperties} onSearch={() => {}} />)
  expect(within(screen.getByRole('combobox', { name: 'Sort Properties' })).getAllByRole('option').map(option => option.textContent)).toEqual([
    'Property Name (A to Z)',
    'Property Name (Z to A)',
    'Frequency (High to Low)',
    'Frequency (Low to High)',
  ])
  expect(screen.getByRole('option', { selected: true }).textContent).toBe('Frequency (High to Low)')
  expect(propertyNames()).toEqual(['status', 'aliases', 'area', 'title', 'unused'])
})

it.each([
  ['Property Name (A to Z)', ['aliases', 'area', 'status', 'title', 'unused']],
  ['Property Name (Z to A)', ['unused', 'title', 'status', 'area', 'aliases']],
  ['Frequency (High to Low)', ['status', 'aliases', 'area', 'title', 'unused']],
  ['Frequency (Low to High)', ['unused', 'title', 'aliases', 'area', 'status']],
] as const)('reorders every property with %s without hiding least-used rows', (label, expected) => {
  const onSearch = vi.fn()
  render(<VaultProperties properties={sortableProperties} onSearch={onSearch} />)
  chooseSort(label)
  expect(propertyNames()).toEqual(expected)
  expect(screen.getByRole('status').textContent).toBe('5 properties')
  expect(onSearch).not.toHaveBeenCalled()
  expect(sortableProperties.map(property => property.key)).toEqual(['status', 'area', 'unused', 'aliases', 'title'])
})

it('keeps name filtering and property search separate from the selected sort', () => {
  const onSearch = vi.fn()
  render(<VaultProperties properties={sortableProperties} onSearch={onSearch} />)
  const filter = screen.getByRole('searchbox', { name: 'Filter Properties' })
  fireEvent.change(filter, { target: { value: '  A  ' } })
  chooseSort('Property Name (Z to A)')
  expect(propertyNames()).toEqual(['status', 'area', 'aliases'])
  expect(screen.getByRole('status').textContent).toBe('3 of 5 properties')
  expect(onSearch).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Search Property area' }))
  expect(onSearch).toHaveBeenCalledExactlyOnceWith('area')
  fireEvent.keyDown(filter, { key: 'Escape' })
  expect(propertyNames()).toEqual(['unused', 'title', 'status', 'area', 'aliases'])
  expect(screen.getByRole('option', { selected: true }).textContent).toBe('Property Name (Z to A)')
  expect(document.activeElement).toBe(filter)
})

it('retains ascending frequency when refreshed property counts change', () => {
  const { rerender } = render(<VaultProperties properties={sortableProperties} onSearch={() => {}} />)
  chooseSort('Frequency (Low to High)')
  const updated = sortableProperties.map(property => ({ ...property, count: property.key === 'title' ? 0 : property.key === 'unused' ? 3 : property.count }))
  rerender(<VaultProperties properties={updated} onSearch={() => {}} />)
  expect(propertyNames()).toEqual(['title', 'aliases', 'area', 'unused', 'status'])
  expect(screen.getByRole('option', { selected: true }).textContent).toBe('Frequency (Low to High)')
})

it('keeps full property names and every inferred type accessible in compact rows', () => {
  const properties: VaultFacetsResult['properties'] = [
    { key: 'a-very-long-property-name-that-needs-truncation', count: 4, types: ['string', 'number'] },
    { key: 'favorite', count: 2, types: ['boolean'] },
    { key: 'points', count: 1, types: ['number'] },
    { key: 'created', count: 1, types: ['date'] },
    { key: 'updated', count: 1, types: ['datetime'] },
    { key: 'tags', count: 2, types: ['list'] },
    { key: 'aliases', count: 2, types: ['list'] },
    { key: 'unset', count: 1, types: ['null'] },
    { key: 'unknown', count: 1, types: [] },
  ]
  const onSearch = vi.fn()
  render(<VaultProperties properties={properties} onSearch={onSearch} />)
  for (const property of properties) {
    const button = screen.getByRole('button', { name: `Search Property ${property.key}` })
    expect(button.title).toBe(`${property.key} · ${property.types.join(', ') || 'Unknown'}`)
    expect(within(button.closest('tr')!).getByText(property.types.join(', ') || 'Unknown')).toBeTruthy()
  }
  fireEvent.click(screen.getByRole('button', { name: `Search Property ${properties[0]!.key}` }))
  expect(onSearch).toHaveBeenCalledWith(properties[0]!.key)
})

it('distinguishes an empty vault from a filtered result and updates with fresh facets', () => {
  const { rerender } = render(<VaultProperties properties={[]} onSearch={() => {}} />)
  expect(screen.getByText('No properties.')).toBeTruthy()
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'tags' } })
  rerender(<VaultProperties properties={[{ key: 'status', count: 1, types: ['string'] }]} onSearch={() => {}} />)
  expect(screen.getByText('No matching properties.')).toBeTruthy()
  expect(screen.getByRole('status').textContent).toBe('0 of 1 properties')
  rerender(<VaultProperties properties={[{ key: 'tags', count: 2, types: ['list'] }]} onSearch={() => {}} />)
  expect(screen.getByRole('button', { name: 'Search Property tags' })).toBeTruthy()
  expect(screen.getByRole('status').textContent).toBe('1 of 1 properties')
})
