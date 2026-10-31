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
async function fixture(t: TestContext, source: string) {
  const processes = observeSpawnedChildren(t), retirements = new Map<number, CapturedChildRetirement>()
  const root = mkdtempSync(join(tmpdir(), 'tockteam-push-action-')), runtime = join(root, 'runtime'), folder = join(root, 'command')
  const owner = { webContentsId: 17 }, install = new UserRaycastInstall(join(root, 'installed'))
  const messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>(), effects: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage: (_owner, message) => { rememberChild(); messages.push(message) }, onError: (_owner, error) => errors.push(error.message),
    copyText: async () => { effects.push('copy'); throw Error('Native effects prohibited') }, openWebURL: async () => { effects.push('browser'); throw Error('Native effects prohibited') },
  })
  const rememberChild = () => { const pid = manager.childPid; if (pid) { groups.add(pid); if (!retirements.has(pid)) retirements.set(pid, processes.capture(pid)) } }
  t.after(async () => { await manager.close(); for (const pid of groups) { const child = retirements.get(pid); assert.ok(child); child.assertRetired({ group: true }) } assert.deepEqual(effects, []); t.diagnostic(`Stopped owned process groups: ${[...groups].join(', ')}`); rmSync(root, { recursive: true, force: true }) })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'push-fixture', title: 'Offline Push', commands: [{ name: 'push', mode: 'view' }] }))
  writeFileSync(join(folder, 'push.js'), `const React = require('react'); const { List, Action, ActionPanel, PushAction, useNavigation, popToRoot } = require('@raycast/api'); global.fetch = () => { throw Error('Network prohibited') };\n${source}`)
  const selected = install.prepare(folder, 'push'); install.approve(selected.digest); install.enable()
  const opening = manager.start(owner); rememberChild(); await opening
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const title = () => nodes(latest().root as Node).find(node => node.type === 'raycast-list-item')!.props.title
  const wait = async (check: () => boolean) => {
    const end = performance.now() + 3000
    while (!check() && !errors.length && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5))
    assert.deepEqual(errors, []); assert.ok(check(), `Expected Push state; actual ${JSON.stringify(latest())}`)
  }
  const invoke = async (label: string, succeeded = true) => {
    const frame = latest(), action = nodes(frame.root as Node).find(node => node.type === 'raycast-action' && node.props.title === label)
    const eventId = label === 'Back' ? String((frame.root as Node).props.navigationEventId) : String(action?.props.actionEventId)
    assert.notEqual(eventId, 'undefined'); manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' })
    await wait(() => messages.some(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision))
    const outcome = messages.findLast(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision)!
    assert.equal(outcome.succeeded, succeeded, outcome.message); return { frame, eventId, outcome }
  }
  return { manager, owner, latest, title, wait, invoke, messages }
}

test('current and legacy Push actions call and await a zero-argument callback after pushing, not during render', async t => {
  for (const component of ['Action.Push', 'PushAction']) {
    const f = await fixture(t, `
      exports.default = function Root() {
        const navigation = useNavigation(), [report, setReport] = React.useState('Not Called');
        return React.createElement(List, null, React.createElement(List.Item, { title: report, actions: React.createElement(ActionPanel, null,
          React.createElement(${component}, { title: 'Push', target: React.createElement(List, null, React.createElement(List.Item, { title: 'Target' })),
            onPush: async function(...args) { navigation.pop(); await new Promise(resolve => setTimeout(resolve, 20)); setReport('Called with ' + args.length + ' Arguments'); } })) }));
      };
    `)
    assert.equal(f.title(), 'Not Called'); assert.equal(JSON.stringify(f.latest().root).includes('onPush'), false)
    await f.invoke('Push'); await f.wait(() => f.title() === 'Called with 0 Arguments')
    assert.equal((f.latest().root as Node).props.navigationDepth, 0, 'Popping inside onPush must pop the already-pushed target')
    await f.manager.close()
  }
})

test('a rejected Push callback reports failure but retains the completed target and never replays the push', async t => {
  for (const component of ['Action.Push', 'PushAction']) {
    const f = await fixture(t, `
      let mounts = 0;
      function Target() { const [mount] = React.useState(() => ++mounts); return React.createElement(List, null, React.createElement(List.Item, { title: 'Target ' + mount })); }
      exports.default = function Root() {
        const [calls, setCalls] = React.useState(0);
        return React.createElement(List, null, React.createElement(List.Item, { title: 'Calls ' + calls, actions: React.createElement(ActionPanel, null,
          React.createElement(${component}, { title: 'Push', target: React.createElement(Target), onPush: async () => { setCalls(value => value + 1); await new Promise(resolve => setTimeout(resolve, 10)); throw Error('Push callback failed'); } })) }));
      };
    `)
    const { frame, eventId, outcome } = await f.invoke('Push', false)
    assert.match(outcome.message ?? '', /Push callback failed/); await f.wait(() => f.title() === 'Target 1')
    assert.equal((f.latest().root as Node).props.navigationDepth, 1)
    assert.throws(() => f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }), /stale|busy/)
    await f.invoke('Back'); await f.wait(() => f.title() === 'Calls 1')
    await f.invoke('Push', false); await f.wait(() => f.title() === 'Target 2')
    assert.equal((f.latest().root as Node).props.navigationDepth, 1)
    await f.invoke('Back'); await f.wait(() => f.title() === 'Calls 2'); await f.manager.close()
  }
})

test('a failed Push at the 32-screen boundary does not invoke its success callback', async t => {
  const f = await fixture(t, `
    let onSuccess;
    function Target() { return React.createElement(List, null, React.createElement(List.Item, { title: 'Limit', actions: React.createElement(ActionPanel, null,
      React.createElement(Action.Push, { title: 'Overflow', target: React.createElement(Target), onPush: () => onSuccess() }),
      React.createElement(Action, { title: 'Root', onAction: () => popToRoot({ clearSearchBar: false }) })) })); }
    exports.default = function Root() { const navigation = useNavigation(), [calls, setCalls] = React.useState(0); onSuccess = () => setCalls(value => value + 1);
      return React.createElement(List, null, React.createElement(List.Item, { title: 'Root / Calls ' + calls, actions: React.createElement(ActionPanel, null,
        React.createElement(Action, { title: 'Fill Stack', onAction: () => { for (let i = 0; i < 32; i++) navigation.push(React.createElement(Target)); } })) })); };
  `)
  await f.invoke('Fill Stack'); await f.wait(() => f.title() === 'Limit'); assert.equal((f.latest().root as Node).props.navigationDepth, 32)
  const { outcome } = await f.invoke('Overflow', false); assert.match(outcome.message ?? '', /stack limit exceeded/)
  assert.equal(f.title(), 'Limit'); assert.equal((f.latest().root as Node).props.navigationDepth, 32)
  await f.invoke('Root'); await f.wait(() => f.title() === 'Root / Calls 0')
})

test('closing the owner during an awaited Push callback stops its pending work and rejects retired handles', async t => {
  const f = await fixture(t, `
    const { showHUD, Clipboard } = require('@raycast/api');
    exports.default = () => React.createElement(List, null, React.createElement(List.Item, { title: 'Root', actions: React.createElement(ActionPanel, null,
      React.createElement(Action.Push, { title: 'Push', target: React.createElement(List, null, React.createElement(List.Item, { title: 'Target' })), onPush: async () => {
        await showHUD('Push Callback Pending'); await new Promise(resolve => setTimeout(resolve, 30000)); await Clipboard.copy('Must Not Copy');
      } })) }));
  `)
  const frame = f.latest(), eventId = String(nodes(frame.root as Node).find(node => node.props.title === 'Push')!.props.actionEventId)
  f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' })
  await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Push Callback Pending'))
  await f.wait(() => f.title() === 'Target'); await f.manager.close()
  assert.throws(() => f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }), /not open|stale/)
})
