import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { attachPickerKeyboardObserver, installPickerKeyboardObserver, pickerKeyboardSteps, summarizePickerKeyboard } from './picker-keyboard-observer.mjs'

function fixture() {
  const events = new Map(), pending = [], observed = []
  let now = 0
  const form = { isConnected: true }
  const nodes = new Map()
  const document = {
    activeElement: null,
    hasFocus: () => true,
    querySelector(selector) {
      assert.equal(selector, 'form[aria-label="Extension Form"]')
      return form
    },
    getElementById: id => nodes.get(id),
    addEventListener(type, handler, capture) {
      assert.equal(capture, true)
      events.set(type, handler)
    },
  }
  function picker(name) {
    const attributes = new Map([['aria-expanded', 'false'], ['aria-controls', name]])
    const option = {
      textContent: '', disabled: false, isConnected: true, closest: () => null,
      getAttribute: key => ({ role: 'option', 'aria-selected': 'false' })[key] ?? null,
    }
    const list = {
      isConnected: true, closest: () => null,
      getAttribute: key => key === 'role' ? 'listbox' : null,
      contains: node => node === option,
    }
    nodes.set(name, list)
    nodes.set(name + '-option', option)
    const chips = new Set()
    const control = {
      querySelector(selector) {
        const name = selector.match(/^\[data-slot="form-picker-tag"\] button\[aria-label="Remove (Blue|Green|Red)"\]$/u)?.[1]
        assert.ok(name, selector)
        return chips.has(name) ? {} : null
      },
    }
    const input = {
      value: '', isConnected: true, disabled: false,
      getAttribute: key => attributes.get(key) ?? null,
      closest(selector) {
        if (selector === '[data-slot="form-picker"]') return control
        return null
      },
    }
    return {
      input, chips, attributes,
      focus() { document.activeElement = input },
      open(label) {
        attributes.set('aria-expanded', 'true')
        attributes.set('aria-activedescendant', name + '-option')
        option.textContent = label
      },
      close(value) { attributes.set('aria-expanded', 'false'); input.value = value },
    }
  }
  const color = picker('Color')
  const tags = picker('Tags')
  color.input.value = 'Blue'
  tags.chips.add('Red')
  form.querySelector = selector => /aria-label="(Color|Tags)"/u.exec(selector)?.[1] === 'Color' ? color.input : tags.input
  form.contains = node => [color.input, tags.input, ...nodes.values()].includes(node)
  function press(input, key, overrides) {
    const event = {
      target: input, key, isTrusted: true, repeat: false, isComposing: false, defaultPrevented: false,
      getModifierState: () => false, ...overrides,
    }
    events.get('keydown')?.(event)
    return event
  }
  function advance(ms) {
    const until = now + ms
    pending.sort((a,b) => a.when - b.when)
    while (pending[0]?.when <= until) {
      const item = pending.shift()
      now = item.when
      item.callback()
      pending.sort((a,b) => a.when - b.when)
    }
    now = until
  }
  const flush = () => advance(1500)
  const schedule = (callback, after = 0) => pending.push({callback, when:now + after})
  function ownedKey(picker, key, change, overrides) {
    picker.focus()
    const event = press(picker.input, key, overrides)
    if (change) {
      change()
      event.defaultPrevented = true
    }
    flush()
  }
  const bound = runInNewContext('(' + installPickerKeyboardObserver.toString() + ')("recordStep")', {
    document, recordStep: step => observed.push(step),
    performance: { now: () => now },
    setTimeout: schedule,
  })
  return { color, tags, document, observed, press, flush, advance, schedule, events, ownedKey, bound }
}

test('records trusted keyboard selection and removal only after matching live focus and picker state', () => {
  const { color, tags, observed, ownedKey, bound } = fixture()
  assert.equal(bound, true)
  ownedKey(color, 'Enter', () => color.open('Blue'))
  assert.deepEqual(observed, ['colorOpenedWithReturn'])
  color.input.value = 'red'
  color.open('Red')
  ownedKey(color, 'Enter', () => color.close('Red'))
  tags.input.value = 'green'
  tags.open('Green')
  ownedKey(tags, 'Enter', () => { tags.chips.add('Green'); tags.input.value = '' })
  ownedKey(tags, 'Backspace', () => tags.chips.delete('Green'))
  assert.deepEqual(observed, [
    'colorOpenedWithReturn', 'colorRedChosenWithReturn',
    'tagsGreenAddedWithReturn', 'tagsGreenRemovedWithBackspace',
  ])
})

test('ignores pointer changes, prevented or synthetic keys, and a stale key after focus moved', () => {
  const { color, tags, document, observed, ownedKey, press, events, flush } = fixture()
  ownedKey(color, 'Enter', () => color.open('Blue'), { isTrusted: false })
  assert.deepEqual(observed, [])
  color.input.value = 'red'
  color.open('Red')
  ownedKey(color, 'Enter', () => color.close('Red'), { isComposing: true })
  tags.focus()
  tags.input.value = 'green'
  tags.open('Green')
  const key = press(tags.input, 'Enter')
  events.get('pointerdown')()
  tags.chips.add('Green')
  tags.input.value = ''
  key.defaultPrevented = true
  flush()
  assert.deepEqual(observed, [])
  const choose = press(tags.input, 'Backspace')
  choose.defaultPrevented = true
  color.focus()
  tags.chips.delete('Green')
  flush()
  assert.equal(document.activeElement, color.input)
  assert.deepEqual(observed, [])
})

test('requires the exact focused unselected option and a state change from the key', () => {
  const { color, tags, observed, ownedKey } = fixture()
  color.input.value = 'red'
  color.open('Green')
  ownedKey(color, 'Enter', () => color.close('Red'))
  ownedKey(tags, 'Backspace', () => {})
  assert.deepEqual(observed, [])
  tags.chips.add('Green')
  ownedKey(tags, 'Backspace', () => tags.chips.delete('Green'))
  ownedKey(tags, 'Backspace', () => {})
  assert.deepEqual(observed, ['tagsGreenRemovedWithBackspace'])
})

test('a trusted selection records the settled callback state after the initial frame', () => {
  const { color, tags, observed, press, advance, schedule } = fixture()
  color.focus()
  color.input.value = 'red'
  color.open('Red')
  const choose = press(color.input,'Enter')
  choose.defaultPrevented = true
  color.close('Blue')
  schedule(() => color.close('Red'),120)
  advance(20)
  assert.deepEqual(observed,[])
  advance(130)
  assert.deepEqual(observed,['colorRedChosenWithReturn'])

  tags.focus()
  tags.chips.add('Green')
  const remove = press(tags.input,'Backspace')
  remove.defaultPrevented = true
  schedule(() => tags.chips.delete('Green'),120)
  advance(20)
  assert.deepEqual(observed,['colorRedChosenWithReturn'])
  advance(130)
  assert.deepEqual(observed,['colorRedChosenWithReturn','tagsGreenRemovedWithBackspace'])
})

test('a delayed choice expires and intervening focus or input revokes its witness', () => {
  for (const intervention of ['focusout','pointerdown','second-key','deadline','uncaught-key']) {
    const { tags, observed, press, advance, events } = fixture()
    tags.focus()
    tags.chips.add('Green')
    const remove = press(tags.input,'Backspace')
    remove.defaultPrevented = intervention !== 'uncaught-key'
    advance(50)
    if (intervention === 'focusout' || intervention === 'pointerdown') events.get(intervention)()
    if (intervention === 'second-key') press(tags.input,'x')
    if (intervention === 'deadline') advance(1200)
    tags.chips.delete('Green')
    advance(180)
    assert.deepEqual(observed,[],intervention)
  }
})

test('the app connection accepts only the bound frame and matches callbacks from the same visit', async () => {
  const observed = [], installed = []
  let bindingCalled
  const cdp = {
    async send(method, arguments_) {
      installed.push([method, arguments_])
      if (method === 'Page.getFrameTree') return { frameTree: { frame: { id: 'fixture-frame' } } }
      if (method === 'Page.createIsolatedWorld') return { executionContextId: 23 }
      if (method === 'Runtime.evaluate') return { result: { value: true } }
    },
    on(event, handler) {
      assert.equal(event, 'Runtime.bindingCalled')
      bindingCalled = handler
    },
  }
  const pickerFocus = await attachPickerKeyboardObserver(cdp, step => observed.push(step))
  assert.equal(installed.at(-1)[1].contextId, 23)
  assert.deepEqual(installed[1][1], { frameId: 'fixture-frame', worldName: 'tockteam-picker-keyboard-proof' })
  const name = 'tockteamPickerKeyboardProofStep'
  bindingCalled({ name, executionContextId: 77, payload: pickerKeyboardSteps[0] })
  bindingCalled({ name, executionContextId: 23, payload: 'other-input' })
  bindingCalled({ name, executionContextId: 23, payload: pickerKeyboardSteps[0] })
  bindingCalled({ name, executionContextId: 23, payload: pickerKeyboardSteps[0] })
  assert.deepEqual(observed, ['colorOpenedWithReturn'])
  const visit = {
    counts: { dropdownSearches: 3, dropdownChanges: 1, tagChanges: 1 },
    flags: { dropdownSelectionKnown: true, dropdownGreenSelected: false, tagSelectionKnown: true, tagHasRed: true, tagHasBlue: false },
  }
  const report = summarizePickerKeyboard({ pickerFocus, continuation: { visits: [visit] } })
  assert.equal(report.dropdownCallback, true)
  assert.equal(report.tagsCallback, false)
  assert.deepEqual(report.steps.map(step => step.observed), [true, false, false, false])
  visit.counts.tagChanges = 2
  assert.equal(summarizePickerKeyboard({ pickerFocus, continuation: { visits: [visit] } }).tagsCallback, true)
  assert.equal(summarizePickerKeyboard({ pickerFocus, continuation: { visits: [visit, visit] } }).dropdownCallback, false)
})
