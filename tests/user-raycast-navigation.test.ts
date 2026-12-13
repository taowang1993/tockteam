import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
async function navigationFixture(t: TestContext, source: string, extensionName = 'navigation-fixture') {
  const processes = observeSpawnedChildren(t), retirements = new Map<number, CapturedChildRetirement>()
  const root = mkdtempSync(join(tmpdir(), 'tockteam-navigation-')), runtime = join(root, 'host'), folder = join(root, 'source')
  const owner = { webContentsId: 17 }, install = new UserRaycastInstall(join(root, 'installed'))
  const messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>(), nativeEffects: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage: (_owner, message) => { rememberChild(); messages.push(message) }, onError: (_owner, error) => errors.push(error.message),
    copyText: async (_owner, text) => { nativeEffects.push(text); throw Error('Native effects prohibited') },
  })
  const rememberChild = () => { const pid = manager.childPid; if (pid) { groups.add(pid); retirements.set(pid, processes.capture(pid)) } }
  t.after(async () => { await manager.close(); for (const pid of groups) { const child = retirements.get(pid); assert.ok(child); child.assertRetired({ group: true }) } t.diagnostic(`Stopped owned process groups: ${[...groups].join(', ')}`); rmSync(root, { recursive: true, force: true }) })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: extensionName, title: 'Offline Navigation', commands: [{ name: 'browse', mode: 'view' }] }))
  writeFileSync(join(folder, 'browse.js'), `const React = require('react'); const { List, Action, ActionPanel, useNavigation, popToRoot, clearSearchBar } = require('@raycast/api'); global.fetch = () => { throw Error('Network prohibited') };\n${source}`)
  const chosen = install.prepare(folder, 'browse'); install.approve(chosen.digest); install.enable()
  const opening = manager.start(owner); rememberChild(); await opening
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const wait = async (check: () => boolean): Promise<void> => {
    const deadline = performance.now() + 3000
    while (!check() && !errors.length && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
    assert.deepEqual(errors, []); assert.ok(check(), `Navigation fixture did not reach its expected state: ${JSON.stringify(messages)}`)
  }
  const title = () => nodes(latest().root as Node).filter(node => node.type === 'raycast-list-item' || node.type === 'raycast-grid-item').map(node => node.props.title)
  const invoke = async (label: string, succeeded = true): Promise<void> => {
    const frame = latest(), action = nodes(frame.root as Node).find(node => node.type === 'raycast-action' && node.props.title === label)
    assert.ok(action, `Missing visible action: ${label}`)
    const eventId = String(action.props.actionEventId)
    manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' })
    await wait(() => messages.some(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision))
    const outcome = messages.findLast(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision)!
    assert.equal(outcome.succeeded, succeeded, outcome.message)
  }
  return { owner, manager, latest, wait, title, invoke, messages, errors, nativeEffects }
}

test('push and pop preserve mounted root state while only the visible screen owns actions and search', async t => {
  const f = await navigationFixture(t, `
    let rootMounts = 0;
    const panel = actions => React.createElement(ActionPanel, null, ...actions);
    const action = (title, onAction) => React.createElement(Action, { title, onAction });
    function Child({ updateRoot }) {
      const navigation = useNavigation(), [query, setQuery] = React.useState('');
      return React.createElement(List, { onSearchTextChange: setQuery }, React.createElement(List.Item, { title: 'Child ' + query, actions: panel([
        action('Update Hidden Root', updateRoot), action('Pop', navigation.pop),
      ]) }));
    }
    exports.default = function Root() {
      const [mount] = React.useState(() => ++rootMounts), [count, setCount] = React.useState(0), [query, setQuery] = React.useState(''), navigation = useNavigation();
      return React.createElement(List, { onSearchTextChange: setQuery }, React.createElement(List.Item, { title: 'Root ' + count + ' / Mount ' + mount + ' / Query ' + query, actions: panel([
        action('Increment Root', () => setCount(value => value + 1)), action('Push Child', () => navigation.push(React.createElement(Child, { updateRoot: () => setCount(value => value + 1) }))),
      ]) }));
    };
  `)
  assert.deepEqual(f.title(), ['Root 0 / Mount 1 / Query '])
  await f.invoke('Increment Root'); await f.wait(() => f.title()[0] === 'Root 1 / Mount 1 / Query ')
  const stale = f.latest(), oldAction = nodes(stale.root as Node).find(node => node.props.title === 'Increment Root')!
  await f.invoke('Push Child'); await f.wait(() => f.title()[0] === 'Child ')
  assert.equal(JSON.stringify(f.latest().root).includes('Increment Root'), false, 'Hidden root handles must not cross the inert boundary')
  assert.throws(() => f.manager.send(f.owner, { sessionId: stale.sessionId, revision: stale.revision, eventId: String(oldAction.props.actionEventId), kind: 'action' }), /stale|busy/)
  await f.invoke('Update Hidden Root')
  const frame = f.latest(); f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: 'search', kind: 'searchChanged', value: 'Visible Query' })
  await f.wait(() => f.title()[0] === 'Child Visible Query')
  await f.invoke('Pop'); await f.wait(() => f.title()[0] === 'Root 2 / Mount 1 / Query ')
  assert.equal(JSON.stringify(f.latest().root).includes('Update Hidden Root'), false)
})

test('clearSearchBar awaits the active search callback and publishes an owned empty query', async t => {
  const f = await navigationFixture(t, `
    exports.default = function Root() {
      const [query, setQuery] = React.useState(''), [calls, setCalls] = React.useState(0);
      return React.createElement(List, { onSearchTextChange: async value => { await new Promise(resolve => setTimeout(resolve, 20)); setQuery(value); setCalls(count => count + 1) } },
        React.createElement(List.Item, { title: query + ' / Calls ' + calls, actions: React.createElement(ActionPanel, null,
          React.createElement(Action, { title: 'Clear Search', onAction: () => clearSearchBar({ forceScrollToTop: false }) })) }));
    };
  `)
  const first = f.latest(); f.manager.send(f.owner, { sessionId: first.sessionId, revision: first.revision, eventId: 'search', kind: 'searchChanged', value: 'Chosen Query' })
  await f.wait(() => f.title()[0] === 'Chosen Query / Calls 1')
  await f.invoke('Clear Search'); await f.wait(() => f.title()[0] === ' / Calls 2')
  assert.equal((f.latest().root as Node).props.searchText, '')
  assert.equal((f.latest().root as Node).props.searchScrollToTop, false)
})

test('popToRoot retains mounted values and restores or explicitly clears the root search', async t => {
  const f = await navigationFixture(t, `
    const actions = navigation => React.createElement(ActionPanel, null,
      React.createElement(Action, { title: 'Push Next', onAction: () => navigation.push(React.createElement(Child, { level: 2 })) }),
      React.createElement(Action, { title: 'Return with Search', onAction: () => popToRoot({ clearSearchBar: false }) }),
      React.createElement(Action, { title: 'Return and Clear', onAction: () => popToRoot() }));
    function Child({ level }) { const navigation = useNavigation(), [query, setQuery] = React.useState(''); return React.createElement(List, { onSearchTextChange: setQuery }, React.createElement(List.Item, { title: 'Level ' + level + ' / Query ' + query, actions: actions(navigation) })); }
    let mounts = 0;
    exports.default = function Root() {
      const navigation = useNavigation(), [mount] = React.useState(() => ++mounts), [count, setCount] = React.useState(0), [query, setQuery] = React.useState('');
      return React.createElement(List, { onSearchTextChange: setQuery }, React.createElement(List.Item, { title: 'Root ' + count + ' / Mount ' + mount + ' / Query ' + query,
        actions: React.createElement(ActionPanel, null, React.createElement(Action, { title: 'Increment', onAction: () => setCount(value => value + 1) }),
          React.createElement(Action, { title: 'Push Child', onAction: () => navigation.push(React.createElement(Child, { level: 1 })) })) }));
    };
  `)
  const frame = f.latest(); f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: 'search', kind: 'searchChanged', value: 'Saved Query' })
  await f.wait(() => f.title()[0] === 'Root 0 / Mount 1 / Query Saved Query'); await f.invoke('Increment')
  for (const keep of [true, false]) {
    await f.invoke('Push Child'); await f.wait(() => f.title()[0] === 'Level 1 / Query ')
    assert.equal((f.latest().root as Node).props.searchText, '')
    const child = f.latest(); f.manager.send(f.owner, { sessionId: child.sessionId, revision: child.revision, eventId: 'search', kind: 'searchChanged', value: 'Child Query' })
    await f.wait(() => f.title()[0] === 'Level 1 / Query Child Query')
    await f.invoke('Push Next'); await f.wait(() => f.title()[0] === 'Level 2 / Query ')
    await f.invoke(keep ? 'Return with Search' : 'Return and Clear')
    await f.wait(() => f.title()[0] === 'Root 1 / Mount 1 / Query ' + (keep ? 'Saved Query' : ''))
    assert.equal((f.latest().root as Node).props.navigationDepth, 0)
    assert.equal((f.latest().root as Node).props.searchText, keep ? 'Saved Query' : '')
  }
})

test('the current Back handle pops only its owning screen and rejects reused handles', async t => {
  const f = await navigationFixture(t, `
    function Child() { return React.createElement(List, null, React.createElement(List.Item, { title: 'Child' })); }
    exports.default = function Root() { const navigation = useNavigation(); return React.createElement(List, null, React.createElement(List.Item, { title: 'Root', actions: React.createElement(ActionPanel, null, React.createElement(Action, { title: 'Push Child', onAction: () => navigation.push(React.createElement(Child)) })) })); };
  `)
  await f.invoke('Push Child'); await f.wait(() => f.title()[0] === 'Child')
  const child = f.latest(), eventId = (child.root as Node).props.navigationEventId
  assert.equal(typeof eventId, 'string', 'Back must have a current child-owned navigation handle')
  f.manager.send(f.owner, { sessionId: child.sessionId, revision: child.revision, eventId: String(eventId), kind: 'action' })
  await f.wait(() => f.title()[0] === 'Root')
  assert.equal(Object.hasOwn((f.latest().root as Node).props, 'navigationEventId'), false)
  assert.throws(() => f.manager.send(f.owner, { sessionId: child.sessionId, revision: child.revision, eventId: String(eventId), kind: 'action' }), /stale|busy/)
})

test('pop followed by push in one action creates a fresh screen rather than reusing its old hooks', async t => {
  const f = await navigationFixture(t, `
    let mounts = 0;
    function Child() {
      const navigation = useNavigation(), [mount] = React.useState(() => ++mounts), [count, setCount] = React.useState(0);
      return React.createElement(List, null, React.createElement(List.Item, { title: 'Mount ' + mount + ' / Count ' + count, actions: React.createElement(ActionPanel, null,
        React.createElement(Action, { title: 'Increment', onAction: () => setCount(value => value + 1) }),
        React.createElement(Action, { title: 'Replace Screen', onAction: () => { navigation.pop(); navigation.push(React.createElement(Child)) } })) }));
    }
    exports.default = function Root() { const navigation = useNavigation(); return React.createElement(List, null, React.createElement(List.Item, { title: 'Root', actions: React.createElement(ActionPanel, null, React.createElement(Action, { title: 'Push Child', onAction: () => navigation.push(React.createElement(Child)) })) })); };
  `)
  await f.invoke('Push Child'); await f.wait(() => f.title()[0] === 'Mount 1 / Count 0')
  const key = (f.latest().root as Node).props.navigationKey
  await f.invoke('Increment'); await f.wait(() => f.title()[0] === 'Mount 1 / Count 1')
  await f.invoke('Replace Screen'); await f.wait(() => f.title()[0] === 'Mount 2 / Count 0')
  assert.notEqual((f.latest().root as Node).props.navigationKey, key)
})

test('optional defaults, malformed navigation options and the 32-screen boundary are truthful', async t => {
  const f = await navigationFixture(t, `
    function Child() { return React.createElement(List, null, React.createElement(List.Item, { title: 'Child' })); }
    exports.default = function Root() {
      const navigation = useNavigation(), [report, setReport] = React.useState('Ready');
      return React.createElement(List, null, React.createElement(List.Item, { title: report, actions: React.createElement(ActionPanel, null,
        React.createElement(Action, { title: 'Check Boundaries', onAction: async () => {
          await clearSearchBar({ forceScrollToTop: undefined }); await popToRoot({ clearSearchBar: undefined });
          let rejected = 0;
          for (const [fn, key] of [[clearSearchBar, 'forceScrollToTop'], [popToRoot, 'clearSearchBar']]) {
            for (const options of [null, [], 1, { [key]: null }, { [key]: 'false' }, { other: true }]) {
              try { await fn(options); throw Error('Accepted invalid options'); } catch (error) { if (!/Invalid navigation options/.test(error.message)) throw error; rejected++; }
            }
          }
          for (let i = 0; i < 32; i++) navigation.push(React.createElement(Child));
          try { navigation.push(React.createElement(Child)); throw Error('Accepted screen 33'); } catch (error) { if (!/stack limit exceeded/.test(error.message)) throw error; }
          await popToRoot({ clearSearchBar: false }); setReport('Rejected ' + rejected + ' / Depth 32');
        } })) }));
    };
  `)
  await f.invoke('Check Boundaries'); await f.wait(() => f.title()[0] === 'Rejected 12 / Depth 32')
  assert.equal((f.latest().root as Node).props.navigationDepth, 0)
  assert.deepEqual(f.nativeEffects, [])
})

test('active search callbacks refresh with the mounted screen state rather than its original closure', async t => {
  const f = await navigationFixture(t, `
    exports.default = function Root() {
      const [count, setCount] = React.useState(0), [query, setQuery] = React.useState('');
      return React.createElement(List, { onSearchTextChange: value => setQuery(count + ':' + value) }, React.createElement(List.Item, { title: count + ' / Query ' + query,
        actions: React.createElement(ActionPanel, null, React.createElement(Action, { title: 'Increment', onAction: () => setCount(value => value + 1) })) }));
    };
  `)
  await f.invoke('Increment'); await f.wait(() => f.title()[0] === '1 / Query ')
  const frame = f.latest(); f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: 'search', kind: 'searchChanged', value: 'Current' })
  await f.wait(() => f.title()[0] === '1 / Query 1:Current')
})

test('clearSearchBar publishes clearing but rejects a failed asynchronous callback instead of reporting success', async t => {
  const f = await navigationFixture(t, `
    exports.default = function Root() {
      return React.createElement(List, { onSearchTextChange: async () => { await new Promise(resolve => setTimeout(resolve, 10)); throw Error('Search callback failed') } },
        React.createElement(List.Item, { title: 'Root', actions: React.createElement(ActionPanel, null, React.createElement(Action, { title: 'Clear', onAction: () => clearSearchBar() })) }));
    };
  `)
  await f.invoke('Clear', false)
  assert.match(f.messages.findLast(message => message.type === 'outcome')?.message ?? '', /Search callback failed/)
  assert.equal((f.latest().root as Node).props.searchText, '')
  assert.equal((f.latest().root as Node).props.searchRequest, 1)
})

test('List and Grid publish bounded native filtering rules and searchable keywords without a custom callback', async t => {
  for (const type of ['List', 'Grid']) {
    const f = await navigationFixture(t, `
      const { Grid } = require('@raycast/api');
      exports.default = function Root() { return React.createElement(${type}, null,
        React.createElement(${type}.Item, { title: 'Windows', subtitle: 'Desktop', keywords: ['wn', 'Microsoft'] })); };
    `)
    const root = f.latest().root as Node, collection = nodes(root).find(node => node.type === (type === 'List' ? 'raycast-list' : 'raycast-grid'))!
    assert.equal(root.props.searchable, true, 'Native filtering needs a search field even without an extension callback')
    assert.equal(collection.props.filtering, true)
    assert.equal(collection.props.keepSectionOrder, false)
    const item = nodes(root).find(node => node.type === (type === 'List' ? 'raycast-list-item' : 'raycast-grid-item'))!
    assert.deepEqual(JSON.parse(String(item.props.keywords)), ['wn', 'Microsoft'])
    assert.equal(item.props.subtitle, 'Desktop')
    await f.manager.close()
  }
})

test('native collection filtering is implicit off for a custom callback but explicit and legacy rules win', async t => {
  for (const [props, filtering, ordered] of [
    ['{ onSearchTextChange: () => {} }', false, false],
    ['{ onSearchTextChange: () => {}, filtering: true }', true, false],
    ['{ filtering: false }', false, false],
    ['{ enableFiltering: false }', false, false],
    ['{ onSearchTextChange: () => {}, enableFiltering: true }', true, false],
    ['{ filtering: { keepSectionOrder: true } }', true, true],
  ] as const) {
    const f = await navigationFixture(t, `exports.default = () => React.createElement(List, ${props}, React.createElement(List.Item, { title: 'Item' }));`)
    const collection = nodes(f.latest().root as Node).find(node => node.type === 'raycast-list')!
    assert.equal(collection.props.filtering, filtering, props)
    assert.equal(collection.props.keepSectionOrder, ordered, props)
    await f.manager.close()
  }
})

test('a stateful item can update past the projection limit without losing its mounted row or actions', async t => {
  const f = await navigationFixture(t, `
    function Row() { const [count, setCount] = React.useState(0); return React.createElement(List.Item, { title: 'Value ' + count,
      actions: React.createElement(ActionPanel, null, React.createElement(Action, { title: 'Tick', onAction: () => setCount(value => value + 1) })) }); }
    exports.default = () => React.createElement(List, null, React.createElement(Row));
  `)
  for (let i = 0; i < 260; i++) await f.invoke('Tick')
  await f.wait(() => f.title()[0] === 'Value 260')
  assert.deepEqual(f.nativeEffects, [])
})

test('visible commit limits preserve bounded rows and actions and report overflow without charging hidden screens', async t => {
  for (const [name, limit] of [['navigation-fixture', 256], ['kaomoji-search', 64]] as const) {
    const f = await navigationFixture(t, `
      const panel = action => React.createElement(ActionPanel, null, action);
      function Child() { const navigation = useNavigation(); return React.createElement(List, null, React.createElement(List.Item, { title: 'Child', actions: panel(React.createElement(Action, { title: 'Pop', onAction: navigation.pop })) })); }
      exports.default = function Root() { const navigation = useNavigation(); return React.createElement(List, null, ...Array.from({ length: 300 }, (_, i) => React.createElement(List.Item, { key: i, title: 'Row ' + i,
        actions: panel(React.createElement(Action, { title: i === 0 ? 'Push' : 'Action ' + i, onAction: i === 0 ? () => navigation.push(React.createElement(Child)) : () => {} })) }))); };
    `, name)
    const projected = nodes(f.latest().root as Node)
    assert.equal(f.title().length, limit); assert.equal(projected.filter(node => node.type === 'raycast-action').length, limit)
    assert.equal((f.latest().root as Node).props.collectionLimited, true)
    assert.equal((f.latest().root as Node).props.collectionItemLimit, limit)
    assert.equal(JSON.stringify(projected).includes('Action 299'), false)
    await f.invoke('Push'); await f.wait(() => f.title()[0] === 'Child')
    assert.equal((f.latest().root as Node).props.collectionLimited, false, 'Hidden mounted rows cannot consume the active projection')
    await f.invoke('Pop'); await f.wait(() => f.title().length === limit)
    assert.equal((f.latest().root as Node).props.collectionLimited, true)
    await f.manager.close()
  }
})

test('selected extensions sharing a bundled name retain their own validated keyword projection', async t => {
  const f = await navigationFixture(t, `exports.default = () => React.createElement(List, null, React.createElement(List.Item, { title: 'Selected', keywords: ['Owned'] }));`, 'google-translate')
  const item = nodes(f.latest().root as Node).find(node => node.type === 'raycast-list-item')!
  assert.equal(item.props.keywords, '["Owned"]')
})

test('malformed or oversized collection keywords fail before publishing an inert view', async t => {
  for (const keywords of ['[1]', 'Array(1)', 'Array(129).fill("word")', '["x".repeat(16384)]']) {
    await assert.rejects(navigationFixture(t, `exports.default = () => React.createElement(List, null, React.createElement(List.Item, { title: 'Bad', keywords: ${keywords} }));`), /Invalid collection keywords/)
  }
})

test('visible List and Grid selection callbacks own bounded IDs, current closures and async failure without native authority', async t => {
  for (const type of ['List', 'Grid']) {
    const f = await navigationFixture(t, `
      const { Grid, Clipboard } = require('@raycast/api');
      exports.default = function Root() {
        const [count, setCount] = React.useState(0), [selected, setSelected] = React.useState('Ready');
        return React.createElement(${type}, { selectedItemId: 'second', onSelectionChange: async id => {
          await new Promise(resolve => setTimeout(resolve, 20));
          if (id === 'copy') await Clipboard.copy('Must Not Copy');
          setSelected(count + ':' + id);
        } }, React.createElement(${type}.Item, { id: 'first', title: selected, actions: React.createElement(ActionPanel, null,
          React.createElement(Action, { title: 'Increment', onAction: () => setCount(value => value + 1) })) }),
          React.createElement(${type}.Item, { id: 'second', title: 'Second' }), React.createElement(${type}.Item, { id: 'copy', title: 'Copy' }));
      };
    `)
    const tree = f.latest().root as Node, collection = nodes(tree).find(node => node.type === (type === 'List' ? 'raycast-list' : 'raycast-grid'))!
    assert.equal(collection.props.selectedItemId, 'second')
    assert.deepEqual(nodes(tree).filter(node => node.type.endsWith('-item')).map(node => node.props.id), ['first', 'second', 'copy'])
    assert.equal(typeof tree.props.selectionEventId, 'string', 'Selection must expose a non-action callback handle')
    let sequence = 0
    const event = (value: string | null) => { const frame = f.latest(); return { sessionId: frame.sessionId, revision: frame.revision, eventId: String((frame.root as Node).props.selectionEventId), requestId: `selection-${++sequence}`, kind: 'selectionChanged', value } as any }
    const old = event('first'), pending = f.manager.send(f.owner, old)
    assert.throws(() => f.manager.send(f.owner, old), /busy/)
    await pending; await f.wait(() => f.title()[0] === '0:first')
    assert.throws(() => f.manager.send(f.owner, old), /stale/)
    assert.throws(() => f.manager.send(f.owner, event('unknown')), /selection.*invalid/i)
    assert.throws(() => f.manager.send({ webContentsId: 18 }, event('first')), /owner/)
    await f.invoke('Increment'); await f.manager.send(f.owner, event('second')); await f.wait(() => f.title()[0] === '1:second')
    await f.manager.send(f.owner, event(null)); await f.wait(() => f.title()[0] === '1:null')
    await assert.rejects(async () => await f.manager.send(f.owner, event('copy')), /current approved action/)
    assert.deepEqual(f.nativeEffects, [])
    await f.manager.close()
  }
})

test('a waiting item action keeps its mounted identity when a selection callback inserts an earlier action', async t => {
  const f = await navigationFixture(t, `
    exports.default = function Root() {
      const [selected, setSelected] = React.useState(false), [retired, setRetired] = React.useState(false), [result, setResult] = React.useState('Ready');
      return React.createElement(List, { onSelectionChange: () => setSelected(true) }, React.createElement(List.Item, { id: 'row', title: result,
        actions: React.createElement(ActionPanel, null, selected ? React.createElement(Action, { key: 'decoy', title: 'Decoy', onAction: () => setResult('Wrong Action') }) : null,
          retired ? React.createElement(Action, { key: 'replacement', title: 'Replacement', onAction: () => setResult('Replacement Action') }) : React.createElement(Action, { key: 'intended', title: 'Intended', onAction: () => setResult('Intended Action') }),
          React.createElement(Action, { key: 'retire', title: 'Retire', onAction: () => setRetired(true) })) }));
    };
  `)
  const first = f.latest(), action = nodes(first.root as Node).find(node => node.props.title === 'Intended')!, eventId = String(action.props.actionEventId)
  await f.manager.send(f.owner, { sessionId: first.sessionId, revision: first.revision, eventId: String((first.root as Node).props.selectionEventId), requestId: 'select-before-action', kind: 'selectionChanged', value: 'row' } as any)
  const current = f.latest(), intended = nodes(current.root as Node).find(node => node.props.title === 'Intended')!
  assert.equal(intended.props.actionEventId, eventId, 'An acknowledged selection cannot rebind the displayed action to its new preceding sibling')
  f.manager.send(f.owner, { sessionId: current.sessionId, revision: current.revision, eventId, kind: 'action' })
  await f.wait(() => f.title()[0] === 'Intended Action')
  await f.wait(() => f.messages.some(message => message.type === 'outcome' && message.eventId === eventId && message.revision === current.revision && message.succeeded))
  await f.invoke('Retire')
  const replacement = f.latest()
  assert.throws(() => f.manager.send(f.owner, { sessionId: replacement.sessionId, revision: replacement.revision, eventId, kind: 'action' }), /action is stale/)
  await f.invoke('Replacement'); await f.wait(() => f.title()[0] === 'Replacement Action')
})

test('acknowledged search settles its async visible callback before a selection uses the updated row closure', async t => {
  const f = await navigationFixture(t, `
    exports.default = function Root() {
      const [query, setQuery] = React.useState(''), [selection, setSelection] = React.useState('Ready');
      return React.createElement(List, { onSearchTextChange: async value => { await new Promise(resolve => setTimeout(resolve, 20)); setQuery(value) }, onSelectionChange: id => setSelection(query + ':' + id) },
        React.createElement(List.Item, { id: 'first', title: selection }));
    };
  `)
  const frame = f.latest()
  await f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: 'search', kind: 'searchChanged', requestId: 'search-before-selection', value: 'Current Query' } as any)
  const current = f.latest()
  assert.equal((current.root as Node).props.searchText, 'Current Query')
  await f.manager.send(f.owner, { sessionId: current.sessionId, revision: current.revision, eventId: String((current.root as Node).props.selectionEventId), kind: 'selectionChanged', requestId: 'selection-after-search', value: 'first' } as any)
  await f.wait(() => f.title()[0] === 'Current Query:first')
})

test('selection callbacks follow only the visible mounted screen and omitted item IDs retain their instance identity', async t => {
  const f = await navigationFixture(t, `
    function Child() { const [selected, setSelected] = React.useState('Ready'); return React.createElement(List, { onSelectionChange: setSelected }, React.createElement(List.Item, { id: 'child', title: 'Child ' + selected })); }
    exports.default = function Root() { const navigation = useNavigation(), [count, setCount] = React.useState(0); return React.createElement(List, { onSelectionChange: () => setCount(value => value + 1) },
      React.createElement(List.Item, { title: 'Root ' + count, actions: React.createElement(ActionPanel, null, React.createElement(Action, { title: 'Push Child', onAction: () => navigation.push(React.createElement(Child)) })) })); };
  `)
  const first = f.latest(), firstItem = nodes(first.root as Node).find(node => node.type === 'raycast-list-item')!, id = String(firstItem.props.id)
  assert.match(id, /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i, 'API 2.0.3 promises an auto-generated UUID when an item has no explicit ID')
  await f.manager.send(f.owner, { sessionId: first.sessionId, revision: first.revision, eventId: String((first.root as Node).props.selectionEventId), requestId: 'root-select', kind: 'selectionChanged', value: id })
  await f.wait(() => f.title()[0] === 'Root 1'); assert.equal(nodes(f.latest().root as Node).find(node => node.type === 'raycast-list-item')!.props.id, id)
  await f.invoke('Push Child'); await f.wait(() => f.title()[0] === 'Child Ready')
  const child = f.latest()
  assert.throws(() => f.manager.send(f.owner, { sessionId: child.sessionId, revision: child.revision, eventId: String((child.root as Node).props.selectionEventId), requestId: 'hidden-root', kind: 'selectionChanged', value: id }), /selection.*invalid/i)
  await f.manager.send(f.owner, { sessionId: child.sessionId, revision: child.revision, eventId: String((child.root as Node).props.selectionEventId), requestId: 'child-select', kind: 'selectionChanged', value: 'child' })
  await f.wait(() => f.title()[0] === 'Child child')
  const back = f.latest(); f.manager.send(f.owner, { sessionId: back.sessionId, revision: back.revision, eventId: String((back.root as Node).props.navigationEventId), kind: 'action' }); await f.wait(() => f.title()[0] === 'Root 1')
})

test('invalid item identities and malformed selection requests never reach an approved callback', async t => {
  for (const id of ['null', '1', '""', '"x".repeat(129)']) await assert.rejects(navigationFixture(t, `exports.default = () => React.createElement(List, null, React.createElement(List.Item, { id: ${id}, title: 'Invalid' }));`), /Invalid collection item ID/)
  await assert.rejects(navigationFixture(t, `exports.default = () => React.createElement(List, null, React.createElement(List.Item, { id: 'duplicate', title: 'First' }), React.createElement(List.Item, { id: 'duplicate', title: 'Second' }));`), /duplicate collection item ID/)
  const f = await navigationFixture(t, `exports.default = () => React.createElement(List, { onSelectionChange: () => { throw Error('Callback must not run') } }, React.createElement(List.Item, { id: 'row', title: 'Ready' }));`), frame = f.latest()
  const event = { sessionId: frame.sessionId, revision: frame.revision, eventId: String((frame.root as Node).props.selectionEventId), requestId: 'invalid-input', kind: 'selectionChanged', value: 'row' }
  for (const changed of [{ value: true }, { value: [] }, { value: {} }, { value: '' }, { value: 'x'.repeat(129) }, { requestId: '' }, { requestId: 'x'.repeat(129) }, { sessionId: '' }, { extra: true }, { eventId: 'unknown' }]) assert.throws(() => f.manager.send(f.owner, { ...event, ...changed } as any))
  assert.deepEqual(f.errors, []); assert.deepEqual(f.nativeEffects, [])
})

test('a forged native request during selection is rejected before the native callback', async t => {
  const f = await navigationFixture(t, `
    process.stdin.on('data', chunk => { for (const line of String(chunk).trim().split('\\n')) {
      const event = JSON.parse(line); if (event.kind === 'selectionChanged') process.stdout.write(JSON.stringify({ type: 'native', extensionId: 'navigation-fixture', sessionId: event.sessionId,
        revision: event.revision, eventId: event.eventId, requestId: 'forged-selection', kind: 'copy', text: 'Must Not Copy' }) + '\\n');
    } });
    exports.default = () => React.createElement(List, { onSelectionChange: () => {} }, React.createElement(List.Item, { id: 'row', title: 'Ready' }));
  `), frame = f.latest()
  await assert.rejects(async () => await f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: String((frame.root as Node).props.selectionEventId), requestId: 'selection-forgery', kind: 'selectionChanged', value: 'row' }))
  assert.match(f.errors[0] ?? '', /Unowned native extension request/); assert.deepEqual(f.nativeEffects, [])
})

test('a forged native request on a Back event is rejected before the native callback', async t => {
  const f = await navigationFixture(t, `
    process.stdin.on('data', chunk => {
      for (const line of String(chunk).trim().split('\\n')) {
        const event = JSON.parse(line);
        if (event.type === 'event' && event.kind === 'action' && event.eventId.startsWith('navigation-')) process.stdout.write(JSON.stringify({
          type: 'native', extensionId: 'navigation-fixture', sessionId: event.sessionId, revision: event.revision,
          eventId: event.eventId, requestId: 'forged-back-copy', kind: 'copy', text: 'Must Not Copy',
        }) + '\\n');
      }
    });
    function Child() { return React.createElement(List, null, React.createElement(List.Item, { title: 'Child' })); }
    exports.default = function Root() { const navigation = useNavigation(); return React.createElement(List, null, React.createElement(List.Item, { title: 'Root', actions: React.createElement(ActionPanel, null, React.createElement(Action, { title: 'Push Child', onAction: () => navigation.push(React.createElement(Child)) })) })); };
  `)
  await f.invoke('Push Child'); await f.wait(() => f.title()[0] === 'Child')
  const child = f.latest(); f.manager.send(f.owner, { sessionId: child.sessionId, revision: child.revision, eventId: String((child.root as Node).props.navigationEventId), kind: 'action' })
  const deadline = performance.now() + 3000
  while (!f.errors.length && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
  assert.match(f.errors[0] ?? '', /Unowned native extension request/)
  assert.deepEqual(f.nativeEffects, [])
})
