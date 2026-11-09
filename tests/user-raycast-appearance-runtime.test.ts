import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Script } from 'node:vm'
import { after, test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party temp-only runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { inertUserRaycastHudPresenter } from './fixtures/user-raycast-hud.ts'

// A selector only; the supported native owner must verify membership before execution.
const ownedRoot = process.env.TOCKTEAM_OWNED_CHECK_ROOT
const controlled = { skip: process.platform === 'darwin' && ownedRoot?.includes('.noindex-') ? false : 'Requires a separately authorized owned verification run', timeout: 30000 }
after(() => stop())
type Mode = 'view' | 'no-view' | 'menu-bar'
type Snapshot = { appearance?: string; theme?: string; unavailable?: boolean; excluded: number }
type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
async function fixture(t: TestContext, mode: Mode) {
  const root = mkdtempSync(join(ownedRoot!, 'appearance-')), runtime = join(root, 'runtime'), source = join(root, 'source'), proof = join(root, 'import.json')
  const install = new UserRaycastInstall(join(root, 'installed')), owner = { webContentsId: 48 }, messages: UserRaycastMessage[] = [], errors: string[] = []
  let appearance: unknown = 'dark'
  const captured: Array<{ owner: number; mode: string }> = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    appearanceForSession: (actual, actualMode) => { captured.push({ owner: actual.webContentsId, mode: actualMode }); return appearance as 'light' | 'dark' | undefined },
    onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => errors.push(error.message), copyText: () => { throw Error('Native effects prohibited') },
    presentHud: inertUserRaycastHudPresenter,
  })
  t.after(async () => { await manager.close(); t.diagnostic(`Private fixture retained at ${root}; supported owner supplies whole-tree cleanup.`) })
  await buildUserRaycast(runtime); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'appearance-fixture', title: 'Offline Appearance', commands: [{ name: 'show', mode }] }))
  if (mode === 'menu-bar') writeFileSync(join(source, 'icon.png'), readFileSync(resolve('assets/icon.png')))
  const code = `
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1500);
    const React=require('react'),{List,MenuBarExtra,ActionPanel,Action,environment,showHUD,AI,BrowserExtension,WindowManagement}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};
    const excludedCalls=[()=>AI.ask('inert'),()=>BrowserExtension.getContent(),()=>BrowserExtension.getTabs(),()=>WindowManagement.getDesktops(),()=>WindowManagement.getActiveWindow(),()=>WindowManagement.getWindowsOnActiveDesktop(),()=>WindowManagement.setWindowBounds({})];
    let excluded=0;for(const call of excludedCalls){try{call();throw Error('An excluded service fabricated success')}catch(error){if(!/unavailable in TockTeam/.test(String(error)))throw error;excluded++}}
    if(AI.Model['OpenAI_GPT-4o']!=='openai-gpt-4o')throw Error('Inert public constant was lost');
    const read=()=>{try{return{appearance:environment.appearance,theme:environment.theme,excluded}}catch(error){if(!/environment.appearance is not admitted/.test(String(error)))throw error;return{unavailable:true,excluded}}};
    const imported=read();require('node:fs').writeFileSync(${JSON.stringify(proof)},JSON.stringify(imported));process.env.TOCKTEAM_USER_RAYCAST_APPEARANCE='changed';
    exports.default=${mode === 'no-view' ? "async()=>showHUD(JSON.stringify(read()))" : `function Show(){const[value,setValue]=React.useState(imported),Container=${mode === 'menu-bar' ? 'MenuBarExtra' : 'List'};return React.createElement(Container,{actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Read Again',onAction:()=>setValue(read())}))},React.createElement(Container.Item,{title:JSON.stringify(value)}),${mode === 'menu-bar' ? "React.createElement(MenuBarExtra.Item,{title:'Read Again',onAction:()=>setValue(read())})" : 'null'})}`} ;
  `
  new Script(code, { filename: 'appearance-fixture/show.js' })
  writeFileSync(join(source, 'show.js'), code)
  const candidate = install.prepare(source, 'show'); install.approve(candidate.digest); install.enable()
  const wait = async (predicate: () => boolean) => { const deadline = performance.now() + 5000; while (!predicate() && !errors.length && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5)); assert.deepEqual(errors, []); assert.ok(predicate(), JSON.stringify(messages.slice(-2))) }
  const latest = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  const value = (): Snapshot => mode === 'no-view' ? JSON.parse(messages.findLast(message => message.type === 'toast')!.title!)
    : JSON.parse(String(nodes(latest().root as Node).find(node => node.type === (mode === 'menu-bar' ? 'raycast-menu-item' : 'raycast-list-item'))!.props.title))
  const open = async () => { messages.length = errors.length = 0; await manager.start(owner); await wait(() => mode === 'no-view' ? messages.some(message => message.type === 'outcome') : !!latest()); if (mode === 'no-view') assert.equal(messages.find(message => message.type === 'outcome')!.succeeded, true) }
  return { root, manager, owner, captured, messages, proof, wait, latest, value, open, setAppearance: (next: unknown) => { appearance = next } }
}

for (const mode of ['view', 'no-view', 'menu-bar'] as const) test(`${mode} captures app appearance before import and a later launch gets the new snapshot`, controlled, async t => {
  const f = await fixture(t, mode)
  await f.open(); assert.deepEqual(f.value(), { appearance: 'dark', theme: 'dark', excluded: 7 }); assert.deepEqual(JSON.parse(readFileSync(f.proof, 'utf8')), f.value())
  assert.deepEqual(f.captured, [{ owner: 48, mode }]); f.setAppearance('light')
  if (mode !== 'no-view') {
    const frame = f.latest(), action = nodes(frame.root as Node).find(node => node.props.title === 'Read Again')!, after = f.messages.length
    f.manager.send(f.owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: String(action.props.actionEventId), kind: 'action' })
    await f.wait(() => f.messages.slice(after).some(message => message.type === 'outcome')); assert.deepEqual(f.value(), { appearance: 'dark', theme: 'dark', excluded: 7 }); assert.equal(f.captured.length, 1)
  }
  await f.manager.close(); await f.open(); assert.deepEqual(f.value(), { appearance: 'light', theme: 'light', excluded: 7 }); assert.equal(f.captured.length, 2)
})

test('an unavailable appearance remains explicit and malformed provider data never spawns a command', controlled, async t => {
  const f = await fixture(t, 'view'); f.setAppearance('system')
  await assert.rejects(f.manager.start(f.owner), /Invalid command appearance/); assert.equal(f.manager.childPid, undefined)
  f.setAppearance(undefined); await f.open(); assert.deepEqual(f.value(), { unavailable: true, excluded: 7 }); await f.manager.close()
  f.setAppearance('light'); await f.open(); assert.deepEqual(f.value(), { appearance: 'light', theme: 'light', excluded: 7 })
})
