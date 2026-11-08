import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { waitFor } from './launcher-packaged-smoke.mjs'

const brewKey = 'brew/services-menu'
export const reviewedGuardModes = new Map([
  ['google-chrome/new-window', 'no-view'],
  ['color-picker/pick-color', 'no-view'],
  ['google-translate/instant-translate-copy', 'no-view'],
  ['slack/search', 'view'],
  ['notion/search-page', 'view'],
  ['spotify-player/nowPlayingMenuBar', 'menu-bar'],
  [brewKey, 'menu-bar'],
])

// The next three functions are also serialized into the authenticated paused Main.
export function createReviewedGuardTrace(identity, note) {
  const assert = process.getBuiltinModule('node:assert/strict')
  const pending = { main: '', child: '' }
  let count = 0
  return {
    read(direction, chunk) {
      assert.ok(Object.hasOwn(pending, direction))
      pending[direction] += chunk
      assert.ok(Buffer.byteLength(pending[direction]) <= 2 * 1024 * 1024, 'Reviewed frame exceeds the capture limit')
      const lines = pending[direction].split('\n')
      pending[direction] = lines.pop()
      for (const line of lines) {
        assert.ok(++count <= 128, 'Too many reviewed command frames')
        const frame = JSON.parse(line)
        assert.ok(frame.sessionId === identity.sessionId && (frame.extensionId === identity.extensionId
          || direction === 'main' && frame.extensionId === undefined), 'Reviewed frame identity differs from the spawned child')
        assert.equal(typeof frame.type, 'string')
        const { type, requestId, eventId, succeeded } = frame
        const entry = { direction, type }
        if (typeof requestId === 'string') entry.requestId = requestId.slice(0, 128)
        if (typeof eventId === 'string') entry.eventId = eventId.slice(0, 128)
        if (typeof succeeded === 'boolean') entry.succeeded = succeeded
        if (type === 'event') entry.kind = frame.kind === 'menuAction' ? 'menuAction' : 'other'
        if (type === 'oauth-credentials') {
          const kind = frame.request?.kind
          entry.kind = kind === 'registration' || kind === 'get' ? kind : 'other'
        }
        if (type === 'hud-presentation' && typeof frame.request?.title === 'string') entry.title = frame.request.title.slice(0, 512)
        if (typeof frame.message === 'string' && (type === 'error' || type === 'outcome' || type.endsWith('-result'))) entry.message = frame.message.slice(0, 512)
        note(entry)
      }
    },
    finish() { assert.deepEqual(pending, { main: '', child: '' }, 'Reviewed protocol ended on a partial frame') },
  }
}

export function createReviewedBrewMenu(click, note) {
  const assert = process.getBuiltinModule('node:assert/strict')
  let closed = false, clicked = false, scheduled, current
  const fixtureStart = model => {
    if (model.tooltip !== 'Homebrew Services' || model.loading || model.placeholder || model.busy) return undefined
    const services = model.rows.filter(row => row.kind === 'submenu' && row.title === 'fixture-service')
    if (services.length !== 1) return undefined
    const actions = services[0].children.filter(row => row.kind === 'item' && row.title === 'Start' && row.eventId)
    if (actions.length === 1) return actions[0].eventId
  }
  return {
    update(wire) {
      assert.ok(!closed, 'Reviewed Brew menu is closed')
      current = JSON.parse(wire)
      assert.ok(Array.isArray(current.rows) && typeof current.generation === 'string')
      const eventId = fixtureStart(current)
      note({ type: 'projection', tooltip: current.tooltip, title: current.title, loading: current.loading, fixtureStart: eventId })
      if (!eventId || clicked || scheduled) return
      scheduled = setImmediate(() => {
        scheduled = undefined
        const eventId = fixtureStart(current)
        if (closed || !eventId) return
        clicked = true
        note({ type: 'action', generation: current.generation, eventId, service: 'fixture-service', title: 'Start' })
        click(current.generation, eventId, 'left-click')
      })
    },
    close() {
      assert.ok(!closed, 'Reviewed Brew menu already closed')
      closed = true
      clearImmediate(scheduled)
      note({ type: 'close' })
    },
  }
}

export function captureReviewedGuardChild(child, target, options, fixture, createTrace) {
  const assert = process.getBuiltinModule('node:assert/strict')
  const fs = process.getBuiltinModule('node:fs')
  const { join } = process.getBuiltinModule('node:path')
  const sessionId = options.env.TOCKTEAM_USER_RAYCAST_SESSION
  assert.match(sessionId, /^[0-9a-f-]{36}$/u)
  assert.ok(child.pid && child.stdout && child.stdin)
  const journal = join(fixture, `main-${child.pid}.jsonl`)
  fs.writeFileSync(journal, JSON.stringify({ type: 'birth', key: target.folder + '/' + target.command,
    pid: child.pid, parent: process.pid, sessionId, workspace: options.cwd }) + '\n', { flag: 'wx', mode: 0o600 })
  const note = entry => fs.appendFileSync(journal, JSON.stringify(entry) + '\n')
  const trace = createTrace({ sessionId, extensionId: target.extensionId }, note)
  let traceFailed = false
  const observe = run => {
    if (traceFailed) return
    try { run() } catch (error) {
      traceFailed = true
      note({ type: 'trace-error', message: String(error) })
    }
  }
  child.once('spawn', () => note({ type: 'spawn' }))
  child.once('error', error => note({ type: 'trace-error', message: String(error) }))
  child.stdout.setEncoding('utf8').on('data', chunk => observe(() => trace.read('child', chunk)))
  const write = child.stdin.write
  child.stdin.write = function reviewedCommandWrite(chunk) {
    const result = Reflect.apply(write, this, arguments)
    observe(() => trace.read('main', chunk))
    return result
  }
  child.once('close', (code, signal) => {
    observe(() => trace.finish())
    note({ type: 'close', code, signal })
  })
}

export function verifyReviewedGuardTrace(key, frames) {
  const mode = reviewedGuardModes.get(key)
  assert.ok(mode, 'Unknown reviewed command ' + key)
  const find = (direction, type, match = () => true) => frames.find(frame => frame.direction === direction && frame.type === type && match(frame))
  const exchange = (requestType, responseType, match, denial) => {
    const request = find('child', requestType, match)
    assert.ok(request?.requestId, key + ' did not request ' + requestType)
    const response = find('main', responseType, frame => frame.requestId === request.requestId)
    assert.ok(response && frames.indexOf(response) > frames.indexOf(request), key + ' lacks its owned reply to ' + requestType)
    if (denial !== undefined) {
      assert.equal(response.succeeded, false, key + ' unexpectedly passed ' + requestType)
      assert.equal(response.message, denial)
    }
    return { request, response }
  }
  const ready = find('child', 'ready')
  if (key === brewKey) {
    const action = find('main', 'event', frame => frame.kind === 'menuAction')
    const hud = exchange('hud-presentation', 'hud-result', frame => frame.title === 'Started fixture-service')
    const outcome = find('child', 'outcome', frame => frame.eventId === action?.eventId)
    assert.ok(ready && action && outcome && frames.indexOf(action) > frames.indexOf(ready)
      && frames.indexOf(hud.request) > frames.indexOf(action) && frames.indexOf(outcome) > frames.indexOf(hud.response))
    assert.equal(typeof hud.response.succeeded, 'boolean')
    if (!hud.response.succeeded) assert.equal(hud.response.message, 'HUD is unavailable for this owner')
    return { kind: 'brew-fixture-action', action, hud, outcome }
  }
  if (mode !== 'no-view') {
    assert.equal(ready, undefined, key + ' must stop before Ready')
    const requests = frames.filter(frame => frame.direction === 'child' && frame.type === 'oauth-credentials')
    assert.equal(requests.length, 1, key + ' must stop after its first OAuth request')
    const requestKind = requests[0].kind
    assert.ok(requestKind === 'get' || requestKind === 'registration', key + ' must only read credentials or registration')
    const registration = requestKind === 'registration'
    const denial = registration ? 'OAuth provider registration is unavailable' : 'OAuth credentials are unavailable'
    const oauth = exchange('oauth-credentials', 'oauth-result', frame => frame.kind === requestKind, denial)
    const error = find('child', 'error', frame => frame.message === 'Error: ' + denial)
    assert.ok(error && frames.indexOf(error) > frames.indexOf(oauth.response), key + ' did not report the OAuth refusal')
    return { kind: registration ? 'oauth-registration-refused' : 'oauth-credentials-refused', oauth, error }
  }
  const selection = key === 'google-translate/instant-translate-copy'
  const guard = selection
    ? exchange('selection-read', 'selection-result', undefined, 'Selection is unavailable for this owner')
    : exchange('window-close', 'window-result', undefined, 'Window closing is unavailable or no longer current')
  const hudTitle = selection ? 'No text selected. Please select text to translate.'
    : key === 'google-chrome/new-window' ? '❌ Failed opening a new Google Chrome window' : undefined
  const hud = hudTitle ? exchange('hud-presentation', 'hud-result', frame => frame.title === hudTitle, 'HUD is unavailable for this owner') : undefined
  const outcome = find('child', 'outcome', frame => frame.eventId === 'run' && frame.succeeded === false)
  assert.ok(ready && outcome && frames.indexOf(guard.request) > frames.indexOf(ready)
    && frames.indexOf(outcome) > frames.indexOf(hud?.response ?? guard.response), key + ' did not settle after its guard')
  return { kind: selection ? 'selection-refused' : 'window-close-refused', guard, hud, outcome }
}

const readLines = path => readFileSync(path, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line))
const targetKey = row => row.folder + '/' + row.command

export async function runReviewedInstalledGuards(page, { fixtures, record, phase, observeChildren, appPid }) {
  const { rows, plan, fixture } = fixtures
  assert.deepEqual(JSON.parse(readFileSync(join(fixture, 'armed.json'))), { pid: appPid })
  assert.deepEqual(observeChildren(), [])
  const search = page.locator('#launcher-search')
  const back = page.getByRole('button', { name: 'Back to Search', exact: true })
  const inputs = page.locator('[data-launcher-command-inputs]')
  const started = () => readdirSync(fixture).filter(name => /^main-\d+\.jsonl$/u.test(name)).sort()
  for (const key of reviewedGuardModes.keys()) {
    const row = rows.find(row => targetKey(row) === key)
    assert.ok(plan.targets.some(target => targetKey(target) === key && target.digest === row.digest))
    const run = { row }
    record.runs.push(run)
    phase('reviewed-guard-' + row.folder)
    const previous = started()
    const result = page.getByRole('option').and(page.locator(`[data-result-id="user-raycast:${row.id}:${row.command}"]`))
    await search.fill(row.title)
    const label = result.locator('strong').first()
    await label.waitFor({ state: 'visible' })
    assert.equal(await label.textContent(), row.title)
    await result.click()
    await result.and(page.locator('[aria-selected="true"]')).waitFor()
    if (row.mode === 'menu-bar') await inputs.getByRole('status')
      .getByText('This menu saves these inputs, including passwords, on this Mac.', { exact: true }).waitFor()
    else await inputs.waitFor({ state: 'hidden' })
    await search.press('Enter')
    let journal
    try {
      journal = await waitFor(() => {
        const newFiles = started().filter(name => !previous.includes(name))
        assert.ok(newFiles.length <= 1, 'The selected row spawned multiple children')
        return newFiles[0]
      }, Boolean, 10000)
    } catch (error) {
      run.launchStatus = await page.locator('#launcher-status').textContent({ timeout: 1000 }).catch(() => null)
      throw new Error(key + ' did not produce an owned child receipt', { cause: error })
    }
    const path = join(fixture, journal)
    const frames = await waitFor(() => readLines(path), entries => entries.some(entry => entry.type === 'trace-error'
      || entry.type === 'close' || key === brewKey && entry.type === 'outcome'), 15000)
    run.frames = frames
    const [birth] = frames
    assert.equal(birth.type, 'birth')
    assert.equal(birth.parent, appPid)
    assert.equal(birth.key, key)
    assert.equal(journal, `main-${birth.pid}.jsonl`)
    assert.ok(frames.some(frame => frame.type === 'spawn'))
    assert.deepEqual(frames.filter(frame => frame.type === 'trace-error'), [])
    run.pid = birth.pid
    run.receipt = JSON.parse(readFileSync(join(fixture, `child-${birth.pid}.json`)))
    assert.deepEqual(run.receipt, { row, workspace: birth.workspace, pid: birth.pid })
    run.controls = readLines(join(fixture, `controls-${birth.pid}.jsonl`))
    assert.ok(run.controls.every(entry => entry.pid === birth.pid && entry.allowed === true && entry.kind === 'process'))
    if (key !== brewKey) {
      assert.deepEqual(run.controls, [], key + ' must stop before process or network calls')
      if (await back.isVisible()) await back.click()
      await search.waitFor()
      await waitFor(observeChildren, children => children.length === 0, 10000)
    }
  }
}

export function finishReviewedInstalledGuards(fixtures, record, witnesses) {
  assert.equal(record.runs.length, reviewedGuardModes.size)
  const { fixture } = fixtures
  for (const run of record.runs) {
    const frames = readLines(join(fixture, `main-${run.pid}.jsonl`))
    assert.deepEqual(frames.filter(frame => frame.type === 'trace-error'), [])
    assert.equal(frames.filter(frame => frame.type === 'close').length, 1)
    assert.equal(frames.at(-1).type, 'close')
    run.frames = frames
    run.exit = frames.at(-1)
    run.controls = readLines(join(fixture, `controls-${run.pid}.jsonl`))
  }
  assert.ok(witnesses.every(witness => record.runs.some(run => run.pid === witness.pid && run.frames[0].parent === witness.parent)))
  const receipts = readdirSync(fixture).filter(name => /^main-\d+\.jsonl$/u.test(name)).sort()
  assert.deepEqual(receipts, record.runs.map(run => `main-${run.pid}.jsonl`).sort())
  record.childWitnesses = witnesses
  record.brewMenu = readLines(join(fixture, 'brew-menu.jsonl'))
  assert.equal(record.brewMenu.filter(entry => entry.type === 'close').length, 1)
  assert.equal(record.brewMenu.at(-1).type, 'close')
  for (const run of record.runs) {
    const key = targetKey(run.row)
    run.evidence = verifyReviewedGuardTrace(key, run.frames)
    if (key !== brewKey) {
      assert.deepEqual(run.controls, [], key + ' must stop before process or network calls')
      continue
    }
    const serviceStart = join(run.receipt.workspace, 'fixture-brew/bin/brew') + ' services start fixture-service'
    assert.ok(run.controls.every(entry => entry.pid === run.pid && entry.allowed === true && entry.kind === 'process'))
    assert.equal(run.controls.filter(entry => entry.method === 'exec' && entry.file === serviceStart).length, 1)
    const { eventId } = run.evidence.action
    assert.ok(record.brewMenu.some(entry => entry.type === 'projection' && entry.tooltip === 'Homebrew Services' && entry.fixtureStart === eventId))
    assert.deepEqual(record.brewMenu.filter(entry => entry.type === 'action').map(entry => entry.eventId), [eventId])
  }
}
