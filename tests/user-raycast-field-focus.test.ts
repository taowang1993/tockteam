import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastField } from '../src/launcher-user-raycast-fields.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
test('every native command field uses the high-contrast semantic keyboard highlight, not the weak brand ring', t => {
  const dom = new JSDOM('<!doctype html><body></body>'); t.after(() => dom.window.close())
  for (const fieldKind of ['text', 'password', 'textarea', 'checkbox', 'dropdown', 'tagpicker', 'date', 'file']) {
    const field = createUserRaycastField(dom.window.document, { type: 'raycast-text-field', props: { fieldKind, fieldEventId: fieldKind }, children: [] }, 'owned', () => true, () => {})
    for (const control of [field.input, ...(field.search ? [field.search] : [])]) {
      assert.equal(control.classList.contains('focus-visible:outline-foreground'), true, `${fieldKind} needs the measured high-contrast focus recipe`)
      assert.equal(control.classList.contains('focus-visible:outline-ring'), false)
    }
  }
})
