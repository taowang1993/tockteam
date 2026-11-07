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

export async function runDateControlsProof(page, { fixtures, phase, shot, activeChildren }) {
  const { fixture, install, identity } = fixtures
  const assertSingleChild = child => assert.deepEqual(activeChildren(), [child], 'The date view must remain owned by the one observed command child')
  const popupSurfaces = {}
  const capturePopup = async (descendant, kind, screenshot) => {
    const surface = await descendant.evaluate((element, kind) => {
      const popup = kind === 'calendar'
        ? element.closest('[data-slot="date-calendar"]')?.parentElement
        : element.closest('[data-slot="date-suggestions"]')
      if (!popup) throw Error('Date popup surface is missing')
      const pixel = document.createElement('canvas').getContext('2d')
      const background = node => {
        const color = getComputedStyle(node).backgroundColor
        pixel.clearRect(0, 0, 1, 1)
        pixel.fillStyle = color
        pixel.fillRect(0, 0, 1, 1)
        return { color, rgba: Array.from(pixel.getImageData(0, 0, 1, 1).data) }
      }
      const base = background(popup)
      const choice = background(element)
      const maxChannelDelta = Math.max(...choice.rgba.slice(0, 3).map((channel, index) => Math.abs(channel - base.rgba[index])))
      return { backgroundColor: base.color, alpha: base.rgba[3], highlight: { backgroundColor: choice.color, alpha: choice.rgba[3], maxChannelDelta } }
    }, kind)
    assert.equal(surface.alpha, 255, `${screenshot} requires an opaque popup surface (${surface.backgroundColor})`)
    assert.equal(surface.highlight.alpha, 255, `${screenshot} requires an opaque selection fill`)
    assert.ok(surface.highlight.maxChannelDelta >= 20, `${screenshot} selection fill must stand out from the popup`)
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

  const expected = await page.evaluate(() => {
    const now = new Date()
    const localDate = (offset, hour = 0) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, 0, 0, 0)
    const parts = date => [date.getFullYear(), date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()]
    const day = date => [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    return { tomorrow: day(localDate(1)), nextDay: day(localDate(2)), tomorrowAtTen: parts(localDate(1, 10)) }
  })

  phase('date-controls-form-expression')
  const expression = page.getByRole('combobox', { name: 'When Date Expression', exact: true })
  await expression.fill('tomorrow at 10am')
  const expressionSuggestion = page.getByRole('option').and(page.locator('[data-date-suggestion="expression"]'))
  await expressionSuggestion.waitFor({ state: 'visible' })
  await capturePopup(expressionSuggestion, 'suggestions', 'packaged-date-expression.png')
  assertSingleChild(child)
  await expression.press('Enter')
  const timedDate = page.locator('input[aria-label="When"]')
  await waitFor(() => timedDate.inputValue(), value => /^\d{4,6}-\d{2}-\d{2}T10:00(?::00(?:\.000)?)?$/u.test(value), 10000)
  const submit = page.getByRole('button', { name: 'Submit Dates', exact: true })
  await submit.waitFor({ state: 'visible' })
  await submit.click()
  const timedRecord = await waitForResult(value => value?.calls === 1 && typeof value.iso === 'string', 'timed Form.DatePicker callback')
  const timedParts = await assertLocalParts(timedRecord, { calls: 1, fullDay: false, parts: expected.tomorrowAtTen }, 'tomorrow at 10am', true)
  assertSingleChild(child)

  phase('date-controls-form-calendar')
  const allDay = page.getByRole('checkbox', { name: 'All Day for When', exact: true })
  await allDay.click()
  const dateField = page.locator('input[aria-label="When"]')
  await waitFor(() => dateField.getAttribute('type'), type => type === 'date', 10000)
  await waitFor(() => dateField.inputValue(), value => value === expectedDay(expected.tomorrow), 10000)
  const calendarTrigger = page.getByRole('button', { name: 'Show Calendar for When', exact: true })
  await calendarTrigger.click()
  const grid = page.getByRole('grid', { name: 'When Calendar', exact: true })
  await grid.waitFor({ state: 'visible' })
  const nextCell = grid.locator(`td[id$="-${expectedDay(expected.nextDay)}"]`)
  await nextCell.waitFor({ state: 'attached' })
  const dayButton = nextCell.getByRole('button')
  assert.equal(await dayButton.isDisabled(), false, 'The expected next calendar day must be selectable')
  await expression.press('ArrowRight')
  const activeDay = await expression.getAttribute('aria-activedescendant')
  assert.ok(activeDay?.endsWith('-' + expectedDay(expected.nextDay)), 'ArrowRight must move the calendar cursor to the expected next day')
  assert.equal(await dateField.inputValue(), expectedDay(expected.tomorrow), 'Moving the cursor must not change the selected date')
  const selectedDay = grid.locator('td[aria-selected="true"]').getByRole('button')
  await capturePopup(selectedDay, 'calendar', 'packaged-date-calendar.png')
  await expression.press('Enter')
  await waitFor(() => dateField.inputValue(), value => value === expectedDay(expected.nextDay), 10000)
  await submit.click()
  const allDayRecord = await waitForResult(value => value?.calls === 2 && typeof value.iso === 'string', 'all-day Form.DatePicker callback')
  const allDayParts = await assertLocalParts(allDayRecord, { calls: 2, fullDay: true, parts: expected.nextDay }, 'all-day calendar selection', false)
  assertSingleChild(child)

  phase('date-controls-pick-date')
  const pick = page.getByRole('button', { name: 'Pick a Date', exact: true })
  const openPicker = async () => {
    await pick.click()
    const group = page.getByRole('group', { name: 'Pick a Date', exact: true })
    await group.waitFor({ state: 'visible' })
    return group
  }
  const pickerExpression = group => group.getByRole('combobox', { name: 'Date and Time Date Expression', exact: true })

  const cancelledGroup = await openPicker()
  const beforeCancel = await readResult()
  assert.deepEqual(beforeCancel, allDayRecord, 'Opening PickDate must not change the last Form callback result')
  await cancelledGroup.getByRole('button', { name: 'Cancel', exact: true }).click()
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
  const noDateId = await noDateSuggestion.getAttribute('id')
  assert.ok(noDateId)
  assert.equal(await presetExpression.getAttribute('aria-activedescendant'), noDateId)
  await presetExpression.press('ArrowDown')
  const nowId = await noDateGroup.getByRole('option', { name: /^Now\b/u }).getAttribute('id')
  assert.ok(nowId)
  assert.equal(await presetExpression.getAttribute('aria-activedescendant'), nowId)
  await presetExpression.press('ArrowUp')
  assert.equal(await presetExpression.getAttribute('aria-activedescendant'), noDateId)
  await capturePopup(noDateSuggestion, 'suggestions', 'packaged-pick-date-suggestions.png')
  await noDateSuggestion.click()
  await noDateGroup.waitFor({ state: 'detached' })
  const clearedRecord = await waitForResult(value => value?.calls === 4 && value.iso === null, 'PickDate No Date callback')
  assert.deepEqual(clearedRecord, { calls: 4, iso: null, fullDay: false }, 'No Date must replace the prior selected Date with null')
  assertSingleChild(child)

  phase('date-controls-back-to-search')
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await search.waitFor({ state: 'visible' })
  await waitFor(activeChildren, children => children.length === 0, 10000)
  assert.deepEqual(activeChildren(), [], 'Back to Search must retire the only date command child')
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal, 'Date-controls fixture source changed during the flow')

  return {
    children: [child],
    identity,
    expectedLocalDays: { tomorrow: expectedDay(expected.tomorrow), nextDay: expectedDay(expected.nextDay) },
    timedDateLocalParts: timedParts,
    allDayDateLocalParts: allDayParts,
    pickDateTomorrowLocalParts: pickTomorrowParts,
    callbacks: { afterCancel: beforeCancel.calls, afterTomorrow: pickTomorrowRecord.calls, afterNoDate: clearedRecord.calls },
    expressionSuggestionShown: true,
    realSubmitFormCallbacks: 2,
    calendarGridKeyboardSelection: true,
    pickDateTomorrowAndNoDateVerified: true,
    noStaleCallbackAfterCancel: true,
    oneCommandChildObserved: true,
    backToSearchRetiredChild: true,
    sourceSealUnchanged: true,
    popupSurfaces,
    screenshotsCaptured: Object.keys(popupSurfaces),
  }
}

function expectedDay(parts) {
  const [year, month, day] = parts
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}
