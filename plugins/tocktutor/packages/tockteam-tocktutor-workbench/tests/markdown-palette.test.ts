import assert from 'node:assert/strict'
import { test } from 'node:test'
import { blockAtMarkdownCursor, headingAtMarkdownCursor, headingAtNativeOrdinal, markdownHeadings, vaultEmbedMarkdown, withMarkdownBlockId } from '../src/markdown-palette.ts'

test('local embed tokens retain the exact selected vault identity and reject ambiguous syntax', () => {
  for (const path of ['Notes/Topic.md', 'Notes/中文 Lesson.md', 'Attachments/Photo.png', 'Boards/Lesson.canvas', 'Bases/Lesson.base']) {
    assert.equal(vaultEmbedMarkdown(path), `![[${path}]]`)
  }
  for (const path of ['../Outside.md', '/Outside.md', 'https://example.com/note.md', 'Note#Heading.md', 'Note|Alias.md', 'Bad]Name.md', 'Bad\nName.md', 'file.zip', 'Note.md]] trailing']) {
    assert.equal(vaultEmbedMarkdown(path), null, path)
  }
})

test('heading lookup follows the real cursor, preserves line numbers, and ignores frontmatter, fences, and Obsidian comments', () => {
  const source = '---\r\n# Not a heading\r\n---\r\n# Lesson ##\r\n\r\n```md\r\n## In a fence\r\n```\r\n%%\r\n## In a comment\r\n%%\r\n\r\n## Concept\r\n\r\nBody.\r\n'
  assert.deepEqual(markdownHeadings(source), [{ level: 1, line: 4, text: 'Lesson' }, { level: 2, line: 13, text: 'Concept' }])
  assert.deepEqual(headingAtMarkdownCursor(source, source.indexOf('Concept') + 3), { level: 2, line: 13, text: 'Concept' })
  for (const cursor of [source.indexOf('Not a heading'), source.indexOf('In a fence'), source.indexOf('In a comment'), source.indexOf('Body'), -1, source.length + 1, NaN]) {
    assert.equal(headingAtMarkdownCursor(source, cursor), null)
  }
})

test('BOM-prefixed frontmatter cannot become a bookmark and authored body offsets remain intact', () => {
  for (const eol of ['\n', '\r\n', '\r']) {
    for (const closing of ['---', '...']) {
      const frontmatter = ['\uFEFF---', 'title: Keep Me', '# YAML Comment', closing, ''].join(eol)
      const source = `${frontmatter}${eol}# Real Heading${eol}${eol}Body.${eol}`
      for (const text of ['Keep Me', 'YAML Comment']) {
        const cursor = source.indexOf(text)
        assert.equal(blockAtMarkdownCursor(source, cursor), null)
        assert.equal(headingAtMarkdownCursor(source, cursor), null)
      }
      const heading = { level: 1, line: 6, text: 'Real Heading' }
      assert.deepEqual(markdownHeadings(source), [heading])
      assert.deepEqual(headingAtMarkdownCursor(source, source.indexOf('Real Heading')), heading)
      assert.deepEqual(headingAtNativeOrdinal(source, 0, [1]), heading)
      const block = blockAtMarkdownCursor(source, source.indexOf('Body.'))
      assert.ok(block)
      assert.equal(block.from, source.indexOf('Body.'))
      assert.equal(block.to, source.indexOf('Body.') + 'Body.'.length)
      assert.equal(withMarkdownBlockId(source, block, 'tt-review'), `${frontmatter}${eol}# Real Heading${eol}${eol}Body. ^tt-review${eol}`)
    }
  }
})

test('recognizes Setext and quoted headings without mistaking a nearby paragraph for the heading', () => {
  const source = 'Setext Topic\n============\n\n> ## Quoted Topic\n\nParagraph.\n'
  assert.deepEqual(markdownHeadings(source), [{ level: 1, line: 1, text: 'Setext Topic' }, { level: 2, line: 4, text: 'Quoted Topic' }])
  assert.deepEqual(headingAtMarkdownCursor(source, source.indexOf('===')), { level: 1, line: 1, text: 'Setext Topic' })
  assert.equal(headingAtMarkdownCursor(source, source.indexOf('Paragraph')), null)
})
