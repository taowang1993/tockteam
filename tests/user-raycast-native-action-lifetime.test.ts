import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { inertUserRaycastHudPresenter } from './fixtures/user-raycast-hud.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
async function fixture(t: TestContext, source: string, holdCopy = false) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-native-action-lifetime-')), runtime = join(root, 'runtime'), folder = join(root, 'command'), signalPath = join(root, 'release')
  const owner = { webContentsId: 23 }, install = new UserRaycastInstall(join(root, 'installed'))
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const messages: UserRaycastMessage[] = [], errors: string[] = [], copies: string[] = [], browsers: string[] = []
  let acknowledgeCopy = () => {}
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    presentHud: inertUserRaycastHudPresenter,
    onMessage: (_owner, message) => { messages.push(message) }, onError: (_owner, error) => errors.push(error.message),
    onSession: () => { if (manager.childPid) retirements.add(children.capture(manager.childPid)) },
    copyText: async (_owner, text) => { copies.push(text); if (holdCopy) await new Promise<void>(resolve => { acknowledgeCopy = resolve }) }, openWebURL: async (_owner, url) => { browsers.push(url) },
  })
  t.after(async () => {
    acknowledgeCopy()
    await manager.close()
    for (const receipt of retirements) {
      receipt.assertRetired()
      t.diagnostic(`Retired owned effect fixture child: ${receipt.pid}`)
    }
    assert.deepEqual(browsers, [])
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed owned effect fixture root: ${basename(root)}`)
  })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'native-action-lifetime', title: 'Offline Native Ownership', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(folder, 'run.js'), `const React=require('react');const {List,Form,Action,ActionPanel,useNavigation,showHUD,Clipboard,open}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};
    const signalPath=${JSON.stringify(signalPath)},waitForRelease=()=>new Promise(resolve=>{const timer=setInterval(()=>{if(require('node:fs').existsSync(signalPath)){clearInterval(timer);resolve()}},5)});\n${source}`)
  const selected = install.prepare(folder, 'run'); install.approve(selected.digest); install.enable()
  await manager.start(owner)
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const title = () => nodes(latest().root as Node).find(node => node.type === 'raycast-list-item')?.props.title
  const wait = async (check: () => boolean, expectedError?: RegExp) => { const end = performance.now() + 3000; while (!check() && (!errors.length || expectedError) && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5)); if (!expectedError) assert.deepEqual(errors, []); else for (const error of errors) assert.match(error, expectedError); assert.ok(check(), `Expected native action state; actual ${JSON.stringify(messages)}`) }
  const begin = (label: string) => { const frame = latest(), eventId = label === 'Back' ? String((frame.root as Node).props.navigationEventId) : String(nodes(frame.root as Node).find(node => node.type === 'raycast-action' && node.props.title === label)?.props.actionEventId); assert.notEqual(eventId, 'undefined'); manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }); return { frame, eventId } }
  const outcome = async ({ frame, eventId }: ReturnType<typeof begin>, succeeded = true) => { await wait(() => messages.some(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision)); const result = messages.findLast(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision)!; assert.equal(result.succeeded, succeeded, result.message); return result }
  const invoke = async (label: string, succeeded = true) => outcome(begin(label), succeeded)
  return { manager, owner, messages, errors, latest, title, wait, begin, outcome, invoke, copies, release: () => writeFileSync(signalPath, 'release'), acknowledgeCopy: () => acknowledgeCopy() }
}

test('an accepted action retains its one native slot across its own push, pop and removed-button updates', async t => {
  const variants = [
    `function Target(){return React.createElement(List,null,React.createElement(List.Item,{title:'Target'}))}exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.Push,{title:'Run',target:React.createElement(Target),onPush:async()=>{await showHUD('Waiting');await waitForRelease();await Clipboard.copy('Owned Copy')}}))}));`,
    `function Target(){const navigation=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Target',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Run',onAction:navigation.pop}))}))}exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.Push,{title:'Push',target:React.createElement(Target),onPop:async()=>{await showHUD('Waiting');await waitForRelease();await Clipboard.copy('Owned Copy')}}))}));`,
    `exports.default=function Root(){const[hidden,setHidden]=React.useState(false);return React.createElement(List,null,React.createElement(List.Item,{title:hidden?'Updated':'Root',actions:hidden?undefined:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Run',onAction:async()=>{setHidden(true);await showHUD('Waiting');await waitForRelease();await Clipboard.copy('Owned Copy')}}))}));};`,
  ]
  for (const [index, source] of variants.entries()) {
    const f = await fixture(t, source)
    if (index === 1) await f.invoke('Push')
    const running = f.begin('Run')
    try {
      await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Waiting'))
      await f.wait(() => !nodes(f.latest().root as Node).some(node => node.props.actionEventId === running.eventId))
      assert.deepEqual(f.copies, [])
      const frame = f.latest(); assert.throws(() => f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: running.eventId, kind: 'action' }), /stale|busy/)
    } finally { f.release() }
    await f.outcome(running); assert.deepEqual(f.copies, ['Owned Copy'])
    assert.throws(() => f.manager.send(f.owner, { sessionId: running.frame.sessionId, revision: running.frame.revision, eventId: running.eventId, kind: 'action' }), /stale|busy/)
    await f.manager.close()
  }
})

test('navigation Back remains unable to approve a native effect', async t => {
  const f = await fixture(t, `function Target(){return React.createElement(List,null,React.createElement(List.Item,{title:'Target'}))}exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.Push,{title:'Push',target:React.createElement(Target),onPop:()=>Clipboard.copy('Forbidden Back')}))}));`)
  await f.invoke('Push'); const returning = f.begin('Back')
  await f.wait(() => f.errors.length > 0, /Unowned native extension request/); assert.deepEqual(f.copies, [])
  await f.manager.close(); assert.throws(() => f.manager.send(f.owner, { sessionId: returning.frame.sessionId, revision: returning.frame.revision, eventId: returning.eventId, kind: 'action' }), /stale/)
})

test('a second effect remains rejected even after the first action handle disappears', async t => {
  const f = await fixture(t, `exports.default=function Root(){const[hidden,setHidden]=React.useState(false);return React.createElement(List,null,React.createElement(List.Item,{title:hidden?'Updated':'Root',actions:hidden?undefined:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Run',onAction:async()=>{setHidden(true);await showHUD('Waiting');await waitForRelease();await Clipboard.copy('First Only');await open('https://example.com/must-not-open')}}))}));};`)
  f.begin('Run'); try { await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Waiting')) } finally { f.release() }
  await f.wait(() => f.errors.length > 0, /Unowned native extension request/); assert.deepEqual(f.copies, ['First Only'])
})

test('closing an owner during a delayed native acknowledgement never completes or restores the retired action', async t => {
  const f = await fixture(t, `exports.default=function Root(){const[hidden,setHidden]=React.useState(false);return React.createElement(List,null,React.createElement(List.Item,{title:hidden?'Updated':'Root',actions:hidden?undefined:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Run',onAction:async()=>{setHidden(true);await showHUD('Waiting');await waitForRelease();await Clipboard.copy('Owned Copy');await showHUD('Must Not Complete')}}))}));};`, true)
  const running = f.begin('Run'); try { await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Waiting')) } finally { f.release() }
  await f.wait(() => f.copies.length === 1); await f.manager.closeOwner(f.owner); f.acknowledgeCopy(); await Promise.resolve()
  assert.deepEqual(f.copies, ['Owned Copy']); assert.equal(f.messages.some(message => message.type === 'toast' && message.title === 'Must Not Complete' || message.type === 'outcome' && message.eventId === running.eventId && message.revision === running.frame.revision), false)
  assert.throws(() => f.manager.send(f.owner, { sessionId: running.frame.sessionId, revision: running.frame.revision, eventId: running.eventId, kind: 'action' }), /stale/)
})

test('field-triggered returns still cannot acquire the action native slot', async t => {
  const f = await fixture(t, `function Target(){const navigation=useNavigation();return React.createElement(Form,null,React.createElement(Form.TextField,{id:'value',title:'Value',onChange:()=>navigation.pop()}))}exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,React.createElement(Action.Push,{title:'Push',target:React.createElement(Target),onPop:()=>Clipboard.copy('Forbidden Field')}))}));`)
  await f.invoke('Push'); const frame = f.latest(), field = nodes(frame.root as Node).find(node => node.type === 'raycast-text-field')!
  await assert.rejects(Promise.resolve(f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: String(field.props.fieldEventId), requestId: 'native-field-1', kind: 'fieldChanged', value: 'Return' })), /Copy requires a current approved action/)
  assert.deepEqual(f.copies, []); assert.equal(f.title(), 'Root')
})
