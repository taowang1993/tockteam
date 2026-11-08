import assert from 'node:assert/strict'
import test from 'node:test'
import { colorPickerMenu } from '../src/user-raycast-menu.ts'
// @ts-expect-error The same first-party functions are serialized into the owned Main.
import { createReviewedGuardTrace, createReviewedBrewMenu, verifyReviewedGuardTrace } from '../scripts/raycast-reviewed-installed-guards.mjs'
// @ts-expect-error The Color Picker tray stand-in runs only in the owned proof Main.
import { createReviewedColorMenu, reviewedFixtureColor } from '../scripts/raycast-reviewed-installed-color-menu.mjs'

const identity = { extensionId: 'slack', sessionId: 'fixture-session' }
const frame = (type: string, extra: Record<string, unknown> = {}) => JSON.stringify({ ...identity, type, ...extra }) + '\n'

test('reviewed startup evidence binds split traffic to one child and omits payloads', () => {
  const frames: unknown[] = []
  const trace = createReviewedGuardTrace(identity, (value: unknown) => frames.push(value))
  const request = frame('oauth-credentials', { requestId: 'oauth-1', request: { kind: 'registration', providerId: 'fixture', token: 'never recorded' } })
  trace.read('child', request.slice(0, 12))
  trace.read('child', request.slice(12))
  trace.read('main', frame('oauth-result', { requestId: 'oauth-1', succeeded: false, message: 'OAuth provider registration is unavailable' }))
  trace.read('child', frame('error', { message: 'Error: OAuth provider registration is unavailable' }))
  trace.finish()
  assert.equal(JSON.stringify(frames).includes('never recorded'), false)
  assert.equal(verifyReviewedGuardTrace('slack/search', frames).kind, 'oauth-registration-refused')
  assert.throws(() => verifyReviewedGuardTrace('slack/search', [...frames, { direction: 'child', type: 'ready' }]), /before Ready/u)
  assert.throws(() => trace.read('child', frame('ready', { sessionId: 'other' })), /identity/u)
})

test('reviewed startup evidence distinguishes a credential read refusal from provider registration', () => {
  const frames: unknown[] = []
  const trace = createReviewedGuardTrace(identity, (value: unknown) => frames.push(value))
  trace.read('child', frame('oauth-credentials', { requestId: 'oauth-1', request: { kind: 'get', providerId: 'fixture' } }))
  trace.read('main', frame('oauth-result', { requestId: 'oauth-1', succeeded: false, message: 'OAuth credentials are unavailable' }))
  trace.read('child', frame('error', { message: 'Error: OAuth credentials are unavailable' }))
  trace.finish()
  assert.equal(verifyReviewedGuardTrace('slack/search', frames).kind, 'oauth-credentials-refused')
  assert.throws(() => verifyReviewedGuardTrace('slack/search', [...frames, { direction: 'child', type: 'oauth-credentials', kind: 'other' }]), /first OAuth request/u)
})

test('the saved-color action binds the clipboard refusal to the exact request, revision, and fixture', () => {
  const identity = { extensionId: 'color-picker', sessionId: 'fixture-color-session', fixtureColor: '#3B82F6' }
  const frames: unknown[] = []
  const trace = createReviewedGuardTrace(identity, (entry: unknown) => frames.push(entry))
  const child = (type: string, data: Record<string, unknown> = {}) => JSON.stringify({
    type, extensionId: identity.extensionId, sessionId: identity.sessionId, ...data,
  }) + '\n'
  const action = { eventId: 'fixture-color-action', revision: 2 }
  trace.read('child', child('ready'))
  trace.read('main', JSON.stringify({ type: 'event', kind: 'action', sessionId: identity.sessionId, ...action }) + '\n')
  trace.read('child', child('native', { ...action, requestId: 'native-1', kind: 'copy', text: identity.fixtureColor }))
  const response = { type: 'native-result', ...action, requestId: 'native-1', succeeded: false, message: 'Copy is unavailable for this owner' }
  assert.throws(() => trace.read('main', JSON.stringify({ ...response, revision: 1 }) + '\n'), /owned color request/u)
  trace.read('main', JSON.stringify(response) + '\n')
  trace.read('child', child('outcome', { ...action, succeeded: false, message: 'Error: Copy is unavailable for this owner' }))
  trace.finish()
  assert.equal(verifyReviewedGuardTrace('color-picker/menu-bar', frames).kind, 'saved-color-copy-refused')
  assert.equal(JSON.stringify(frames).includes(identity.fixtureColor), false)
  assert.throws(() => trace.read('main', JSON.stringify(response) + '\n'), /owned color request/u)
})

test('the inert Color Picker tray invokes only the current saved fixture and retires once', async () => {
  const ordinary: string[] = [], calls: string[] = [], events: unknown[] = []
  const bridge = createReviewedColorMenu({
    Tray: class { constructor() { ordinary.push('tray') } },
    Menu: { buildFromTemplate: () => ordinary.push('menu') },
    clipboard: { writeText: () => assert.fail('System clipboard reached') },
  }, reviewedFixtureColor, (entry: unknown) => events.push(entry))
  new bridge.Tray()
  bridge.Menu.buildFromTemplate([])
  assert.deepEqual(ordinary, ['tray', 'menu'])
  bridge.admit()
  assert.throws(() => bridge.clipboard.writeText(reviewedFixtureColor), /cannot reach the system clipboard/u)
  const tray = new bridge.Tray()
  tray.setToolTip('Color Picker')
  assert.throws(() => tray.setContextMenu({}), /own inert projection/u)
  assert.throws(() => bridge.Menu.buildFromTemplate([{ label: 'Pick Color', enabled: true }]))
  const root = { children: [{ type: 'raycast-menu-bar', children: [{ type: 'raycast-menu-section', props: { title: 'Favorites' },
    children: [{ type: 'raycast-menu-item', props: { title: reviewedFixtureColor, actionEventId: 'color' } }] }] }] }
  const projected = (scope: string) => bridge.Menu.buildFromTemplate(colorPickerMenu(root, id => calls.push(scope + ':' + id)))
  tray.setContextMenu(projected('stale'))
  tray.setContextMenu(bridge.Menu.buildFromTemplate(colorPickerMenu(undefined, () => assert.fail('No saved color'))))
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(calls, [])
  tray.setContextMenu(projected('current'))
  await new Promise<void>(resolve => setImmediate(resolve))
  tray.setContextMenu(projected('repeat'))
  tray.destroy()
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(calls, ['current:color'])
  assert.deepEqual(ordinary, ['tray', 'menu'])
  assert.deepEqual(events.at(-1), { type: 'close' })
  assert.throws(() => tray.destroy(), /already closed/u)
})

test('the inert Brew menu requests Start only for the current fixture service', async () => {
  const clicks: unknown[][] = [], events: unknown[] = []
  const menu = createReviewedBrewMenu((...args: unknown[]) => clicks.push(args), (event: unknown) => events.push(event))
  const action = { kind: 'item', title: 'Start', eventId: 'start-id', children: [] }
  const model = { title: '', tooltip: 'Homebrew Services', generation: 'generation-1', loading: false, rows: [
    { kind: 'item', title: 'Start All', eventId: 'all-id', children: [] },
    { kind: 'submenu', title: 'fixture-service', eventId: '', children: [action] },
  ] }
  menu.update(JSON.stringify({ ...model, loading: true }))
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(clicks, [])
  menu.update(JSON.stringify(model))
  menu.update(JSON.stringify({ ...model, generation: 'generation-2' }))
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(clicks, [['generation-2', 'start-id', 'left-click']])
  menu.close()
  assert.throws(() => menu.update(JSON.stringify(model)), /closed/u)
  assert.ok(events.length >= 3)
})
