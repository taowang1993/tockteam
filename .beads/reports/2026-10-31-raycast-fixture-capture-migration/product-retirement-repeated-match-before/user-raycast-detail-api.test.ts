import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
after(() => stop())
async function fixture(t: TestContext, source: string) {
  const processes = observeSpawnedChildren(t), retirements = new Map<number, CapturedChildRetirement>()
  const root = mkdtempSync(join(tmpdir(), 'tockteam-detail-api-')), runtime = join(root, 'host'), folder = join(root, 'source')
  const owner = { webContentsId: 17 }, install = new UserRaycastInstall(join(root, 'installed'))
  const messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>()
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage: (_owner, message) => { rememberChild(); messages.push(message) }, onError: (_owner, error) => errors.push(error.message),
    copyText: () => { throw Error('Native effects prohibited') },
  })
  const rememberChild = () => { const pid = manager.childPid; if (pid) { groups.add(pid); if (!retirements.has(pid)) retirements.set(pid, processes.capture(pid)) } }
  t.after(async () => { try { await manager.close(); assert.equal(groups.size, 1, 'The fixture child must be recorded'); for (const pid of groups) { const child = retirements.get(pid); assert.ok(child); child.assertRetired({ group: true }) } t.diagnostic(`Observed stopped fixture groups: ${[...groups].join(', ')}`) } finally { rmSync(root, { recursive: true, force: true }) } })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'detail-fixture', title: 'Offline Detail', commands: [{ name: 'show', mode: 'view' }] }))
  writeFileSync(join(folder, 'show.js'), `const React = require('react'); const { Detail, List, Action, ActionPanel, useNavigation } = require('@raycast/api'); global.fetch = () => { throw Error('Network prohibited') };\n${source}`)
  const chosen = install.prepare(folder, 'show'); install.approve(chosen.digest); install.enable()
  const opening = manager.start(owner); rememberChild(); await opening
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const wait = async (check: () => boolean) => {
    const deadline = performance.now() + 3000
    while (!check() && !errors.length && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
    assert.deepEqual(errors, []); assert.ok(check(), 'Detail fixture did not reach its expected state')
  }
  const invoke = async (title: string, succeeded = true) => {
    const frame = latest(), action = nodes(frame.root as Node).find(node => node.type === 'raycast-action' && node.props.title === title || node.type === 'raycast-detail-tag' && node.props.text === title)
    assert.ok(action, `Missing current action: ${title}`)
    manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: String(action.props.actionEventId), kind: 'action' })
    await wait(() => messages.some(message => message.type === 'outcome' && message.eventId === action.props.actionEventId && message.revision === frame.revision))
    assert.equal(messages.findLast(message => message.type === 'outcome')?.succeeded, succeeded)
  }
  return { owner, manager, latest, wait, invoke, messages }
}

test('public Detail shares the List.Item.Detail component and projects literal text with owned actions', { timeout: 10000 }, async t => {
  const literal = '# Heading\n**Not formatted** &amp; <img src="https://example.invalid/image" onerror="alert(1)">'
  const f = await fixture(t, `
    exports.default = () => {
      if (typeof Detail !== 'function') throw Error('Missing public Detail');
      if (Detail !== List.Item.Detail) throw Error('Detail implementations are not shared');
      return React.createElement(Detail, { markdown: ${JSON.stringify(literal)}, isLoading: true,
        actions: React.createElement(ActionPanel, null, React.createElement(Action, { title: 'Owned Action', onAction: () => {} })) });
    };
  `)
  const tree = nodes(f.latest().root as Node), detail = tree.find(node => node.type === 'raycast-detail')!
  assert.ok(detail); assert.equal(detail.props.markdown, literal); assert.equal(detail.props.isLoading, true)
  assert.equal(typeof tree.find(node => node.props.title === 'Owned Action')?.props.actionEventId, 'string')
  await f.invoke('Owned Action')
})

test('shared Detail metadata projects ordered static labels, separators and text tags', { timeout: 10000 }, async t => {
  const f = await fixture(t, `
    exports.default = () => {
      if (typeof Detail.Metadata !== 'function' || Detail.Metadata !== List.Item.Detail.Metadata) throw Error('Missing shared Detail metadata');
      return React.createElement(Detail, { markdown: 'Body', metadata: React.createElement(Detail.Metadata, null,
        React.createElement(Detail.Metadata.Label, { title: 'Author', text: '<strong>Literal Author</strong>' }),
        React.createElement(Detail.Metadata.Label, { title: 'No Value' }),
        React.createElement(Detail.Metadata.Separator),
        React.createElement(Detail.Metadata.TagList, { title: 'Tags' }, React.createElement(Detail.Metadata.TagList.Item, { text: 'First' }), React.createElement(Detail.Metadata.TagList.Item, { text: 'Second' }))) });
    };
  `)
  const tree = nodes(f.latest().root as Node), metadata = tree.find(node => node.type === 'raycast-detail-metadata')!
  assert.ok(metadata)
  assert.deepEqual(metadata.children.map(child => typeof child === 'string' ? child : child.type), ['raycast-detail-label', 'raycast-detail-label', 'raycast-detail-separator', 'raycast-detail-tag-list'])
  assert.equal(tree.find(node => node.type === 'raycast-detail-label')?.props.text, '<strong>Literal Author</strong>')
  assert.deepEqual(tree.filter(node => node.type === 'raycast-detail-tag').map(node => node.props.text), ['First', 'Second'])
})

test('public Detail tags register owned callbacks while static tags remain inert', { timeout: 10000 }, async t => {
  const f = await fixture(t, `exports.default = () => {
    const [count, setCount] = React.useState(0);
    return React.createElement(Detail, { markdown: 'Count ' + count, metadata: React.createElement(Detail.Metadata, null,
      React.createElement(Detail.Metadata.TagList, { title: 'Tags' },
        React.createElement(Detail.Metadata.TagList.Item, { text: 'Increment', onAction: async () => setCount(value => value + 1) }),
        React.createElement(Detail.Metadata.TagList.Item, { text: 'Static' }),
        React.createElement(Detail.Metadata.TagList.Item, { text: 'Fail', onAction: async () => { throw Error('Tag rejected'); } }))) });
  };`)
  const before = f.latest(), tags = nodes(before.root as Node).filter(node => node.type === 'raycast-detail-tag')
  assert.equal(nodes(before.root as Node).find(node => node.type === 'raycast-detail')!.props.markdown, 'Count 0')
  assert.equal(typeof tags[0]!.props.actionEventId, 'string')
  assert.equal(Object.hasOwn(tags[0]!.props, 'onAction'), false)
  assert.equal(Object.hasOwn(tags[1]!.props, 'actionEventId'), false)
  await f.invoke('Increment')
  await f.wait(() => nodes(f.latest().root as Node).some(node => node.type === 'raycast-detail' && node.props.markdown === 'Count 1'))
  assert.equal(nodes(f.latest().root as Node).find(node => node.type === 'raycast-detail-tag')!.props.actionEventId, tags[0]!.props.actionEventId)
  assert.throws(() => f.manager.send(f.owner, { sessionId: before.sessionId, revision: before.revision, eventId: String(tags[0]!.props.actionEventId), kind: 'action' }), /stale/)
  await f.invoke('Fail', false)
  assert.match(f.messages.findLast(message => message.type === 'outcome')!.message!, /Tag rejected/)
  await f.invoke('Increment')
  await f.wait(() => nodes(f.latest().root as Node).some(node => node.type === 'raycast-detail' && node.props.markdown === 'Count 2'))
})

test('Detail tags use the existing exact 256-action ceiling without allocating static callbacks', { timeout: 10000 }, async t => {
  const f = await fixture(t, `exports.default = () => {
    const [clicked, setClicked] = React.useState(-1);
    return React.createElement(Detail, { markdown: 'Clicked ' + clicked, metadata: React.createElement(Detail.Metadata, null,
      ...Array.from({ length: 16 }, (_, row) => React.createElement(Detail.Metadata.TagList, { key: row, title: 'Tags' },
        ...Array.from({ length: 16 }, (_, column) => { const index = row * 16 + column; return React.createElement(Detail.Metadata.TagList.Item, { key: index, text: 'Tag ' + index, onAction: () => setClicked(index) }); })))) });
  };`)
  const tags = nodes(f.latest().root as Node).filter(node => node.type === 'raycast-detail-tag')
  assert.equal(tags.length, 256); assert.equal(new Set(tags.map(tag => tag.props.actionEventId)).size, 256)
  await f.invoke('Tag 255')
  await f.wait(() => nodes(f.latest().root as Node).some(node => node.props.markdown === 'Clicked 255'))
})

test('Detail tag callbacks belong only to the active mounted navigation screen', { timeout: 10000 }, async t => {
  const f = await fixture(t, `
    const tags = (text, onAction) => React.createElement(Detail.Metadata, null, React.createElement(Detail.Metadata.TagList, { title: 'Tags' }, React.createElement(Detail.Metadata.TagList.Item, { text, onAction })));
    let mounts = 0;
    function Child() { const navigation = useNavigation(); return React.createElement(Detail, { markdown: 'Child', metadata: tags('Pop Tag', navigation.pop) }); }
    exports.default = () => { const navigation = useNavigation(), [mount] = React.useState(() => ++mounts), [count, setCount] = React.useState(0);
      return React.createElement(Detail, { markdown: 'Root ' + count + ' / Mount ' + mount, metadata: tags('Root Tag', () => setCount(value => value + 1)),
        actions: React.createElement(ActionPanel, null, React.createElement(Action, { title: 'Push', onAction: () => navigation.push(React.createElement(Child)) })) }); };
  `)
  await f.invoke('Root Tag')
  await f.wait(() => nodes(f.latest().root as Node).some(node => node.props.markdown === 'Root 1 / Mount 1'))
  const before = f.latest(), rootTag = nodes(before.root as Node).find(node => node.type === 'raycast-detail-tag')!
  await f.invoke('Push')
  assert.equal(JSON.stringify(f.latest().root).includes('Root Tag'), false)
  assert.throws(() => f.manager.send(f.owner, { sessionId: before.sessionId, revision: f.latest().revision, eventId: String(rootTag.props.actionEventId), kind: 'action' }), /stale/)
  await f.invoke('Pop Tag')
  await f.wait(() => nodes(f.latest().root as Node).some(node => node.props.markdown === 'Root 1 / Mount 1'))
  assert.equal(nodes(f.latest().root as Node).find(node => node.type === 'raycast-detail-tag')!.props.actionEventId, rootTag.props.actionEventId)
  await f.invoke('Root Tag')
  await f.wait(() => nodes(f.latest().root as Node).some(node => node.props.markdown === 'Root 2 / Mount 1'))
})

test('metadata-only item Detail accepts documented null or omitted text and keeps the selected List contract', { timeout: 10000 }, async t => {
  const f = await fixture(t, `exports.default = () => React.createElement(List, { isShowingDetail: true, selectedItemId: 'second' },
    React.createElement(List.Item, { id: 'first', title: 'First', detail: React.createElement(List.Item.Detail, { markdown: null,
      metadata: React.createElement(List.Item.Detail.Metadata, null, React.createElement(List.Item.Detail.Metadata.Label, { title: 'First Label' })) }) }),
    React.createElement(List.Item, { id: 'second', title: 'Second', detail: React.createElement(List.Item.Detail, {
      metadata: React.createElement(List.Item.Detail.Metadata, null, React.createElement(List.Item.Detail.Metadata.TagList, { title: 'Empty Tags' })) }) }));`)
  const tree = nodes(f.latest().root as Node), collection = tree.find(node => node.type === 'raycast-list')!
  assert.equal(collection.props.isShowingDetail, true); assert.equal(collection.props.selectedItemId, 'second')
  assert.deepEqual(tree.filter(node => node.type === 'raycast-detail').map(node => node.props.markdown), ['', ''])
})

test('Detail navigation retains mounted state and only the active screen owns actions', { timeout: 10000 }, async t => {
  const f = await fixture(t, `
    let mounts = 0;
    function Child({ updateRoot }) {
      const navigation = useNavigation(), [count, setCount] = React.useState(0);
      return React.createElement(Detail, { markdown: 'Child ' + count, actions: React.createElement(ActionPanel, null,
        React.createElement(Action, { title: 'Increment Child', onAction: () => setCount(value => value + 1) }),
        React.createElement(Action, { title: 'Update Hidden Root', onAction: updateRoot }),
        React.createElement(Action, { title: 'Pop', onAction: navigation.pop })) });
    }
    exports.default = function Root() {
      const navigation = useNavigation(), [mount] = React.useState(() => ++mounts), [count, setCount] = React.useState(0);
      return React.createElement(List, null, React.createElement(List.Item, { title: 'Root ' + count + ' / Mount ' + mount,
        actions: React.createElement(ActionPanel, null, React.createElement(Action, { title: 'Push Detail', onAction: () => navigation.push(React.createElement(Child, { updateRoot: () => setCount(value => value + 1) })) })) }));
    };
  `)
  const first = f.latest(), old = nodes(first.root as Node).find(node => node.props.title === 'Push Detail')!
  await f.invoke('Push Detail')
  assert.equal(nodes(f.latest().root as Node).find(node => node.type === 'raycast-detail')?.props.markdown, 'Child 0')
  assert.equal(JSON.stringify(f.latest().root).includes('Push Detail'), false)
  assert.throws(() => f.manager.send(f.owner, { sessionId: first.sessionId, revision: f.latest().revision, eventId: String(old.props.actionEventId), kind: 'action' }), /stale/)
  await f.invoke('Increment Child'); await f.wait(() => nodes(f.latest().root as Node).find(node => node.type === 'raycast-detail')?.props.markdown === 'Child 1')
  await f.invoke('Update Hidden Root'); await f.invoke('Pop')
  await f.wait(() => nodes(f.latest().root as Node).some(node => node.props.title === 'Root 1 / Mount 1'))
  assert.equal(JSON.stringify(f.latest().root).includes('Increment Child'), false)
})

test('the existing bundled List.Item.Detail projection remains unchanged outside selected-user mode', { timeout: 10000 }, async t => {
  await fixture(t, `exports.default = () => {
    const previous = process.env.TOCKTEAM_USER_RAYCAST_ID;
    delete process.env.TOCKTEAM_USER_RAYCAST_ID;
    try {
      const child = React.createElement('span', null, 'Original Child');
      const props = { markdown: 'x'.repeat(17000), children: child, actions: 'Legacy Action Prop', metadata: 'Legacy Metadata Prop', navigationTitle: 'Legacy Title' };
      const projected = List.Item.Detail(props);
      if (projected.props.children.type !== child.type || projected.props.children.props.children !== 'Original Child' || projected.props.actions !== props.actions || projected.props.metadata !== props.metadata || projected.props.navigationTitle !== props.navigationTitle) throw Error('Changed bundled Detail projection');
    } finally { process.env.TOCKTEAM_USER_RAYCAST_ID = previous; }
    return React.createElement(Detail, { markdown: 'Selected Text' });
  };`)
})
