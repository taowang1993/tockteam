import { expect, it } from 'vitest'
import { clearFrontmatterProperties, MAX_FRONTMATTER_BYTES, MAX_PROPERTIES } from '../src/properties.ts'

it('clears flat note properties while retaining every body byte, standalone comment, and authored line ending', () => {
  const body = '# Lesson\r\n\r\nKeep **all** body text.\r\n---\r\ntags: this is body content\r\n'
  const source = '---\r\n# Keep this comment.\r\naliases: [Lesson, "Another lesson"]\r\ntags:\r\n  - study\r\n  - reference\r\ncount: 12\r\nreviewed: true\r\nstarted: 2026-10-08\r\n"custom key": null # Keep the inline comment.\r\n...\r\n' + body
  expect(clearFrontmatterProperties(source)).toBe('---\r\n# Keep this comment.\r\n# Keep the inline comment.\r\n...\r\n' + body)
})

it.each([
  ['structured values', 'nested:\n  value: do not lose this\n'],
  ['multiline values', 'summary: |\n  do not lose this\n'],
  ['duplicate keys', 'tags: [one]\nTags: [two]\n'],
  ['unknown syntax', '? [complex, key]\n: value\n'],
  ['YAML anchors', 'name: &name text\ncopy: *name\n'],
])('refuses clearing %s instead of dropping unsupported or ambiguous frontmatter', (_label, properties) => {
  const source = `---\n${properties}---\n# Keep this body.\n`
  expect(() => clearFrontmatterProperties(source)).toThrow(/Source Mode/u)
})

it('does not change notes with no properties or without a closed frontmatter block', () => {
  for (const source of ['# Lesson\n', '---\n# A comment only.\n---\nBody\n', '---\ntags: [unclosed]\nBody\n']) {
    expect(clearFrontmatterProperties(source)).toBe(source)
  }
})

it('refuses notes and property lists above the existing bounded property limits', () => {
  expect(() => clearFrontmatterProperties('---\na: text\n---\n' + 'x'.repeat(MAX_FRONTMATTER_BYTES))).toThrow(/Source Mode/u)
  const properties = Array.from({ length: MAX_PROPERTIES + 1 }, (_, index) => `key${index}: text\n`).join('')
  expect(() => clearFrontmatterProperties(`---\n${properties}---\nBody\n`)).toThrow(/Source Mode/u)
})
