// Real packaged Launcher flow for the Form.DatePicker and Action.PickDate controls.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const command = { name: 'date-controls', title: 'Packaged Date Proof', mode: 'view' }
const fixtureDigest = '459d22e89ae9f0df66cd733f48340ca082305ee15c3a329c6140d8c585a97b6d'
const commandSource = `const api = require('@raycast/api')
const React = require('react')
exports.default = function PackagedDateProof(props) {
  if (api.environment.commandName !== 'date-controls' || props.launchType !== 'userInitiated'
    || Object.keys(props.arguments).length !== 0) throw Error('Unexpected date proof launch')
  const [answer, setAnswer] = React.useState({ calls: 0, iso: 'ready', fullDay: false })
  const describe = (previous, date, fullDay) => ({
    calls: previous.calls + 1,
    iso: date === null ? null : Date.prototype.toISOString.call(date),
    fullDay,
  })
  const actions = React.createElement(api.ActionPanel, null,
    React.createElement(api.Action.SubmitForm, {
      title: 'Submit Dates',
      onSubmit: values => setAnswer(previous => describe(previous, values.when, api.Form.DatePicker.isFullDay(values.when))),
    }),
    React.createElement(api.Action.PickDate, {
      title: 'Pick a Date',
      onChange: date => setAnswer(previous => describe(previous, date, api.Action.PickDate.isFullDay(date))),
    }))
  return React.createElement(api.Form, { actions },
    React.createElement(api.Form.DatePicker, {
      id: 'when', title: 'When', type: api.Form.DatePicker.Type.DateTime, defaultValue: new Date(),
    }),
    React.createElement(api.Form.Description, { title: 'Result', text: JSON.stringify(answer) }))
}
`

export function prepareDateControlsProof(fixture, userData) {
  const write = (name, bytes) => writeFileSync(join(fixture, name), bytes, { mode: 0o600, flag: 'wx' })
  write('package.json', JSON.stringify({
    name: 'packaged-date-controls-proof', title: 'Packaged Date Proof Fixture', author: 'Fixture Author', commands: [command],
  }))
  write(command.name + '.js', commandSource)

  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, command.name)
  assert.equal(candidate.digest, fixtureDigest, 'First-party date-controls fixture digest changed')
  install.approve(fixtureDigest)
  install.enable()
  assert.equal(install.status().installed, true, 'Date-controls fixture was not approved')
  assert.equal(install.status().enabled, true, 'Date-controls fixture is not enabled')
  assert.equal(install.launchInfo()?.command, command.name, 'Date-controls fixture did not retain its selected command')

  const identity = {
    installationId: 'legacy',
    digest: candidate.digest,
    command: candidate.command,
    title: command.title,
    extensionTitle: candidate.title,
    sourceSeal: fingerprintMacBundle(fixture),
  }
  return { fixture, install, identity }
}

async function readDateAccessibilityNode(cdp, locator, role) {
  const id = await locator.getAttribute('id')
  assert.ok(id, 'The date control must have an accessibility target ID')
  const { result: { objectId } } = await cdp.send('Runtime.evaluate', {
    expression: 'document.getElementById(' + JSON.stringify(id) + ')',
  })
  assert.ok(objectId)
  try {
    const { nodes } = await cdp.send('Accessibility.getPartialAXTree', { objectId, fetchRelatives: false })
    assert.equal(nodes.length, 1)
    const [node] = nodes
    assert.equal(node.ignored, false)
    assert.equal(node.role?.value, role)
    assert.ok(node.backendDOMNodeId)
    const property = name => node.properties?.find(item => item.name === name)?.value
    return {
      id, name: node.name?.value, backendDOMNodeId: node.backendDOMNodeId,
      selected: property('selected')?.value ?? false,
      expanded: property('expanded')?.value,
      activeDescendants: property('activedescendant')?.relatedNodes?.map(item => item.backendDOMNodeId),
    }
  } finally {
    await cdp.send('Runtime.releaseObject', { objectId })
  }
}

async function readActiveDateChoice(cdp, control, choice, role) {
  const input = await readDateAccessibilityNode(cdp, control, 'combobox')
  const active = await readDateAccessibilityNode(cdp, choice, role)
  assert.equal(await control.evaluate(element => element.ownerDocument.activeElement === element), true, 'The combobox must retain keyboard focus')
  assert.equal(await control.getAttribute('aria-activedescendant'), active.id)
  assert.equal(input.expanded, true)
  assert.deepEqual(input.activeDescendants, [active.backendDOMNodeId])
  return active
}

// This function runs in the renderer so its local calendar matches the picker.
function expectedDateInstants({ choice, boundaries }) {
  return boundaries.map(timestamp => {
    const now = new Date(timestamp)
    const year = now.getFullYear(), month = now.getMonth(), day = now.getDate()
    switch (choice) {
      case 'Now': return timestamp
      case 'in1h and10min': return timestamp + 70 * 60_000
      case 'Today': return new Date(year, month, day).getTime()
      case 'Yesterday': return new Date(year, month, day - 1).getTime()
      case 'next friday': {
        const offset = (5 - now.getDay() + 7) % 7 || 7
        return new Date(year, month, day + offset).getTime()
      }
      case '25dec': {
        const nextYear = month === 11 && day > 25
        return new Date(year + Number(nextYear), 11, 25).getTime()
      }
      case '8am': {
        const target = new Date(year, month, day, 8)
        if (target.getTime() <= timestamp) target.setDate(target.getDate() + 1)
        return target.getTime()
      }
      default: throw new Error('Unknown date check ' + choice)
    }
  })
}

export async function runDateControlsProof(page, { fixtures, phase, shot, activeChildren, cdp, verifyCurrentExpressions = false, remainingOnly = false }) {
  const { fixture, install, identity } = fixtures
  const assertSingleChild = child => assert.deepEqual(activeChildren(), [child], 'The date view must remain owned by the one observed command child')
  const popupSurfaces = {}
  const capturePopup = async (descendant, kind, screenshot, cursorId) => {
    const surface = await descendant.evaluate((element, { kind, cursorId }) => {
      const popup = kind === 'calendar'
        ? element.closest('[data-slot="date-calendar"]')?.parentElement
        : element.closest('[data-slot="date-suggestions"]')
      if (!popup) throw Error('Date popup surface is missing')
      const pixel = document.createElement('canvas').getContext('2d')
      const sample = color => {
        pixel.clearRect(0, 0, 1, 1)
        pixel.fillStyle = color
        pixel.fillRect(0, 0, 1, 1)
        return { color, rgba: Array.from(pixel.getImageData(0, 0, 1, 1).data) }
      }
      const base = sample(getComputedStyle(popup).backgroundColor)
      const delta = color => Math.max(...color.rgba.slice(0, 3).map((channel, index) => Math.abs(channel - base.rgba[index])))
      const choice = sample(getComputedStyle(element).backgroundColor)
      let cursorOutline
      if (cursorId) {
        const cursor = document.getElementById(cursorId)?.querySelector('button')
        if (!cursor || !popup.contains(cursor)) throw Error('The calendar cursor is outside its popup')
        const style = getComputedStyle(cursor)
        const outline = sample(style.outlineColor)
        cursorOutline = { color: outline.color, width: style.outlineWidth, style: style.outlineStyle, alpha: outline.rgba[3], maxChannelDelta: delta(outline) }
      }
      return {
        backgroundColor: base.color, alpha: base.rgba[3],
        highlight: { backgroundColor: choice.color, alpha: choice.rgba[3], maxChannelDelta: delta(choice) },
        ...(cursorOutline ? { cursorOutline } : {}),
      }
    }, { kind, cursorId })
    assert.equal(surface.alpha, 255, `${screenshot} requires an opaque popup surface (${surface.backgroundColor})`)
    assert.equal(surface.highlight.alpha, 255, `${screenshot} requires an opaque selection fill`)
    assert.ok(surface.highlight.maxChannelDelta >= 20, `${screenshot} selection fill must stand out from the popup`)
    if (cursorId) {
      const outline = surface.cursorOutline
      assert.equal(outline.style, 'solid')
      assert.ok(Number.parseFloat(outline.width) >= 2, 'The calendar cursor must have a visible outline')
      assert.equal(outline.alpha, 255)
      assert.ok(outline.maxChannelDelta >= 20, 'The calendar cursor outline must stand out from the popup')
    }
    popupSurfaces[screenshot] = surface
    await shot(screenshot)
  }
  const result = page.locator('[data-slot="form-description"] p').first()
  const readResult = async () => {
    const text = await result.textContent()
    try { return JSON.parse(text ?? '') } catch { return undefined }
  }
  const waitForResult = async (predicate, label) => {
    try { return await waitFor(readResult, predicate, 10000) }
    catch (cause) { throw new Error('No result for ' + label, { cause }) }
  }
  const assertLocalParts = async (record, expected, label, timed) => {
    assert.equal(record.fullDay, expected.fullDay, label + ' full-day marker')
    assert.equal(record.calls, expected.calls, label + ' callback count')
    assert.equal(typeof record.iso, 'string', label + ' callback must receive an SDK Date')
    const parts = await page.evaluate(iso => {
      const date = new Date(iso)
      if (!Number.isFinite(date.getTime())) throw Error('Date callback ISO is invalid')
      return [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()]
    }, record.iso)
    assert.deepEqual(timed ? parts : parts.slice(0, 3), timed ? expected.parts : expected.parts.slice(0, 3), label + ' local calendar parts')
    return parts
  }

  phase('date-controls-launch')
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal, 'Date-controls fixture changed before launch')
  const search = page.locator('#launcher-search')
  await search.waitFor({ state: 'visible' })
  await search.fill(identity.title)
  const row = page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"]`)
  await row.and(page.locator('[aria-selected="true"]')).waitFor({ state: 'visible' })
  await search.press('Enter')
  const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
  assert.ok(typeof child === 'string' && child.length > 0, 'The command child must have a PID:birth identity token')
  assertSingleChild(child)
  await page.getByRole('combobox', { name: 'When Date Expression', exact: true }).waitFor({ state: 'visible' })
  const launch = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
  assert.equal(launch.selectedId, identity.installationId)
  assert.equal(launch.digest, identity.digest)
  assert.equal(launch.launch.command, identity.command)
  assert.equal(install.status().digest, identity.digest)
  assert.equal(install.launchInfo()?.command, identity.command)
  assert.equal(install.launchInfo()?.title, identity.title)
  assert.deepEqual(await page.evaluate(() => [typeof window.require, typeof window.process]), ['undefined', 'undefined'])

  const expression = page.getByRole('combobox', { name: 'When Date Expression', exact: true })
  const expressionSuggestion = page.getByRole('option').and(page.locator('[data-date-suggestion="expression"]'))
  const timedDate = page.locator('input[aria-label="When"]')
  const submit = page.getByRole('button', { name: 'Submit Dates', exact: true })
  const allDay = page.getByRole('checkbox', { name: 'All Day for When', exact: true })
  const pick = page.getByRole('button', { name: 'Pick a Date', exact: true })
  const openPicker = async () => {
    await pick.click()
    const group = page.getByRole('group', { name: 'Pick a Date', exact: true })
    await group.waitFor({ state: 'visible' })
    return group
  }
  const pickerExpression = group => group.getByRole('combobox', { name: 'Date and Time Date Expression', exact: true })
  const numericEscapes = []
  const active = locator => locator.evaluate(node => node.ownerDocument.activeElement === node)
  const checkNumericEscape = async ({ owner, label, field, numeric }) => {
    const calendar = owner.getByRole('grid', { name: label + ' Calendar', exact: true })
    await owner.getByRole('button', { name: 'Show Calendar for ' + label, exact: true }).click()
    await calendar.waitFor({ state: 'visible' })
    assert.equal(await numeric.getAttribute('type'), 'datetime-local')
    const previousValue = await numeric.inputValue()
    const previousResult = await readResult()
    await numeric.focus()
    assert.equal(await active(numeric), true, label + ' numeric field focus')
    const witness = await page.evaluateHandle(() => {
      const keys = []
      const listening = new AbortController()
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape') keys.push({
          label: event.target.getAttribute('aria-label'), repeat: event.repeat, trusted: event.isTrusted,
        })
      }, { capture: true, signal: listening.signal })
      return { keys, listening }
    })
    let keys
    try {
      await page.keyboard.down('Escape')
      await calendar.waitFor({ state: 'hidden' })
      assert.equal(await active(field), true, label + ' focus after closing Calendar')
      await page.keyboard.down('Escape')
      assert.equal(await active(field), true, label + ' focus after held Escape')
      assert.equal(await calendar.isVisible(), false)
      assert.equal(await numeric.inputValue(), previousValue, label + ' retained numeric value')
      assert.deepEqual(await readResult(), previousResult, label + ' callback after Escape')
    } finally {
      try { await page.keyboard.up('Escape') } finally {
        keys = await witness.evaluate(({ keys, listening }) => { listening.abort(); return keys })
        await witness.dispose()
      }
    }
    assert.deepEqual(keys, [
      { label, repeat: false, trusted: true },
      { label: label + ' Date Expression', repeat: true, trusted: true },
    ])
    assertSingleChild(child)
    numericEscapes.push({ label, keys, valueRetained: true, callbackUnchanged: true, calendarClosed: true, viewStayedOpen: true, focusRestored: true })
  }

  const finishToSearch = async () => {
    phase('date-controls-back-to-search')
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    await search.waitFor({ state: 'visible' })
    await waitFor(activeChildren, children => children.length === 0, 10000)
    assert.deepEqual(activeChildren(), [], 'Back to Search must retire the only date command child')
    assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal, 'Date-controls fixture source changed during the flow')
  }

  if (remainingOnly) {
    phase('date-controls-remaining-midnight')
    assert.equal(await allDay.isChecked(), false)
    await allDay.check()
    await waitFor(() => timedDate.getAttribute('type'), type => type === 'date', 10000)
    const selectedDay = await timedDate.inputValue()
    assert.match(selectedDay, /^\d{4,6}-\d{2}-\d{2}$/u)
    const beforeToggle = Date.now()
    await allDay.uncheck()
    await waitFor(() => timedDate.getAttribute('type'), type => type === 'datetime-local', 10000)
    const midnightInput = await timedDate.inputValue()
    assert.equal(midnightInput, selectedDay + 'T00:00', 'Unchecking All Day must retain the selected day at midnight')
    assert.equal(await timedDate.isVisible(), false, 'The user left the native editor closed')
    await submit.click()
    const midnight = await waitForResult(record => record?.calls === 1, 'timed midnight')
    const afterSubmit = Date.now()
    const midnightParts = [...selectedDay.split('-').map(Number), 0, 0, 0, 0]
    await assertLocalParts(midnight, { calls: 1, fullDay: false, parts: midnightParts }, 'timed midnight', true)
    assertSingleChild(child)

    const phraseCallbacks = [], presetCallbacks = []
    const verifyChoice = async (choice, fullDay, boundaries) => {
      const calls = 2 + phraseCallbacks.length + presetCallbacks.length
      const record = await waitForResult(result => result?.calls === calls, choice)
      assert.equal(record.fullDay, fullDay, choice + ' full-day marker')
      const actual = Date.parse(record.iso)
      const expected = await page.evaluate(expectedDateInstants, { choice, boundaries })
      if (choice === 'Now' || choice === 'in1h and10min') {
        assert.ok(actual >= expected[0] && actual <= expected[1], choice + ' must fall within its measured time window')
      } else {
        assert.ok(expected.includes(actual), choice + ' must match its local calendar date and time')
      }
      assertSingleChild(child)
      return { choice, ...record, boundaries, expected }
    }

    phase('date-controls-remaining-phrases')
    for (const [phrase, fullDay] of [['next friday', true], ['25dec', true], ['in1h and10min', false], ['8am', false]]) {
      const started = Date.now()
      await expression.fill(phrase)
      await expressionSuggestion.waitFor({ state: 'visible' })
      if (phrase === 'next friday') await shot('packaged-date-remaining-form-suggestions.png')
      await expression.press('Enter')
      const chosen = Date.now()
      await submit.click()
      phraseCallbacks.push(await verifyChoice(phrase, fullDay, [started, chosen]))
    }

    phase('date-controls-remaining-presets')
    for (const preset of ['Now', 'Today', 'Yesterday']) {
      const started = Date.now()
      const group = await openPicker()
      await pickerExpression(group).click()
      const option = group.getByRole('option').and(group.locator('[data-date-suggestion="' + preset.toLowerCase() + '"]'))
      await option.waitFor({ state: 'visible' })
      if (preset === 'Now') await shot('packaged-date-remaining-pick-date-presets.png')
      await option.click()
      const chosen = Date.now()
      await group.waitFor({ state: 'detached' })
      presetCallbacks.push(await verifyChoice(preset, preset !== 'Now', [started, chosen]))
    }
    await finishToSearch()
    return {
      children: [child], identity, remainingOnly: true,
      timedMidnight: { ...midnight, input: midnightInput, localParts: midnightParts, boundaries: [beforeToggle, afterSubmit] },
      phraseCallbacks, presetCallbacks, realSubmitFormCallbacks: 5, eightCallbacksVerified: true,
      oneCommandChildObserved: true, backToSearchRetiredChild: true, sourceSealUnchanged: true,
      screenshotsCaptured: ['packaged-date-remaining-form-suggestions.png', 'packaged-date-remaining-pick-date-presets.png'],
    }
  }

  const expected = await page.evaluate(() => {
    const now = new Date()
    const localDate = (offset, hour = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, 0, 0, 0)
    const parts = date => [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()]
    const day = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    return { tomorrow: day(localDate(1)), nextDay: day(localDate(2)), threeDays: day(localDate(3)), tomorrowAtTen: parts(localDate(1, 10)) }
  })

  phase('date-controls-numeric-escape-form')
  await checkNumericEscape({ owner: page.getByRole('form', { name: 'Extension Form', exact: true }), label: 'When', field: expression, numeric: timedDate })
  phase('date-controls-form-expression')
  await expression.fill('tomorrow at 10am')
  await expressionSuggestion.waitFor({ state: 'visible' })
  const activeExpression = await readActiveDateChoice(cdp, expression, expressionSuggestion, 'option')
  assert.equal(activeExpression.selected, false, 'The suggested date is unselected before Enter')
  await capturePopup(expressionSuggestion, 'suggestions', 'packaged-date-expression.png')
  assertSingleChild(child)
  await expression.press('Enter')
  await waitFor(() => timedDate.inputValue(), value => /^\d{4,6}-\d{2}-\d{2}T10:00(?::00(?:\.000)?)?$/u.test(value), 10000)
  await submit.waitFor({ state: 'visible' })
  await submit.click()
  const timedRecord = await waitForResult(value => value?.calls === 1 && typeof value.iso === 'string', 'timed Form.DatePicker callback')
  const timedParts = await assertLocalParts(timedRecord, { calls: 1, fullDay: false, parts: expected.tomorrowAtTen }, 'tomorrow at 10am', true)
  assertSingleChild(child)

  phase('date-controls-form-calendar')
  await allDay.click()
  await waitFor(() => timedDate.getAttribute('type'), type => type === 'date', 10000)
  await waitFor(() => timedDate.inputValue(), value => value === expectedDay(expected.tomorrow), 10000)
  const calendarTrigger = page.getByRole('button', { name: 'Show Calendar for When', exact: true })
  await calendarTrigger.click()
  const grid = page.getByRole('grid', { name: 'When Calendar', exact: true })
  await grid.waitFor({ state: 'visible' })
  const nextCell = grid.locator(`td[id$="-${expectedDay(expected.nextDay)}"]`)
  await nextCell.waitFor({ state: 'attached' })
  const dayButton = nextCell.getByRole('button')
  assert.equal(await dayButton.isDisabled(), false, 'The expected next calendar day must be selectable')
  await expression.press('ArrowRight')
  const activeDay = await readActiveDateChoice(cdp, expression, nextCell, 'gridcell')
  assert.equal(activeDay.selected, false, 'The keyboard cursor must leave the next day unselected')
  assert.equal(await timedDate.inputValue(), expectedDay(expected.tomorrow), 'Moving the cursor must not change the selected date')
  const selectedDay = grid.locator('td[aria-selected="true"]')
  assert.equal(await selectedDay.count(), 1)
  const selectedDayState = await readDateAccessibilityNode(cdp, selectedDay, 'gridcell')
  assert.ok(selectedDayState.id.endsWith('-' + expectedDay(expected.tomorrow)))
  assert.equal(selectedDayState.selected, true)
  assert.notEqual(selectedDayState.backendDOMNodeId, activeDay.backendDOMNodeId)
  await capturePopup(selectedDay.getByRole('button'), 'calendar', 'packaged-date-calendar.png', activeDay.id)
  await expression.press('Enter')
  await waitFor(() => timedDate.inputValue(), value => value === expectedDay(expected.nextDay), 10000)
  await submit.click()
  const allDayRecord = await waitForResult(value => value?.calls === 2 && typeof value.iso === 'string', 'all-day Form.DatePicker callback')
  const allDayParts = await assertLocalParts(allDayRecord, { calls: 2, fullDay: true, parts: expected.nextDay }, 'all-day calendar selection', false)
  assertSingleChild(child)

  phase('date-controls-pick-date')
  const cancelledGroup = await openPicker()
  const beforeCancel = await readResult()
  assert.deepEqual(beforeCancel, allDayRecord, 'Opening PickDate must not change the last Form callback result')
  phase('date-controls-numeric-escape-action')
  await checkNumericEscape({ owner: cancelledGroup, label: 'Date and Time', field: pickerExpression(cancelledGroup),
    numeric: cancelledGroup.locator('input[aria-label="Date and Time"]') })
  await page.keyboard.press('Escape')
  await cancelledGroup.waitFor({ state: 'detached' })
  assert.deepEqual(await readResult(), beforeCancel, 'Cancel must not call the PickDate callback')
  assert.equal((await readResult()).calls, 2, 'Cancelled PickDate must leave the callback count unchanged')
  assertSingleChild(child)

  const tomorrowGroup = await openPicker()
  await pickerExpression(tomorrowGroup).click()
  const tomorrowSuggestion = tomorrowGroup.getByRole('option', { name: /Tomorrow/u })
  await tomorrowSuggestion.waitFor({ state: 'visible' })
  await tomorrowSuggestion.click()
  await tomorrowGroup.waitFor({ state: 'detached' })
  const pickTomorrowRecord = await waitForResult(value => value?.calls === 3 && typeof value.iso === 'string', 'PickDate Tomorrow callback')
  const pickTomorrowParts = await assertLocalParts(pickTomorrowRecord, { calls: 3, fullDay: true, parts: expected.tomorrow }, 'PickDate Tomorrow preset', false)
  assertSingleChild(child)

  const noDateGroup = await openPicker()
  assert.deepEqual(await readResult(), pickTomorrowRecord, 'Opening a new PickDate picker must not replay an earlier callback')
  const presetExpression = pickerExpression(noDateGroup)
  await presetExpression.click()
  const noDateSuggestion = noDateGroup.getByRole('option', { name: 'No Date', exact: true })
  await noDateSuggestion.waitFor({ state: 'visible' })
  const initialPreset = await readActiveDateChoice(cdp, presetExpression, noDateSuggestion, 'option')
  assert.equal(initialPreset.selected, true)
  await presetExpression.press('ArrowDown')
  const nowSuggestion = noDateGroup.getByRole('option', { name: /^Now\b/u })
  const activeNow = await readActiveDateChoice(cdp, presetExpression, nowSuggestion, 'option')
  assert.equal(activeNow.selected, false)
  assert.equal((await readDateAccessibilityNode(cdp, noDateSuggestion, 'option')).selected, true)
  await presetExpression.press('ArrowUp')
  const returnedPreset = await readActiveDateChoice(cdp, presetExpression, noDateSuggestion, 'option')
  assert.equal(returnedPreset.id, initialPreset.id)
  assert.equal(returnedPreset.selected, true)
  await capturePopup(noDateSuggestion, 'suggestions', 'packaged-pick-date-suggestions.png')
  await noDateSuggestion.click()
  await noDateGroup.waitFor({ state: 'detached' })
  const clearedRecord = await waitForResult(value => value?.calls === 4 && value.iso === null, 'PickDate No Date callback')
  assert.deepEqual(clearedRecord, { calls: 4, iso: null, fullDay: false }, 'No Date must replace the prior selected Date with null')
  assertSingleChild(child)

  let currentExpressions
  if (verifyCurrentExpressions) {
    phase('date-controls-current-form-duration')
    const bareDuration = '3 days'
    await expression.fill(bareDuration)
    await expressionSuggestion.waitFor({ state: 'visible' })
    const activeDuration = await readActiveDateChoice(cdp, expression, expressionSuggestion, 'option')
    assert.equal(activeDuration.selected, false, 'The bare duration suggestion is unselected before Enter')
    await expression.press('Enter')
    await waitFor(() => timedDate.inputValue(), value => value === expectedDay(expected.threeDays), 10000)
    await submit.click()
    const durationRecord = await waitForResult(value => value?.calls === 5 && typeof value.iso === 'string', 'Form bare duration callback')
    await assertLocalParts(durationRecord, { calls: 5, fullDay: true, parts: expected.threeDays }, bareDuration, false)
    assertSingleChild(child)

    phase('date-controls-current-form-expression')
    await allDay.uncheck()
    await waitFor(() => timedDate.getAttribute('type'), type => type === 'datetime-local', 10000)
    const trailingClock = 'tomorrow 10am'
    await expression.fill(trailingClock)
    await expressionSuggestion.waitFor({ state: 'visible' })
    await capturePopup(expressionSuggestion, 'suggestions', 'packaged-date-trailing-clock.png')
    await expression.press('Enter')
    await submit.click()
    const trailingRecord = await waitForResult(value => value?.calls === 6, 'Form trailing clock callback')
    await assertLocalParts(trailingRecord, { calls: 6, fullDay: false, parts: expected.tomorrowAtTen }, trailingClock, true)
    assertSingleChild(child)

    phase('date-controls-current-pick-date')
    const presetGroup = await openPicker()
    const presetInput = pickerExpression(presetGroup)
    await presetInput.click()
    const weekdays = await presetGroup.locator('[data-date-suggestion^="weekday-"]').evaluateAll(options => options.map(option => option.dataset.dateSuggestion))
    assert.deepEqual(weekdays, ['weekday-2', 'weekday-3', 'weekday-4', 'weekday-5'])
    const ambiguous = 'tomorrow 8am 9am'
    const noMatchingDates = presetGroup.getByText('No Matching Dates', { exact: true })
    await presetInput.fill(ambiguous)
    await noMatchingDates.waitFor({ state: 'visible' })
    await presetInput.press('Enter')
    assert.equal(await presetGroup.isVisible(), true)
    assert.deepEqual(await readResult(), trailingRecord, 'Ambiguous clocks must leave the callback unchanged')
    await presetInput.press('Escape')
    await noMatchingDates.waitFor({ state: 'hidden' })
    await presetGroup.getByRole('button', { name: 'Cancel', exact: true }).click()
    await presetGroup.waitFor({ state: 'detached' })

    const pickExpressions = []
    const tomorrow = expectedDay(expected.tomorrow)
    const localTime = [...expected.tomorrow, 8, 30, 15, 123]
    for (const [phrase, fullDay, parts] of [
      ['tmr', true, expected.tomorrow],
      [tomorrow + 'T08:30:15.123', false, localTime],
      [tomorrow + ' 08:30:15.123', false, localTime],
    ]) {
      const group = await openPicker()
      const input = pickerExpression(group)
      const calls = 7 + pickExpressions.length
      await input.fill(phrase)
      await group.locator('[data-date-suggestion="expression"]').waitFor({ state: 'visible' })
      await input.press('Enter')
      await group.waitFor({ state: 'detached' })
      const record = await waitForResult(value => value?.calls === calls, 'PickDate ' + phrase)
      await assertLocalParts(record, { calls, fullDay, parts }, phrase, !fullDay)
      pickExpressions.push({ phrase, ...record })
      assertSingleChild(child)
    }
    phase('date-controls-current-timed-suggestion')
    const timedGroup = await openPicker()
    const timedExpression = pickerExpression(timedGroup)
    const typo = 'tomorow at 10am'
    const correct = 'tomorrow at 10am'
    const invalidStatus = timedGroup.getByText('No Matching Dates', { exact: true })
    const timedSuggestion = timedGroup.locator('[data-date-suggestion="expression"]')
    const beforeCorrection = await readResult()
    assert.equal(beforeCorrection.calls, 9)
    await timedExpression.fill(typo)
    await invalidStatus.waitFor({ state: 'visible' })
    assert.equal(await timedSuggestion.count(), 0)
    await timedExpression.press('Enter')
    assert.deepEqual(await readResult(), beforeCorrection, 'Misspelled phrase must leave the callback unchanged')
    await timedExpression.fill(correct)
    await invalidStatus.waitFor({ state: 'hidden' })
    await timedSuggestion.waitFor({ state: 'visible' })
    const suggestionText = await timedSuggestion.innerText()
    assert.match(suggestionText, /10:00\s*AM/iu)
    await capturePopup(timedSuggestion, 'suggestions', 'packaged-action-timed-suggestion.png')
    await timedExpression.press('Enter')
    await timedGroup.waitFor({ state: 'detached' })
    const corrected = await waitForResult(value => value?.calls === 10, 'corrected timed PickDate callback')
    const correctedParts = await assertLocalParts(corrected, { calls: 10, fullDay: false, parts: expected.tomorrowAtTen }, correct, true)
    await waitFor(() => active(pick), focused => focused === true, 10000)
    const timedCorrection = { typo, correct, suggestionText, localParts: correctedParts, callback: corrected,
      invalidCallbackUnchanged: true, inlineActionFocusRestored: true }
    currentExpressions = { bareDuration: { phrase: bareDuration, ...durationRecord }, trailingClock: { phrase: trailingClock, ...trailingRecord }, pickExpressions, weekdays, rejected: ambiguous, timedCorrection }
  }

  phase('date-controls-escape-to-search')
  await page.keyboard.press('Escape')
  await search.waitFor({ state: 'visible' })
  await waitFor(activeChildren, children => children.length === 0, 10000)
  assert.equal(await active(search), true)
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal, 'Date fixture changed during the flow')
  return {
    numericEscapes,
    freshEscapeReturnedToSearch: true,
    children: [child],
    identity,
    expectedLocalDays: { tomorrow: expectedDay(expected.tomorrow), nextDay: expectedDay(expected.nextDay) },
    timedDateLocalParts: timedParts,
    allDayDateLocalParts: allDayParts,
    pickDateTomorrowLocalParts: pickTomorrowParts,
    callbacks: { afterCancel: beforeCancel.calls, afterTomorrow: pickTomorrowRecord.calls, afterNoDate: clearedRecord.calls },
    expressionSuggestionShown: true,
    realSubmitFormCallbacks: currentExpressions ? 4 : 2,
    calendarGridKeyboardSelection: true,
    pickDateTomorrowAndNoDateVerified: true,
    noStaleCallbackAfterCancel: true,
    oneCommandChildObserved: true,
    backToSearchRetiredChild: true,
    sourceSealUnchanged: true,
    accessibility: {
      expression: { active: activeExpression.name, selected: activeExpression.selected },
      calendar: { active: activeDay.name, activeSelected: activeDay.selected, selected: selectedDayState.name },
      presets: { active: [initialPreset.name, activeNow.name, returnedPreset.name], selected: returnedPreset.name },
    },
    ...(currentExpressions && { currentExpressions }),
    popupSurfaces,
    screenshotsCaptured: Object.keys(popupSurfaces),
  }
}

function expectedDay(parts) {
  const [year, month, day] = parts
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}
