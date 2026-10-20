import assert from 'node:assert/strict'
import { Buffer } from 'node:buffer'
import { test } from 'node:test'
import { createVaultInspection } from 'tockbot-note-vault/inspection'

const documents = new Map([
  ['notes/alpha.md', '# Alpha\nSee [[beta]] and ![[image.png]]. #project\n'],
  ['beta.md', '# Beta\nNeedle canary.\n'],
  ['board.canvas', JSON.stringify({
    nodes: [{ id: 'text', type: 'text', text: 'Canvas needle' }],
    edges: [],
  })],
  ['query.base', 'filters:\n  - inert needle\n'],
])

function memoryInput({
  includeInvalid = false,
  sourceTruncated = false,
  warning = 'provider inventory was truncated',
} = {}) {
  const readPaths = []
  const inventory = [
    ...[...documents].map(([path, content]) => ({
      path,
      kind: 'document',
      createdMs: 10,
      modifiedMs: 20,
      size: Buffer.byteLength(content),
      revision: `revision:${path}`,
    })),
    {
      path: 'image.png',
      kind: 'attachment',
      mediaKind: 'image',
      createdMs: 30,
      modifiedMs: 40,
      size: 4096,
    },
    ...(includeInvalid ? [
      {
        path: '.hidden.md',
        kind: 'document',
        createdMs: 10,
        modifiedMs: 20,
        size: 1,
      },
      {
        path: 'unsupported.txt',
        kind: 'document',
        createdMs: 10,
        modifiedMs: 20,
        size: 1,
      },
    ] : []),
  ].sort((left, right) => left.path.localeCompare(right.path))
  const cursors = new Map([[null, 0], ['page:b', 2], ['page:c', 4]])

  return {
    readPaths,
    input: {
      async list({ cursor = null, limit = 2 }, signal) {
        signal.throwIfAborted()
        const start = cursors.get(cursor)
        if (start == null) throw new Error('provider cursor changed')
        const end = Math.min(start + Math.min(limit, 2), inventory.length)
        const next = end < inventory.length
          ? end === 2 ? 'page:b' : end === 4 ? 'page:c' : `page:${String(end)}`
          : null
        if (next?.startsWith('page:') && !cursors.has(next)) cursors.set(next, end)
        return {
          entries: inventory.slice(start, end),
          cursor: next,
          complete: next === null && !sourceTruncated,
          truncated: next !== null || sourceTruncated,
          truncationReason: next !== null ? 'result-limit' : sourceTruncated ? 'entry-limit' : null,
          warnings: sourceTruncated && next === null ? [warning] : [],
        }
      },
      async read(path, maxBytes, signal) {
        signal.throwIfAborted()
        readPaths.push(path)
        const content = documents.get(path)
        if (content == null) throw new Error('provider refused document')
        if (Buffer.byteLength(content) > maxBytes) throw new Error('provider byte cap exceeded')
        return { path, content }
      },
    },
  }
}

const limits = {
  maxReadBytes: 1024,
  maxSearchBytes: 16 * 1024,
  maxSearchEntries: 100,
  maxSearchFileBytes: 1024,
  maxSearchResults: 20,
}

test('search returns deterministic identities, provenance, and relevance scores', async () => {
  const provider = memoryInput()
  const inspection = createVaultInspection(provider.input, limits)
  const result = await inspection.search({ query: 'Alpha' }, new AbortController().signal)

  assert.equal(result.matches[0].path, 'notes/alpha.md')
  assert.equal(result.matches[0].provenance, 'path')
  assert.equal(result.matches[0].line, null)
  assert.equal(typeof result.matches[0].id, 'string')
  assert.equal(typeof result.matches[0].score, 'number')
  assert.ok(result.matches[0].score > (result.matches[1]?.score ?? 0))
  const repeated = await inspection.search({ query: 'Alpha' }, new AbortController().signal)
  assert.equal(repeated.matches[0].id, result.matches[0].id)
})

test('search ranks exact title matches globally before applying the result limit', async () => {
  const contents = new Map([
    ['aaa.md', '# Notes\nalpha appears in the body.\n'],
    ['zzz.md', '# Alpha\n'],
  ])
  const entries = [...contents].map(([path, content]) => ({
    path,
    kind: 'document',
    createdMs: 1,
    modifiedMs: 1,
    size: Buffer.byteLength(content),
    revision: `revision:${path}`,
  }))
  const input = {
    async list() { return { entries, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] } },
    async read(path) { return { path, content: contents.get(path) } },
  }
  const inspection = createVaultInspection(input, { ...limits, maxSearchResults: 1 })
  const result = await inspection.search({ query: 'Alpha' }, new AbortController().signal)

  assert.deepEqual(result.matches.map(match => match.path), ['zzz.md'])
})

test('search applies title-only and modified-date filters before limiting results', async () => {
  const provider = memoryInput()
  const inspection = createVaultInspection(provider.input, { ...limits, maxSearchResults: 1 })
  const result = await inspection.search({
    mode: 'query',
    modifiedFrom: 21,
    query: 'Alpha',
    titleOnly: true,
  }, new AbortController().signal)

  assert.deepEqual(result.matches, [])
  assert.equal(result.truncated, false)
  const dateOnly = await inspection.search({ mode: 'query', modifiedFrom: 21, query: 'Alpha' }, new AbortController().signal)
  assert.deepEqual(dateOnly.matches, [])
})

test('provider-input inspection reuses all eight read-only operations without a filesystem root', async () => {
  const provider = memoryInput()
  const inspection = createVaultInspection(provider.input, limits)
  const signal = new AbortController().signal

  const search = await inspection.search({ query: 'needle' }, signal)
  assert.deepEqual(search.matches.map(match => match.path), ['beta.md', 'board.canvas', 'query.base'])
  assert.equal(search.scan.files, 4)

  assert.deepEqual(await inspection.read({ path: 'notes/alpha.md' }, signal), {
    path: 'notes/alpha.md',
    content: documents.get('notes/alpha.md'),
  })

  const listed = await inspection.list({ kind: 'all' }, signal)
  assert.deepEqual(listed.entries.map(entry => entry.path), [
    'beta.md',
    'board.canvas',
    'image.png',
    'notes/alpha.md',
    'query.base',
  ])
  assert.equal(listed.entries.find(entry => entry.path === 'image.png')?.mediaKind, 'image')

  const links = await inspection.links({ path: 'notes/alpha.md' }, signal)
  assert.deepEqual(links.outgoing, ['beta.md'])

  const outline = await inspection.outline({ path: 'notes/alpha.md' }, signal)
  assert.deepEqual(outline.headings.map(heading => heading.text), ['Alpha'])

  const graph = await inspection.graph({
    scope: 'global',
    includeAttachments: true,
  }, signal)
  assert.equal(graph.nodes.some(node => node.path === 'image.png'), true)

  const canvas = await inspection.canvas({ path: 'board.canvas' }, signal)
  assert.deepEqual(canvas.items.map(item => item.id), ['text'])

  const facets = await inspection.facets({}, signal)
  assert.deepEqual(facets.tags, [{ count: 1, tag: 'project' }])

  assert.equal(provider.readPaths.includes('image.png'), false, 'attachment bytes must stay unopened')
  assert.equal(provider.readPaths.includes('.hidden.md'), false)
  assert.equal(provider.readPaths.includes('unsupported.txt'), false)
})

test('Canvas item line numbers follow root arrays across key and nesting cases', async () => {
  const inspect = async content => {
    const entry = {
      path: 'board.canvas',
      kind: 'document',
      createdMs: 1,
      modifiedMs: 1,
      size: Buffer.byteLength(content),
      revision: 'revision:board.canvas',
    }
    const inspection = createVaultInspection({
      async list() { return { entries: [entry], cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] } },
      async read(path) { return { path, content, revision: entry.revision } },
    }, limits)
    const result = await inspection.canvas({ path: entry.path })
    return result.items.map(({ id, line }) => ({ id, line }))
  }
  const cases = [
    {
      name: 'nested metadata arrays before root arrays',
      content: [
        '{',
        '  "metadata": {',
        '    "nodes": [',
        '      {"id":"metadata-node"}',
        '    ],',
        '    "edges": [',
        '      {"id":"metadata-edge"}',
        '    ]',
        '  },',
        '  "nodes": [',
        '    {"id":"node-a","type":"text"}',
        '  ],',
        '  "edges": [',
        '    {"id":"edge-a","fromNode":"node-a","toNode":"node-a"}',
        '  ]',
        '}',
      ].join('\n'),
      expected: [{ id: 'node-a', line: 11 }, { id: 'edge-a', line: 14 }],
    },
    {
      name: 'escaped root array keys',
      content: [
        '{',
        '  "\\u006eodes": [',
        '    {"id":"escaped-node"}',
        '  ],',
        '  "\\u0065dges": [',
        '    {"id":"escaped-edge","fromNode":"escaped-node","toNode":"escaped-node"}',
        '  ]',
        '}',
      ].join('\n'),
      expected: [{ id: 'escaped-node', line: 3 }, { id: 'escaped-edge', line: 6 }],
    },
    {
      name: 'metadata arrays after root arrays',
      content: [
        '{',
        '  "nodes": [',
        '    {"id":"root-node"}',
        '  ],',
        '  "edges": [',
        '    {"id":"root-edge","fromNode":"root-node","toNode":"root-node"}',
        '  ],',
        '  "metadata": {',
        '    "nodes": [{"id":"metadata-node"}],',
        '    "edges": [{"id":"metadata-edge"}]',
        '  }',
        '}',
      ].join('\n'),
      expected: [{ id: 'root-node', line: 3 }, { id: 'root-edge', line: 6 }],
    },
    {
      name: 'last duplicate root arrays used by JSON.parse',
      content: [
        '{',
        '  "nodes": [{"id":"old-node"}],',
        '  "nodes": [',
        '    {"id":"final-node"}',
        '  ],',
        '  "edges": [{"id":"old-edge","fromNode":"final-node","toNode":"final-node"}],',
        '  "edges": [',
        '    {"id":"final-edge","fromNode":"final-node","toNode":"final-node"}',
        '  ]',
        '}',
      ].join('\n'),
      expected: [{ id: 'final-node', line: 4 }, { id: 'final-edge', line: 8 }],
    },
    {
      name: 'string values containing key-like and bracket text',
      content: [
        '{',
        '  "note": "literal \\\"nodes\\\": [{}, \\\"edges\\\": []]",',
        '  "nodes": [',
        '    {"id":"string-node"}',
        '  ],',
        '  "edges": [',
        '    {"id":"string-edge","fromNode":"string-node","toNode":"string-node"}',
        '  ]',
        '}',
      ].join('\n'),
      expected: [{ id: 'string-node', line: 4 }, { id: 'string-edge', line: 7 }],
    },
  ]

  for (const { name, content, expected } of cases) {
    assert.deepEqual(await inspect(content), expected, name)
  }
})

test('Canvas link records use each root file node field line, not matching metadata', async () => {
  const contents = new Map([
    ['board.canvas', [
      '{',
      '  "metadata": {',
      '    "file": "Target.md",',
      '    "nodes": [{"id":"metadata","type":"file","file":"Target.md"}]',
      '  },',
      '  "nodes": [',
      '    {',
      '      "id": "first",',
      '      "type": "file",',
      '      "file":',
      '        "Target.md"',
      '    },',
      '    {',
      '      "id": "second",',
      '      "type": "file",',
      '      "file": "Target.md"',
      '    }',
      '  ],',
      '  "edges": []',
      '}',
    ].join('\n')],
    ['Target.md', '# Target\n'],
  ])
  const result = await rewriteInspection(contents).links({ path: 'board.canvas' })

  assert.deepEqual(result.outgoingDetails.map(({ authoredTarget, line }) => ({ authoredTarget, line })), [
    { authoredTarget: 'Target.md', line: 10 },
    { authoredTarget: 'Target.md', line: 16 },
  ])
})

test('keeps runtime icon and WebM audio attachments in inspection lists and graphs', async () => {
  const entries = [
    { path: 'Icon.ICO', mediaKind: 'image' },
    { path: 'Recording.WEBA', mediaKind: 'audio' },
  ].map(entry => ({ ...entry, kind: 'attachment', createdMs: 1, modifiedMs: 1, size: 3 }))
  const content = '![[Icon.ICO]]\n![[Recording.WEBA]]\n'
  entries.splice(1, 0, { path: 'Linked.md', kind: 'document', createdMs: 1, modifiedMs: 1, size: Buffer.byteLength(content) })
  const inspection = createVaultInspection({
    async list() { return { entries, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] } },
    async read(path) {
      assert.equal(path, 'Linked.md', 'inspection must not read attachment bytes')
      return { path, content }
    },
  }, limits)
  const signal = new AbortController().signal
  const listed = await inspection.list({ kind: 'attachments' }, signal)
  assert.deepEqual(listed.entries.map(({ path, mediaKind }) => ({ path, mediaKind })), [
    { path: 'Icon.ICO', mediaKind: 'image' },
    { path: 'Recording.WEBA', mediaKind: 'audio' },
  ])
  const graph = await inspection.graph({ scope: 'global', includeAttachments: true }, signal)
  assert.deepEqual(graph.nodes.map(node => node.path), ['Icon.ICO', 'Linked.md', 'Recording.WEBA'])
  assert.deepEqual(graph.edges.map(edge => edge.targetPath), ['Icon.ICO', 'Recording.WEBA'])
  for (const invalid of [
    { path: 'wrong.ico', mediaKind: 'audio' },
    { path: 'script.js', mediaKind: 'image' },
    { path: '.hidden.ico', mediaKind: 'image' },
    { path: '../outside.weba', mediaKind: 'audio' },
  ]) {
    entries.splice(0, entries.length, { ...invalid, kind: 'attachment', createdMs: 1, modifiedMs: 1, size: 3 })
    await assert.rejects(inspection.list({ kind: 'attachments' }, signal), /invalid entry/u)
  }
})

test('plans pure span-aware file rewrites with post-move paths and pre-move revisions', async () => {
  const contents = new Map([
    ['Plan.md', [
      '# Plan',
      'Back [Home](./index.md).',
      '![diagram](./Plan-md-images/diagram%201.png)',
      '```md',
      '[Hidden](./index.md)',
      '```',
      '',
    ].join('\n')],
    ['foo(bar).md', '# Parentheses\n'],
    ['index.md', [
      'See [Plan](./Plan.md#Overview).',
      '[plan-ref]: <./Plan.md> "Plan title"',
      'See [Parentheses](./foo(bar).md).',
      '',
    ].join('\n')],
  ])
  const entries = [...contents].map(([path, content]) => ({
    path,
    kind: 'document',
    createdMs: 1,
    modifiedMs: 2,
    size: Buffer.byteLength(content),
    revision: `before:${path}`,
  })).sort((left, right) => left.path.localeCompare(right.path))
  const input = {
    async list(_request, signal) {
      signal.throwIfAborted()
      return {
        entries,
        cursor: null,
        complete: true,
        truncated: false,
        truncationReason: null,
        warnings: [],
      }
    },
    async read(path, _maxBytes, signal) {
      signal.throwIfAborted()
      return { path, content: contents.get(path) }
    },
  }
  const before = new Map(contents)
  const plan = await createVaultInspection(input, limits).planPathRewrite({
    oldPath: 'Plan.md',
    newPath: 'Projects/Plan.md',
    isDirectory: false,
  }, new AbortController().signal)

  assert.equal(plan.complete, true)
  assert.equal(plan.cursor, null)
  assert.equal(plan.truncated, false)
  assert.deepEqual(plan.updates.map(update => [update.path, update.revision]), [
    ['index.md', 'before:index.md'],
    ['Projects/Plan.md', 'before:Plan.md'],
  ])
  assert.equal(plan.updates[0].newContent, [
    'See [Plan](./Projects/Plan.md#Overview).',
    '[plan-ref]: <./Projects/Plan.md> "Plan title"',
    'See [Parentheses](./foo(bar).md).',
    '',
  ].join('\n'))
  assert.equal(plan.updates[1].newContent, [
    '# Plan',
    'Back [Home](../index.md).',
    '![diagram](./Plan-md-images/diagram%201.png)',
    '```md',
    '[Hidden](./index.md)',
    '```',
    '',
  ].join('\n'))
  assert.deepEqual(contents, before)
})

test('keeps Tockbot sidecar naming for Markdown and .markdown referrers', async () => {
  const content = '![asset](./Draft.markdown-md-images/asset%201.png)\n'
  const entries = [{
    path: 'Draft.markdown',
    kind: 'document',
    createdMs: 1,
    modifiedMs: 1,
    size: Buffer.byteLength(content),
    revision: 'rev:draft',
  }]
  const inspection = createVaultInspection({
    async list() {
      return { entries, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }
    },
    async read(path) { return { path, content } },
  }, limits)
  const result = await inspection.planPathRewrite({
    oldPath: 'Draft.markdown',
    newPath: 'Archive/Roadmap.markdown',
    isDirectory: false,
  })
  assert.deepEqual(result.updates, [{
    path: 'Archive/Roadmap.markdown',
    newContent: '![asset](./Roadmap.markdown-md-images/asset%201.png)\n',
    revision: 'rev:draft',
  }])
})

test('plans folder referrer moves while preserving unchanged and non-parsing links', async () => {
  const contents = new Map([
    ['docs/guide.md', [
      'Back [Home](../index.md).',
      'Next [Intro](./intro.md).',
      'External [Site](https://example.com/docs).',
      'Anchor [Here](#part).',
      '',
    ].join('\n')],
    ['docs/intro.md', '# Intro\n'],
    ['index.md', 'Open [Guide](./docs/guide.md).\n'],
  ])
  const entries = [...contents].map(([path, content]) => ({
    path,
    kind: 'document',
    createdMs: 1,
    modifiedMs: 1,
    size: Buffer.byteLength(content),
    revision: `rev:${path}`,
  })).sort((left, right) => left.path.localeCompare(right.path))
  const inspection = createVaultInspection({
    async list() {
      return { entries, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }
    },
    async read(path) { return { path, content: contents.get(path) } },
  }, limits)
  const result = await inspection.planPathRewrite({
    oldPath: 'docs',
    newPath: 'manual/docs',
    isDirectory: true,
  })

  assert.deepEqual(result.updates.map(update => update.path), ['manual/docs/guide.md', 'index.md'])
  assert.equal(result.updates[0].newContent, [
    'Back [Home](../../index.md).',
    'Next [Intro](./intro.md).',
    'External [Site](https://example.com/docs).',
    'Anchor [Here](#part).',
    '',
  ].join('\n'))
  assert.equal(result.updates[1].newContent, 'Open [Guide](./manual/docs/guide.md).\n')
  assert.equal(result.complete, true)
})

test('preserves reference containers, multiline titles, and indented code spans', async () => {
  const content = [
    '> [quoted]: ./Plan.md',
    '[guide]: ./Guide.md "Guide title',
    '[inside]: ./Plan.md',
    'continued"',
    '[target]: ./Plan.md',
    '',
    '    [indented](./Plan.md)',
    '',
    '<custom-panel>',
    '[html hidden](./Plan.md)',
    '</custom-panel>',
    '[visible](./Plan.md)',
    'Text <span>[inline hidden](./Plan.md)</span> [outside](./Plan.md)',
    '<div data-x=">"><div></div>',
    '[nested hidden](./Plan.md)',
    '</div> [trailing](./Plan.md)',
    'Text <span>',
    '[multiline inline hidden](./Plan.md)',
    '</span> [after multiline](./Plan.md)',
    '<https://example.com>',
    '[after autolink](./Plan.md)',
    '<span data-link="[attribute hidden](./Plan.md)">open',
    '[after unmatched inline](./Plan.md)',
    '<div>'.repeat(65),
    '</div>'.repeat(64),
    '[depth hidden](./Plan.md)',
    '</div> [after depth](./Plan.md)',
    '',
  ].join('\r\n')
  const entries = [{
    path: 'index.md',
    kind: 'document',
    createdMs: 1,
    modifiedMs: 1,
    size: Buffer.byteLength(content),
    revision: 'rev:index',
  }]
  const inspection = createVaultInspection({
    async list() {
      return { entries, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }
    },
    async read(path) { return { path, content } },
  }, { ...limits, maxReadBytes: 4096, maxSearchFileBytes: 4096 })
  const result = await inspection.planPathRewrite({
    oldPath: 'Plan.md',
    newPath: 'Projects/Plan.md',
    isDirectory: false,
  })
  assert.equal(result.updates[0].newContent, [
    '> [quoted]: ./Projects/Plan.md',
    '[guide]: ./Guide.md "Guide title',
    '[inside]: ./Plan.md',
    'continued"',
    '[target]: ./Projects/Plan.md',
    '',
    '    [indented](./Plan.md)',
    '',
    '<custom-panel>',
    '[html hidden](./Plan.md)',
    '</custom-panel>',
    '[visible](./Projects/Plan.md)',
    'Text <span>[inline hidden](./Plan.md)</span> [outside](./Projects/Plan.md)',
    '<div data-x=">"><div></div>',
    '[nested hidden](./Plan.md)',
    '</div> [trailing](./Projects/Plan.md)',
    'Text <span>',
    '[multiline inline hidden](./Plan.md)',
    '</span> [after multiline](./Projects/Plan.md)',
    '<https://example.com>',
    '[after autolink](./Projects/Plan.md)',
    '<span data-link="[attribute hidden](./Plan.md)">open',
    '[after unmatched inline](./Projects/Plan.md)',
    '<div>'.repeat(65),
    '</div>'.repeat(64),
    '[depth hidden](./Plan.md)',
    '</div> [after depth](./Projects/Plan.md)',
    '',
  ].join('\r\n'))
})

test('rewrite pages bind the full source fingerprint before resuming', async () => {
  const contents = new Map([
    ['a.md', '[Target](./Target.md)\n'],
    ['b.md', '[Target](./Target.md)\n'],
    ['c.md', '[Target](./Target.md)\n'],
    ['Target.md', '# Target\n'],
  ])
  const revisions = new Map([...contents].map(([path]) => [path, `rev:${path}`]))
  const input = {
    async list() {
      const entries = [...contents].map(([path, content]) => ({
        path,
        kind: 'document',
        createdMs: 1,
        modifiedMs: 1,
        size: Buffer.byteLength(content),
        revision: revisions.get(path),
      })).sort((left, right) => left.path.localeCompare(right.path))
      return { entries, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }
    },
    async read(path) { return { path, content: contents.get(path) } },
  }
  const inspection = createVaultInspection(input, { ...limits, maxSearchResults: 1 })
  const args = { oldPath: 'Target.md', newPath: 'Archive/Target.md', isDirectory: false }
  const first = await inspection.planPathRewrite(args)
  assert.deepEqual(first.updates.map(update => update.path), ['a.md'])
  assert.equal(first.complete, false)
  assert.equal(first.truncated, true)
  assert.equal(first.truncationReason, 'result-limit')
  assert.equal(typeof first.cursor, 'string')

  revisions.set('b.md', 'rev:b.md:changed')
  await assert.rejects(
    inspection.planPathRewrite({ ...args, cursor: first.cursor }),
    /source changed during pagination/u,
  )
  revisions.set('b.md', 'rev:b.md')
  contents.set('b.md', '[Target](./Target.md)\nconcurrent\n')
  await assert.rejects(
    inspection.planPathRewrite({ ...args, cursor: first.cursor }),
    /source changed during pagination/u,
  )
  contents.set('b.md', '[Target](./Target.md)\n')

  const second = await inspection.planPathRewrite({ ...args, cursor: first.cursor })
  const third = await inspection.planPathRewrite({ ...args, cursor: second.cursor })
  assert.deepEqual(second.updates.map(update => update.path), ['b.md'])
  assert.deepEqual(third.updates.map(update => update.path), ['c.md'])
  assert.equal(third.complete, true)
  assert.equal(third.cursor, null)
  assert.equal(third.truncated, false)
})

test('rewrite planning fails closed on validation, revisions, output bytes, work, and cancellation', async () => {
  let listCalls = 0
  const neverInput = {
    async list() { listCalls += 1; throw new Error('must not list') },
    async read() { throw new Error('must not read') },
  }
  const neverInspection = createVaultInspection(neverInput, limits)
  for (const args of [
    { oldPath: '../old', newPath: 'new.md', isDirectory: false },
    { oldPath: 'same.md', newPath: 'same.md', isDirectory: false },
    { oldPath: 'docs', newPath: 'docs/archive', isDirectory: true },
  ]) await assert.rejects(neverInspection.planPathRewrite(args))
  assert.equal(listCalls, 0)

  let warningReads = 0
  const warningContent = '[T](./Target.md)\n'
  const warningInspection = createVaultInspection({
    async list() {
      return {
        entries: [{
          path: 'source.md',
          kind: 'document',
          createdMs: 1,
          modifiedMs: 1,
          size: Buffer.byteLength(warningContent),
          revision: 'rev:source',
        }],
        cursor: null,
        complete: true,
        truncated: false,
        truncationReason: null,
        warnings: ['unsafe.md: could not be inspected safely'],
      }
    },
    async read(path) { warningReads += 1; return { path, content: warningContent } },
  }, limits)
  const warned = await warningInspection.planPathRewrite({
    oldPath: 'Target.md',
    newPath: 'Archive/Target.md',
    isDirectory: false,
  })
  assert.deepEqual(warned.updates, [])
  assert.equal(warned.complete, false)
  assert.equal(warned.truncationReason, 'file-limit')
  assert.equal(warningReads, 0)

  const makeInspection = (content, revision, configuredLimits = limits) => {
    const entries = [{
      path: 'source.md',
      kind: 'document',
      createdMs: 1,
      modifiedMs: 1,
      size: Buffer.byteLength(content),
      ...(revision === undefined ? {} : { revision }),
    }]
    return createVaultInspection({
      async list(_request, signal) {
        signal.throwIfAborted()
        return { entries, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }
      },
      async read(path, _maxBytes, signal) {
        signal.throwIfAborted()
        return { path, content }
      },
    }, configuredLimits)
  }
  const missingRevision = await makeInspection('[T](./Target.md)\n').planPathRewrite({
    oldPath: 'Target.md',
    newPath: 'Archive/Target.md',
    isDirectory: false,
  })
  assert.equal(missingRevision.updates.length, 1)
  assert.equal('revision' in missingRevision.updates[0], false)
  assert.equal(missingRevision.complete, false)
  assert.equal(missingRevision.truncationReason, 'metadata-limit')
  assert.equal(missingRevision.warnings.some(warning => warning.includes('no source revision')), true)

  const growing = '[T](./Target.md)\n'
  const byteLimited = await makeInspection(growing, 'rev:source', {
    ...limits,
    maxSearchBytes: Buffer.byteLength(growing),
  }).planPathRewrite({
    oldPath: 'Target.md',
    newPath: 'A-Very-Long-Archive-Path/Target.md',
    isDirectory: false,
  })
  assert.deepEqual(byteLimited.updates, [])
  assert.equal(byteLimited.complete, false)
  assert.equal(byteLimited.truncationReason, 'byte-limit')

  const adversarial = `${Array.from({ length: 10_001 }, () => '[T](./Target.md)').join(' ')}\n`
  const largeLimits = {
    ...limits,
    maxSearchBytes: 1024 * 1024,
    maxSearchFileBytes: 512 * 1024,
  }
  const boundedInspection = makeInspection(adversarial, 'rev:source', largeLimits)
  const bounded = await boundedInspection.planPathRewrite({
    oldPath: 'Target.md',
    newPath: 'Archive/Target.md',
    isDirectory: false,
  })
  assert.deepEqual(bounded.updates, [])
  assert.equal(bounded.cursor, null)
  assert.equal(bounded.complete, false)
  assert.equal(bounded.truncationReason, 'result-limit')
  assert.equal(bounded.warnings.some(warning => warning.includes('10000 link destinations')), true)

  let parserChecks = 0
  const abortSignal = {
    throwIfAborted() {
      if (new Error().stack.includes('scanInlineLinkSpans')) {
        parserChecks += 1
        if (parserChecks > 50) throw new DOMException('cancel rewrite', 'AbortError')
      }
    },
  }
  await assert.rejects(
    boundedInspection.planPathRewrite({
      oldPath: 'Target.md',
      newPath: 'Archive/Target.md',
      isDirectory: false,
    }, abortSignal),
    error => error?.name === 'AbortError',
  )

  const manyUnclosedTags = `${Array.from(
    { length: 10_000 },
    (_, index) => `Text <span data-index="${String(index)}">`,
  ).join('\n')}\n[T](./Target.md)\n`
  const htmlInspection = makeInspection(manyUnclosedTags, 'rev:html', largeLimits)
  // Bound scanner work, not runner scheduling: CI can pause a linear scan for >250 ms.
  let htmlWork = 0
  const htmlWorkSignal = { throwIfAborted() {
    if (++htmlWork > manyUnclosedTags.length * 4) assert.fail('unclosed HTML scan exceeded linear work bound')
  } }
  const htmlResult = await htmlInspection.planPathRewrite({
    oldPath: 'Target.md',
    newPath: 'Archive/Target.md',
    isDirectory: false,
  }, htmlWorkSignal)
  assert.equal(htmlResult.updates.length, 1)

  const nestedBlock = `${'<div>\n'.repeat(20_000)}${'body\n'.repeat(20_000)}\n`
  const nestedInspection = makeInspection(nestedBlock, 'rev:nested', largeLimits)
  let nestedWork = 0
  const nestedWorkSignal = { throwIfAborted() {
    if (++nestedWork > nestedBlock.length * 4) assert.fail('nested HTML scan exceeded linear work bound')
  } }
  const nestedResult = await nestedInspection.planPathRewrite({
    oldPath: 'Target.md',
    newPath: 'Archive/Target.md',
    isDirectory: false,
  }, nestedWorkSignal)
  assert.deepEqual(nestedResult.updates, [])
  assert.equal(nestedResult.complete, true)

  let htmlChecks = 0
  const htmlAbortSignal = {
    throwIfAborted() {
      htmlChecks += 1
      if (
        htmlChecks % 1_000 === 0
        && new Error().stack.includes('scanHtmlTags')
      ) throw new DOMException('cancel HTML scan', 'AbortError')
    },
  }
  await assert.rejects(
    htmlInspection.planPathRewrite({
      oldPath: 'Target.md',
      newPath: 'Archive/Target.md',
      isDirectory: false,
    }, htmlAbortSignal),
    error => error?.name === 'AbortError',
  )
})

test('provider-input inspection rejects unsafe or unsupported inventory records', async () => {
  const provider = memoryInput({ includeInvalid: true })
  const inspection = createVaultInspection(provider.input, { ...limits, maxSearchEntries: 1 })
  await assert.rejects(
    inspection.list({}, new AbortController().signal),
    /Vault inventory provider returned an invalid entry/,
  )
  assert.equal(provider.readPaths.length, 0)

  const unordered = createVaultInspection({
    async list() {
      return {
        entries: [
          { path: 'z.md', kind: 'document', createdMs: 1, modifiedMs: 1, size: 0 },
          { path: 'a.md', kind: 'document', createdMs: 1, modifiedMs: 1, size: 0 },
        ],
        cursor: null,
        complete: true,
        truncated: false,
        truncationReason: null,
        warnings: [],
      }
    },
    async read(path) { return { path, content: '' } },
  }, limits)
  await assert.rejects(
    unordered.list({}, new AbortController().signal),
    /strictly path ordered/,
  )
})

test('provider inventory pagination has a hard no-progress bound', async () => {
  let listCalls = 0
  const inspection = createVaultInspection({
    async list() {
      listCalls += 1
      return {
        entries: [],
        cursor: `empty:${String(listCalls)}`,
        complete: false,
        truncated: true,
        truncationReason: 'result-limit',
        warnings: [],
      }
    },
    async read(path) { return { path, content: '' } },
  }, limits)
  await assert.rejects(
    inspection.planPathRewrite({
      oldPath: 'old.md',
      newPath: 'new.md',
      isDirectory: false,
    }),
    /exceeded the page limit/u,
  )
  assert.equal(listCalls, 1_024)
})

test('provider-input cursors cross source and result boundaries without filtered loss', async () => {
  const provider = memoryInput()
  const inspection = createVaultInspection(provider.input, {
    ...limits,
    maxSearchEntries: 2,
    maxSearchResults: 1,
  })
  const signal = new AbortController().signal

  const listed = []
  let cursor
  do {
    const page = await inspection.list({ kind: 'all', limit: 1, ...(cursor ? { cursor } : {}) }, signal)
    listed.push(...page.entries.map(entry => entry.path))
    cursor = page.cursor ?? undefined
  } while (cursor)
  assert.deepEqual(listed, ['beta.md', 'board.canvas', 'image.png', 'notes/alpha.md', 'query.base'])
  assert.equal(new Set(listed).size, listed.length)

  const attachments = []
  cursor = undefined
  do {
    const page = await inspection.list({
      kind: 'attachments',
      limit: 1,
      ...(cursor ? { cursor } : {}),
    }, signal)
    attachments.push(...page.entries.map(entry => entry.path))
    cursor = page.cursor ?? undefined
  } while (cursor)
  assert.deepEqual(attachments, ['image.png'])
  assert.equal(provider.readPaths.includes('image.png'), false)
})

test('provider-input scan constructs one path inventory and checks cancellation before reads', async () => {
  const count = 64
  const entries = Array.from({ length: count }, (_, index) => ({
    path: `bulk/${String(index).padStart(3, '0')}.md`,
    kind: 'document',
    createdMs: 1,
    modifiedMs: 1,
    size: 7,
  }))
  let reads = 0
  const input = {
    async list() {
      return {
        entries,
        cursor: null,
        complete: true,
        truncated: false,
        truncationReason: null,
        warnings: [],
      }
    },
    async read(path) {
      reads += 1
      return { path, content: '# Note\n' }
    },
  }
  const inspection = createVaultInspection(input, {
    ...limits,
    maxSearchEntries: count,
    maxSearchResults: count,
  })
  const originalMap = Array.prototype.map
  let inventoryMaps = 0
  let abortOnInventory = null
  Array.prototype.map = function (...args) {
    if (
      this.length === count
      && this.every(item => item?.kind === 'document' && typeof item.path === 'string')
    ) {
      inventoryMaps += 1
      abortOnInventory?.abort()
    }
    return Reflect.apply(originalMap, this, args)
  }
  try {
    await inspection.search({ query: 'absent' }, new AbortController().signal)
    assert.equal(inventoryMaps, 1)
    assert.equal(reads, count)

    reads = 0
    inventoryMaps = 0
    abortOnInventory = new AbortController()
    await assert.rejects(
      inspection.search({ query: 'absent' }, abortOnInventory.signal),
      error => error?.name === 'AbortError',
    )
    assert.equal(inventoryMaps, 1)
    assert.equal(reads, 0)
  } finally {
    Array.prototype.map = originalMap
  }
})

test('query search uses complete indexed candidates only as input to the exact verifier', async () => {
  const provider = memoryInput()
  let listCalls = 0
  const candidateRequests = []
  const input = {
    ...provider.input,
    async list(...args) {
      listCalls += 1
      return await provider.input.list(...args)
    },
    async read(path, maxBytes, signal) {
      return { ...(await provider.input.read(path, maxBytes, signal)), revision: `revision:${path}` }
    },
    async searchCandidates(request, signal) {
      signal.throwIfAborted()
      candidateRequests.push(request)
      return {
        complete: true,
        epoch: 'index-v1',
        entries: [
          { modifiedMs: 20, path: 'notes/alpha.md', revision: 'revision:notes/alpha.md' },
          { modifiedMs: 20, path: 'beta.md', revision: 'revision:beta.md' },
          { modifiedMs: 20, path: 'notes/alpha.md', revision: 'revision:notes/alpha.md' },
        ],
      }
    },
  }
  const inspection = createVaultInspection(input, limits)
  const result = await inspection.search({
    mode: 'query',
    query: 'tag:project content:Alpha',
  }, new AbortController().signal)

  assert.deepEqual(candidateRequests, [{
    directory: '',
    groups: [[{ field: 'tag', value: 'project' }]],
    limit: 100,
  }])
  assert.equal(listCalls, 0)
  assert.deepEqual(provider.readPaths, ['beta.md', 'notes/alpha.md'])
  assert.deepEqual(result.matches.map(match => [match.path, match.operator]), [
    ['notes/alpha.md', 'tag'],
    ['notes/alpha.md', undefined],
  ])
  assert.deepEqual(result.scan, { bytes: 72, entries: 2, files: 2 })

  await inspection.search({ mode: 'query', query: '[status]' }, new AbortController().signal)
  assert.deepEqual(candidateRequests[1]?.groups, [[{ field: 'property', value: 'status' }]])
})

test('indexed candidate cursors resume exact projections without duplicates', async () => {
  const provider = memoryInput()
  const inspection = createVaultInspection({
    ...provider.input,
    async read(path, maxBytes, signal) {
      return { ...(await provider.input.read(path, maxBytes, signal)), revision: `revision:${path}` }
    },
    async searchCandidates() {
      return {
        complete: true,
        epoch: 'stable-index',
        entries: [{ modifiedMs: 20, path: 'notes/alpha.md', revision: 'revision:notes/alpha.md' }],
      }
    },
  }, limits)
  const first = await inspection.search({
    limit: 1,
    mode: 'query',
    query: 'tag:project content:Alpha',
  }, new AbortController().signal)
  assert.equal(first.matches.length, 1)
  assert.notEqual(first.cursor, null)

  const second = await inspection.search({
    cursor: first.cursor,
    limit: 1,
    mode: 'query',
    query: 'tag:project content:Alpha',
  }, new AbortController().signal)
  assert.equal(second.cursor, null)
  assert.deepEqual(
    [...first.matches, ...second.matches].map(match => [match.kind, match.operator]),
    [['tag', 'tag'], ['content', undefined]],
  )
})

test('indexed query candidates are globally ranked before pagination', async () => {
  const contents = new Map([
    ['a.md', '---\ntags: [project]\n---\n# A\nneedle in the body.\n'],
    ['z-needle.md', '---\ntags: [project]\n---\n# Z\nother body.\n'],
  ])
  const input = {
    async list() {
      throw new Error('indexed search must not enumerate the vault')
    },
    async read(path, maxBytes, signal) {
      signal.throwIfAborted()
      const content = contents.get(path)
      if (content === undefined) throw new Error('missing document')
      if (Buffer.byteLength(content) > maxBytes) throw new Error('document is too large')
      return { path, content, revision: `revision:${path}` }
    },
    async searchCandidates() {
      return {
        complete: true,
        epoch: 'ranked-index',
        entries: [...contents].map(([path]) => ({
          modifiedMs: 20,
          path,
          revision: `revision:${path}`,
        })),
      }
    },
  }
  const inspection = createVaultInspection(input, { ...limits, maxSearchResults: 1 })
  const first = await inspection.search({ mode: 'query', query: 'tag:project needle', limit: 1 }, new AbortController().signal)

  assert.deepEqual(first.matches.map(match => [match.path, match.kind, match.score]), [['z-needle.md', 'path', 300]])
  assert.notEqual(first.cursor, null)
  const second = await inspection.search({ cursor: first.cursor, limit: 1, mode: 'query', query: 'tag:project needle' }, new AbortController().signal)
  assert.deepEqual(second.matches.map(match => [match.path, match.kind, match.score]), [['a.md', 'tag', 200]])
})

test('query fallback globally ranks its bounded scan before applying pagination', async () => {
  const contents = new Map([
    ['a.md', '---\ntags: [project]\n---\n# A\nneedle in the body.\n'],
    ['z-needle.md', '---\ntags: [project]\n---\n# Z\nother body.\n'],
  ])
  const reads = []
  const entries = [...contents].map(([path, content]) => ({
    createdMs: 1,
    kind: 'document',
    modifiedMs: 20,
    path,
    size: Buffer.byteLength(content),
  }))
  const input = {
    async list() {
      return { entries, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }
    },
    async read(path, maxBytes, signal) {
      signal.throwIfAborted()
      reads.push(path)
      const content = contents.get(path)
      if (content === undefined || Buffer.byteLength(content) > maxBytes) throw new Error('missing document')
      return { path, content, revision: `revision:${path}` }
    },
  }
  const inspection = createVaultInspection(input, { ...limits, maxSearchResults: 1 })
  const first = await inspection.search({ mode: 'query', query: 'tag:project needle', limit: 1 }, new AbortController().signal)

  assert.deepEqual(first.matches.map(match => [match.path, match.kind, match.score]), [['z-needle.md', 'path', 300]])
  assert.notEqual(first.cursor, null)
  assert.deepEqual(reads, ['a.md', 'z-needle.md'])
  const second = await inspection.search({ cursor: first.cursor, limit: 1, mode: 'query', query: 'tag:project needle' }, new AbortController().signal)
  assert.deepEqual(second.matches.map(match => [match.path, match.kind, match.score]), [['a.md', 'tag', 200]])
})

test('indexed candidates carry date and revision metadata through exact verification', async () => {
  const contents = new Map([
    ['old.md', '---\ntags: [project]\n---\n# Old\n'],
    ['new.md', '---\ntags: [project]\n---\n# New\n'],
  ])
  const revisions = new Map([...contents].map(([path]) => [path, `revision:${path}`]))
  let listCalls = 0
  let candidateCalls = 0
  const inventory = [...contents].map(([path]) => ({
    createdMs: 1,
    kind: 'document',
    modifiedMs: path === 'old.md' ? 1 : 20,
    path,
    revision: revisions.get(path),
    size: Buffer.byteLength(contents.get(path)),
  })).sort((left, right) => left.path.localeCompare(right.path))
  const input = {
    async list() {
      listCalls += 1
      return { entries: inventory, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }
    },
    async read(path, maxBytes, signal) {
      signal.throwIfAborted()
      const content = contents.get(path)
      if (content === undefined) throw new Error('missing document')
      if (Buffer.byteLength(content) > maxBytes) throw new Error('document is too large')
      return { path, content, revision: revisions.get(path) }
    },
    async searchCandidates() {
      candidateCalls += 1
      return {
        complete: true,
        epoch: `metadata-index-${String(candidateCalls)}`,
        entries: inventory.map(({ modifiedMs, path, revision }) => ({
          modifiedMs,
          path,
          revision: candidateCalls === 1 ? revision : `stale:${revision}`,
        })),
      }
    },
  }
  const inspection = createVaultInspection(input, limits)
  const filtered = await inspection.search({ mode: 'query', modifiedFrom: 10, query: 'tag:project' }, new AbortController().signal)

  assert.equal(candidateCalls, 1)
  assert.equal(listCalls, 0)
  assert.deepEqual(filtered.matches.map(match => [match.path, match.revision]), [['new.md', 'revision:new.md']])

  const staleCandidate = await inspection.search({ mode: 'query', query: 'tag:project' }, new AbortController().signal)
  assert.equal(candidateCalls, 2)
  assert.equal(listCalls, 1)
  assert.deepEqual(staleCandidate.matches.map(match => [match.path, match.revision]), [
    ['new.md', 'revision:new.md'],
    ['old.md', 'revision:old.md'],
  ])
})

test('query search falls back to the bounded scanner when candidates are unavailable, unsafe, or unsupported', async () => {
  const provider = memoryInput()
  let candidateCalls = 0
  let candidateResult = null
  const inspection = createVaultInspection({
    ...provider.input,
    async searchCandidates() { candidateCalls += 1; return candidateResult },
  }, limits)
  const unavailable = await inspection.search({
    mode: 'query',
    query: 'tag:project',
  }, new AbortController().signal)

  assert.deepEqual(unavailable.matches.map(match => match.path), ['notes/alpha.md'])
  assert.equal(unavailable.scan.entries, 5)
  assert.equal(unavailable.scan.files, 4)

  candidateResult = { complete: true, epoch: 'unsafe-index', paths: ['../escape.md'] }
  const unsafe = await inspection.search({
    mode: 'query',
    query: 'tag:project',
  }, new AbortController().signal)
  assert.deepEqual(unsafe.matches.map(match => match.path), ['notes/alpha.md'])

  const unsupported = await inspection.search({
    mode: 'query',
    query: 'line:needle',
  }, new AbortController().signal)
  assert.deepEqual(unsupported.matches.map(match => match.path), ['beta.md'])
  assert.equal(candidateCalls, 2)
})

test('private Markdown-only search bounds malformed and oversized candidate inventories before filtering', async () => {
  const markdownOnly = Symbol.for('tockbot-note-vault.markdown-only-search')
  const contents = new Map([
    ['a.canvas', JSON.stringify({ nodes: [], edges: [] })],
    ['b.base', 'filters:\n  - project\n'],
    ['note.md', '---\ntags: [project]\n---\n# Note\n'],
  ])
  const entries = [...contents].map(([path, content]) => ({
    createdMs: 1,
    kind: 'document',
    modifiedMs: 1,
    path,
    revision: `revision:${path}`,
    size: Buffer.byteLength(content),
  }))
  let candidateResult = null
  let listCalls = 0
  let candidateEntryReads = 0
  const input = {
    async list({ cursor = null, limit }) {
      listCalls += 1
      const start = cursor === null ? 0 : entries.findIndex(entry => entry.path === cursor) + 1
      const page = entries.slice(start, start + Math.min(limit, 2))
      const next = start + page.length < entries.length ? page.at(-1).path : null
      return {
        entries: page,
        cursor: next,
        complete: next === null,
        truncated: next !== null,
        truncationReason: next === null ? null : 'result-limit',
        warnings: [],
      }
    },
    async read(path, maxBytes, signal) {
      signal.throwIfAborted()
      const content = contents.get(path)
      if (content === undefined || Buffer.byteLength(content) > maxBytes) throw new Error('missing document')
      return { path, content, revision: `revision:${path}` }
    },
    async searchCandidates() { return candidateResult },
  }
  const inspection = createVaultInspection(input, { ...limits, maxSearchEntries: 2, maxSearchResults: 1 })
  const search = () => inspection.search({ mode: 'query', query: 'tag:project', limit: 1, [markdownOnly]: true }, new AbortController().signal)

  const oversizedEntries = entries.map(({ modifiedMs, path, revision }) => ({ modifiedMs, path, revision }))
  Object.defineProperty(oversizedEntries, 0, {
    configurable: true,
    enumerable: true,
    get() {
      candidateEntryReads += 1
      return { modifiedMs: 1, path: 'a.canvas', revision: 'revision:a.canvas' }
    },
  })
  candidateResult = { complete: true, epoch: 'oversized-index', entries: oversizedEntries }
  const oversized = await search()
  assert.deepEqual(oversized.matches, [])
  assert.equal(oversized.scan.entries, 2)
  assert.equal(oversized.truncated, true)
  assert.equal(listCalls, 1)
  assert.equal(candidateEntryReads, 0, 'raw candidate quota is checked before iterating untrusted entries')

  listCalls = 0
  candidateResult = {
    complete: true,
    epoch: 'malformed-index',
    entries: [{ modifiedMs: 1, path: 'note.md', revision: 42 }],
  }
  const malformed = await search()
  assert.deepEqual(malformed.matches, [])
  assert.equal(malformed.scan.entries, 2)
  assert.equal(malformed.truncated, true)
  assert.equal(listCalls, 1)
})

test('query regex rejects backtracking hazards before scans and checks cancellation around matches', async () => {
  let listCalls = 0
  const content = Array.from({ length: 1_000 }, (_, index) => `line ${String(index)}`).join('\n')
  const input = {
    async list() {
      listCalls += 1
      return {
        entries: [{
          path: 'query.md',
          kind: 'document',
          createdMs: 1,
          modifiedMs: 1,
          size: Buffer.byteLength(content),
        }],
        cursor: null,
        complete: true,
        truncated: false,
        truncationReason: null,
        warnings: [],
      }
    },
    async read(path) { return { path, content } },
  }
  const inspection = createVaultInspection(input, {
    ...limits,
    maxSearchBytes: 128 * 1024,
    maxSearchFileBytes: 128 * 1024,
  })
  for (const query of ['/(a+)+$/', '/(a|aa)+$/', '/^(a+)\\1+$/', '/a+$/', '/aaa+$/']) {
    await assert.rejects(
      inspection.search({ mode: 'query', query }, new AbortController().signal),
      /unsafe search regex/,
    )
  }
  const boundedRepeatStarted = performance.now()
  await assert.rejects(
    inspection.search({
      mode: 'query',
      query: '^a{0,64}a{0,64}a{0,64}a{0,64}b$',
      regex: true,
    }, new AbortController().signal),
    /unsafe search regex/,
  )
  assert.equal(performance.now() - boundedRepeatStarted < 50, true)
  assert.equal(listCalls, 0)
  const ordinary = await inspection.search(
    { mode: 'query', query: '/line\\s+999/i' },
    new AbortController().signal,
  )
  assert.deepEqual(ordinary.matches.map(match => match.path), ['query.md'])

  const matchAbortSignal = {
    throwIfAborted() {
      if (new Error().stack.includes('patternIndex')) {
        throw new DOMException('cancel regex match', 'AbortError')
      }
    },
  }
  await assert.rejects(
    inspection.search({ mode: 'query', query: '/absent/' }, matchAbortSignal),
    error => error?.name === 'AbortError',
  )
})

test('public inspection metadata uses uniform field and collection bounds', async () => {
  const giant = 'x'.repeat(600)
  const giantFence = '~'.repeat(600)
  const target = [
    '---',
    `title: ${giant}`,
    `aliases: [${giant}]`,
    `tags: [${giant}]`,
    '---',
    `# ${giant}`,
    `[${giant}](other.md#${giant})`,
    `${giantFence}query`,
    'content:"bounded"',
    giantFence,
    '',
  ].join('\n')
  const contents = new Map([
    ['target.md', target],
    ['other.md', '# Other\n'],
    ['duplicate.md', `---\naliases: [${giant}]\n---\n# Duplicate\n`],
  ])
  const entries = [...contents].map(([path, content]) => ({
    path,
    kind: 'document',
    createdMs: 1,
    modifiedMs: 1,
    size: Buffer.byteLength(content),
  })).sort((left, right) => left.path.localeCompare(right.path))
  const inspection = createVaultInspection({
    async list() {
      return {
        entries,
        cursor: null,
        complete: true,
        truncated: false,
        truncationReason: null,
        warnings: [],
      }
    },
    async read(path) { return { path, content: contents.get(path) } },
  }, {
    ...limits,
    maxReadBytes: 16 * 1024,
    maxSearchBytes: 32 * 1024,
    maxSearchFileBytes: 16 * 1024,
    maxSearchResults: 50,
  })
  const signal = new AbortController().signal

  const listed = await inspection.list({}, signal)
  const listedTarget = listed.entries.find(entry => entry.path === 'target.md')
  assert.equal(listedTarget.title.length <= 240, true)
  assert.equal(listedTarget.tags.every(tag => tag.length <= 240), true)
  assert.equal(listedTarget.aliases.every(alias => alias.length <= 240), true)
  assert.equal(listed.truncated, true)

  const searched = await inspection.search({ query: giant.slice(0, 20) }, signal)
  assert.equal(searched.matches.every(match => match.preview.length <= 240), true)
  assert.equal(searched.truncated, true)

  const outline = await inspection.outline({ path: 'target.md', includeQueries: true }, signal)
  assert.equal(outline.headings[0].text.length <= 240, true)
  assert.equal(outline.headings[0].selector.length <= 240, true)
  assert.equal(outline.queries[0].fence.length <= 240, true)
  assert.equal(outline.queriesTruncated, true)
  assert.equal(outline.truncated, true)
  const selected = await inspection.read({
    path: 'target.md',
    heading: outline.headings[0].selector,
  }, signal)
  assert.equal(selected.content.startsWith(`# ${giant}`), true)

  const links = await inspection.links({ path: 'target.md', includeUnlinked: true }, signal)
  const outgoing = links.outgoingDetails[0]
  for (const field of ['authoredTarget', 'displayText', 'fragment', 'normalizedTarget']) {
    assert.equal(outgoing[field].length <= 240, true, field)
  }
  assert.equal(links.truncated, true)
  assert.equal(links.warnings.every(warning => warning.length <= 240), true)

  const graph = await inspection.graph({ path: 'target.md' }, signal)
  assert.equal(graph.edges[0].fragment.length <= 240, true)
  assert.equal(graph.truncated, true)

  const global = await inspection.graph({ scope: 'global', includeTags: true }, signal)
  assert.equal(global.nodes.every(node => !node.path.startsWith('tag:') || node.path.length <= 240), true)
  assert.equal(global.truncated, true)
})

test('overlong unlinked identifiers fail closed without claiming completeness', async () => {
  const giantAlias = `Unique-${'z'.repeat(500)}`
  const contents = new Map([
    ['source.md', `# Source\n${giantAlias}\n`],
    ['target.md', `---\naliases: [${giantAlias}]\n---\n# Target\n`],
  ])
  const entries = [...contents].map(([path, content]) => ({
    path,
    kind: 'document',
    createdMs: 1,
    modifiedMs: 1,
    size: Buffer.byteLength(content),
  }))
  const inspection = createVaultInspection({
    async list() {
      return {
        entries,
        cursor: null,
        complete: true,
        truncated: false,
        truncationReason: null,
        warnings: [],
      }
    },
    async read(path) { return { path, content: contents.get(path) } },
  }, limits)
  const result = await inspection.links(
    { path: 'target.md', includeUnlinked: true },
    new AbortController().signal,
  )
  assert.deepEqual(result.unlinkedMentions, [])
  assert.equal(result.warnings.some(warning => warning.includes('truncated')), true)
  assert.equal(result.truncated, true)
  assert.equal(result.complete, false)
})

test('unlinked aliases, comparisons, and mention materialization stay bounded', async () => {
  const aliases = Array.from({ length: 2_000 }, (_, index) => `Alias-${String(index)}`)
  const aliasTarget = `---\naliases: [${aliases.join(', ')}]\n---\n# Target\n`
  const nonmatchingSource = Array.from({ length: 200 }, (_, index) => (
    `nonmatching source line ${String(index)}`
  )).join('\n')
  const aliasContents = new Map([
    ['source.md', nonmatchingSource],
    ['target.md', aliasTarget],
  ])
  const makeInput = contents => ({
    async list(_request, signal) {
      signal.throwIfAborted()
      return {
        entries: [...contents].map(([path, content]) => ({
          path,
          kind: 'document',
          createdMs: 1,
          modifiedMs: 1,
          size: Buffer.byteLength(content),
        })),
        cursor: null,
        complete: true,
        truncated: false,
        truncationReason: null,
        warnings: [],
      }
    },
    async read(path, _maxBytes, signal) {
      signal.throwIfAborted()
      return { path, content: contents.get(path) }
    },
  })
  const largeLimits = {
    ...limits,
    maxReadBytes: 512 * 1024,
    maxSearchBytes: 2 * 1024 * 1024,
    maxSearchFileBytes: 512 * 1024,
    maxSearchResults: 50,
  }
  const aliasInspection = createVaultInspection(makeInput(aliasContents), largeLimits)
  const aliasStarted = performance.now()
  const aliasResult = await aliasInspection.links(
    { path: 'target.md', includeUnlinked: true },
    new AbortController().signal,
  )
  assert.equal(performance.now() - aliasStarted < 250, true)
  assert.deepEqual(aliasResult.unlinkedMentions, [])
  assert.equal(aliasResult.warnings.some(warning => warning.includes('truncated')), true)
  assert.equal(aliasResult.complete, false)

  const mentionLines = Array.from({ length: 10_001 }, () => 'Needle').join('\n')
  const mentionContents = new Map([
    ['source.md', mentionLines],
    ['target.md', '---\naliases: [Needle]\n---\n# Target\n'],
  ])
  const mentionInspection = createVaultInspection(makeInput(mentionContents), largeLimits)
  const mentionResult = await mentionInspection.links(
    { path: 'target.md', includeUnlinked: true },
    new AbortController().signal,
  )
  assert.equal(mentionResult.unlinkedMentions.length, 50)
  assert.equal(typeof mentionResult.cursor, 'string')
  assert.equal(mentionResult.warnings.some(warning => warning.includes('unlinked mentions exceeded 10000')), true)
  assert.equal(mentionResult.truncated, true)
  assert.equal(mentionResult.complete, false)
})

test('outgoing and backlink relationship extraction has one cancellable work cap', async () => {
  const manyLinks = `${Array.from({ length: 20_000 }, () => '[[target]]').join(' ')}\n`
  const contents = new Map([
    ['source.md', manyLinks],
    ['target.md', '# Target\n'],
  ])
  const entries = [...contents].map(([path, content]) => ({
    path,
    kind: 'document',
    createdMs: 1,
    modifiedMs: 1,
    size: Buffer.byteLength(content),
  }))
  const inspection = createVaultInspection({
    async list() {
      return { entries, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }
    },
    async read(path) { return { path, content: contents.get(path) } },
  }, {
    ...limits,
    maxReadBytes: 512 * 1024,
    maxSearchBytes: 2 * 1024 * 1024,
    maxSearchFileBytes: 512 * 1024,
    maxSearchResults: 50,
  })
  const result = await inspection.links({ path: 'source.md' }, new AbortController().signal)
  assert.equal(result.outgoingDetails.length, 50)
  assert.equal(typeof result.cursor, 'string')
  assert.equal(result.warnings.some(warning => warning.includes('link relationship work exceeded 10000')), true)
  assert.equal(result.truncationReason, 'result-limit')

  let extractionChecks = 0
  const extractionAbortSignal = {
    throwIfAborted() {
      if (new Error().stack.includes('markdownLinkRecords')) {
        extractionChecks += 1
        if (extractionChecks > 20) throw new DOMException('cancel links', 'AbortError')
      }
    },
  }
  await assert.rejects(
    inspection.links({ path: 'source.md' }, extractionAbortSignal),
    error => error?.name === 'AbortError',
  )
})

test('link tag relations bound tag-by-document work and honor cancellation', async () => {
  const requestedTags = Array.from({ length: 75 }, (_, index) => (
    `tag-${String(index).padStart(3, '0')}`
  ))
  const sharedTags = requestedTags.slice(0, 50)
  const contents = new Map([
    ['000-target.md', `# Target\n${requestedTags.map(tag => `#${tag}`).join(' ')}\n`],
    ...Array.from({ length: 201 }, (_, index) => {
      const documentPath = `${String(index + 1).padStart(3, '0')}-related.md`
      return [documentPath, `# Related\n${sharedTags.map(tag => `#${tag}`).join(' ')}\n`]
    }),
  ])
  const entries = [...contents].map(([path, content]) => ({
    path,
    kind: 'document',
    createdMs: 1,
    modifiedMs: 1,
    size: Buffer.byteLength(content),
  }))
  const input = {
    async list(_request, signal) {
      signal.throwIfAborted()
      return {
        entries,
        cursor: null,
        complete: true,
        truncated: false,
        truncationReason: null,
        warnings: [],
      }
    },
    async read(path, _maxBytes, signal) {
      signal.throwIfAborted()
      return { path, content: contents.get(path) }
    },
  }
  const inspection = createVaultInspection(input, {
    ...limits,
    maxReadBytes: 128 * 1024,
    maxSearchBytes: 1024 * 1024,
    maxSearchEntries: entries.length,
    maxSearchFileBytes: 128 * 1024,
  })
  const result = await inspection.links({ path: '000-target.md' }, new AbortController().signal)
  assert.equal(result.truncated, true)
  assert.equal(result.truncationReason, 'result-limit')
  assert.equal(result.warnings.some(warning => warning.includes('omitted tags after 50')), true)
  assert.equal(result.warnings.some(warning => warning.includes('tag relationships exceeded 10000')), true)
  assert.equal(result.tagRelations.flatMap(relation => relation.paths).length <= 20, true)

  const relationAbortSignal = {
    throwIfAborted() {
      if (new Error().stack.includes('collectTagRelations')) {
        throw new DOMException('cancel tag relations', 'AbortError')
      }
    },
  }
  await assert.rejects(
    inspection.links({ path: '000-target.md' }, relationAbortSignal),
    error => error?.name === 'AbortError',
  )
})

test('provider-input inspection preserves source truncation, byte caps, cursors, and cancellation', async () => {
  const provider = memoryInput({
    sourceTruncated: true,
    warning: 'provider path=/Users/example/private-vault',
  })
  const inspection = createVaultInspection(provider.input, { ...limits, maxSearchResults: 1 })
  const signal = new AbortController().signal

  const first = await inspection.search({ query: 'needle', limit: 1 }, signal)
  assert.equal(first.matches.length, 1)
  assert.equal(typeof first.cursor, 'string')
  const second = await inspection.search({ query: 'needle', limit: 1, cursor: first.cursor }, signal)
  assert.notDeepEqual(second.matches, first.matches)
  assert.equal(second.complete ?? !second.truncated, false)
  assert.equal(second.warnings.includes('vault inventory provider warning'), true)
  assert.equal(second.warnings.some(warning => warning.includes('/Users/')), false)

  const rewrite = await inspection.planPathRewrite({
    oldPath: 'beta.md',
    newPath: 'archive/beta.md',
    isDirectory: false,
  }, signal)
  assert.deepEqual(rewrite.updates, [])
  assert.equal(rewrite.complete, false)
  assert.equal(rewrite.cursor, null)
  assert.equal(rewrite.truncationReason, 'entry-limit')
  assert.equal(rewrite.warnings.some(warning => warning.includes('/Users/')), false)

  const byteBounded = createVaultInspection(provider.input, { ...limits, maxReadBytes: 8 })
  await assert.rejects(
    byteBounded.read({ path: 'notes/alpha.md' }, signal),
    /configured 8-byte limit/,
  )

  const controller = new AbortController()
  controller.abort()
  await assert.rejects(
    inspection.search({ query: 'needle' }, controller.signal),
    error => error?.name === 'AbortError',
  )

  const abortAfterList = new AbortController()
  const abortingInspection = createVaultInspection({
    async list() {
      abortAfterList.abort()
      return {
        entries: [],
        cursor: null,
        complete: true,
        truncated: false,
        truncationReason: null,
        warnings: [],
      }
    },
    async read(path) { return { path, content: '' } },
  }, limits)
  await assert.rejects(
    abortingInspection.search({ query: 'needle' }, abortAfterList.signal),
    error => error?.name === 'AbortError',
  )
})

test('private Markdown-only search filters document kinds before result pagination', async () => {
  const markdownOnly = Symbol.for('tockbot-note-vault.markdown-only-search')
  const contents = new Map([
    ['needle.canvas', JSON.stringify({ nodes: [{ id: 'canvas', type: 'text', text: 'Canvas body' }], edges: [] })],
    ['needle.base', 'needle in Base body\n'],
    ['note-c.md', '# Note C\nneedle in Markdown body\n'],
    ['note-d.md', '# Note D\nneedle in Markdown body\n'],
  ])
  const entries = [...contents].map(([path, content]) => ({
    createdMs: 1,
    kind: 'document',
    modifiedMs: 1,
    path,
    revision: `revision:${path}`,
    size: Buffer.byteLength(content),
  })).sort((left, right) => left.path.localeCompare(right.path))
  const readPaths = []
  const input = {
    async list({ cursor = null, limit }) {
      const start = cursor === null ? 0 : entries.findIndex(entry => entry.path === cursor) + 1
      const page = entries.slice(start, start + Math.min(limit, 1))
      const next = start + page.length < entries.length ? page.at(-1).path : null
      return {
        entries: page,
        cursor: next,
        complete: next === null,
        truncated: next !== null,
        truncationReason: next === null ? null : 'result-limit',
        warnings: [],
      }
    },
    async read(path, maxBytes, signal) {
      signal.throwIfAborted()
      const content = contents.get(path)
      if (content === undefined || Buffer.byteLength(content) > maxBytes) throw new Error('missing document')
      readPaths.push(path)
      return { path, content, revision: `revision:${path}` }
    },
  }
  const inspection = createVaultInspection(input, {
    ...limits,
    maxSearchEntries: entries.length,
    maxSearchResults: 1,
  })
  const signal = new AbortController().signal

  const allKinds = await inspection.search({ query: 'needle', limit: 1 }, signal)
  assert.equal(allKinds.matches[0]?.path, 'needle.base')
  assert.equal(allKinds.matches[0]?.kind, 'path')
  assert.equal(allKinds.scan.files, entries.length)
  const readsBeforeMarkdownOnly = readPaths.length

  const first = await inspection.search({ query: 'needle', limit: 1, [markdownOnly]: true }, signal)
  assert.deepEqual(first.matches.map(match => match.path), ['note-c.md'])
  assert.equal(first.truncated, true)
  assert.notEqual(first.cursor, null)
  const second = await inspection.search({
    query: 'needle',
    limit: 1,
    cursor: first.cursor,
    [markdownOnly]: true,
  }, signal)
  assert.deepEqual(second.matches.map(match => match.path), ['note-d.md'])
  assert.equal(second.cursor, null)
  assert.deepEqual(readPaths.slice(readsBeforeMarkdownOnly), ['note-c.md', 'note-d.md', 'note-c.md', 'note-d.md'])

  await assert.rejects(
    inspection.search({ query: 'needle', limit: 1, cursor: allKinds.cursor, [markdownOnly]: true }, signal),
    /cursor does not match this operation/u,
  )
})

test('rewrites resolved wikilinks and embeds while preserving authored syntax and protected bytes', async () => {
  const contents = new Map([
    ['Notes/Sibling.md', [
      '# Sibling',
      '',
      '[[中文 Source]]',
      '[[Notes/中文 Source|Authored alias]]',
      '[[Notes/中文 Source.md]]',
      '![[Notes/中文 Source#Heading|Embedded alias]]',
      '![[Notes/中文 Source#^block]]',
      'Unresolved [[Missing 中文 Source]]',
      '`[[中文 Source]]`',
      '```md',
      '[[中文 Source]]',
      '```',
      '',
    ].join('\r\n')],
    ['Notes/中文 Source.md', [
      '---',
      'related: [[中文 Source]]',
      '---',
      '# Source',
      'Nearby [[./Sibling]]',
      'Self [[中文 Source#Heading|Source alias]]',
      '',
    ].join('\r\n')],
    ['Other.md', '# Other\r\n'],
  ])
  const entries = [...contents].map(([path, content]) => ({
    path,
    kind: 'document',
    createdMs: 1,
    modifiedMs: 1,
    size: Buffer.byteLength(content),
    revision: `revision:${path}`,
  })).sort((left, right) => left.path.localeCompare(right.path))
  const inspection = createVaultInspection({
    async list() {
      return { entries, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }
    },
    async read(path) { return { path, content: contents.get(path) } },
  }, limits)
  const result = await inspection.planPathRewrite({
    oldPath: 'Notes/中文 Source.md',
    newPath: 'Archive/Renamed 中文 Source.md',
    isDirectory: false,
  })

  assert.equal(result.complete, true)
  assert.equal(result.truncated, false)
  const updates = new Map(result.updates.map(update => [update.path, update.newContent]))
  assert.equal(updates.get('Archive/Renamed 中文 Source.md'), [
    '---',
    'related: [[中文 Source]]',
    '---',
    '# Source',
    'Nearby [[../Notes/Sibling]]',
    'Self [[Renamed 中文 Source#Heading|Source alias]]',
    '',
  ].join('\r\n'))
  assert.equal(updates.get('Notes/Sibling.md'), [
    '# Sibling',
    '',
    '[[Renamed 中文 Source]]',
    '[[Archive/Renamed 中文 Source|Authored alias]]',
    '[[Archive/Renamed 中文 Source.md]]',
    '![[Archive/Renamed 中文 Source#Heading|Embedded alias]]',
    '![[Archive/Renamed 中文 Source#^block]]',
    'Unresolved [[Missing 中文 Source]]',
    '`[[中文 Source]]`',
    '```md',
    '[[中文 Source]]',
    '```',
    '',
  ].join('\r\n'))
})

test('leaves ambiguous wikilinks untouched while rewriting unambiguous path-qualified targets', async () => {
  const contents = new Map([
    ['Notes/中文 Source.md', '# Source\n'],
    ['Other/中文 Source.md', '# Other source\n'],
    ['Else/Sibling.md', [
      '[[中文 Source]]',
      '[[Notes/中文 Source]]',
      '[[Missing 中文 Source]]',
      '',
    ].join('\n')],
  ])
  const entries = [...contents].map(([path, content]) => ({
    path,
    kind: 'document',
    createdMs: 1,
    modifiedMs: 1,
    size: Buffer.byteLength(content),
    revision: `revision:${path}`,
  })).sort((left, right) => left.path.localeCompare(right.path))
  const inspection = createVaultInspection({
    async list() {
      return { entries, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }
    },
    async read(path) { return { path, content: contents.get(path) } },
  }, limits)
  const result = await inspection.planPathRewrite({
    oldPath: 'Notes/中文 Source.md',
    newPath: 'Notes/Renamed 中文 Source.md',
    isDirectory: false,
  })

  assert.equal(result.complete, true)
  assert.equal(result.updates.length, 1)
  assert.equal(result.updates[0].newContent, [
    '[[中文 Source]]',
    '[[Notes/Renamed 中文 Source]]',
    '[[Missing 中文 Source]]',
    '',
  ].join('\n'))
  assert.equal(result.updates[0].path, 'Else/Sibling.md')
})

function rewriteInspection(contents, configuredLimits = limits) {
  const entries = [...contents].map(([path, content]) => ({
    path,
    kind: 'document',
    createdMs: 1,
    modifiedMs: 1,
    size: Buffer.byteLength(content),
    revision: `revision:${path}`,
  })).sort((left, right) => left.path.localeCompare(right.path))
  return createVaultInspection({
    async list() {
      return { entries, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }
    },
    async read(path) { return { path, content: contents.get(path) } },
  }, configuredLimits)
}

test('merge and rename planning reject content read at a different revision than its inventory', async () => {
  for (const changedPath of ['Source.md', 'Dest.md', 'Ref.md']) {
    const contents = new Map([['Source.md', '# Source\n'], ['Dest.md', '# Dest\n'], ['Ref.md', '[[Source]]\n']])
    const inspection = createVaultInspection({
      async list() {
        return { entries: [...contents].map(([path, content]) => ({ path, kind: 'document', createdMs: 1, modifiedMs: 1,
          size: Buffer.byteLength(content), revision: `before:${path}` })).sort((left, right) => left.path.localeCompare(right.path)),
          cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }
      },
      async read(path) {
        return { path, content: contents.get(path), revision: `${path === changedPath ? 'after' : 'before'}:${path}` }
      },
    }, limits)
    await assert.rejects(inspection.planMergeLinks({ sourcePath: 'Source.md', destinationPath: 'Dest.md', mergedContent: '# Dest\n# Source\n', keepSource: false }), /changed.*read/iu)
    await assert.rejects(inspection.planPathRewrite({ oldPath: 'Source.md', newPath: 'Moved.md', isDirectory: false }), /changed.*read/iu)
  }
})

test('merge link planning rebases the source and referrers without moving sidecar assets or writing files', async () => {
  const contents = new Map([
    ['Notes/Source.md', '# Heading\n[Image](Source-md-images/pic.png)\n[[Source#Heading|Self]]\n[Source](Source.md?mode=read#Heading)\n```md\n[[Source]]\n```\n'],
    ['Archive/Dest.md', '# Destination\n'],
    ['Index.md', '[[Notes/Source|Alias]]\n[Source](Notes/Source.md)\n'],
  ])
  const before = [...contents]
  const result = await rewriteInspection(contents).planMergeLinks({ sourcePath: 'Notes/Source.md', destinationPath: 'Archive/Dest.md', mergedContent: '# Destination\n\n# Heading\n', keepSource: false })
  assert.equal(result.complete, true)
  assert.equal(result.requiresKeepSource, false)
  assert.equal(typeof result.fingerprint, 'string')
  assert.deepEqual(result.source, { path: 'Notes/Source.md', revision: 'revision:Notes/Source.md', content: '# Heading\n[Image](../Notes/Source-md-images/pic.png)\n[[Dest#Heading|Self]]\n[Source](./Dest.md?mode=read#Heading)\n```md\n[[Source]]\n```\n' })
  assert.deepEqual(result.destination, { path: 'Archive/Dest.md', revision: 'revision:Archive/Dest.md', content: '# Destination\n' })
  assert.deepEqual(result.updates, [{ path: 'Index.md', revision: 'revision:Index.md', newContent: '[[Archive/Dest|Alias]]\n[Source](./Archive/Dest.md)\n' }])
  assert.deepEqual([...contents], before)
})

test('keeping the source preserves inbound targets while rebasing copied source content', async () => {
  const contents = new Map([
    ['Notes/Source.md', '[Self](Source.md)\n'], ['Archive/Dest.md', '# Destination\n'], ['Index.md', '[[Notes/Source]]\n'],
  ])
  const result = await rewriteInspection(contents).planMergeLinks({ sourcePath: 'Notes/Source.md', destinationPath: 'Archive/Dest.md', mergedContent: '# Destination\n', keepSource: true })
  assert.equal(result.complete, true)
  assert.equal(result.source.content, '[Self](../Notes/Source.md)\n')
  assert.deepEqual(result.updates, [])
})

test('merge planning requires keeping the source when links are ambiguous or non-Markdown references are unverified', async () => {
  for (const extra of [[['Other/Source.md', '# Other\n'], ['Index.md', '[[Source]]\n']], [['Board.canvas', '{"nodes":[],"edges":[]}']]]) {
    const contents = new Map([['Notes/Source.md', '# Source\n'], ['Dest.md', '# Dest\n'], ...extra])
    const result = await rewriteInspection(contents).planMergeLinks({ sourcePath: 'Notes/Source.md', destinationPath: 'Dest.md', mergedContent: '# Dest\n# Source\n', keepSource: false })
    assert.equal(result.complete, true)
    assert.equal(result.requiresKeepSource, true)
    assert.ok(result.warnings.length)
  }
})

test('merge plans preserve encoded query targets and valid Markdown parentheses', async () => {
  const contents = new Map([
    ['Notes/Source #One.md', '[Self](Source%20%23One.md?mode=read#Heading)\n[Image](picture%28one%29.png)\n'],
    ['Archive/Dest).md', '# Destination\n'],
  ])
  const result = await rewriteInspection(contents).planMergeLinks({ sourcePath: 'Notes/Source #One.md', destinationPath: 'Archive/Dest).md', mergedContent: '# Heading\n', keepSource: false })
  assert.equal(result.complete, true)
  assert.equal(result.source.content, '[Self](./Dest%29.md?mode=read#Heading)\n[Image](../Notes/picture%28one%29.png)\n')
})

test('merge and rename keep literal attachment URLs distinct from note aliases', async () => {
  for (const target of ['photo.png', 'photo%2Epng', 'photo.png?download=1#Preview']) {
    const contents = new Map([
      ['Source.md', '# Source\n'], ['Dest.md', '# Dest\n'],
      ['Ref.md', `[asset](${target})\n`],
      ['Other.md', '---\naliases: [photo.png]\n---\n# Other\n'],
    ])
    const inspection = rewriteInspection(contents)
    const merge = await inspection.planMergeLinks({ sourcePath: 'Source.md', destinationPath: 'Dest.md', mergedContent: '# Dest\n# Source\n', keepSource: false })
    const rename = await inspection.planPathRewrite({ oldPath: 'Source.md', newPath: 'Moved/Source.md', isDirectory: false })
    for (const result of [merge, rename]) {
      assert.equal(result.complete, true)
      assert.equal(result.updates.find(update => update.path === 'Ref.md').newContent, `[asset](./${target.replace('%2E', '.')})\n`)
    }
    assert.equal(merge.requiresKeepSource, false)
  }
})

test('merge and rename encode bare reference spaces while preserving angle destinations and titles', async () => {
  const ref = '[bare]: Source.md "Bare Title"\r\n[angle]: <Source.md> \'Angle Title\'\r\n\r\n[x][bare] [y][angle]\r\n'
  const expected = '[bare]: ./New%20Name.md "Bare Title"\r\n[angle]: <./New Name.md> \'Angle Title\'\r\n\r\n[x][bare] [y][angle]\r\n'
  const source = ['Source.md', '# Source\n']
  const merge = await rewriteInspection(new Map([source, ['New Name.md', '# Dest\n'], ['Ref.md', ref]])).planMergeLinks({ sourcePath: 'Source.md', destinationPath: 'New Name.md', mergedContent: '# Dest\n# Source\n', keepSource: false })
  const rename = await rewriteInspection(new Map([source, ['Ref.md', ref]])).planPathRewrite({ oldPath: 'Source.md', newPath: 'New Name.md', isDirectory: false })
  for (const result of [merge, rename]) {
    assert.equal(result.complete, true)
    assert.equal(result.updates.find(update => update.path === 'Ref.md').newContent, expected)
  }
})

test('merge requires keeping the source for unresolved note URLs but not literal attachments or resolved notes', async () => {
  for (const target of ['Missing.md', 'Missing.MARKDOWN', 'Missing.canvas', 'Missing.base', 'Missing', '%4Dissing.md?view=1#Section', 'photo.png', 'Source']) {
    const contents = new Map([['Source.md', '# Source\n'], ['Dest.md', '# Dest\n'], ['Ref.md', `[link](${target})\n`]])
    const result = await rewriteInspection(contents).planMergeLinks({ sourcePath: 'Source.md', destinationPath: 'Dest.md', mergedContent: '# Dest\n# Source\n', keepSource: false })
    const unresolved = target !== 'photo.png' && target !== 'Source'
    assert.equal(result.complete, true)
    assert.equal(result.requiresKeepSource, unresolved, target)
    assert.equal(result.warnings.some(warning => warning.includes('unresolved or ambiguous')), unresolved, target)
  }
})

test('merge planning keeps URI-encoded leading spaces distinct from another note name', async () => {
  const contents = new Map([
    ['Notes/ Source.md', '[Self](%20Source.md)\n'], ['Notes/Source.md', '# Other\n'], ['Dest.md', '# Destination\n'],
  ])
  const result = await rewriteInspection(contents).planMergeLinks({ sourcePath: 'Notes/ Source.md', destinationPath: 'Dest.md', mergedContent: '# Destination\n', keepSource: false })
  assert.equal(result.complete, true)
  assert.equal(result.source.content, '[Self](./Dest.md)\n')
})

test('merge retirement is blocked by protected HTML, property links, or conflicting heading/block targets', async () => {
  for (const source of ['<a href="Source.md">Source</a>\n', '---\nrelated: "[[Source]]"\n---\nBody\n', '# Shared Heading\nSource ^shared\n', '# Source ^shared\n', 'Shared Heading\n===\n']) {
    const contents = new Map([['Source.md', source], ['Dest.md', '# Shared Heading\nDestination ^shared\n']])
    const result = await rewriteInspection(contents).planMergeLinks({ sourcePath: 'Source.md', destinationPath: 'Dest.md', mergedContent: contents.get('Dest.md') + source, keepSource: false })
    assert.equal(result.complete, true)
    assert.equal(result.requiresKeepSource, true, source)
    assert.ok(result.warnings.length)
  }
})

test('merge plan pagination binds both the proposed content and the complete input inventory', async () => {
  const contents = new Map([['Source.md', '# Source\n'], ['Dest.md', '# Dest\n'], ['A.md', '[[Source]]\n'], ['B.md', '[[Source]]\n']])
  const inspection = rewriteInspection(contents, { ...limits, maxSearchResults: 1 })
  const args = { sourcePath: 'Source.md', destinationPath: 'Dest.md', mergedContent: '# Dest\n# Source\n', keepSource: false }
  const first = await inspection.planMergeLinks(args)
  assert.equal(first.complete, false)
  assert.equal(typeof first.cursor, 'string')
  const second = await inspection.planMergeLinks({ ...args, cursor: first.cursor })
  assert.equal(second.complete, true)
  assert.equal(first.fingerprint, second.fingerprint)
  assert.deepEqual([...first.updates, ...second.updates].map(update => update.path), ['A.md', 'B.md'])
  assert.deepEqual(first.source, second.source)
  await assert.rejects(inspection.planMergeLinks({ ...args, mergedContent: '# Different\n', cursor: first.cursor }), /cursor/u)
  contents.set('B.md', '[[Source|Changed]]\n')
  await assert.rejects(inspection.planMergeLinks({ ...args, cursor: first.cursor }), /changed during pagination/u)
})

test('merge planning fails closed on bounded scans, invalid inputs and cancellation', async () => {
  const contents = new Map([['Source.md', '# Source\n'], ['Dest.md', '# Dest\n']])
  const args = { sourcePath: 'Source.md', destinationPath: 'Dest.md', mergedContent: '# Merged\n', keepSource: false }
  const capped = await rewriteInspection(contents, { ...limits, maxSearchBytes: 3 }).planMergeLinks(args)
  assert.equal(capped.complete, false)
  assert.equal(capped.requiresKeepSource, true)
  assert.equal(capped.source, null)
  assert.deepEqual(capped.updates, [])
  const inspection = rewriteInspection(contents)
  for (const overrides of [{ destinationPath: 'source.MD' }, { destinationPath: '../Dest.md' }, { sourcePath: 'Source.canvas' }, { keepSource: undefined }, { mergedContent: 'x'.repeat(1025) }]) {
    await assert.rejects(inspection.planMergeLinks({ ...args, ...overrides }))
  }
  await assert.rejects(inspection.planMergeLinks(args, AbortSignal.abort()), error => error.name === 'AbortError')
})

test('preserves authored frontmatter aliases when an unrelated note is renamed', async () => {
  const inspection = rewriteInspection(new Map([
    ['Notes/Actual.md', '---\naliases: [Nickname]\n---\n# Actual\n'],
    ['Other/Actual.md', '# Other\n'],
    ['Index.md', '[[Nickname]]\n'],
    ['Unrelated.md', '# Unrelated\n'],
  ]))
  const result = await inspection.planPathRewrite({
    oldPath: 'Unrelated.md',
    newPath: 'Moved/Unrelated.md',
    isDirectory: false,
  })

  assert.equal(result.complete, true)
  assert.deepEqual(result.updates, [])
})

test('qualifies stationary basename links when a moved third file captures the basename', async () => {
  const inspection = rewriteInspection(new Map([
    ['Else/Old.md', '# Intended\n'],
    ['Notes/Index.md', '[[Old]]\n'],
    ['Incoming/Other.md', '# Incoming\n'],
  ]))
  const result = await inspection.planPathRewrite({
    oldPath: 'Incoming/Other.md',
    newPath: 'Notes/Old.md',
    isDirectory: false,
  })

  assert.equal(result.complete, true)
  assert.deepEqual(result.updates.map(update => update.path), ['Notes/Index.md'])
  assert.equal(result.updates[0].newContent, '[[../Else/Old]]\n')
})

test('keeps links resolving to Canvas targets when a Markdown basename is renamed', async () => {
  const contents = new Map([
    ['Refs/Topic.canvas', '{}'],
    ['Notes/Topic.md', '# Markdown topic\n'],
    ['Refs/Index.md', '[[Topic]]\n'],
  ])
  const entries = [
    ...[...contents].map(([path, content]) => ({
      path,
      kind: 'document',
      createdMs: 1,
      modifiedMs: 1,
      size: Buffer.byteLength(content),
      revision: `revision:${path}`,
    })),
  ].sort((left, right) => left.path.localeCompare(right.path))
  const inspection = createVaultInspection({
    async list() {
      return { entries, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }
    },
    async read(path) { return { path, content: contents.get(path) } },
  }, limits)
  const result = await inspection.planPathRewrite({
    oldPath: 'Notes/Topic.md',
    newPath: 'Notes/Renamed Topic.md',
    isDirectory: false,
  })

  assert.equal(result.complete, true)
  assert.deepEqual(result.updates, [])
})

test('qualifies captured Canvas and Base links with their explicit extensions', async () => {
  for (const extension of ['canvas', 'base']) {
    const inspection = rewriteInspection(new Map([
      [`Refs/Topic.${extension}`, '{}'],
      ['Refs/Index.md', '[[Topic#Heading|Shown]]\n'],
      ['Incoming/Other.md', '# Incoming\n'],
    ]))
    const result = await inspection.planPathRewrite({
      oldPath: 'Incoming/Other.md', newPath: 'Refs/Topic.md', isDirectory: false,
    })
    assert.equal(result.complete, true)
    assert.equal(result.updates[0]?.newContent, `[[./Topic.${extension}#Heading|Shown]]\n`, extension)
  }
})

test('refuses a complete plan for an ambiguous post-move inventory', async () => {
  const inspection = rewriteInspection(new Map([
    ['Index.md', '[[Notes/Topic.md]]\n'],
    ['Notes/Topic.md', '# Intended\n'],
    ['Zed.md', '# Incoming\n'],
  ]))
  const result = await inspection.planPathRewrite({
    oldPath: 'Zed.md', newPath: 'Notes/TOPIC.md', isDirectory: false,
  })
  assert.equal(result.complete, false)
  assert.equal(result.truncated, true)
  assert.deepEqual(result.updates, [])
  assert.match(result.warnings.join(' '), /post-move resolution inventory is ambiguous/u)
})

test('binds non-Markdown resolution metadata into rewrite cursors', async () => {
  const contents = new Map([
    ['Index.md', '[[./Target]]\n'],
    ['Other.md', '[[./Target]]\n'],
    ['Refs/Topic.canvas', '{}'],
    ['Target.md', '# Target\n'],
  ])
  const revisions = new Map([...contents].map(([path]) => [path, `revision:${path}`]))
  const entries = [...contents].map(([path, content]) => ({
    path,
    kind: 'document',
    createdMs: 1,
    modifiedMs: 1,
    size: Buffer.byteLength(content),
    get revision() { return revisions.get(path) },
  })).sort((left, right) => left.path.localeCompare(right.path))
  const inspection = createVaultInspection({
    async list() {
      return { entries, cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }
    },
    async read(path) { return { path, content: contents.get(path) } },
  }, { ...limits, maxSearchResults: 1 })
  const args = { oldPath: 'Target.md', newPath: 'Moved/Target.md', isDirectory: false }
  const first = await inspection.planPathRewrite(args)
  assert.equal(first.updates[0].path, 'Index.md')
  assert.equal(first.complete, false)
  assert.notEqual(first.cursor, null)

  revisions.set('Refs/Topic.canvas', 'revision:changed')
  await assert.rejects(
    inspection.planPathRewrite({ ...args, cursor: first.cursor }),
    /source changed during pagination/u,
  )
})

test('encodes reserved destination filename delimiters and preserves the authored suffix', async () => {
  const inspection = rewriteInspection(new Map([
    ['Old.md', '# Old\n'],
    ['Index.md', '[[Old#Heading|Shown]]\n'],
  ]))
  const result = await inspection.planPathRewrite({
    oldPath: 'Old.md',
    newPath: 'New#Part.md',
    isDirectory: false,
  })

  assert.equal(result.complete, true)
  assert.equal(result.updates[0].newContent, '[[New%23Part#Heading|Shown]]\n')
})

test('keeps inline Markdown destinations and titles literal while rewriting adjacent wikilinks', async () => {
  for (const inline of [
    '[label](https://example.com "[[Old]]")',
    '[label](https://example.com "literal ) [[Old]]")',
    '[label](https://example.com\n"literal ) [[Old]]")',
    '[label](https://example.com\r\n"literal ) [[Old]]")',
    '[label](https://example.com "literal ( [[Old]]")',
    "![image](https://example.com 'literal ) [[Old]]')",
    '[label](https://example.com "escaped \\" ) [[Old]]")',
    "![image](https://example.com '[[Old]]')",
    '[label](https://example.com ([[Old]]))',
    '[label](https://example.com/[[Old]])',
    '[label](<https://example.com/literal ) [[Old]]> "title [[Old]]")',
    "[label](<https://example.com/literal ' ) [[Old]]>)",
  ]) {
    const inspection = rewriteInspection(new Map([
      ['Old.md', '# Old\n'],
      ['Index.md', `${inline} then [[Old]]\r\n`],
    ]))
    const result = await inspection.planPathRewrite({
      oldPath: 'Old.md', newPath: 'New.md', isDirectory: false,
    })
    assert.equal(result.complete, true)
    assert.equal(result.updates[0]?.newContent, `${inline} then [[New]]\r\n`, inline)
    const links = await inspection.links({ path: 'Index.md' })
    assert.deepEqual(links.outgoingDetails.filter(link => link.kind === 'wiki').map(link => link.authoredTarget), ['Old'])
  }
})

test('rewrites inline destinations without changing quoted titles or their escaping', async () => {
  for (const title of ['"literal ) [[Old]]"', '"literal ( [[Old]]"', '"escaped \\" ) [[Old]]"']) {
    const inspection = rewriteInspection(new Map([
      ['Old.md', '# Old\n'],
      ['Index.md', `[label](Old.md ${title}) then [[Old]]\r\n`],
    ]))
    const result = await inspection.planPathRewrite({
      oldPath: 'Old.md', newPath: 'New.md', isDirectory: false,
    })
    assert.equal(result.complete, true)
    assert.equal(result.updates[0]?.newContent, `[label](./New.md ${title}) then [[New]]\r\n`)
    const links = await inspection.links({ path: 'Index.md' })
    assert.equal(links.outgoingDetails.find(link => link.kind === 'markdown')?.authoredTarget, 'Old.md')
  }
})

test('preserves angle delimiters when rebasing local inline Markdown destinations', async () => {
  const inspection = rewriteInspection(new Map([
    ['Old Name.md', '# Old\n'],
    ['Index.md', '[label](<Old Name.md> "literal ) [[Old Name]]")\r\n'],
    ['Protected.md', [
      '<span>[label](<Old Name.md>) [[Old Name]]</span>',
      '<span title="[label](<Old Name.md>)">[[Old Name]]</span>',
      '<span>[[Old Name]] [label](https://example.com "</span>")',
      '<span>[[Old Name]]',
      '[label](https://example.com "</span>")',
      '<span>[[Old Name]] [label](https://example.com "<b></b></span>")',
      '<span><unclosed>[[Old Name]]</span>',
      '<span><span>[label](<Old Name.md>)</span>[[Old Name]]</span>',
      '<span></unmatched>[[Old Name]]</span>',
      '<span>[label](https://example.com "<span>")</span>[[Old Name]]</span>',
      '<span>'.repeat(512) + '<unclosed>' + '</span>'.repeat(511) + '[[Old Name]]</span>',
      '<span>'.repeat(512) + '</unmatched>'.repeat(512) + '[[Old Name]]' + '</span>'.repeat(512),
    ].join('\n')],
  ]), { ...limits, maxReadBytes: 64 * 1024, maxSearchBytes: 64 * 1024, maxSearchFileBytes: 64 * 1024 })
  const result = await inspection.planPathRewrite({
    oldPath: 'Old Name.md', newPath: 'New Name.md', isDirectory: false,
  })
  assert.equal(result.complete, true)
  assert.deepEqual(result.updates.map(update => update.path), ['Index.md'], JSON.stringify(result.updates))
  assert.equal(result.updates[0]?.newContent, '[label](<./New Name.md> "literal ) [[Old Name]]")\r\n')
})

test('does not rewrite wiki-looking text in multiline reference titles', async () => {
  const inspection = rewriteInspection(new Map([
    ['Old.md', '# Old\n'],
    ['Index.md', '[ref]: https://example.com\n"[[Old]]"\n'],
  ]))
  const result = await inspection.planPathRewrite({
    oldPath: 'Old.md',
    newPath: 'New.md',
    isDirectory: false,
  })

  assert.equal(result.complete, true)
  assert.deepEqual(result.updates, [])
})

test('preserves URI-encoded wiki path spelling when rewriting a destination', async () => {
  const inspection = rewriteInspection(new Map([
    ['Old Name.md', '# Old\n'],
    ['Index.md', '[[Old%20Name]]\n'],
  ]))
  const result = await inspection.planPathRewrite({
    oldPath: 'Old Name.md',
    newPath: 'New Name.md',
    isDirectory: false,
  })

  assert.equal(result.complete, true)
  assert.equal(result.updates[0].newContent, '[[New%20Name]]\n')
})

test('rewrites URI-encoded targets to reserved filenames without double encoding', async () => {
  for (const [name, encoded] of [
    ['New#Part', 'New%23Part'],
    ['New?Part', 'New%3FPart'],
    ['New%Part', 'New%25Part'],
    ['New|Part', 'New%7CPart'],
    ['New[Part]', 'New%5BPart%5D'],
  ]) {
    const inspection = rewriteInspection(new Map([
      ['Old Name.md', '# Old\n'],
      ['Index.md', '[[Old%20Name?view=1#Heading|Shown]]\r\n'],
    ]))
    const result = await inspection.planPathRewrite({
      oldPath: 'Old Name.md', newPath: `${name}.md`, isDirectory: false,
    })
    assert.equal(result.complete, true)
    assert.equal(result.updates[0]?.newContent, `[[${encoded}?view=1#Heading|Shown]]\r\n`, name)
  }
})

test('malformed angle destinations cannot rescan an entire suffix per link candidate', async () => {
  const source = '[x](<'.repeat(2_000)
  const inspection = rewriteInspection(new Map([['Old.md', '# Old'], ['Index.md', source]]), { ...limits, maxSearchFileBytes: 64 * 1024 })
  let checks = 0
  const signal = { throwIfAborted() { if (++checks > source.length * 30) throw new Error('Parser work exceeded linear bound') } }
  const result = await inspection.planPathRewrite({ oldPath: 'Old.md', newPath: 'New.md', isDirectory: false }, signal)
  assert.equal(result.complete, true)
  assert.deepEqual(result.updates, [])
})

test('keeps multiline malformed wiki syntax negative and cancellation bounded', async () => {
  const malformed = Array.from({ length: 2_000 }, () => '[[').join('\n')
  const inspection = rewriteInspection(new Map([
    ['Old.md', '# Old\n'],
    ['Index.md', `[[Old\n]]\n${malformed}\n`],
  ]), { ...limits, maxSearchFileBytes: 128 * 1024 })
  const completed = await inspection.planPathRewrite({
    oldPath: 'Old.md',
    newPath: 'New.md',
    isDirectory: false,
  })
  assert.equal(completed.complete, true)
  assert.deepEqual(completed.updates, [])

  let wikiChecks = 0
  const signal = {
    throwIfAborted() {
      if (new Error().stack?.includes('scanWikiLinkSpans')) {
        wikiChecks += 1
        if (wikiChecks > 1) throw new DOMException('cancel wiki scan', 'AbortError')
      }
    },
  }
  await assert.rejects(
    inspection.planPathRewrite({ oldPath: 'Old.md', newPath: 'New.md', isDirectory: false }, signal),
    error => error?.name === 'AbortError',
  )
})

test('ignores reference-looking text in definition titles without hiding real uses', async () => {
  for (const definition of [
    '[a]: ./Target.md "[literal][a]"',
    '[a]: ./Target.md\n"[literal][a]"',
  ]) {
    const inspection = rewriteInspection(new Map([
      ['Target.md', '# Target\n'],
      ['Index.md', `${definition}\n\n[real][a]\n`],
    ]))
    const links = await inspection.links({ path: 'Index.md' })
    assert.deepEqual(links.outgoingDetails.filter(link => link.kind === 'reference').map(link => link.displayText), ['real'])
  }
})

test('does not rewrite wiki-looking text in reference definition titles', async () => {
  const inspection = rewriteInspection(new Map([
    ['Old.md', '# Old\n'],
    ['Index.md', '[ref]: https://example.com "[[Old]]"\n'],
  ]))
  const result = await inspection.planPathRewrite({
    oldPath: 'Old.md',
    newPath: 'New.md',
    isDirectory: false,
  })

  assert.equal(result.complete, true)
  assert.deepEqual(result.updates, [])
})
