import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {test} from 'node:test'
import {pathToFileURL} from 'node:url'
const observer = process.env.TOCKTEAM_EXTERNAL_OBSERVER_UNDER_TEST
  ? pathToFileURL(process.env.TOCKTEAM_EXTERNAL_OBSERVER_UNDER_TEST).href
  : new URL('./external/observe-external-action.mjs',import.meta.url).href
const {observeExternalAction,selectionPermissionText} = await import(observer)
import {OWNED_EXTERNAL_EFFECTS_SELECTION_CASE as selection, OWNED_EXTERNAL_EFFECTS_PASTE_CASE as paste}
  from '/Users/taowang/projects/tockteam/scripts/raycast-owned-external-effects-scene.mjs'

const {JSDOM} = createRequire('/Users/taowang/projects/tockteam/plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json')('jsdom')

function openedCommand(t, fixture, afterAction, afterOutcome = () => {}) {
  const dom = new JSDOM('<section data-user-raycast="true"><p role="status" aria-live="polite"></p><div><button><span></span></button></div></section><button aria-label="Actions"></button><div role="dialog" aria-label="Extension Actions"><button role="option"></button></div>')
  t.after(() => dom.window.close())
  const {document} = dom.window
  const row = document.querySelector('section button')
  const status = row.querySelector('span')
  const feedback = document.querySelector('section > p')
  const action = document.querySelector('[role="option"]')
  const step = {status:null}
  let attempts = 0
  row.dataset.itemId = fixture.id
  status.textContent = fixture.readyStatus
  action.textContent = fixture.actionTitle
  const result = {
    allow: () => { status.textContent = fixture.successStatus },
    refuse: (text = selectionPermissionText) => { feedback.textContent = text; feedback.setAttribute('role','alert') },
    externalAlert: () => { const p = document.createElement('p'); p.role = 'alert'; p.textContent = selectionPermissionText; document.body.append(p) },
    duplicateAlert: () => feedback.after(feedback.cloneNode(true)),
    clickCount: () => attempts,
    step,
  }
  action.addEventListener('click', () => { attempts++; afterAction(result) })
  class Locator {
    constructor(select) { this.select = select }
    locator(selector) { return new Locator(() => this.select().flatMap(node => [...node.querySelectorAll(selector)])) }
    getByText(text, options) {
      assert.equal(options.exact,true)
      return new Locator(() => this.select().flatMap(node => [...node.querySelectorAll('*')].filter(child =>
        child.textContent === text && [...child.children].every(inner => inner.textContent !== text))))
    }
    getByRole(role, options) {
      assert.equal(options.exact,true)
      const names = {button:'button',dialog:'dialog',option:'option'}
      return new Locator(() => this.select().flatMap(node => [...node.querySelectorAll('[role],button')].filter(child =>
        (child.getAttribute('role') ?? names[child.localName]) === role && (child.getAttribute('aria-label') ?? child.textContent) === options.name)))
    }
    and(other) { return new Locator(() => this.select().filter(node => other.select().includes(node))) }
    or(other) { return new Locator(() => [...new Set([...this.select(),...other.select()])]) }
    async count() { return this.select().length }
    async isVisible() { return this.select().length === 1 }
    async waitFor() {
      assert.equal(this.select().length,1,'There must be exactly one current outcome')
      afterOutcome(result)
    }
    async click() { const [node,...rest] = this.select(); assert.ok(node && !rest.length); node.click() }
  }
  return {...result,run:() => observeExternalAction(new Locator(() => [document]),fixture,step)}
}

test('the exact new alert in the owned view records a denial and keeps the row pending', async t => {
  const command = openedCommand(t,selection,fixture => fixture.refuse())
  assert.equal(await command.run(),false)
  assert.deepEqual(command.step,{actionAttempted:true,status:null,selectionPermissionAlert:selectionPermissionText})
  assert.equal(command.clickCount(),1)
})

test('the old alert fails before dispatch and an unrelated alert fails after dispatch', async t => {
  const stale = openedCommand(t,selection,() => assert.fail('A stale alert cannot dispatch'))
  stale.refuse()
  await assert.rejects(stale.run(),/prior selection permission alert/u)
  assert.equal(stale.clickCount(),0)
  const outside = openedCommand(t,selection,fixture => fixture.externalAlert())
  await assert.rejects(outside.run(),/exactly one current outcome/u)
  assert.equal(outside.step.selectionPermissionAlert,undefined)
})

test('rejects a generic failure and conflicting success during the same interaction', async t => {
  const generic = openedCommand(t,selection,fixture => fixture.refuse('Error: No text is selected in the captured application'))
  await assert.rejects(generic.run(),/exactly one current outcome/u)
  const conflicting = openedCommand(t,selection,fixture => { fixture.allow(); fixture.refuse() })
  await assert.rejects(conflicting.run(),/exactly one current outcome/u)
  assert.equal(conflicting.step.selectionPermissionAlert,undefined)
})

test('both fixture successes still produce their exact results and a Paste error cannot count as selection denial', async t => {
  for (const fixture of [selection,paste]) {
    const command = openedCommand(t,fixture,form => form.allow())
    assert.equal(await command.run(),true)
    assert.deepEqual(command.step,{actionAttempted:true,status:fixture.successStatus})
  }
  const pasteError = openedCommand(t,paste,fixture => fixture.refuse())
  await assert.rejects(pasteError.run(),/exactly one current outcome/u)
  assert.equal(pasteError.step.selectionPermissionAlert,undefined)
})

test('two matching visible alerts cannot qualify even if the duplicate appears after the wait', async t => {
  const command = openedCommand(t,selection,fixture => fixture.refuse(), fixture => fixture.duplicateAlert())
  await assert.rejects(command.run(), /More than one selection permission alert is present/u)
  assert.equal(command.step.selectionPermissionAlert,undefined)
})
