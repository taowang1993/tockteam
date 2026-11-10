import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
async function fixture(t: TestContext, source: string, mode: 'view' | 'no-view' = 'view') {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-native-context-')), runtime = join(root, 'runtime'), folder = join(root, 'command')
  const owner = { webContentsId: 17 }, install = new UserRaycastInstall(join(root, 'installed'))
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const messages: UserRaycastMessage[] = [], errors: string[] = [], effects: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage: (_owner, message) => { messages.push(message) }, onError: (_owner, error) => errors.push(error.message),
    onSession: () => { if (manager.childPid) retirements.add(children.capture(manager.childPid)) },
    // Acknowledged inert receipts only: never read or mutate the actual clipboard or browser.
    copyText: async (_owner, text) => { effects.push(text); await new Promise(resolve => setTimeout(resolve, 10)) }, openWebURL: async () => { throw Error('Browser prohibited') },
  })
  t.after(async () => {
    await manager.close()
    for (const receipt of retirements) {
      receipt.assertRetired()
      t.diagnostic(`Retired owned effect fixture child: ${receipt.pid}`)
    }
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed owned effect fixture root: ${basename(root)}`)
  })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'native-context-fixture', title: 'Offline Native Context', commands: [{ name: 'run', mode }] }))
  writeFileSync(join(folder, 'run.js'), `const React = require('react'); const { List, Action, ActionPanel, Clipboard } = require('@raycast/api'); global.fetch = () => { throw Error('Network prohibited') };\n${source}`)
  const selected = install.prepare(folder, 'run'); install.approve(selected.digest); install.enable()
  await manager.start(owner)
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const title = () => nodes(latest().root as Node).find(node => node.type === 'raycast-list-item')!.props.title
  const wait = async (check: () => boolean) => {
    const end = performance.now() + 3000
    while (!check() && !errors.length && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5))
    assert.deepEqual(errors, []); assert.ok(check(), `Expected owned native state; actual ${JSON.stringify(messages)}`)
  }
  const invoke = async (label: string) => {
    const frame = latest(), eventId = String(nodes(frame.root as Node).find(node => node.type === 'raycast-action' && node.props.title === label)!.props.actionEventId)
    manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' })
    await wait(() => messages.some(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision))
    const outcome = messages.findLast(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision)!
    assert.equal(outcome.succeeded, true, outcome.message)
  }
  return { manager, latest, title, wait, invoke, messages, effects }
}

test('detached work from a completed action cannot borrow a later action for native effects', async t => {
  const f = await fixture(t, `
    let release, done;
    exports.default = function Root() {
      const [report, setReport] = React.useState('Ready');
      return React.createElement(List, null, React.createElement(List.Item, { title: report, actions: React.createElement(ActionPanel, null,
        React.createElement(Action, { title: 'Schedule', onAction: () => {
          done = new Promise(resolve => { new Promise(wake => { release = wake }).then(async () => {
            try { await Clipboard.copy('Detached Previous Action'); setReport('Incorrectly Accepted'); } catch { setReport('Blocked'); } finally { resolve(); }
          }); });
        } }), React.createElement(Action, { title: 'Wait', onAction: async () => { release(); await done; } })) }));
    };
  `)
  await f.invoke('Schedule'); await f.invoke('Wait')
  assert.deepEqual(f.effects, [], 'Detached previous-action work reached the fake Host under a later action')
  await f.wait(() => f.title() === 'Blocked')
})

test('ambient mounted-view work cannot borrow an active action for native effects', async t => {
  const f = await fixture(t, `
    let release, done;
    exports.default = function Root() {
      const [report, setReport] = React.useState('Ready');
      React.useEffect(() => { done = new Promise(resolve => { new Promise(wake => { release = wake }).then(async () => {
        try { await Clipboard.copy('Ambient Mount Work'); setReport('Incorrectly Accepted'); } catch { setReport('Blocked'); } finally { resolve(); }
      }); }); }, []);
      return React.createElement(List, null, React.createElement(List.Item, { title: report, actions: React.createElement(ActionPanel, null,
        React.createElement(Action, { title: 'Wait', onAction: async () => { release(); await done; } })) }));
    };
  `)
  await f.invoke('Wait'); assert.deepEqual(f.effects, [], 'Ambient work reached the fake Host under an unrelated action')
  await f.wait(() => f.title() === 'Blocked')
})

test('an awaited current view action retains its native acknowledgement and completion', async t => {
  const f = await fixture(t, `
    exports.default = function Root() { const [report, setReport] = React.useState('Not Copied'); return React.createElement(List, null,
      React.createElement(List.Item, { title: report, actions: React.createElement(ActionPanel, null, React.createElement(Action, { title: 'Copy', onAction: async () => {
        await new Promise(resolve => setImmediate(resolve)); await Clipboard.copy('Owned View Action'); setReport('Copied');
      } })) })); };
  `)
  await f.invoke('Copy'); await f.wait(() => f.title() === 'Copied'); assert.deepEqual(f.effects, ['Owned View Action'])
})

test('an awaited no-view command retains its separately approved native acknowledgement', async t => {
  const f = await fixture(t, `exports.default = async () => { await new Promise(resolve => setImmediate(resolve)); await Clipboard.copy('Owned No-View Command'); };`, 'no-view')
  await f.wait(() => f.messages.some(message => message.type === 'outcome' && message.eventId === 'run'))
  assert.equal(f.messages.findLast(message => message.type === 'outcome')!.succeeded, true)
  assert.deepEqual(f.effects, ['Owned No-View Command'])
})
