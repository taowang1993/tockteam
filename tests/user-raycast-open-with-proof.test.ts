import assert from 'node:assert/strict'
import { test } from 'node:test'
import vm from 'node:vm'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
// @ts-expect-error First-party proof builder; no app or subprocess is launched here.
import * as proof from '../scripts/user-raycast-open-action-proof.mjs'

test('the shared action proof provides a labeled modern/legacy Open With command', () => {
  assert.equal(typeof proof.openWithActionCommand, 'function')
  const source = proof.openWithActionCommand()
  assert.doesNotThrow(() => new vm.Script(source)); assert.match(source, /Action.OpenWith/); assert.match(source, /OpenWithAction/)
  assert.match(source, /responses are simulated/); assert.match(source, /never opened/)
})

test('the shared proof binds finite fake application reads without adding any native capability', async () => {
  const root = '/tmp/inert-open-with-proof', prepared = { scene: root+'/scene', files: [], inputPins: [], commandDigest: 'digest', nodePath: '/tmp/not-run', artifact: '/tmp/not-loaded', applicationOpenActions: true, openWithActions: true }
  const handlers = new Map<string, (...args: any[]) => any>()
  let options: any, ready!: () => void, failed!: (error: Error) => void
  const running = new Promise<void>((resolve, reject) => { ready = resolve; failed = reject })
  const context = vm.createContext({ assert, join, pathToFileURL, console, process: { pid: 1234, argv: ['--use-mock-keychain'] }, setTimeout: (callback: () => void, milliseconds: number) => { if (milliseconds === 1500) callback(); return 0 }, clearTimeout: () => {},
    readFileSync: () => assert.fail('Input reads prohibited'), writeFileSync: () => {},
    app: { whenReady: async () => {}, on() {}, exit: (code: number) => failed(Error('Unexpected exit '+code)), quit: () => assert.fail('No app may quit') },
    ipcMain: { handle: (name: string, fn: (...args: any[]) => any) => handlers.set(name, fn) },
    UserRaycastInstall: class { prepare() { return { digest: 'digest' } } approve() {} enable() {} },
    UserRaycastManager: class { constructor(value: any) { options = value } async closeOwner() {} send() { return Promise.resolve('Field Acknowledged') } },
    BrowserWindow: class { webContents = { id: 73, setWindowOpenHandler() {}, session: { setPermissionRequestHandler() {}, setPermissionCheckHandler() {} }, on() {} }; async loadURL() {} showInactive() { ready() } },
  })
  vm.runInContext(proof.openActionMain(root, prepared, Date.now()+10000).replace(/^import[^\n]*\n/gm, ''), context); await running
  assert.equal(typeof options.applicationLookup, 'function', 'The chooser proof must bind its fake read provider')
  const owner = vm.runInContext('({webContentsId:73})', context), request = vm.runInContext('({kind:"suitable",path:"/private/tockteam-fake-open-with-file.txt"})', context)
  const event = { sender: { id: 73 }, senderFrame: { url: pathToFileURL(join(prepared.scene, 'fixture.html')).href } }, signal = new AbortController().signal
  const read = options.applicationLookup(owner, request, () => true, signal)
  const control = (op: string) => handlers.get('fixture-proof')!(event, op)
  assert.equal((await control('snapshot')).lookupPending, true); await control('lookup-ready')
  const result = await read; assert.equal(result.length, 2); assert.equal(result[0].name, 'Cobalt Editor')
  await control('lookup-fail'); await assert.rejects(options.applicationLookup(owner, request, () => true, signal), /Private fixture/)
  await assert.rejects(options.applicationLookup(owner, request, () => false, signal)); await assert.rejects(options.applicationLookup({}, request, () => true, signal))
  assert.equal((await control('snapshot')).calls, 0)
  assert.equal(await handlers.get('fixture-event')!(event, { kind: 'searchChanged' }), 'Field Acknowledged', 'The rendered search must await the actual field acknowledgement')
})
