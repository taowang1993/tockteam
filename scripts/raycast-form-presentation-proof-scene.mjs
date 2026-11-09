import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Script } from 'node:vm'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const command = { name: 'form-presentation', title: 'Form Presentation Proof', mode: 'view' }
const fixtureDigest = '3768af9625d0a6a1379238c60c095bae9114a0d641df794c16f19c84fa50c459'
const overviewText = 'Literal <button>Plain Text</button> and **Markdown**\n' + 'Reference'.repeat(34)
const initialDraft = 'Seed Draft'
const acceptedDraft = 'Seedx Draft'
const untitledText = 'Choose whether to enable notifications.'
const commandSource = `const React = require('react')
const { Action, ActionPanel, Form, FormSeparator, environment } = require('@raycast/api')
const h = React.createElement
exports.default = function FormPresentationProof(props) {
  if (environment.commandName !== 'form-presentation' || props.launchType !== 'userInitiated'
    || Object.keys(props.arguments).length !== 0 || FormSeparator !== Form.Separator) throw Error('Unexpected Form proof launch')
  const [overview, setOverview] = React.useState(${JSON.stringify(overviewText)})
  const [result, setResult] = React.useState({ calls: 0 })
  return h(Form, { actions: h(ActionPanel, null, h(Action.SubmitForm, {
    title: 'Save Fields', onSubmit: values => setResult(previous => ({ calls: previous.calls + 1, values })),
  })) },
    h(Form.Description, { title: 'Overview', text: overview }),
    h(Form.TextField, { id: 'draft', title: 'Draft', defaultValue: ${JSON.stringify(initialDraft)}, storeValue: true,
      onChange: value => setOverview('Edited ' + value) }),
    h(Form.Separator),
    h(React.Fragment, null,
      h(Form.Description, { text: ${JSON.stringify(untitledText)} }),
      h(Form.Checkbox, { id: 'enabled', title: 'Notifications', label: 'Enable Notifications', defaultValue: false, storeValue: true })),
    h(FormSeparator),
    h(Form.Description, { title: 'Result', text: result.calls ? JSON.stringify(result) : 'Ready' }),
    h(Form.Description, { text: '' }))
}
`

export function prepareFormPresentationProof(fixture, userData) {
  new Script(commandSource)
  const write = (name, value) => writeFileSync(join(fixture, name), value, { mode: 0o600, flag: 'wx' })
  write('package.json', JSON.stringify({
    name: 'form-presentation-proof', title: 'Form Presentation Proof Fixture', author: 'Fixture Author', commands: [command],
  }))
  write(command.name + '.js', commandSource)
  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, command.name)
  assert.equal(candidate.digest, fixtureDigest, 'First-party Form presentation fixture digest changed')
  install.approve(fixtureDigest)
  install.enable()
  const identity = { installationId: 'legacy', digest: candidate.digest, command: candidate.command,
    title: command.title, sourceSeal: fingerprintMacBundle(fixture) }
  const fixtures = { fixture, install, identity }
  verifyFormPresentationFixture(fixtures)
  return fixtures
}

export function verifyFormPresentationFixture({ fixture, install, identity }) {
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
  const state = install.status(), launch = install.launchInfo()
  assert.deepEqual([state.installed, state.enabled, state.digest, launch?.command, launch?.title],
    [true, true, identity.digest, identity.command, identity.title])
}

async function readFormLayout(group) {
  const layout = await group.evaluate(element => {
    const rows = Array.from(element.children).map(row => {
      const rect = row.getBoundingClientRect()
      const bounds = [rect.left, rect.top, rect.right, rect.bottom]
      if (row.matches('hr')) {
        const css = getComputedStyle(row)
        return { kind: 'separator', bounds, rule: [css.borderTopWidth, css.borderTopStyle, css.borderTopColor] }
      }
      if (row.matches('[data-slot="form-description"]')) {
        const title = row.querySelector(':scope > span'), text = row.querySelector(':scope > p')
        return { kind: 'description', bounds, title: title.textContent, titleHidden: title.hidden, text: text.textContent,
          interactive: row.querySelectorAll('a,button,input,select,textarea,[tabindex],strong').length }
      }
      const control = row.querySelector('input')
      return { kind: 'field', bounds, name: control?.getAttribute('aria-label'), type: control?.type }
    })
    const paragraph = element.querySelector('[data-slot="form-description"] p')
    const range = new Range()
    range.selectNodeContents(paragraph)
    const ancestors = []
    for (let node = paragraph; node; node = node.parentElement) ancestors.push(getComputedStyle(node).backgroundColor)
    const paint = document.createElement('canvas').getContext('2d')
    const fill = color => { paint.fillStyle = color; paint.fillRect(0, 0, 1, 1) }
    const sample = () => Array.from(paint.getImageData(0, 0, 1, 1).data)
    for (const color of ancestors.reverse()) fill(color)
    const background = sample()
    fill(getComputedStyle(paragraph).color)
    return { rows, text: { lines: new Set([...range.getClientRects()].map(rect => rect.top)).size,
      width: paragraph.clientWidth, scrollWidth: paragraph.scrollWidth, background, foreground: sample() } }
  })
  const { rows, text } = layout
  assert.deepEqual(rows.map(({ bounds, rule, ...row }) => row), [
    { kind: 'description', title: 'Overview', titleHidden: false, text: overviewText, interactive: 0 },
    { kind: 'field', name: 'Draft', type: 'text' },
    { kind: 'separator' },
    { kind: 'description', title: '', titleHidden: true, text: untitledText, interactive: 0 },
    { kind: 'field', name: 'Enable Notifications', type: 'checkbox' },
    { kind: 'separator' },
    { kind: 'description', title: 'Result', titleHidden: false, text: 'Ready', interactive: 0 },
    { kind: 'description', title: '', titleHidden: true, text: '', interactive: 0 },
  ])
  assert.ok(rows.slice(1).every((row, index) => row.bounds[1] >= rows[index].bounds[3]), 'Form rows must not overlap')
  assert.deepEqual(rows[2].rule, rows[5].rule)
  assert.deepEqual(rows[2].rule.slice(0, 2), ['1px', 'solid'])
  assert.ok(rows[2].bounds[2] > rows[2].bounds[0] && rows[5].bounds[2] - rows[5].bounds[0] === rows[2].bounds[2] - rows[2].bounds[0])
  assert.ok(text.lines >= 3 && text.scrollWidth <= text.width + 1, 'Literal Form copy must wrap within its row')
  assert.deepEqual([text.background[3], text.foreground[3]], [255, 255])
  const luminance = pixel => pixel.slice(0, 3).map(channel => channel / 255)
    .map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0)
  const [dark, light] = [luminance(text.background), luminance(text.foreground)].sort((a, b) => a - b)
  text.contrast = (light + 0.05) / (dark + 0.05)
  assert.ok(text.contrast >= 4.5, `Form description contrast ${text.contrast.toFixed(2)} is below the proof floor`)
  return layout
}

export async function runFormPresentationProof(page, { fixtures, phase, shot, activeChildren, reopened = false }) {
  const { identity } = fixtures
  verifyFormPresentationFixture(fixtures)
  phase(reopened ? 'form-presentation-reopen' : 'form-presentation-open')
  assert.deepEqual(activeChildren(), [])
  const search = page.locator('#launcher-search')
  await search.waitFor({ state: 'visible' })
  await search.fill(identity.title)
  await page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"][aria-selected="true"]`).waitFor()
  await search.press('Enter')
  const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
  const form = page.getByRole('form', { name: 'Extension Form', exact: true })
  const draft = form.getByRole('textbox', { name: 'Draft', exact: true })
  const checkbox = form.getByRole('checkbox', { name: 'Enable Notifications', exact: true })
  const paragraphs = form.locator('[data-slot="form-description"] p')
  await draft.waitFor()
  // The search control is enabled again after the installed launch reply settles.
  await waitFor(async () => !await search.isDisabled(), Boolean, 10000)
  const entryFocus = await draft.evaluate(input => ({
    focused: input === document.activeElement,
    control: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.textContent?.trim(),
  }))
  assert.deepEqual(entryFocus, { focused: true, control: 'Draft' })
  const state = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
  assert.deepEqual([state.selectedId, state.digest, state.launch?.command], [identity.installationId, identity.digest, identity.command])
  assert.deepEqual(await page.evaluate(() => [typeof window.require, typeof window.process]), ['undefined', 'undefined'])
  assert.equal(await draft.inputValue(), reopened ? acceptedDraft : initialDraft)
  assert.equal(await checkbox.isChecked(), reopened)
  assert.equal(await form.getByRole('separator').count(), 2)
  const layout = await readFormLayout(form.locator('[data-slot="field-group"]'))
  await shot(reopened ? 'packaged-form-presentation-reopened.png' : 'packaged-form-presentation-initial.png')

  let edit
  if (!reopened) {
    phase('form-presentation-edit')
    const original = await draft.elementHandle()
    assert.ok(original)
    try {
      await draft.focus()
      await draft.evaluate(input => input.setSelectionRange(4, 4))
      await draft.press('x')
      await waitFor(() => paragraphs.first().textContent(), text => text === 'Edited ' + acceptedDraft, 10000)
      edit = await draft.evaluate((input, before) => ({ sameInput: input === before, focused: input === document.activeElement,
        caret: [input.selectionStart, input.selectionEnd], value: input.value }), original)
      assert.deepEqual(edit, { sameInput: true, focused: true, caret: [5, 5], value: acceptedDraft })
    } finally { await original.dispose() }
    await shot('packaged-form-presentation-draft.png')
    await draft.press('Tab')
    assert.equal(await checkbox.evaluate(input => input === document.activeElement), true)
    await checkbox.press('Space')
    await waitFor(() => checkbox.isChecked(), Boolean, 10000)
  }

  phase(reopened ? 'form-presentation-submit-reopened' : 'form-presentation-submit')
  const submit = form.getByRole('button', { name: 'Save Fields', exact: true })
  await submit.click()
  const readResult = async () => {
    const text = await paragraphs.nth(2).textContent()
    return text === 'Ready' ? undefined : JSON.parse(text)
  }
  const submitted = await waitFor(readResult, Boolean, 10000)
  assert.deepEqual(submitted, { calls: 1, values: { draft: acceptedDraft, enabled: true } })
  await waitFor(async () => !await submit.isDisabled(), Boolean, 10000)
  if (!reopened) {
    await draft.fill('Unsubmitted Revision')
    await waitFor(() => paragraphs.first().textContent(), text => text === 'Edited Unsubmitted Revision', 10000)
    assert.deepEqual(await readResult(), submitted)
  }
  assert.deepEqual(activeChildren(), [child])
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await search.waitFor({ state: 'visible' })
  await form.waitFor({ state: 'hidden' })
  await waitFor(activeChildren, children => children.length === 0, 15000)
  verifyFormPresentationFixture(fixtures)
  return { reopened, layout, entryFocus, edit, submitted, children: [child], childRetiredOnBack: true }
}
