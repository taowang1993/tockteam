import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { Script } from 'node:vm'
import { stop } from 'esbuild'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { launcherOriginalThemeTokens } from '../src/launcher-theme.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
// @ts-expect-error First-party offline scene builder.
import { prepareCollectionChoicesProof, collectionChoicesExpected, collectionChoicesGridAccessories } from '../scripts/raycast-collection-choices-proof-scene.mjs'
import { createUserRaycastMediaQueries } from './fixtures/user-raycast-media-queries.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
// A selector, not launch/ownership authority. Native runner ownership is checked separately.
const ownedRoot = process.env.TOCKTEAM_OWNED_CHECK_ROOT
const controlled = { skip: process.platform === 'darwin' && ownedRoot?.includes('.noindex-') ? false : 'Requires a separately authorized owned verification run', timeout: 30000 }
after(() => stop())
const choices = `React.createElement(Collection.Dropdown.Section,{title:'Languages'},React.createElement(Collection.Dropdown.Item,{value:'fr',title:'French'}),React.createElement(Collection.Dropdown.Item,{value:'en',title:'English',keywords:['British']}))`
// Startup residency lets the supported owner observe every child; it is not performance evidence.
function command(props = '', body = '', actions = '', options = choices): string {
  return `Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1500);const React=require('react');const{List,Grid,Detail,Action,ActionPanel,Clipboard,useNavigation}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=function Show(){const[changes,setChanges]=React.useState([]),[query,setQuery]=React.useState(''),[grid,setGrid]=React.useState(false);const Collection=grid?Grid:List;${body};return React.createElement(Collection,{searchBarAccessory:Collection.Dropdown({id:'language',tooltip:'Language',onChange:async value=>{setChanges(old=>[...old,value])}${props ? ','+props : ''},children:${options}}),actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Switch Collection',onAction:()=>setGrid(old=>!old)}),${actions || 'null'})},React.createElement(Collection.Item,{id:'result',title:JSON.stringify({changes,query,grid})}))};`
}
async function fixture(t: TestContext) {
  const root = mkdtempSync(join(ownedRoot!, 'search-dropdown-')), runtime = join(root, 'runtime'), install = new UserRaycastInstall(join(root, 'installed')), owner = { webContentsId: 39 }
  const messages: UserRaycastMessage[] = [], errors: string[] = [], effects: string[] = []
  let messageListener: ((message: UserRaycastMessage) => void) | undefined
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'), onMessage: (_owner, message) => { messages.push(message); messageListener?.(message) }, onError: (_owner, error) => errors.push(error.message), copyText: () => { effects.push('copy') } })
  t.after(async () => { await manager.close(); t.diagnostic(`Fixture retained at ${root}; whole native tree cleanup is checked by the supported owner.`) })
  await buildUserRaycast(runtime)
  let sourceSequence = 0
  const select = (code: string, extensionId = 'search-dropdown-fixture', name = 'show') => {
    new Script(code, { filename: `${extensionId}/${name}.js` })
    const source = join(root, `source-${++sourceSequence}`); mkdirSync(source)
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: extensionId, title: 'Offline Search Dropdown', commands: [{ name, mode: 'view' }] })); writeFileSync(join(source, name+'.js'), code)
    const chosen = install.prepare(source, name); install.approve(chosen.digest); install.enable()
  }
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const tree = () => nodes(latest().root as Node)
  const dropdown = () => tree().find(node => node.type === 'raycast-dropdown')!
  const value = () => JSON.parse(String(tree().find(node => node.props.id === 'result')!.props.title)) as { changes: string[]; query: string; grid: boolean }
  const wait = async (check: () => boolean) => { const end = performance.now()+5000; while (!check() && !errors.length && performance.now()<end) await new Promise(resolve=>setTimeout(resolve,5)); assert.deepEqual(errors,[]); assert.ok(check(), 'Dropdown state not reached: '+JSON.stringify(messages.slice(-2))) }
  const edit = (next: string, kind: 'fieldChanged' | 'fieldSearchChanged' = 'fieldChanged', field = dropdown()) => { const frame=latest(); return manager.send(owner,{sessionId:frame.sessionId,revision:frame.revision,eventId:String(field.props.fieldEventId),requestId:`edit-${messages.length}-${next.length}`,kind,value:next}) }
  const act = async (title: string) => {
    const frame=latest(), action=tree().find(node=>node.type==='raycast-action'&&node.props.title===title); assert.ok(action,title)
    const after=messages.length,eventId=String(action.props.actionEventId);manager.send(owner,{sessionId:frame.sessionId,revision:frame.revision,eventId,kind:'action'})
    const outcome=()=>messages.slice(after).find(message=>message.type==='outcome'&&message.revision===frame.revision&&message.eventId===eventId)
    await wait(()=>!!outcome());assert.equal(outcome()!.succeeded,true,outcome()!.message)
  }
  const open = async (expected?: string) => { errors.length=0; await manager.start(owner); await wait(()=>!!dropdown() && (expected === undefined ? dropdown().props.seedSelection === true : dropdown().props.value === expected)) }
  return { root, manager, install, owner, select, open, latest, tree, dropdown, value, wait, edit, act, effects, errors, messages,
    setMessageListener: (listener?: (message: UserRaycastMessage) => void) => { messageListener = listener } }
}

test('List and Grid share a directly called, section-aware default and a single owned initialization callback', controlled, async t => {
  const f=await fixture(t); f.select(command()); await f.open(); await f.wait(()=>f.dropdown().props.seedSelection===true)
  assert.equal(f.dropdown().props.value,'fr'); assert.deepEqual(f.value().changes,[])
  await f.edit('fr'); assert.deepEqual(f.value().changes,['fr'])
  await f.edit('en'); assert.equal(f.dropdown().props.value,'en'); assert.deepEqual(f.value().changes,['fr','en'])
  const old = f.dropdown(); await f.act('Switch Collection'); await f.wait(()=>f.dropdown().props.seedSelection===true)
  assert.equal(f.tree().some(node=>node.type==='raycast-grid'),true); assert.notEqual(f.dropdown().props.fieldEventId,old.props.fieldEventId)
  assert.equal(f.dropdown().props.value,'fr', 'Replacing the collection remounts its uncontrolled dropdown'); assert.deepEqual(f.value().changes,['fr','en'])
  await assert.rejects(Promise.resolve().then(()=>f.edit('en','fieldChanged',old)),/stale|invalid/)
  await f.edit('fr'); assert.deepEqual(f.value().changes,['fr','en','fr']); assert.deepEqual(f.effects,[])
})

test('child-only delayed choices initialize once and explicit defaults are used only when present', controlled, async t => {
  const f=await fixture(t)
  const body=`const choicesRef=React.useRef(null);const Choices=React.useMemo(()=>React.forwardRef(function Choices(_,ref){const[loaded,setLoaded]=React.useState(false);React.useImperativeHandle(ref,()=>({load:()=>setLoaded(true)}));return loaded?${choices}:null}),[])`
  f.select(command("defaultValue:'missing'",body,`React.createElement(Action,{title:'Load Choices',onAction:()=>choicesRef.current.load()})`,`React.createElement(Choices,{ref:choicesRef})`))
  await f.open(''); assert.equal(f.dropdown().props.seedSelection,false); await f.act('Load Choices'); await f.wait(()=>f.dropdown().props.seedSelection===true)
  assert.equal(f.dropdown().props.value,'fr'); assert.deepEqual(f.value().changes,[]); await f.edit('fr'); assert.deepEqual(f.value().changes,['fr'])
})

test('controlled values override defaults and async edits/searches retain ownership without native authority', controlled, async t => {
  const f=await fixture(t)
  f.select(command("value:selected,defaultValue:'fr',onChange:async value=>{await new Promise(resolve=>setTimeout(resolve,25));setSelected(value);setChanges(old=>[...old,value])},onSearchTextChange:async value=>{await Promise.resolve();setQuery(value)},filtering:false", "const[selected,setSelected]=React.useState('en')"))
  await f.open('en'); assert.equal(f.dropdown().props.value,'en'); assert.equal(f.dropdown().props.seedSelection,false)
  await f.edit('fr'); assert.equal(f.dropdown().props.value,'fr'); assert.deepEqual(f.value().changes,['fr'])
  await f.edit('French','fieldSearchChanged'); assert.equal(f.value().query,'French'); assert.equal(f.dropdown().props.value,'fr')
  assert.deepEqual(f.effects,[])
})

test('opt-in remembered values survive cold starts and remain isolated by extension and command', controlled, async t => {
  const f=await fixture(t), code=command('storeValue:true')
  f.select(code); await f.open(); await f.wait(()=>f.dropdown().props.seedSelection===true); await f.edit('en'); await f.manager.close()
  await f.open(); await f.wait(()=>f.dropdown().props.seedSelection===true); assert.equal(f.dropdown().props.value,'en'); await f.manager.close()
  f.select(code,'search-dropdown-fixture','other'); await f.open(); await f.wait(()=>f.dropdown().props.seedSelection===true); assert.equal(f.dropdown().props.value,'fr'); await f.manager.close()
  f.select(code,'other-dropdown-fixture'); await f.open(); await f.wait(()=>f.dropdown().props.seedSelection===true); assert.equal(f.dropdown().props.value,'fr')
})

test('failed callbacks are acknowledged, retry works and field callbacks cannot borrow native mutation authority', controlled, async t => {
  const f=await fixture(t)
  f.select(command("onChange:async value=>{if(value==='en')throw Error('Choice Rejected');if(value==='copy')await Clipboard.copy('prohibited');setChanges(old=>[...old,value])}"))
  await f.open(); await assert.rejects(Promise.resolve(f.edit('en')),/Choice Rejected/)
  await f.edit('fr'); assert.deepEqual(f.value().changes,['fr']); await assert.rejects(Promise.resolve(f.edit('copy')),/current approved action/); assert.deepEqual(f.effects,[])
})

test('leaving the screen retires old dropdown handles and Back keeps the mounted selection', controlled, async t => {
  const f=await fixture(t)
  f.select(command('', '', `React.createElement(Action.Push,{title:'Push Child',target:React.createElement(Detail,{markdown:'Child'})})`))
  await f.open(); await f.edit('en'); const old=f.dropdown(); await f.act('Push Child')
  await assert.rejects(Promise.resolve().then(()=>f.edit('fr','fieldChanged',old)),/stale|invalid/)
  const frame=f.latest(),eventId=String((frame.root as Node).props.navigationEventId),after=f.messages.length
  f.manager.send(f.owner,{sessionId:frame.sessionId,revision:frame.revision,eventId,kind:'action'});await f.wait(()=>f.messages.slice(after).some(message=>message.type==='outcome'))
  assert.equal(f.dropdown().props.value,'en'); assert.deepEqual(f.effects,[])
})

test('owner close rejects a pending dropdown search and never transfers it to a replacement command', controlled, async t => {
  const f=await fixture(t);f.select(command('onSearchTextChange:()=>new Promise(()=>{})'));await f.open()
  const pending=Promise.resolve(f.edit('waiting','fieldSearchChanged'));const refused=assert.rejects(pending,/closed/)
  await new Promise(resolve=>setImmediate(resolve));await f.manager.closeOwner(f.owner);await refused;assert.equal(f.manager.childPid,undefined);assert.deepEqual(f.effects,[])
})

test('the approved collection choices scene flows through its child, Manager, and actual renderer', controlled, async t => {
  const f = await fixture(t)
  const fixtureRoot = join(f.root, 'collection-choices-fixture'), userData = join(f.root, 'collection-choices-data')
  mkdirSync(fixtureRoot, { mode: 0o700 }); mkdirSync(userData, { mode: 0o700 })
  writeFileSync(join(userData, 'skins.json'), '{}', { mode: 0o600 })
  const fixturePath = realpathSync(fixtureRoot), userDataPath = realpathSync(userData)
  const prepared = prepareCollectionChoicesProof(fixturePath, userDataPath)
  assert.equal(prepared.identity.digest, collectionChoicesExpected.digest)
  const candidate = f.install.prepare(fixturePath, 'show')
  assert.equal(candidate.digest, 'be6a2466b62636d549846d787697c116c708403a36726650caa80959e81bb5a3')
  f.install.approve(candidate.digest); f.install.enable()

  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  const document = dom.window.document as Document
  document.documentElement.style.colorScheme = 'dark'
  document.body.setAttribute('data-ds-dark-theme', '')
  for (const [name, value] of Object.entries(launcherOriginalThemeTokens('dark'))) document.documentElement.style.setProperty(name, value)
  const status = f.install.status()
  let view: ReturnType<typeof createUserRaycastView> | undefined
  try {
    const bridge = {
      userRaycastState: async () => ({ installed: status.installed, enabled: status.enabled, digest: status.digest, hasPrevious: status.hasPrevious }),
      userRaycastOpen: async () => { await f.manager.start(f.owner) },
      userRaycastClose: async () => { await f.manager.closeOwner(f.owner) },
      userRaycastEvent: async (event: UserRaycastEvent) => { await f.manager.send(f.owner, event) },
      onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => {
        f.setMessageListener(callback)
        return () => f.setMessageListener(undefined)
      },
    } as unknown as LauncherPreloadBridge
    view = createUserRaycastView(document, bridge, () => {})
    document.body.append(view.element)
    const media = createUserRaycastMediaQueries(document)
    await flush()
    document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click()

    const waitDOM = async (check: () => boolean, label: string) => {
      const end = performance.now() + 5000
      while (!check() && !f.errors.length && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5))
      assert.deepEqual(f.errors, [])
      assert.ok(check(), `${label}; recent messages: ${JSON.stringify(f.messages.slice(-3))}`)
    }
    const row = (id: string) => media.querySelector<HTMLElement>(`[data-item-id="${id}"]`)
    const act = async (title: string, itemId?: string) => {
      if (itemId) {
        await waitDOM(() => row(itemId) !== null, itemId + ' must be ready')
        const target = row(itemId)!
        if (target.getAttribute('aria-selected') !== 'true') target.click()
        await waitDOM(() => row(itemId)?.getAttribute('aria-selected') === 'true', itemId + ' must be selected')
      }
      const selector = itemId
        ? '[data-slot="action-footer"] button[data-slot="item-primary"][data-user-raycast-action]'
        : '[aria-label="Extension Actions"] button[data-user-raycast-action]'
      let control: HTMLButtonElement | undefined
      await waitDOM(() => {
        control = [...document.querySelectorAll<HTMLButtonElement>(selector)].find(button =>
          button.getAttribute('aria-label') === title && !button.disabled && !button.closest('[hidden], [inert], [aria-hidden="true"]'))
        return control !== undefined
      }, title + ' must be available')
      const after = f.messages.length, eventId = control!.dataset.userRaycastAction
      control!.click()
      await waitDOM(() => f.messages.slice(after).some(message => message.type === 'outcome' && message.eventId === eventId), title + ' must acknowledge')
      const outcome = f.messages.slice(after).find(message => message.type === 'outcome' && message.eventId === eventId)!
      assert.equal(outcome.succeeded, true, outcome.message)
    }
    const choose = async (title: string) => {
      await waitDOM(() => document.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')?.disabled === false, 'The dropdown must finish its prior acknowledgement')
      const trigger = document.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')!
      if (trigger.getAttribute('aria-expanded') !== 'true') trigger.click()
      assert.equal(trigger.getAttribute('aria-expanded'), 'true')
      const list = document.getElementById(trigger.getAttribute('aria-controls')!)
      const option = [...list!.querySelectorAll<HTMLButtonElement>('[role="option"]')].find(item => item.textContent?.trim() === title)
      assert.ok(option, `Expected dropdown option ${title}`)
      await waitDOM(() => !option.disabled, 'The visible choice must be enabled')
      option.click()
    }
    const callbackCount = (id = 'action-count') => {
      const text = row(id)?.textContent ?? ''
      const match = text.match(/Action Count\s*(\d+)/)
      assert.ok(match, `Visible Action Count row is missing: ${text}`)
      return Number(match[1])
    }

    await act('Open Default List Choices', 'default-screen')
    await waitDOM(() => document.body.textContent?.includes('Selection Acknowledged: europe') === true, 'Default Europe initialization callback must acknowledge')
    assert.equal(callbackCount(), 1, 'The renderer-visible count records the actual initialization callback')
    await choose('Asia')
    await waitDOM(() => document.body.textContent?.includes('Selection Acknowledged: asia') === true, 'Asia selection must reach its delayed acknowledgement')
    assert.equal(callbackCount(), 2)
    const accessory = () => row('accessory-sample')
    const accessoryLeaves = () => accessory()?.querySelectorAll<HTMLElement>('[data-slot="list-accessory"]')
    assert.equal(accessoryLeaves()?.length, 4)
    assert.equal(accessoryLeaves()?.[0]?.textContent, 'North Region')
    assert.equal(accessoryLeaves()?.[0]?.title, 'Literal Text Accessory')
    assert.equal(accessoryLeaves()?.[1]?.querySelector('time')?.dateTime, '2026-10-18T12:00:00.000Z')
    assert.equal(accessoryLeaves()?.[2]?.textContent, 'Ready')
    assert.equal(accessoryLeaves()?.[3]?.title, 'Built-In Star Icon')
    await act('Show Accessory Detail', 'accessory-sample')
    await waitDOM(() => document.querySelector('[aria-label="Selected Item Detail"]')?.textContent?.includes('Accessory Sample') === true, 'The same selected accessory row must show its detail')
    assert.equal(accessoryLeaves()?.length, 4)
    await act('Back to Collections')
    await waitDOM(() => document.body.textContent?.includes('Controlled List Choices') === true, 'Back must return to the mounted parent collection')

    await act('Open Controlled List Choices', 'controlled-screen')
    await waitDOM(() => document.body.textContent?.includes('Selected: asia') === true && document.body.textContent?.includes('No Selection or Search Callbacks Yet') === true, 'Controlled selection must start at Asia without a callback')
    const controlledTrigger = document.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')!
    controlledTrigger.click()
    assert.equal(controlledTrigger.getAttribute('aria-expanded'), 'true')
    const controlledSearch = document.querySelector<HTMLInputElement>('input[aria-label="Search Controlled Region"]')
    assert.ok(controlledSearch, 'The dropdown-owned search input must be visible')
    controlledSearch.value = 'No Matching Region 雪'
    controlledSearch.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    await waitDOM(() => document.body.textContent?.includes('Search Callback Received: No Matching Region 雪') === true, 'The typed Unicode query must reach its callback trace')
    assert.equal(document.getElementById(controlledTrigger.getAttribute('aria-controls')!)!.querySelectorAll('[role="option"]').length, 3, 'Disabled filtering keeps all three choices available for the nonmatching query')
    await choose('Europe')
    await waitDOM(() => document.body.textContent?.includes('Selection Received: europe') === true, 'Controlled Europe choice must update visible state')
    assert.equal(controlledTrigger.getAttribute('aria-expanded'), 'false')
    assert.equal(document.getElementById(controlledTrigger.getAttribute('aria-controls')!)!.parentElement!.hidden, true, 'Selection closes the popup before the collection continues')
    await act('Back to Collections')
    await waitDOM(() => document.body.textContent?.includes('Grid Choices') === true, 'Grid screen must remain reachable from the parent')

    await act('Open Grid Choices', 'grid-screen')
    await waitDOM(() => document.querySelector('button[aria-haspopup="listbox"]')?.textContent?.includes('North America') === true, 'Grid dropdown must expose its default choice')
    assert.equal(document.querySelectorAll('[title="Built-In Star · Literal Tooltip"]').length, 3)
    assert.deepEqual(collectionChoicesGridAccessories(document).map((entry: { id: string; imageHidden: string | null }) => [entry.id, entry.imageHidden]), [
      ['asia', 'true'], ['europe', 'true'], ['north-america', 'true'],
    ], 'The exact installed inspector must recognize the rendered decorative image wrapper')
    await choose('Asia')
    await waitDOM(() => row('grid-asia')?.textContent?.includes('Selection Received: asia') === true, 'Grid selection must update its selected row')
    await act('Back to Collections')
    await waitDOM(() => document.body.textContent?.includes('Default List Choices') === true, 'Back must return before reopening the same command')

    const retiredSession = f.latest().sessionId
    await f.manager.closeOwner(f.owner)
    await f.wait(() => f.manager.childPid === undefined)
    await f.manager.start(f.owner)
    await f.wait(() => f.latest().sessionId !== retiredSession && ['ready', 'patch'].includes(f.latest().type))
    await act('Open Default List Choices', 'default-screen')
    await waitDOM(() => document.body.textContent?.includes('Selection Acknowledged: asia') === true, 'The stored Asia selection must be restored through the new child')
    assert.equal(callbackCount(), 1, 'The renderer-visible counter measures whether restored selection notified onChange')
    assert.deepEqual(f.effects, [])
    t.diagnostic(JSON.stringify({ fixtureDigest: prepared.identity.digest, defaultInitializationCallbacks: 1, callbacksAfterUserSelection: 2, listAccessories: 4, gridAccessories: 3, restoredInitializationCallbacks: callbackCount(), sessions: [retiredSession, f.latest().sessionId], nativeEffects: f.effects.length }))
  } finally {
    f.setMessageListener(undefined)
    view?.dispose()
    dom.window.close()
    await f.manager.close()
  }
})
