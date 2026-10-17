import assert from 'node:assert/strict'
import { test } from 'node:test'
import vm from 'node:vm'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
// @ts-expect-error Public JavaScript helper is checked through its emitted first-party fixture.
import * as proof from '../scripts/user-raycast-open-action-proof.mjs'

test('the chosen-app proof emits a separately labeled current, legacy and awaited public command', () => {
  assert.equal(typeof proof.applicationOpenActionCommand, 'function')
  const source = proof.applicationOpenActionCommand()
  assert.doesNotThrow(() => new vm.Script(source))
  assert.match(source, /Application Open Actions/)
  assert.match(source, /responses are simulated/)
  assert.match(source, /applications are never opened/)
  assert.match(source, /Network prohibited/)
  assert.match(source, /Action.Open/)
  assert.match(source, /OpenAction/)
  assert.match(source, /await open\(direct,directApp\)/)
})

test('the chosen-app proof has its own renderer label and simulated flow', () => {
  assert.match(proof.openActionRenderer(false, 'application-open'), /isolated-application-open-actions/)
  assert.throws(() => proof.openActionRenderer(true, 'application-open'), /Invalid action proof mode/)
  assert.equal(typeof proof.verifyApplicationOpenActionFlow, 'function')
})

test('the chosen-app prepare refuses mixed native-proof modes before any fixture work', async () => {
  await assert.rejects(proof.prepareOpenActionPreview('/tmp/never-created-mixed-proof', { workEnd: Date.now() + 10000, sourceReadonlyPins: [], applicationOpenActions: true, trashActions: true }), (error: any) => error.code === 'ERR_ASSERTION' && error.message.includes('length <= 1'))
})

test('the chosen-app command preserves original targets, all selector shapes and awaited acknowledgement', async () => {
  const component = () => {}, Action = Object.assign(component, { Open: component })
  const Detail = Object.assign(component, { Metadata: Object.assign(component, { Label: component }) })
  let release: () => void = () => assert.fail('No pending application open')
  const opened: unknown[][] = [], states: any[] = [], exports: any = {}, global: any = {}
  const api = { Action, OpenAction: Action.Open, Detail, ActionPanel: component, open: (...args: unknown[]) => { opened.push(args); return new Promise<void>(resolve => { release = resolve }) } }
  const React = {
    createElement: (type: unknown, props: unknown, ...children: unknown[]) => ({ type, props: { ...(props as object), children } }),
    useState: (initial: any) => { const index = states.length; states.push(typeof initial === 'function' ? initial() : initial); return [states[index], (update: any) => { states[index] = typeof update === 'function' ? update(states[index]) : update }] },
  }
  vm.runInNewContext(proof.applicationOpenActionCommand(), { require: (name: string) => name === 'react' ? React : name === '@raycast/api' ? api : assert.fail('Unexpected import'), exports, global })
  assert.throws(() => global.fetch(), /Network prohibited/)
  const actions = exports.default().props.actions.props.children
  assert.deepEqual(opened, []); assert.equal(actions[0].type, Action.Open); assert.equal(actions[1].type, Action.Open)
  assert.equal(actions[0].props.target, 'file:///tmp/tockteam-fake-application-open-current%20file.txt')
  assert.equal(JSON.stringify(actions[0].props.application), JSON.stringify({ name: 'TockTeam Fake', path: '/Applications/TockTeam Fake.app' }))
  assert.equal(actions[1].props.application, 'com.example.TockTeamFake'); assert.equal(actions[3].props.application, '/Applications/TockTeam Fake.app')
  await actions[0].props.onOpen(actions[0].props.target); await actions[1].props.onOpen(actions[1].props.target)
  assert.equal(states[0].count, 2); assert.equal(states[0].last, 'Legacy'); assert.equal(states[1], 1)
  await assert.rejects(actions[0].props.onOpen('/changed'), /Application callback target changed/); assert.equal(states[0].count, 2)
  const pending = actions[2].props.onAction(); assert.equal(opened.length, 1)
  assert.equal(JSON.stringify(opened[0]), JSON.stringify(['./tockteam-fake-application-open-api.txt', 'TockTeam Fake']))
  assert.equal(states[0].count, 2, 'The public callback must await the simulated Host acknowledgement')
  release(); await pending; assert.equal(states[0].count, 3); assert.equal(states[0].last, 'API')
  await assert.rejects(actions[3].props.onOpen(actions[3].props.target), /Application Callback Failed/); assert.equal(states[0].count, 3)
})

test('the fixture Main admits only owned current simulated application requests and awaits their acknowledgement', async () => {
  const root = '/tmp/no-native-fixture', prepared = { scene: root + '/scene', files: [], inputPins: [], commandDigest: 'fixture-digest', nodePath: '/tmp/never-launched-node', artifact: '/tmp/never-loaded-artifact', applicationOpenActions: true, fakeApplicationOpen: true }
  const source = proof.openActionMain(root, prepared, Date.now() + 10000)
  assert.doesNotMatch(source, /shell\.|execFile|spawn\(/)
  const handlers = new Map<string, (...args: any[]) => any>(), writes = new Map<string, string>()
  let options: any, ready: () => void = () => {}, failed: (error: Error) => void = () => {}
  const running = new Promise<void>((resolve, reject) => { ready = resolve; failed = reject })
  const context = vm.createContext({
    assert, join, pathToFileURL, console,
    readFileSync: () => assert.fail('No real fixture input reads are allowed in this fake test'),
    writeFileSync: (path: string, value: string) => writes.set(path, value),
    process: { pid: 1234, argv: ['--use-mock-keychain'] }, setTimeout: () => 0, clearTimeout: () => {},
    app: { whenReady: async () => {}, on: () => {}, exit: (code: number) => failed(Error('Unexpected fixture exit ' + code)), quit: () => assert.fail('No app may quit in this fake test') },
    ipcMain: { handle: (name: string, callback: (...args: any[]) => any) => handlers.set(name, callback) },
    UserRaycastInstall: class { prepare() { return { digest: 'fixture-digest' } } approve() {} enable() {} },
    UserRaycastManager: class { constructor(value: any) { options = value } async closeOwner() {} },
    BrowserWindow: class {
      webContents = { id: 73, setWindowOpenHandler() {}, session: { setPermissionRequestHandler() {}, setPermissionCheckHandler() {} }, on() {} }
      async loadURL() {} showInactive() { ready() }
    },
  })
  vm.runInContext(source.replace(/^import[^\n]*\n/gm, ''), context); await running
  assert.equal(typeof options.openApplication, 'function')
  for (const adapter of ['openFile', 'showInFinder', 'trashPaths']) assert.equal(options[adapter], undefined)
  const owner = vm.runInContext('({webContentsId:73})', context), event = { sender: { id: 73 }, senderFrame: { url: pathToFileURL(join(prepared.scene, 'fixture.html')).href } }
  const control = (operation: string) => handlers.get('fixture-proof')!(event, operation)
  const record = () => JSON.parse(writes.get(root + '/manager-proof.json')!)
  const application = { kind: 'name', value: 'TockTeam Fake' }, target = '/tmp/tockteam-fake-application-open-target.txt'
  let current = true, settled = false
  const accepted = options.openApplication(owner, target, application, () => current).then(() => { settled = true })
  await Promise.resolve(); assert.equal(settled, false); assert.equal((await control('snapshot')).pending, true)
  assert.deepEqual(record().calls, [{ target, application }]); assert.equal(JSON.stringify(await control('snapshot')).includes('TockTeam Fake'), false)
  await control('succeed'); await accepted; assert.equal(settled, true); assert.equal((await control('snapshot')).pending, false)
  const refused = options.openApplication(owner, target, application, () => current)
  await control('fail'); await assert.rejects(refused, /Fixture Application Opening Unavailable/); assert.equal(record().calls.length, 2)
  current = false; await assert.rejects(options.openApplication(owner, target, application, () => current)); assert.equal(record().calls.length, 2)
  current = true; await assert.rejects(options.openApplication({}, target, application, () => current)); assert.equal(record().calls.length, 2)
  const late = options.openApplication(owner, target, application, () => current); current = false
  await control('succeed'); await assert.rejects(late); assert.equal(record().calls.length, 3, 'A late refusal must not replay the request')
  assert.deepEqual(record().errors, []); await control('close-owner'); assert.equal(record().cleanup, true)
})
