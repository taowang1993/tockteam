import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { test, type TestContext } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
const fallbackText = '  搜索 🌱  '

async function prefillFixture(t: TestContext, collection: 'List' | 'Grid') {
  const proofRoot = mkdtempSync(join(tmpdir(), 'tockteam-fallback-prefill-')), marker = join(proofRoot, 'callbacks.jsonl')
  t.after(() => rmSync(proofRoot, { recursive: true, force: true }))
  const code = `const fs=require('node:fs'),marker=${JSON.stringify(marker)};exports.default=function Prefilled(props){const Collection=api.${collection};return React.createElement(Collection,{onSearchTextChange:async value=>{fs.appendFileSync(marker,JSON.stringify(value)+'\\n')}},React.createElement(Collection.Item,{id:'root-item',title:'Root Item',subtitle:props.fallbackText,actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Clear Search',onAction:()=>api.clearSearchBar({forceScrollToTop:true})}))}))}`
  const f = await commandOwnerFixture(t, code, 'view', {}, `fallback-prefill-${collection.toLowerCase()}`)
  return { f, marker }
}

async function waitFor(check: () => boolean, detail: string): Promise<void> {
  const deadline = performance.now() + 4000
  while (!check() && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
  assert.ok(check(), detail)
}

function latest(f: Awaited<ReturnType<typeof commandOwnerFixture>>) {
  return f.messages.filter(message => message.type === 'ready' || message.type === 'patch').at(-1)!
}

async function invokeLatest(f: Awaited<ReturnType<typeof commandOwnerFixture>>, title: string): Promise<void> {
  const frame = latest(f), action = nodes(frame.root as Node).find(node => node.type === 'raycast-action' && node.props.title === title)
  assert.ok(action, `missing action: ${title}`)
  const eventId = String(action.props.actionEventId), manager = f.managers[0]!
  manager.send({ webContentsId: 61 }, { sessionId: frame.sessionId, revision: frame.revision, eventId, kind: 'action' })
  await waitFor(() => f.messages.some(message => message.type === 'outcome' && message.eventId === eventId), `${title} action should settle: ${f.errors.join(' | ')}; ${f.runtimeMessages.slice(-4).map(message => JSON.stringify(message)).join(' | ')}; ${f.messages.slice(-4).map(message => JSON.stringify(message)).join(' | ')}`)
  const outcome = f.messages.findLast(message => message.type === 'outcome' && message.eventId === eventId)!
  assert.equal(outcome.succeeded, true, outcome.message)
}

function markerRoot() {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-fallback-prefill-state-'))
  return { root, marker: join(root, 'callbacks.jsonl') }
}

function readCalls(marker: string): Array<{ screen: string; value: string }> {
  if (!existsSync(marker)) return []
  return readFileSync(marker, 'utf8').trimEnd().split('\n').filter(Boolean).map(line => JSON.parse(line) as { screen: string; value: string })
}

for (const collection of ['List', 'Grid'] as const) {
  test(`${collection} receives exact fallback search text once and clears it without reseeding`, { timeout: 20000 }, async t => {
    const { f, marker } = await prefillFixture(t, collection)
    await f.owner.start({ webContentsId: 61 }, { fallbackText }).catch(error => {
      throw new Error(`${error instanceof Error ? error.message : String(error)}; fixture errors=${f.errors.join(' | ')}; runtime=${f.runtimeMessages.map(message => JSON.stringify(message)).join(' | ')}`)
    })
    const ready = f.messages.find(message => message.type === 'ready')!
    const root = ready.root as Node
    const rootItem = nodes(root).find(node => node.type === (collection === 'List' ? 'raycast-list-item' : 'raycast-grid-item'))!

    assert.equal(rootItem.props.subtitle, fallbackText, 'The original launch string must remain intact for command props')
    assert.equal(root.props.searchText, fallbackText, 'The root collection must display the launch fallback as its initial query')
    // Opening the file for append can make it visible before the callback writes its first record.
    await waitFor(() => existsSync(marker) && readFileSync(marker, 'utf8').endsWith('\n'), 'the mounted collection must deliver its initial fallback to onSearchTextChange')
    assert.deepEqual(readFileSync(marker, 'utf8').trimEnd().split('\n').map(line => JSON.parse(line)), [fallbackText])

    const current = f.messages.filter(message => message.type === 'ready' || message.type === 'patch').at(-1)!
    const clear = nodes(current.root as Node).find(node => node.type === 'raycast-action' && node.props.title === 'Clear Search')!
    const eventId = String(clear.props.actionEventId)
    const manager = f.managers[0]!
    manager.send({ webContentsId: 61 }, { sessionId: current.sessionId, revision: current.revision, eventId, kind: 'action' })
    await waitFor(() => f.messages.some(message => message.type === 'outcome' && message.eventId === eventId && message.revision === current.revision), 'clear action should settle')
    const outcome = f.messages.findLast(message => message.type === 'outcome' && message.eventId === eventId && message.revision === current.revision)!
    assert.equal(outcome.succeeded, true, outcome.message)
    await waitFor(() => (f.messages.filter(message => message.type === 'ready' || message.type === 'patch').at(-1)?.root as Node).props.searchText === '', 'clearSearchBar should publish an empty query')
    assert.deepEqual(readFileSync(marker, 'utf8').trimEnd().split('\n').map(line => JSON.parse(line)), [fallbackText, ''])
    assert.deepEqual(f.errors, [])
    assert.equal(f.nativeCalls(), 0)
  })
}

test('pushing a child collection starts with an empty query and pop restores the seeded root without reseeding it', { timeout: 20000 }, async t => {
  const state = markerRoot()
  t.after(() => rmSync(state.root, { recursive: true, force: true }))
  const code = `const fs=require('node:fs'),marker=${JSON.stringify(state.marker)},panel=children=>React.createElement(api.ActionPanel,null,...children);function Child(){const navigation=api.useNavigation(),[query,setQuery]=React.useState('');return React.createElement(api.List,{onSearchTextChange:value=>{fs.appendFileSync(marker,JSON.stringify({screen:'child',value})+'\\n');setQuery(value)}},React.createElement(api.List.Item,{title:'Child / '+query,actions:panel([React.createElement(api.Action,{title:'Pop',onAction:navigation.pop})])}))}exports.default=function Root(){const navigation=api.useNavigation(),[query,setQuery]=React.useState('');return React.createElement(api.List,{onSearchTextChange:value=>{fs.appendFileSync(marker,JSON.stringify({screen:'root',value})+'\\n');setQuery(value)}},React.createElement(api.List.Item,{title:'Root / '+query,actions:panel([React.createElement(api.Action,{title:'Push Child',onAction:()=>navigation.push(React.createElement(Child))})])}))}`
  const f = await commandOwnerFixture(t, code, 'view', {}, 'fallback-prefill-navigation')
  await f.owner.start({ webContentsId: 61 }, { fallbackText })
  assert.equal((latest(f).root as Node).props.searchText, fallbackText)
  await waitFor(() => readCalls(state.marker).length === 1, 'root search callback should receive the initial value once')
  assert.deepEqual(readCalls(state.marker), [{ screen: 'root', value: fallbackText }])
  await waitFor(() => nodes(latest(f).root as Node).some(node => node.type === 'raycast-list-item' && node.props.title === `Root / ${fallbackText}`), 'root callback state should settle before navigation')
  await invokeLatest(f, 'Push Child')
  await waitFor(() => nodes(latest(f).root as Node).some(node => node.type === 'raycast-list-item' && node.props.title === 'Child / '), 'child screen should mount')
  assert.equal((latest(f).root as Node).props.searchText, '')
  await invokeLatest(f, 'Pop')
  await waitFor(() => nodes(latest(f).root as Node).some(node => node.type === 'raycast-list-item' && node.props.title === `Root / ${fallbackText}`), 'pop should restore the root query')
  assert.equal((latest(f).root as Node).props.searchText, fallbackText)
  assert.deepEqual(readCalls(state.marker), [{ screen: 'root', value: fallbackText }], 'restoring a mounted root must not replay its initial seed callback')
  assert.deepEqual(f.errors, [])
  assert.equal(f.nativeCalls(), 0)
})

test('a delayed root search handler receives the seed once after it mounts', { timeout: 20000 }, async t => {
  const state = markerRoot()
  t.after(() => rmSync(state.root, { recursive: true, force: true }))
  const code = `const fs=require('node:fs'),marker=${JSON.stringify(state.marker)};exports.default=function Root(){const[mounted,setMounted]=React.useState(false),[query,setQuery]=React.useState('');return React.createElement(api.List,{...(mounted?{onSearchTextChange:value=>{fs.appendFileSync(marker,JSON.stringify({screen:'root',value})+'\\n');setQuery(value)}}:{})},React.createElement(api.List.Item,{title:(mounted?'Mounted':'Waiting')+' / '+query,actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Mount Search Handler',onAction:()=>setMounted(true)}))}))}`
  const f = await commandOwnerFixture(t, code, 'view', {}, 'fallback-prefill-delayed')
  await f.owner.start({ webContentsId: 61 }, { fallbackText })
  assert.equal((latest(f).root as Node).props.searchText, fallbackText)
  assert.deepEqual(readCalls(state.marker), [])
  await invokeLatest(f, 'Mount Search Handler')
  await waitFor(() => readCalls(state.marker).length === 1, 'the newly mounted root handler should receive the pending seed')
  assert.deepEqual(readCalls(state.marker), [{ screen: 'root', value: fallbackText }])
  assert.deepEqual(f.errors, [])
  assert.equal(f.nativeCalls(), 0)
})

test('clearing fallback search before its root handler mounts prevents a stale seed replay', { timeout: 20000 }, async t => {
  const state = markerRoot()
  t.after(() => rmSync(state.root, { recursive: true, force: true }))
  const code = `const fs=require('node:fs'),marker=${JSON.stringify(state.marker)};exports.default=function Root(){const[mounted,setMounted]=React.useState(false),[query,setQuery]=React.useState('');return React.createElement(api.List,{...(mounted?{onSearchTextChange:value=>{fs.appendFileSync(marker,JSON.stringify({screen:'root',value})+'\\n');setQuery(value)}}:{})},React.createElement(api.List.Item,{title:(mounted?'Mounted':'Waiting')+' / '+query,actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Mount Search Handler',onAction:()=>setMounted(true)}))}))}`
  const f = await commandOwnerFixture(t, code, 'view', {}, 'fallback-prefill-clear-before-mount')
  await f.owner.start({ webContentsId: 61 }, { fallbackText })
  const frame = latest(f)
  assert.equal((frame.root as Node).props.searchText, fallbackText)
  await f.managers[0]!.send({ webContentsId: 61 }, { sessionId: frame.sessionId, revision: frame.revision, eventId: 'search', requestId: 'clear-before-mount', kind: 'searchChanged', value: '' })
  await waitFor(() => (latest(f).root as Node).props.searchText === '', 'the user clear should publish before the handler mounts')
  assert.deepEqual(readCalls(state.marker), [])
  await invokeLatest(f, 'Mount Search Handler')
  await waitFor(() => nodes(latest(f).root as Node).some(node => node.type === 'raycast-list-item' && node.props.title === 'Mounted / '), 'the delayed handler should mount with the cleared query')
  assert.deepEqual(readCalls(state.marker), [], 'a cleared launch seed must never be delivered to the late handler')
  assert.deepEqual(f.errors, [])
  assert.equal(f.nativeCalls(), 0)
})
