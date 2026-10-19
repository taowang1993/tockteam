import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
// @ts-expect-error First-party JavaScript proof helper.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'

const selectionAt = (root: string) => new UserRaycastInstallSelection({ catalog: new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'installed') }), close: async () => {}, blocked: () => false })
const evaluate = (text: string, context: object) => runInNewContext(ts.transpileModule(`(${text})`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText, Object.assign(context, { Error }))

test('production Main state projects approved argument metadata and an honest unavailable result without importing code', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-arguments-main-')), source = join(root, 'source'); mkdirSync(source); t.after(() => rmSync(root, { recursive: true, force: true }))
  const install = new UserRaycastInstall(join(root, 'installed'))
  const write = (argument: object) => { writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'argument-main', title: 'Offline', commands: [{ name: 'show', mode: 'view', arguments: [argument] }] })); writeFileSync(join(source, 'show.js'), "throw Error('Metadata must remain inert')") }
  const state = evaluate(argumentMainBindings().state, { userRaycastSelection: selectionAt(root), userRaycastRegistry: undefined, quitting: false, launcherOwnerGeneration: 0 })
  write({ name: 'query', type: 'text', required: true }); const first = install.prepare(source, 'show')
  assert.equal((await state()).launch, undefined); install.approve(first.digest)
  const approved = await state()
  assert.equal(approved.launch!.digest, first.digest); assert.equal(approved.launch!.arguments[0]!.required, true); assert.equal(isUserRaycastStatus(approved), true)
  write({ name: 'query', type: 'unsupported' }); const second = install.prepare(source, 'show'); install.approve(second.digest)
  const unavailable = await state(); assert.equal(unavailable.launch, undefined); assert.match(unavailable.launchError, /unsupported argument metadata/); assert.equal(isUserRaycastStatus(unavailable), true)
})

test('oversized implicit option labels keep installed management available with an honest command error', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-arguments-label-')), source = join(root, 'source'); mkdirSync(source); t.after(() => rmSync(root, { recursive: true, force: true }))
  const install = new UserRaycastInstall(join(root, 'installed'))
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'argument-label', title: 'Offline', commands: [{ name: 'show', mode: 'view', arguments: [{ name: 'category', type: 'dropdown', data: [{ value: 'x'.repeat(513) }] }] }] }))
  writeFileSync(join(source, 'show.js'), "throw Error('Metadata must remain inert')")
  const candidate = install.prepare(source, 'show'); install.approve(candidate.digest); install.enable()
  const state = await evaluate(argumentMainBindings().state, { userRaycastSelection: selectionAt(root), userRaycastRegistry: undefined, quitting: false, launcherOwnerGeneration: 0 })()
  assert.equal(isUserRaycastStatus(state), true, 'An unsupported command must not break the entire management response')
  assert.equal(state.installed, true); assert.equal(state.enabled, true); assert.equal(state.launch, undefined)
  assert.match(state.launchError, /unsupported argument metadata/)
})

test('production Main dispatch passes only values and reviewed digest; active menu input changes are not silently ignored', async () => {
  const calls: unknown[][] = [], context = { userRaycastSelection: { busy: false, install: { status: () => ({ mode: 'menu-bar' as string | undefined }) } }, userRaycastSourceBusy: false, userRaycast: { menuActive: false, start: async (...args: unknown[]) => { calls.push(args) } } }
  const open = evaluate(argumentMainBindings().open, context), owner = { webContentsId: 31 }, digest = 'a'.repeat(64), request = { digest, arguments: { query: '  Étude 李 🙂  ' } }
  await open(owner, request)
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [[owner, { arguments: request.arguments }, digest]])
  context.userRaycastSourceBusy = true; await assert.rejects(open(owner, request), /unavailable or busy/); context.userRaycastSourceBusy = false
  context.userRaycast.menuActive = true; await assert.rejects(open(owner, request), /already active/); await open(owner); assert.equal(calls.length, 1)
  context.userRaycast.menuActive = false; await open(owner); assert.equal(calls.length, 2); assert.equal(calls[1]![1], undefined); assert.equal(calls[1]![2], undefined)
  context.userRaycast.menuActive = true; context.userRaycastSelection.install.status = () => ({ mode: undefined }); await open(owner, request); assert.equal(calls.length, 3, 'A separate active menu cannot prevent opening a foreground primary')
})
