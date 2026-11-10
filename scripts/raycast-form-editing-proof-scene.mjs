import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Script } from 'node:vm'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle, fingerprintMacBundleFile } from './raycast-private-bundle.mjs'

const extension = 'form-editing-proof'
const command = { name: 'edit', title: 'Form Editing Proof', mode: 'view' }
const fixtureDigest = '478097d234f32df9c34b38d143c88ae5abf45a7d6c64a856558928ba004e34f9'
const pendingStatus = 'First Edit Pending'
const validationError = 'Enter a proof password.'
const submitTitle = 'Save Fields'
const resetTitle = 'Reset Name and Focus'
const inputs = {
  seed: 'Seed', pending: 'Seedx', newer: 'Seedxy', reset: 'Restore Name', notes: 'First Line',
  password: 'Fixture Password Café 資料', pendingStatus, validationError, submitTitle, resetTitle,
}

function formEditingCommand(input) {
  const assert = require('node:assert/strict')
  const { createHash } = require('node:crypto')
  const { existsSync, writeFileSync } = require('node:fs')
  const { join } = require('node:path')
  const React = require('react')
  const { Action, ActionPanel, Form, environment } = require('@raycast/api')
  const h = React.createElement
  const write = (leaf, value) => writeFileSync(join(environment.supportPath, leaf),
    JSON.stringify(value) + '\n', { mode: 0o600, flag: 'wx' })

  exports.default = function FormEditingProof(props) {
    assert.equal(environment.commandName, 'edit')
    assert.equal(props.launchType, 'userInitiated')
    assert.deepEqual(Object.keys(props.arguments), [])
    const [name, setName] = React.useState(input.seed)
    const [nameStatus, setNameStatus] = React.useState('Ready to Edit')
    const [nameEvent, setNameEvent] = React.useState('Waiting for Focus')
    const [enabled, setEnabled] = React.useState(false)
    const [error, setError] = React.useState(undefined)
    const [submitStatus, setSubmitStatus] = React.useState('Waiting for Submission')
    const nameField = React.useRef(null)
    const edits = React.useRef([])
    const toggles = React.useRef([])
    const submitted = React.useRef(0)
    const previousAccepted = React.useRef(undefined)
    const nameChanged = async value => {
      edits.current.push(value)
      if (value === input.pending) {
        write('pending-edit.json', { proposed: value, controlled: name })
        setNameStatus(input.pendingStatus)
        const release = join(environment.supportPath, 'release-name-edit')
        const deadline = Date.now() + 8000
        while (!existsSync(release)) {
          if (Date.now() >= deadline) throw Error('Timed out holding the fixture edit')
          await new Promise(resolve => setTimeout(resolve, 20))
        }
      }
      setName(value.toUpperCase())
      setNameStatus('Acknowledged ' + value.toUpperCase())
    }
    const nameFocusedOrBlurred = event => {
      setNameEvent(JSON.stringify(event))
      event.target.value = 'Callback Mutation'
    }
    const save = values => {
      assert.deepEqual(Object.keys(values).sort(), ['enabled', 'name', 'notes', 'password'])
      assert.deepEqual([typeof values.name, typeof values.password, typeof values.notes, typeof values.enabled],
        ['string', 'string', 'string', 'boolean'])
      const attempt = ++submitted.current
      const accepted = values.password === input.password
      if (!accepted) assert.equal(values.password, '')
      const independent = previousAccepted.current === undefined ||
        previousAccepted.current !== values && previousAccepted.current.name === 'Callback Mutation'
      assert.equal(independent, true)
      write('submit-' + attempt + '.json', {
        name: values.name, notes: values.notes, enabled: values.enabled, accepted, independent,
        password: { length: values.password.length, sha256: createHash('sha256').update(values.password).digest('hex') },
        edits: edits.current, toggles: toggles.current,
      })
      setError(accepted ? undefined : input.validationError)
      setSubmitStatus(accepted ? 'Accepted Submission ' + attempt : 'Password Required')
      if (accepted) {
        previousAccepted.current = values
        values.name = values.notes = values.password = 'Callback Mutation'
        values.enabled = false
      }
      return accepted
    }
    const reset = () => {
      nameField.current.reset()
      nameField.current.focus()
    }
    return h(Form, { actions: h(ActionPanel, null,
      h(Action.SubmitForm, { title: input.submitTitle, onSubmit: save }),
      h(Action, { title: input.resetTitle, onAction: reset })) },
    h(Form.TextField, { id: 'name', title: 'Draft Name', value: name, defaultValue: input.reset, ref: nameField,
      onChange: nameChanged, onFocus: nameFocusedOrBlurred, onBlur: nameFocusedOrBlurred }),
    h(Form.PasswordField, { id: 'password', title: 'Proof Password', error, onChange: () => setError(undefined) }),
    h(Form.TextArea, { id: 'notes', title: 'Draft Notes', defaultValue: input.notes }),
    h(Form.Checkbox, { id: 'enabled', title: 'Options', label: 'Enable Draft', value: enabled,
      onChange: value => { toggles.current.push(value); setEnabled(value) } }),
    h(Form.Description, { title: 'Edit State', text: nameStatus }),
    h(Form.Description, { title: 'Name Event', text: nameEvent }),
    h(Form.Description, { title: 'Checkbox Changes', text: String(toggles.current.length) }),
    h(Form.Description, { title: 'Submission', text: submitStatus }))
  }
}

const commandSource = '(' + formEditingCommand.toString() + ')(' + JSON.stringify(inputs) + ')\n'

export function prepareFormEditingProof(fixture, userData) {
  new Script(commandSource)
  const write = (name, value) => writeFileSync(join(fixture, name), value, { mode: 0o600, flag: 'wx' })
  write('package.json', JSON.stringify({ name: extension, title: 'Form Editing Proof Fixture', author: 'Fixture Author', commands: [command] }))
  write(command.name + '.js', commandSource)
  const launcher = join(userData, 'launcher')
  const install = new UserRaycastInstall(join(launcher, 'user-raycast-install'))
  const candidate = install.prepare(fixture, command.name)
  assert.equal(candidate.digest, fixtureDigest, 'First-party Form editing fixture digest changed')
  install.approve(fixtureDigest)
  install.enable()
  const support = join(dirname(install.statePath(extension)), extension + '.support')
  assert.equal(existsSync(support), false)
  const identity = { installationId: 'legacy', extensionId: extension, digest: candidate.digest, command: command.name,
    title: command.title, sourceSeal: fingerprintMacBundle(fixture) }
  return { fixture, install, launcher, support, identity }
}

const focused = control => control.evaluate(element => element === document.activeElement)
const passwordReceipt = value => ({ length: value.length, sha256: hash('sha256', value) })

async function readWitness(support, leaf, expected) {
  const path = join(support, leaf)
  const raw = JSON.stringify(expected) + '\n'
  await waitFor(() => existsSync(path) && lstatSync(path).size === Buffer.byteLength(raw), Boolean, 10000)
  const dir = lstatSync(support), file = lstatSync(path)
  assert.ok(dir.isDirectory() && dir.uid === process.getuid() && file.isFile() && file.uid === process.getuid() && file.nlink === 1)
  assert.equal(realpathSync(path), path)
  const seal = fingerprintMacBundleFile(path)
  assert.deepEqual(seal, { bytes: Buffer.byteLength(raw), sha256: hash('sha256', raw) })
  assert.equal(readFileSync(path, 'utf8'), raw)
  return seal
}

export async function runFormEditingProof(page, { fixtures, phase, shot, activeChildren }) {
  const { fixture, install, launcher, support, identity } = fixtures
  const initialState = install.status()
  assert.deepEqual([initialState.installed, initialState.enabled, initialState.digest], [true, true, identity.digest])
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
  assert.deepEqual(activeChildren(), [])
  const search = page.locator('#launcher-search')
  phase('form-editing-open')
  await search.waitFor()
  await search.fill(identity.title)
  await page.locator('[data-result-id="user-raycast:' + identity.installationId + ':' + identity.command + '"][aria-selected="true"]').waitFor()
  await search.press('Enter')
  const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
  const form = page.getByRole('form', { name: 'Extension Form', exact: true })
  const name = form.getByLabel('Draft Name', { exact: true })
  const password = form.getByLabel('Proof Password', { exact: true })
  const notes = form.getByLabel('Draft Notes', { exact: true })
  const enabled = form.getByRole('checkbox', { name: 'Enable Draft', exact: true })
  const checkboxChanges = form.locator('[data-slot="form-description"]').filter({ hasText: 'Checkbox Changes' })
  const button = label => form.getByRole('button', { name: label, exact: true })
  const text = value => form.getByText(value, { exact: true })
  const event = (type, value) => text(JSON.stringify({ target: { id: 'name', value }, type }))
  const attempted = index => existsSync(join(support, 'submit-' + index + '.json'))
  const witnesses = {}
  const edits = [inputs.pending, inputs.newer]
  const nameValue = inputs.newer.toUpperCase(), resetValue = inputs.reset.toUpperCase()
  const finalNotes = inputs.notes + '\nx'

  await name.waitFor()
  await waitFor(async () => !await search.isDisabled(), Boolean, 10000)
  await event('focus', inputs.seed).waitFor()
  assert.equal(await focused(name), true)
  assert.deepEqual(await Promise.all([name.inputValue(), password.inputValue(), notes.inputValue(), enabled.isChecked()]),
    [inputs.seed, '', inputs.notes, false])
  assert.deepEqual(await Promise.all([name.getAttribute('type'), password.getAttribute('type'),
    notes.evaluate(element => element.tagName), enabled.getAttribute('type')]), ['text', 'password', 'TEXTAREA', 'checkbox'])
  await shot('packaged-form-editing-initial.png')

  phase('form-editing-pending')
  const original = await name.elementHandle()
  assert.ok(original)
  try {
    await name.press('End')
    await name.press('x')
    await text(pendingStatus).waitFor()
    witnesses.pending = await readWitness(support, 'pending-edit.json', { proposed: inputs.pending, controlled: inputs.seed })
    await name.press('y')
    const draft = await name.evaluate((element, before) => ({
      sameControl: element === before, focused: element === document.activeElement,
      value: element.value, caret: [element.selectionStart, element.selectionEnd],
    }), original)
    assert.deepEqual(draft, { sameControl: true, focused: true, value: inputs.newer, caret: [inputs.newer.length, inputs.newer.length] })
    await shot('packaged-form-editing-pending.png')
    await name.press('Meta+Enter')
    assert.equal(attempted(1), false)
    writeFileSync(join(support, 'release-name-edit'), 'release\n', { mode: 0o600, flag: 'wx' })
    await text('Acknowledged ' + nameValue).waitFor()
    await waitFor(() => name.inputValue(), value => value === nameValue, 10000)
  } finally { await original.dispose() }

  phase('form-editing-validation')
  await text(validationError).waitFor()
  assert.equal(await password.getAttribute('aria-invalid'), 'true')
  witnesses.invalid = await readWitness(support, 'submit-1.json', {
    name: nameValue, notes: inputs.notes, enabled: false, accepted: false, independent: true,
    password: passwordReceipt(''), edits, toggles: [],
  })
  await shot('packaged-form-editing-validation.png')
  if (!await focused(name)) await name.focus()
  await name.press('Tab')
  assert.equal(await focused(password), true)
  await event('blur', nameValue).waitFor()
  await password.fill(inputs.password)
  await text(validationError).waitFor({ state: 'hidden' })
  await password.press('Tab')
  assert.equal(await focused(notes), true)
  await notes.press('End')
  await notes.press('Enter')
  await notes.press('x')
  assert.equal(await notes.inputValue(), finalNotes)
  assert.equal(attempted(2), false)
  await notes.press('Tab')
  assert.equal(await focused(enabled), true)

  phase('form-editing-activation')
  await page.keyboard.down('Enter')
  try {
    await waitFor(() => enabled.isChecked(), Boolean, 5000)
    await checkboxChanges.getByText('1', { exact: true }).waitFor()
    await enabled.evaluate(control => control.addEventListener('keydown', event => {
      control.dataset.formProofRepeat = String(event.repeat)
    }, { capture: true, once: true }))
    await page.keyboard.down('Enter')
    assert.equal(await enabled.getAttribute('data-form-proof-repeat'), 'true')
    assert.equal(await enabled.isChecked(), true)
    assert.equal(attempted(2), false)
  } finally { await page.keyboard.up('Enter') }

  phase('form-editing-submit')
  const accepted = { name: nameValue, notes: finalNotes, enabled: true, accepted: true, independent: true,
    password: passwordReceipt(inputs.password), edits, toggles: [true] }
  await button(submitTitle).click()
  await text('Accepted Submission 2').waitFor()
  witnesses.accepted = await readWitness(support, 'submit-2.json', accepted)
  assert.deepEqual([await name.inputValue(), await password.evaluate((element, value) => element.value === value, inputs.password),
    await notes.inputValue(), await enabled.isChecked()], [nameValue, true, finalNotes, true])
  await shot('packaged-form-editing-accepted.png')

  phase('form-editing-reset')
  await button(resetTitle).click()
  await text('Acknowledged ' + resetValue).waitFor()
  await waitFor(() => focused(name), Boolean, 10000)
  assert.equal(await name.inputValue(), resetValue)
  await shot('packaged-form-editing-reset.png')
  await button(submitTitle).click()
  await text('Accepted Submission 3').waitFor()
  const resetSubmission = { ...accepted, name: resetValue, edits: [...edits, inputs.reset] }
  witnesses.reset = await readWitness(support, 'submit-3.json', resetSubmission)
  assert.equal(attempted(4), false)

  phase('form-editing-keypad-activation')
  await waitFor(async () => !await enabled.isDisabled(), Boolean, 10000)
  await enabled.focus()
  assert.equal(await focused(enabled), true)
  assert.equal(await enabled.isChecked(), true)
  await enabled.evaluate(control => {
    const keys = []
    function record(event) {
      keys.push({ key: event.key, code: event.code, location: event.location, repeat: event.repeat, trusted: event.isTrusted })
      control.dataset.formProofKeypad = JSON.stringify(keys)
      if (keys.length === 2) control.removeEventListener('keydown', record, true)
    }
    control.addEventListener('keydown', record, true)
  })
  await page.keyboard.down('NumpadEnter')
  try {
    await checkboxChanges.getByText('2', { exact: true }).waitFor()
    assert.equal(await enabled.isChecked(), false)
    assert.equal(await focused(enabled), true)
    await page.keyboard.down('NumpadEnter')
  } finally {
    await page.keyboard.up('NumpadEnter')
  }
  const keypadKeys = JSON.parse(await enabled.getAttribute('data-form-proof-keypad'))
  assert.deepEqual(keypadKeys, [false, true].map(repeat => ({
    key: 'Enter', code: 'NumpadEnter', location: 3, repeat, trusted: true,
  })))
  assert.equal(await enabled.isChecked(), false)
  assert.equal(attempted(4), false)
  await shot('packaged-form-editing-keypad.png')
  await button(submitTitle).click()
  await text('Accepted Submission 4').waitFor()
  witnesses.keypad = await readWitness(support, 'submit-4.json', { ...resetSubmission, enabled: false, toggles: [true, false] })
  assert.equal(attempted(5), false)

  phase('form-editing-return')
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await search.waitFor()
  await waitFor(activeChildren, children => children.length === 0, 15000)
  await waitFor(() => focused(search), Boolean, 10000)
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
  for (const leaf of ['settings.json', 'settings.json.bak', 'search-index.json', 'search-index.json.bak']) {
    const path = join(launcher, leaf)
    if (existsSync(path)) assert.ok(!readFileSync(path, 'utf8').includes(inputs.password), 'A proof password entered Launcher persistence')
  }
  return { children: [child], witnesses, keypadKeys, fieldTypes: ['text', 'password', 'textarea', 'checkbox'],
    controlledDraftAndCaretPreserved: true, submissionWaited: true, passwordValidation: true,
    typedIndependentSubmissions: true, multilineEnter: true, heldEnterSuppressed: true, resetAndFocus: true, backToSearch: true }
}
