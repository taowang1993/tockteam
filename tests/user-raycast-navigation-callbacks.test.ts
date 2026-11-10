import assert from 'node:assert/strict'
import { lstatSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { inertUserRaycastHudPresenter } from './fixtures/user-raycast-hud.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
async function fixture(t: TestContext, source: string, allowFakeCopy = false) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-navigation-callbacks-')), rootIdentity = lstatSync(root), runtime = join(root, 'runtime'), folder = join(root, 'command'), signalPath = join(root, 'release')
  const childObserver = observeSpawnedChildren(t)
  t.diagnostic(`Owned runtime fixture root: ${root} dev=${rootIdentity.dev} ino=${rootIdentity.ino}`)
  const owner = { webContentsId: 17 }, install = new UserRaycastInstall(join(root, 'installed'))
  const messages: UserRaycastMessage[] = [], errors: string[] = [], receipts = new Set<CapturedChildRetirement>(), effects: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    presentHud: inertUserRaycastHudPresenter,
    onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => errors.push(error.message),
    copyText: async (_owner, text) => { effects.push(text); if (!allowFakeCopy) throw Error('Native effects prohibited') }, openWebURL: async () => { effects.push('browser'); throw Error('Native effects prohibited') },
  })
  t.after(async () => {
    await manager.close()
    for (const receipt of receipts) receipt.assertRetired()
    t.diagnostic(`Retired owned runtime children: ${[...receipts].map(receipt => receipt.pid).join(', ')}`)
    const currentRoot = lstatSync(root)
    assert.ok(currentRoot.isDirectory() && currentRoot.dev === rootIdentity.dev && currentRoot.ino === rootIdentity.ino && currentRoot.uid === rootIdentity.uid, 'Only the original runtime fixture root can be removed')
    rmSync(root, { recursive: true, force: false })
    t.diagnostic(`Removed owned runtime fixture root: ${root} dev=${rootIdentity.dev} ino=${rootIdentity.ino}`)
    assert.deepEqual(effects, allowFakeCopy ? ['Owned Return Copy'] : [])
  })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'navigation-callback-fixture', title: 'Offline Return Callbacks', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(folder, 'run.js'), `const React = require('react'); const { List, Form, Action, ActionPanel, PushAction, useNavigation, popToRoot, showHUD, Clipboard } = require('@raycast/api'); global.fetch = () => { throw Error('Network prohibited') };
    const signalPath=${JSON.stringify(signalPath)},waitForRelease=(suffix='')=>new Promise(resolve=>{const timer=setInterval(()=>{if(require('node:fs').existsSync(signalPath+suffix)){clearInterval(timer);resolve()}},5)});\n${source}`)
  const selected = install.prepare(folder, 'run'); install.approve(selected.digest); install.enable()
  const opening = manager.start(owner); if (manager.childPid) receipts.add(childObserver.capture(manager.childPid)); await opening
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const title = () => nodes(latest().root as Node).find(node => node.type === 'raycast-list-item')?.props.title
  const wait = async (check: () => boolean, expectedError?: RegExp) => { const end = performance.now() + 3000; while (!check() && (!errors.length || expectedError) && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5)); if (!expectedError) assert.deepEqual(errors, []); else for (const error of errors) assert.match(error, expectedError); assert.ok(check(), `Expected navigation callback state; actual ${JSON.stringify(messages)}`) }
  const begin = (label: string) => {
    const frame = latest(), eventId = label === 'Back' ? String((frame.root as Node).props.navigationEventId) : String(nodes(frame.root as Node).find(node => node.type === 'raycast-action' && node.props.title === label)?.props.actionEventId)
    assert.notEqual(eventId, 'undefined'); manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' }); return { frame, eventId }
  }
  const outcome = async ({ frame, eventId }: ReturnType<typeof begin>, succeeded = true) => { await wait(() => messages.some(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision)); const result = messages.findLast(message => message.type === 'outcome' && message.eventId === eventId && message.revision === frame.revision)!; assert.equal(result.succeeded, succeeded, result.message); return result }
  const invoke = async (label: string, succeeded = true) => outcome(begin(label), succeeded)
  return { manager, owner, latest, title, wait, begin, outcome, invoke, messages, errors, effects, release: (suffix = '') => writeFileSync(signalPath + suffix, 'release') }
}

test('current, legacy and hook pushes own a zero-argument return callback and await it before Back completes', async t => {
  for (const variant of ['Action.Push', 'PushAction', 'Hook']) {
    const push = variant === 'Hook' ? "React.createElement(Action,{title:'Push',onAction:()=>navigation.push(React.createElement(Target),onPop)})" : `React.createElement(${variant},{title:'Push',target:React.createElement(Target),onPop})`
    const f = await fixture(t, `
      let mounts=0;
      function Target(){return React.createElement(List,null,React.createElement(List.Item,{title:'Target'}))}
      exports.default=function Root(){const navigation=useNavigation(),[mount]=React.useState(()=>++mounts),[calls,setCalls]=React.useState(0);
        const onPop=async function(...args){if(args.length!==0)throw Error('Return callback arguments changed');await showHUD('Return Callback Started');await waitForRelease();setCalls(value=>value+1)};
        return React.createElement(List,null,React.createElement(List.Item,{title:'Root '+calls+' / Mount '+mount,actions:React.createElement(ActionPanel,null,${push},React.createElement(Action,{title:'Probe',onAction:()=>{throw Error('Busy probe must not execute')}}))}));};
    `)
    assert.equal(f.title(), 'Root 0 / Mount 1'); assert.equal(JSON.stringify(f.latest().root).includes('onPop'), false)
    await f.invoke('Push'); await f.wait(() => f.title() === 'Target')
    const returning = f.begin('Back')
    try {
      await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Return Callback Started'))
      await f.wait(() => f.title() === 'Root 0 / Mount 1')
      assert.equal(f.messages.some(message => message.type === 'outcome' && message.eventId === returning.eventId && message.revision === returning.frame.revision), false, 'Back completed before its return callback')
      const current = f.latest(), eventId = String(nodes(current.root as Node).find(node => node.props.title === 'Probe')!.props.actionEventId)
      assert.throws(() => f.manager.send(f.owner, { sessionId: current.sessionId, revision: current.revision, eventId, kind: 'action' }), /busy|stale/)
    } finally { f.release() }
    await f.outcome(returning); assert.equal(f.title(), 'Root 1 / Mount 1')
    assert.throws(() => f.manager.send(f.owner, { sessionId: returning.frame.sessionId, revision: returning.frame.revision, eventId: returning.eventId, kind: 'action' }), /busy|stale/)
    await f.manager.close()
  }
})

test('a return callback can push a fresh replacement without inheriting the retired view search', async t => {
  const f = await fixture(t, `
    function Replacement(){const navigation=useNavigation(),[query,setQuery]=React.useState('');return React.createElement(List,{onSearchTextChange:setQuery},React.createElement(List.Item,{title:'Replacement '+query,actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Return',onAction:navigation.pop}))}))}
    function Target(){const[query,setQuery]=React.useState('');return React.createElement(List,{onSearchTextChange:setQuery},React.createElement(List.Item,{title:'Target '+query}))}
    exports.default=function Root(){const navigation=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,
      React.createElement(Action,{title:'Push',onAction:()=>navigation.push(React.createElement(Target),()=>navigation.push(React.createElement(Replacement)))}))}));};
  `)
  await f.invoke('Push'); await f.wait(() => f.title() === 'Target ')
  const frame = f.latest(); f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: 'search', kind: 'searchChanged', value: 'Retired Query' })
  await f.wait(() => (f.latest().root as Node).props.searchText === 'Retired Query' && f.title() === 'Target Retired Query')
  await f.invoke('Back'); await f.wait(() => f.title() === 'Replacement ')
  assert.equal((f.latest().root as Node).props.navigationDepth, 1)
  assert.equal((f.latest().root as Node).props.searchText, '', 'Replacement inherited a removed screen query')
  await f.invoke('Return'); await f.wait(() => f.title() === 'Root')
})

test('recursive pop retires its own callback once without removing the next mounted screen', async t => {
  const f = await fixture(t, `
    function Inner(){return React.createElement(List,null,React.createElement(List.Item,{title:'Inner'}))}
    function Outer({record}){const navigation=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Outer',actions:React.createElement(ActionPanel,null,
      React.createElement(Action,{title:'Push Inner',onAction:()=>navigation.push(React.createElement(Inner),()=>{record('Inner');navigation.pop()})}))}))}
    exports.default=function Root(){const navigation=useNavigation(),[log,setLog]=React.useState([]);const record=name=>setLog(old=>[...old,name]);return React.createElement(List,null,
      React.createElement(List.Item,{title:'Root '+log.join(','),actions:React.createElement(ActionPanel,null,React.createElement(Action.Push,{title:'Push',target:React.createElement(Outer,{record}),onPop:()=>record('Outer')}))}));};
  `)
  await f.invoke('Push'); await f.wait(() => f.title() === 'Outer'); await f.invoke('Push Inner'); await f.wait(() => f.title() === 'Inner')
  await f.invoke('Back'); await f.wait(() => f.title() === 'Outer'); assert.equal((f.latest().root as Node).props.navigationDepth, 1)
  await f.invoke('Back'); assert.equal(f.title(), 'Root Inner,Outer'); assert.equal((f.latest().root as Node).props.navigationDepth, 0)
})

test('popToRoot starts callbacks top-down, awaits failure, retains the completed root and does not replay them', async t => {
  const f = await fixture(t, `
    function Inner(){return React.createElement(List,null,React.createElement(List.Item,{title:'Inner',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Root',onAction:()=>popToRoot({clearSearchBar:false})}))}))}
    function Outer({record}){const navigation=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Outer',actions:React.createElement(ActionPanel,null,
      React.createElement(PushAction,{title:'Push Inner',target:React.createElement(Inner),onPop:async()=>{record('Inner');await showHUD('Return Callback Started');await waitForRelease();throw Error('Return Callback Failed')}}))}))}
    exports.default=function Root(){const[log,setLog]=React.useState([]);const record=name=>setLog(old=>[...old,name]);return React.createElement(List,null,React.createElement(List.Item,{title:'Root '+log.join(','),actions:React.createElement(ActionPanel,null,
      React.createElement(Action.Push,{title:'Push',target:React.createElement(Outer,{record}),onPop:()=>record('Outer')}))}));};
  `)
  await f.invoke('Push'); await f.invoke('Push Inner'); await f.wait(() => f.title() === 'Inner')
  const returning = f.begin('Root')
  try { await f.wait(() => f.title() === 'Root Inner,Outer'); assert.equal(f.messages.some(message => message.type === 'outcome' && message.eventId === returning.eventId && message.revision === returning.frame.revision), false) } finally { f.release() }
  const result = await f.outcome(returning, false); assert.match(result.message ?? '', /Return Callback Failed/)
  assert.equal(f.title(), 'Root Inner,Outer'); assert.equal((f.latest().root as Node).props.navigationDepth, 0)
  assert.throws(() => f.manager.send(f.owner, { sessionId: returning.frame.sessionId, revision: returning.frame.revision, eventId: returning.eventId, kind: 'action' }), /stale|busy/)
})

test('field-triggered returns await their callback before acknowledging or reporting its failure', async t => {
  for (const [callerFails, returnFails] of [[false, false], [false, true], [true, false], [true, true]]) {
    const f = await fixture(t, `
      function Target(){const navigation=useNavigation();return React.createElement(Form,null,React.createElement(Form.TextField,{id:'value',title:'Value',onChange:()=>{navigation.pop();${callerFails ? "throw Error('Field Handler Failed')" : ''}}}))}
      exports.default=function Root(){const[report,setReport]=React.useState('Not Returned');return React.createElement(List,null,React.createElement(List.Item,{title:report,actions:React.createElement(ActionPanel,null,
        React.createElement(Action.Push,{title:'Push',target:React.createElement(Target),onPop:async()=>{await showHUD('Return Callback Started');await waitForRelease();setReport('Returned');${returnFails ? "throw Error('Field Return Failed')" : ''}}}))}));};
    `)
    await f.invoke('Push'); const frame = f.latest(), field = nodes(frame.root as Node).find(node => node.type === 'raycast-text-field')!
    let settled = false
    const completion = Promise.resolve(f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: String(field.props.fieldEventId), requestId: 'return-field-1', kind: 'fieldChanged', value: 'Return' })).then(() => { settled = true; return { succeeded: true } }, error => { settled = true; return { succeeded: false, error } })
    try { await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Return Callback Started')); await f.wait(() => f.title() === 'Not Returned'); assert.equal(settled, false, 'Field acknowledgement released its callback ownership early') } finally { f.release() }
    const result = await completion; assert.equal(result.succeeded, !callerFails && !returnFails); if ('error' in result) assert.match(String(result.error), callerFails ? /Field Handler Failed/ : /Field Return Failed/)
    assert.equal(f.title(), 'Returned'); await f.manager.close()
  }
})

test('closing during a return callback stops pending work and rejects its retired navigation handle', async t => {
  const f = await fixture(t, `
    function Target(){return React.createElement(List,null,React.createElement(List.Item,{title:'Target'}))}
    exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,
      React.createElement(Action.Push,{title:'Push',target:React.createElement(Target),onPop:async()=>{await showHUD('Return Callback Started');await waitForRelease();await Clipboard.copy('Must Not Copy')}}))}));
  `)
  await f.invoke('Push'); const returning = f.begin('Back')
  await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Return Callback Started')); await f.wait(() => f.title() === 'Root')
  await f.manager.close()
  assert.throws(() => f.manager.send(f.owner, { sessionId: returning.frame.sessionId, revision: returning.frame.revision, eventId: returning.eventId, kind: 'action' }), /stale|not open/)
})

test('malformed callbacks and the per-event 256-callback boundary fail explicitly without leaking screens', async t => {
  const f = await fixture(t, `
    function Target(){return React.createElement(List,null,React.createElement(List.Item,{title:'Target'}))}
    exports.default=function Root(){const navigation=useNavigation(),[calls,setCalls]=React.useState(0);return React.createElement(List,null,React.createElement(List.Item,{title:'Calls '+calls,actions:React.createElement(ActionPanel,null,
      React.createElement(Action,{title:'Bad',onAction:()=>navigation.push(React.createElement(Target),{})}),
      React.createElement(Action,{title:'Limit',onAction:()=>{for(let i=0;i<257;i++){navigation.push(React.createElement(Target),()=>setCalls(value=>value+1));navigation.pop()}}}))}));};
  `)
  const invalid = await f.invoke('Bad', false); assert.match(invalid.message ?? '', /Invalid navigation return callback/); assert.equal(f.title(), 'Calls 0'); assert.equal((f.latest().root as Node).props.navigationDepth, 0)
  const limited = await f.invoke('Limit', false); assert.match(limited.message ?? '', /Navigation return callback limit exceeded/)
  assert.equal(f.title(), 'Calls 256'); assert.equal((f.latest().root as Node).props.navigationDepth, 0)
})

test('an awaited return callback keeps the original action native identity and never replays an acknowledged copy after failure', async t => {
  const f = await fixture(t, `
    function Target(){const navigation=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Target',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Return',onAction:navigation.pop}))}))}
    exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,
      React.createElement(Action.Push,{title:'Push',target:React.createElement(Target),onPop:async()=>{await showHUD('Return Callback Started');await waitForRelease();await Clipboard.copy('Owned Return Copy');throw Error('After Copy Failed')}}))}));
  `, true)
  await f.invoke('Push'); const returning = f.begin('Return')
  try { await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Return Callback Started')); assert.deepEqual(f.effects, []) } finally { f.release() }
  const result = await f.outcome(returning, false); assert.match(result.message ?? '', /After Copy Failed/)
  assert.deepEqual(f.effects, ['Owned Return Copy']); assert.equal(f.title(), 'Root')
  assert.throws(() => f.manager.send(f.owner, { sessionId: returning.frame.sessionId, revision: returning.frame.revision, eventId: returning.eventId, kind: 'action' }), /stale|busy/)
})

test('asynchronous return callbacks queued during settlement are also drained before the action outcome', async t => {
  const f = await fixture(t, `
    function Target(){const navigation=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Target',actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Return',onAction:navigation.pop}))}))}
    exports.default=function Root(){const navigation=useNavigation(),[report,setReport]=React.useState('Root');return React.createElement(List,null,React.createElement(List.Item,{title:report,actions:React.createElement(ActionPanel,null,
      React.createElement(Action.Push,{title:'Push',target:React.createElement(Target),onPop:async()=>{await showHUD('Return Callback Started');await waitForRelease();navigation.push(React.createElement(Target),async()=>{await showHUD('Nested Return Started');await waitForRelease('.nested');setReport('Nested Returned')});navigation.pop()}}))}));};
  `)
  await f.invoke('Push'); const returning = f.begin('Return')
  try {
    await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Return Callback Started')); f.release()
    await f.wait(() => f.messages.some(message => message.type === 'toast' && message.title === 'Nested Return Started'))
    assert.equal(f.messages.some(message => message.type === 'outcome' && message.eventId === returning.eventId && message.revision === returning.frame.revision), false, 'Action completed while a nested return callback was pending')
  } finally { f.release(); f.release('.nested') }
  await f.outcome(returning); assert.equal(f.title(), 'Nested Returned')
})

test('a return callback invoked after its action ends reports its failure instead of becoming an unhandled rejection', async t => {
  const f = await fixture(t, `
    function Target(){return React.createElement(List,null,React.createElement(List.Item,{title:'Target'}))}
    exports.default=function Root(){const navigation=useNavigation();return React.createElement(List,null,React.createElement(List.Item,{title:'Root',actions:React.createElement(ActionPanel,null,
      React.createElement(Action,{title:'Schedule',onAction:()=>{setTimeout(async()=>{await waitForRelease();navigation.push(React.createElement(Target),async()=>{throw Error('Unowned Return Failed')});navigation.pop()},0)}}))}));};
  `)
  await f.invoke('Schedule'); assert.deepEqual(f.errors, []); f.release()
  await f.wait(() => f.errors.length > 0, /Unowned Return Failed/); assert.deepEqual(f.effects, [])
  await f.manager.close()
})
