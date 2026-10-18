import { expect, it } from 'vitest'
import { blockAtMarkdownCursor, findMarkdownBlock, withMarkdownBlockId } from '../src/markdown-palette.ts'

it('adds an ID to the exact paragraph under the cursor without rewriting properties, repeated text, or mixed line endings', () => {
  const source = '---\r\ntags: [study]\n---\r\n# Lesson\n\nRepeated paragraph.\r\n\r\nRepeated paragraph.\nA continuation.\r\n\r\nLast paragraph.\n'
  const cursor = source.indexOf('Repeated paragraph.', source.indexOf('Repeated paragraph.') + 1) + 5
  const block = blockAtMarkdownCursor(source, cursor)!
  expect(block.id).toBeNull()
  expect(source.slice(block.from, block.to)).toBe('Repeated paragraph.\nA continuation.')
  const next = withMarkdownBlockId(source, block, 'tt-example')!
  expect(next).toBe(source.replace('A continuation.', 'A continuation. ^tt-example'))
  const found = findMarkdownBlock(next, 'tt-example')!
  expect(next.slice(found.from, found.to)).toBe('Repeated paragraph.\nA continuation. ^tt-example')
})

it.each([
  ['list', '- First\n  - Nested\n- Second'],
  ['quote', '> A quote.\n> Continued.'],
  ['code', '```ts\nconst value = 1\n```'],
  ['table', '| A | B |\n| --- | --- |\n| 1 | 2 |'],
])('uses a standalone stable marker for a %s block', (_kind, text) => {
  const source = `# Lesson\n\n${text}\n\nFollowing paragraph.\n`
  const block = blockAtMarkdownCursor(source, source.indexOf(text) + 1)!
  expect(source.slice(block.from, block.to)).toBe(text)
  const next = withMarkdownBlockId(source, block, 'tt-example')!
  expect(next).toBe(source.replace(text, `${text}\n\n^tt-example`))
  const found = findMarkdownBlock(next, 'tt-example')!
  expect(next.slice(found.from, found.to)).toBe(text)
  expect(blockAtMarkdownCursor(next, next.indexOf('^tt-example') + 2)?.from).toBe(found.from)
})

it('reuses an existing ID and resolves it by identity after the block moves', () => {
  const source = '# Lesson\n\nTarget paragraph. ^existing-id\n\nOther paragraph.\n'
  const block = blockAtMarkdownCursor(source, source.indexOf('Target'))!
  expect(block.id).toBe('existing-id')
  expect(withMarkdownBlockId(source, block, 'existing-id')).toBe(source)
  expect(withMarkdownBlockId(source, block, 'replace-id')).toBeNull()
  const moved = 'New first paragraph.\n\n' + source
  expect(findMarkdownBlock(moved, 'existing-id')?.from).toBe(moved.indexOf('Target'))
})

it('ignores fake IDs in properties, comments, and code, and refuses missing or duplicate real IDs', () => {
  const source = '---\nname: "^fake-id"\n---\n%% Hidden. ^fake-id %%\n\n```text\nHidden. ^fake-id\n```\n\nReal paragraph. ^real-id\n'
  expect(findMarkdownBlock(source, 'fake-id')).toBeNull()
  expect(findMarkdownBlock(source, 'real-id')?.from).toBe(source.indexOf('Real paragraph.'))
  expect(findMarkdownBlock(source, 'missing-id')).toBeNull()
  const duplicated = source + '\nAnother paragraph. ^real-id\n'
  expect(findMarkdownBlock(duplicated, 'real-id')).toBeNull()
  expect(blockAtMarkdownCursor(duplicated, duplicated.indexOf('Real paragraph.'))).toBeNull()
})

it('does not invent blocks in frontmatter, blank space, or comments and refuses malformed or oversized ID proposals', () => {
  const source = '---\ntags: [study]\n---\n\n%% Hidden comment. %%\n\nA paragraph.\n'
  for (const cursor of [source.indexOf('tags'), source.indexOf('---\n\n') + 4, source.indexOf('Hidden comment')]) expect(blockAtMarkdownCursor(source, cursor)).toBeNull()
  const block = blockAtMarkdownCursor(source, source.indexOf('A paragraph.'))!
  expect(withMarkdownBlockId(source, block, 'bad id')).toBeNull()
  expect(withMarkdownBlockId(source, { ...block, from: 0 }, 'good-id')).toBeNull()
  expect(blockAtMarkdownCursor('x'.repeat(2_000_001), 0)).toBeNull()
})
