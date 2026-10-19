import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync, lstatSync } from 'node:fs'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const owner = { webContentsId: 61 }
const pause = () => new Promise(resolve => setImmediate(resolve))

test('a selected command publishes 20+ public ActionPanel actions, flattens Submenu for fuzzy search and rejects a stale replay', { timeout: 30_000 }, async t => {
  const module = `
    export default function Source(){
      const [count,setCount]=React.useState(0),[chosen,setChosen]=React.useState('None');
      const item=(title,run)=>React.createElement(api.Action,{title,onAction:run});
      const primary=Array.from({length:21},(_,index)=>item('Routine Action '+String(index+1).padStart(2,'0'),()=>{setCount(value=>value+1);setChosen('Routine '+index)}));
      const rare=()=>{setCount(value=>value+1);setChosen('Needle Beyond Sixteen')};
      return React.createElement(api.List,null,React.createElement(api.List.Item,{id:'catalog',title:'Action Catalog',subtitle:chosen+' '+count,
        actions:React.createElement(api.ActionPanel,null,
          React.createElement(api.ActionPanel.Section,{title:'Routine Actions'},...primary),
          React.createElement(api.ActionPanel.Section,{title:'Nested Actions'},React.createElement(api.ActionPanel.Submenu,{title:'More Tools'},item('Needle Beyond Sixteen',rare)))
        )
      }))
    };
  `
  const f = await commandOwnerFixture(t, { module }, 'view', {}, 'action-panel-runtime')
  const identity = lstatSync(f.root)
  assert.equal(identity.isDirectory(), true); assert.equal(identity.isSymbolicLink(), false); assert.equal(identity.mode & 0o777, 0o700)
  t.diagnostic('Owned action panel fixture: '+JSON.stringify({ path: f.root, dev: identity.dev, ino: identity.ino }))
  t.after(() => { assert.equal(existsSync(f.root), false); t.diagnostic('Removed action panel fixture: '+f.root) })
  f.denyEffects()
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  document.documentElement.style.colorScheme = 'dark'
  let onView: ((message: UserRaycastMessage) => void) | undefined, cursor = 0
  const sent: UserRaycastEvent[] = []
  const drain = (): void => { while (cursor < f.messages.length) onView?.(f.messages[cursor++]!) }
  const waitFor = async (predicate: (message: UserRaycastMessage) => boolean, label: string): Promise<UserRaycastMessage> => {
    const deadline = Date.now() + 5000
    while (Date.now() < deadline) {
      const message = f.messages.find(predicate)
      if (message) { drain(); return message }
      await pause()
    }
    t.diagnostic(JSON.stringify({ label, messages: f.messages.map(message => ({ type: message.type, message: 'message' in message ? message.message : undefined })), runtime: f.runtimeMessages.map(message => ({ type: message.type, message: 'message' in message ? message.message : undefined })), errors: f.errors }))
    assert.fail('Timed out waiting for ' + label)
  }
  const bridge = {
    userRaycastState: async () => f.install.status(),
    userRaycastOpen: async () => { await f.open(); drain() },
    userRaycastClose: async () => { await f.owner.close() },
    userRaycastEvent: async (value: UserRaycastEvent) => {
      sent.push(value)
      const outcome = f.wait(message => message.type === 'outcome' && message.eventId === value.eventId)
      await f.owner.send(owner, value)
      await outcome
      drain()
    },
    onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => { onView = callback; return () => { onView = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)
  t.after(async () => { view.dispose(); dom.window.close() })
  await pause()
  document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="open"]')!.click()
  await waitFor(message => message.type === 'ready', 'actual selected-command ready projection')
  const first = await f.ready()
  assert.equal(first.extensionId, 'action-panel-runtime')
  assert.equal(f.messages.filter(message => message.type === 'ready').length, 1)
  await pause()

  const shortcut = new dom.window.KeyboardEvent('keydown', { key: 'k', metaKey: true, bubbles: true, cancelable: true })
  view.element.dispatchEvent(shortcut)
  const search = document.querySelector<HTMLInputElement>('[aria-label="Search Actions"]')
  assert.ok(search, 'Cmd-K opens the live ActionPanel search input')
  const panel = document.querySelector<HTMLElement>('[data-slot="action-panel"]')!
  assert.deepEqual([...panel.querySelectorAll('h3')].map(heading => heading.textContent), ['Routine Actions', 'More Tools'])
  assert.equal(panel.querySelectorAll('button[data-user-raycast-action]').length, 22)
  assert.ok([...panel.querySelectorAll('button')].some(button => button.textContent === 'Needle Beyond Sixteen'), 'submenu action is flattened into the public action list')

  search.value = 'Needle Beyond Sixteen'
  search.dispatchEvent(new dom.window.InputEvent('input', { bubbles: true }))
  await pause()
  const results = [...panel.querySelectorAll<HTMLButtonElement>('button[data-user-raycast-action]')]
  assert.deepEqual(results.map(button => button.getAttribute('aria-label')), ['Needle Beyond Sixteen'])
  const actionEventId = results[0]!.dataset.userRaycastAction!
  const enter = new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
  search.dispatchEvent(enter)
  const outcome = await waitFor(message => message.type === 'outcome' && message.eventId === actionEventId, 'actual Manager action outcome')
  assert.equal(outcome.succeeded, true, outcome.message)
  assert.equal(sent.length, 1)
  assert.equal(sent[0]?.kind, 'action')
  assert.equal(sent[0]?.eventId, actionEventId)
  const updated = await waitFor(message => (message.type === 'patch' || message.type === 'ready') && JSON.stringify(message.root).includes('Needle Beyond Sixteen 1'), 'one completed action state update')
  assert.ok(updated.revision > first.revision)
  assert.match(JSON.stringify(updated.root), /Needle Beyond Sixteen 1/)

  assert.throws(() => f.owner.send(owner, { ...sent[0]!, revision: first.revision }), /stale|busy/i, 'a detached renderer event cannot replay against a later revision')
  await pause()
  assert.equal(sent.length, 1)
  assert.equal(f.messages.filter(message => message.type === 'outcome' && message.eventId === actionEventId).length, 1)
  assert.equal(f.nativeCalls(), 0)
  assert.deepEqual(f.errors, [])
})
