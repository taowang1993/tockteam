import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const node = (type: string, props = {}, children: Array<Node | string> = []): Node => ({ type, props, children })
const label = (text = 'Value') => node('raycast-detail-label', { title: 'Label', text })
const metadata = (children: Node[]) => node('raycast-detail-metadata', {}, children)
const detail = (children: Node[] = [], props = {}) => node('raycast-detail', { markdown: 'Body', ...props }, children)
after(() => stop())
async function open(t: TestContext, tree: Node, publicExpression?: string) {
  const processes = observeSpawnedChildren(t), retirements = new Map<number, CapturedChildRetirement>()
  const root = mkdtempSync(join(tmpdir(), 'tockteam-detail-limits-')), runtime = join(root, 'host'), source = join(root, 'source')
  const install = new UserRaycastInstall(join(root, 'installed')), groups = new Set<number>()
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'), onMessage: () => rememberChild(), copyText: () => { throw Error('Native effects prohibited') } })
  const rememberChild = () => { const pid = manager.childPid; if (pid) { groups.add(pid); if (!retirements.has(pid)) retirements.set(pid, processes.capture(pid)) } }
  t.after(async () => { try { await manager.close(); assert.equal(groups.size, 1, 'The fixture child must be recorded'); for (const pid of groups) { const child = retirements.get(pid); assert.ok(child); child.assertRetired({ group: true }) } t.diagnostic(`Observed stopped fixture groups: ${[...groups].join(', ')}`) } finally { rmSync(root, { recursive: true, force: true }) } })
  await buildUserRaycast(runtime); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'detail-limits', title: 'Offline Detail Limits', commands: [{ name: 'show', mode: 'view' }] }))
  writeFileSync(join(source, 'show.js'), `const React = require('react'); const { Detail } = require('@raycast/api'); global.fetch = () => { throw Error('Network prohibited') }; const host = n => typeof n === 'string' ? n : React.createElement(n.type, n.props, ...n.children.map(host)); exports.default = () => ${publicExpression ?? `host(${JSON.stringify(tree)})`};`)
  const candidate = install.prepare(source, 'show'); install.approve(candidate.digest); install.enable()
  const opening = manager.start({ webContentsId: 17 }); rememberChild(); await opening
  return manager
}

test('Detail admits its exact UTF-8 text, metadata-row and tag-count boundaries', { timeout: 15000 }, async t => {
  for (const tree of [
    detail([], { markdown: '界'.repeat(5461) + 'x' }),
    detail([metadata(Array.from({ length: 64 }, () => label()))]),
    detail([metadata([node('raycast-detail-tag-list', { title: 'Tags' }, Array.from({ length: 16 }, () => node('raycast-detail-tag', { text: 'Tag' })))])]),
  ]) await (await open(t, tree)).close()
})

for (const [name, tree] of [
  ['oversized UTF-8 text', detail([], { markdown: '界'.repeat(5462) })],
  ['invalid loading', detail([], { isLoading: 'true' })],
  ['unsupported Detail URL', detail([], { url: 'javascript:alert(1)' })],
  ['two metadata panels', detail([metadata([]), metadata([])])],
  ['unknown metadata kind', detail([metadata([node('raycast-detail-link', { title: 'Link', target: 'https://example.invalid/' })])])],
  ['more than 64 metadata rows', detail([metadata(Array.from({ length: 65 }, () => label()))])],
  ['label without title', detail([metadata([node('raycast-detail-label', { text: 'Value' })])])],
  ['label with non-text value', detail([metadata([node('raycast-detail-label', { title: 'Label', text: true })])])],
  ['active label properties', detail([metadata([node('raycast-detail-label', { title: 'Label', text: 'Value', href: 'https://example.invalid/' })])])],
  ['separator with content', detail([metadata([node('raycast-detail-separator', {}, ['Wrong'])])])],
  ['tag under the wrong parent', detail([metadata([node('raycast-detail-tag', { text: 'Wrong Parent' })])])],
  ['non-tag list children', detail([metadata([node('raycast-detail-tag-list', { title: 'Tags' }, [label()])])])],
  ['more than 16 tags', detail([metadata([node('raycast-detail-tag-list', { title: 'Tags' }, Array.from({ length: 17 }, () => node('raycast-detail-tag', { text: 'Tag' })))])])],
  ['tag with a caller-supplied event handle', detail([metadata([node('raycast-detail-tag-list', { title: 'Tags' }, [node('raycast-detail-tag', { text: 'Tag', actionEventId: 'forged' })])])])],
  ['tag callback outside its tag list', detail([metadata([node('raycast-detail-tag', { text: 'Tag', actionEventId: 'action-0' })])])],
  ['callback tag list outside metadata', node('root', {}, [node('raycast-detail-tag-list', { title: 'Tags' }, [node('raycast-detail-tag', { text: 'Tag', actionEventId: 'action-0' })])])],
  ['aggregate text overflow', detail([metadata(Array.from({ length: 17 }, () => label('x'.repeat(16384))))])],
] as const) test(`owned projection rejects ${name} before a usable Detail frame`, { timeout: 10000 }, async t => {
  await assert.rejects(open(t, tree), name === 'aggregate text overflow'
    ? { message: 'Error: Extension projection text exceeds limit' }
    : /Invalid extension projection/)
})

for (const [name, tree] of [
  ['malformed tag handle', detail([metadata([node('raycast-detail-tag-list', { title: 'Tags' }, [node('raycast-detail-tag', { text: 'Tag', actionEventId: 'forged' })])])])],
  ['empty tag handle', detail([metadata([node('raycast-detail-tag-list', { title: 'Tags' }, [node('raycast-detail-tag', { text: 'Tag', actionEventId: '' })])])])],
  ['oversized tag handle', detail([metadata([node('raycast-detail-tag-list', { title: 'Tags' }, [node('raycast-detail-tag', { text: 'Tag', actionEventId: 'action-' + '9'.repeat(17) })])])])],
  ['non-string tag handle', detail([metadata([node('raycast-detail-tag-list', { title: 'Tags' }, [node('raycast-detail-tag', { text: 'Tag', actionEventId: 1 })])])])],
  ['aggregate tag callback overflow', detail([metadata(Array.from({ length: 17 }, (_, row) => node('raycast-detail-tag-list', { title: 'Tags' }, Array.from({ length: 16 }, (_, tag) => node('raycast-detail-tag', { text: 'Tag', actionEventId: `action-${row * 16 + tag}` })))))])],
  ['duplicate tag handle', detail([metadata([node('raycast-detail-tag-list', { title: 'Tags' }, [node('raycast-detail-tag', { text: 'First', actionEventId: 'action-0' }), node('raycast-detail-tag', { text: 'Second', actionEventId: 'action-0' })])])])],
  ['tag handle outside Detail metadata', node('root', {}, [node('raycast-detail-tag-list', { title: 'Tags' }, [node('raycast-detail-tag', { text: 'Tag', actionEventId: 'action-0' })])])],
  ['aggregate text overflow', detail([metadata(Array.from({ length: 17 }, () => label('x'.repeat(16384))))])],
] as const) test(`Host independently rejects forged ${name} before forwarding a Detail frame`, { timeout: 10000 }, async t => {
  const packet = node('root', {}, tree.type === 'root' ? tree.children : [tree])
  await assert.rejects(open(t, detail(), `(() => { process.stdout.write(JSON.stringify({ type: 'ready', extensionId: process.env.TOCKTEAM_USER_RAYCAST_ID, sessionId: process.env.TOCKTEAM_USER_RAYCAST_SESSION, revision: 0, root: ${JSON.stringify(packet)} }) + '\\n'); return React.createElement(Detail, { markdown: 'Must not become usable' }); })()`), /Invalid extension projection/)
})

for (const expression of [
  'React.createElement(Detail, { markdown: false })',
  'React.createElement(Detail, { markdown: "界".repeat(5462) })',
  'React.createElement(Detail, { isLoading: "true" })',
  'React.createElement(Detail, { metadata: React.createElement(Detail.Metadata, null, React.createElement(Detail.Metadata.Label, { title: "Title", text: { value: 7 } })) })',
  'React.createElement(Detail, { metadata: React.createElement(Detail.Metadata, null, React.createElement(Detail.Metadata.Label, { title: "Title", icon: { source: 7 } })) })',
  'React.createElement(Detail, { metadata: React.createElement(Detail.Metadata, null, ...Array.from({ length: 65 }, () => React.createElement(Detail.Metadata.Label, { title: "Title" }))) })',
  'React.createElement(Detail, { metadata: React.createElement(Detail.Metadata, null, React.createElement(Detail.Metadata.TagList, { title: "Tags" }, ...Array.from({ length: 17 }, () => React.createElement(Detail.Metadata.TagList.Item, { text: "Tag" })))) })',
  'React.createElement(Detail, { metadata: React.createElement(Detail.Metadata, null, React.createElement(Detail.Metadata.TagList, { title: "Tags" }, React.createElement(Detail.Metadata.TagList.Item, { text: "Tag", onAction: "Not a Callback" }))) })',
  'React.createElement(Detail, { metadata: React.createElement(Detail.Metadata, null, React.createElement(Detail.Metadata.TagList, { title: "Tags" }, React.createElement(Detail.Metadata.TagList.Item, { text: "Tag", color: { light: "red", dark: "blue", unknown: true } }))) })',
] as const) test(`public static Detail rejects unsupported or invalid input: ${expression}`, { timeout: 10000 }, async t => {
  await assert.rejects(open(t, detail(), expression), /Invalid (?:Detail|static Detail)|64-row limit/)
})
