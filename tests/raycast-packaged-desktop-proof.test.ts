import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { chmodSync, existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { cp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { finished } from 'node:stream/promises'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import ts from 'typescript'
// @ts-expect-error Reusable first-party private app proof helper.
const { readPrivateMacProof, packagedProofFailure, recordPackagedMainFaults, installPackagedNativeLoad, verifyPackagedSymbolJobs, createPrivateMacInstallation, createPackagedProofProgress, supervisePackagedProof, packagedProofFiles, packagedProofScene, observePackagedExtensionChildren, assertOwnedFilePickerMode, assertOwnedPreferencePickersMode, assertOwnedKeyboardSessionMode, assertKeyboardSessionExtendedDisplayMode, assertOwnedApplicationOpenMode, assertOwnedClipboardMode, assertFinderConfirmationCancelMode, assertFinderConfirmationPrimaryMode } = await import('../scripts/raycast-packaged-desktop-proof.mjs')
const { superviseMainDisplayCapture } = await import('../scripts/tocktutor-main-display-proof.mjs')
// First-party installer with an inert signature-free fixture check.
const { validateMacBundle } = await import('../scripts/install-mac.mjs')
// @ts-expect-error First-party no-follow bundle seal.
const { fingerprintMacBundle } = await import('../scripts/raycast-private-bundle.mjs')
// @ts-expect-error Proof-only spawn control runs before the packaged Main entry point.
const { assertReviewedInstalledPackage, reviewedInstalledPackage, reviewedInstalledSpawnArgs, reviewedUnexpectedDenials } = await import('../scripts/raycast-reviewed-installed-proof-scene.mjs')
// @ts-expect-error First-party bundled archive proof admission.
const { readBundledInstalledInputs } = await import('../scripts/raycast-bundled-installed-proof-scene.mjs')

const repo=resolve(import.meta.dirname,'..')
const packageRequire=createRequire(import.meta.url)
const packageBuilderRequire=createRequire(packageRequire.resolve('electron-builder'))
const packageAsar=packageBuilderRequire('@electron/asar') as { createPackage(source:string,destination:string):Promise<NodeJS.WritableStream> }

test('packaged proof retains the launch and cleanup errors inside an aggregate failure', async () => {
  const startup = new Error('Private app never became ready')
  const teardown = new Error('Owned process shutdown could not be confirmed')
  await assert.rejects(superviseMainDisplayCapture({
    capture: async () => { throw startup },
    inspect: () => {},
    stop: () => {},
    cleanup: async () => { throw teardown },
  }), error => {
    assert.ok(error instanceof AggregateError)
    const record = packagedProofFailure(error)
    assert.equal(record.failure, error.stack)
    assert.match(record.failureDetails, /Private app never became ready/u)
    assert.match(record.failureDetails, /Owned process shutdown could not be confirmed/u)
    return true
  })
  assert.deepEqual(packagedProofFailure(startup), { failure: startup.stack })
})

async function exerciseManualFilePickerWindow(options: { owned?: boolean; rejectUpdate?: boolean; ignoreUpdate?: boolean } = {}) {
  const source=readFileSync(join(repo,'scripts/raycast-packaged-desktop-proof.mjs'),'utf8')
  const begin=source.indexOf('    if(savedMenuRestoreOnly||systemUrlPermissionOnly)')
  const end=source.indexOf('    launched.assertRendererCdp();',begin)
  assert.ok(begin>=0&&end>begin)
  const values: Record<string, unknown>={'window.hideWindowOn':['blur','escapePressed']}
  const calls: string[]=[]
  let visible=false
  const settings={
    getSnapshot: async()=>{calls.push('snapshot');return {values:structuredClone(values)}},
    updateSetting: async(key: string,value: unknown)=>{
      calls.push('update:'+key)
      if(options.rejectUpdate)return {ok:false}
      if(!options.ignoreUpdate)values[key]=structuredClone(value)
      return {ok:true}
    },
  }
  const launcher={settings,show:async()=>{calls.push('show');visible=true;return {visible:true}}}
  const session: Record<string,unknown>={}
  const execute=()=>runInNewContext('(async()=>{'+source.slice(begin,end)+'})()',{
    savedMenuRestoreOnly:false,systemUrlPermissionOnly:false,coldCommandLinkOnly:false,
    keyboardSessionOnly:false,ownedFilePickerOnly:options.owned!==false,foregroundPicker:options.owned!==false,session,
    launched:{workbench:{evaluate:(expression: string)=>runInNewContext(expression,{window:{dshDesktop:{launcher}}})}},
  })
  return {execute,calls,values,session,blur:()=>{if((values['window.hideWindowOn'] as string[]).includes('blur'))visible=false;return visible}}
}

test('owned FilePicker private test window stays visible while the operator reads instructions', async()=>{
  const proof=await exerciseManualFilePickerWindow()
  await proof.execute()
  assert.deepEqual(proof.values['window.hideWindowOn'],[])
  assert.equal(proof.blur(),true,'Returning to instructions must not hide the disposable test window')
  assert.deepEqual(proof.calls,['snapshot','update:window.hideWindowOn','snapshot','show'])
  const ordinary=await exerciseManualFilePickerWindow({owned:false})
  await ordinary.execute()
  assert.deepEqual(ordinary.calls,['show'])
  assert.deepEqual(ordinary.values['window.hideWindowOn'],['blur','escapePressed'])
})

test('owned FilePicker private window preparation refuses rejected or ineffective settings updates', async()=>{
  for(const options of [{rejectUpdate:true},{ignoreUpdate:true}]){
    const proof=await exerciseManualFilePickerWindow(options)
    await assert.rejects(proof.execute(),/private FilePicker window/iu)
    assert.equal(proof.calls.includes('show'),false)
  }
})

test('owned FilePicker extended display marker is exclusive and boolean',()=>{
  const admitted={scene:'owned-file-picker',foregroundMainDisplayApproved:true,mainDisplayAuthorized:true,
    disposableInstalled:true,singleInstall:true,inputRoot:'/private/tmp/raycast-owned-file-picker-inputs.noindex-Fixture',extendedDisplay:true}
  assert.equal(assertOwnedFilePickerMode(admitted),true)
  assert.throws(()=>assertOwnedFilePickerMode({scene:'form-editing',extendedDisplay:true}),/extended display.*exclusive/iu)
  assert.throws(()=>assertOwnedFilePickerMode({...admitted,extendedDisplay:'true'}),/extended display.*boolean/iu)
})

test('native FilePicker timeout mode requires a separately pinned observer before setup', () => {
  const admitted = { scene: 'owned-file-picker', foregroundMainDisplayApproved: true, mainDisplayAuthorized: true,
    disposableInstalled: true, singleInstall: true, inputRoot: '/private/tmp/owned-inputs', nativeTimeout: true,
    nativeObserverPath: '/private/tmp/owned-observer/native-menu-observer.node', nativeObserverSha256: 'a'.repeat(64) }
  assert.equal(assertOwnedFilePickerMode(admitted), true)
  for (const patch of [
    { nativeObserverPath: undefined }, { nativeObserverSha256: undefined }, { nativeObserverSha256: 'invalid' },
    { nativeObserverPath: 'relative/native-menu-observer.node' }, { nativeObserverPath: '/private/tmp/other.node' },
    { nativeTimeout: 'true' }, { nativeTimeout: false },
    { scene: 'form-editing', inputRoot: undefined, foregroundMainDisplayApproved: false },
  ]) assert.throws(() => assertOwnedFilePickerMode({ ...admitted, ...patch }), /native|observer|FilePicker/iu)
  assert.equal(assertOwnedFilePickerMode({ ...admitted, prepareOnly: true,
    foregroundMainDisplayApproved: false, mainDisplayAuthorized: false }), true)
})

test('native FilePicker interruption mode shares the pinned observer gates and is exclusive with timeout', () => {
  const admitted = { scene: 'owned-file-picker', foregroundMainDisplayApproved: true, mainDisplayAuthorized: true,
    disposableInstalled: true, singleInstall: true, inputRoot: '/private/tmp/owned-inputs', nativeInterruption: 'owner-close',
    nativeObserverPath: '/private/tmp/owned-observer/native-menu-observer.node', nativeObserverSha256: 'a'.repeat(64) }
  assert.equal(assertOwnedFilePickerMode(admitted), true)
  for (const kind of ['replacement', 'both']) assert.equal(assertOwnedFilePickerMode({ ...admitted, nativeInterruption: kind }), true)
  for (const patch of [
    { nativeInterruption: '' }, { nativeInterruption: false }, { nativeInterruption: 'unknown' },
    { nativeTimeout: true }, { nativeObserverPath: undefined }, { nativeObserverSha256: undefined },
    { scene: 'form-editing', inputRoot: undefined, foregroundMainDisplayApproved: false },
  ]) assert.throws(() => assertOwnedFilePickerMode({ ...admitted, ...patch }), /native|observer|FilePicker/iu)
})

test('owned FilePicker interruption CLI keeps each selected kind as a separate sequential report case', () => {
  const source = readFileSync(join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), 'utf8')
  assert.match(source, /'owned-file-picker-interruption':\{type:'string'\}/u)
  assert.match(source, /process\.env\.TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION=filePickerInterruptionKind/u)
  assert.match(source, /ownedFilePickerNativeInterruption==='both'\?\['owner-close','replacement'\]/u)
  assert.match(source, /runOwnedFilePickerInterruptionProof\(\{kind,page,phase,activeChildren,signal/u)
  assert.match(source, /nativeInterruption:ownedFilePickerNativeInterruption,nativeObserver:filePickerNativeObserver,interruptionRuns:\[\]/u)
})

test('owned FilePicker interruption CLI retires each run before the next and refuses raw census leftovers', async () => {
  const source = ts.createSourceFile('proof.mjs', readFileSync(join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), 'utf8'), ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  let branch: ts.IfStatement | undefined
  const findBranch = (node: ts.Node): void => {
    if (ts.isIfStatement(node) && node.expression.getText(source) === 'ownedFilePickerOnly&&ownedFilePickerNativeInterruption!==undefined') branch = node
    ts.forEachChild(node, findBranch)
  }
  findBranch(source); assert.ok(branch)
  const code = branch!.thenStatement.getText(source).slice(1, -1)
  const execute = async (rawRows: Array<Record<string, unknown>>, options: { failKind?: string; incompleteKind?: string } = {}) => {
    const events: string[] = []
    const report: { ownedFilePicker: { interruptionRuns?: unknown[] }; sessions: { index: number }[];
      errors: string[]; failedRequests: unknown[]; checksPassed?: boolean } = {
      ownedFilePicker: {}, sessions: [], errors: [], failedRequests: [],
    }
    const observed = new Map<string, Record<string, unknown>>()
    const identity = (row: Record<string, unknown>) => `${row.pid}:${row.birth}`
    let currentIndex = 0, currentChildren: string[] = []
    const activation = () => {}, observer = () => {}, interruptRequest = () => {}, quitRequest = () => {}
    const scene = {
      openOwnedFilePickerCommand: async () => { events.push(`open:${currentIndex}`); return { childWitnesses: [`command-${currentIndex}`] } },
      activateOwnedFilePickerWindow: activation, observeOwnedFilePickerSheet: observer,
      requestOwnedFilePickerInterruption: interruptRequest, requestOwnedFilePickerQuit: quitRequest,
      runOwnedFilePickerInterruptionProof: async ({ kind, observe, interrupt, onEvidence, signal }: { kind: string; observe: (operation: string, signal?: AbortSignal) => Promise<unknown>; interrupt: (signal?: AbortSignal) => Promise<unknown>; onEvidence: (value: unknown) => void; signal: AbortSignal }) => {
        events.push(`proof:${kind}`); await observe('arm', signal); await observe('read', signal); await interrupt(signal); await observe('release', new AbortController().signal)
        if (options.failKind === kind) throw Error('simulated first-case failure')
        const evidence = { kind, checksPassed: options.incompleteKind !== kind, childWitnesses: [`command-${currentIndex}`], finished: { windowId: currentIndex } }
        onEvidence(evidence); return evidence
      },
      snapshotOwnedFilePickerInputs: () => ({ stable: true }),
      compareOwnedFilePickerInputsAfterInteraction: () => ({ unchanged: true }),
    }
    const sourceAssert = { equal: assert.equal, ok: assert.ok, deepEqual: (actual: unknown, expected: unknown, message?: string) =>
      assert.deepEqual(JSON.parse(JSON.stringify(actual)), JSON.parse(JSON.stringify(expected)), message) }
    const context: Record<string, any> = {
      assert: sourceAssert, Buffer, AbortController, report, commandReport: report.ownedFilePicker,
      ownedFilePickerNativeInterruption: 'both', ownedFilePickerScene: scene,
      LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG: '--owned-picker', signal: new AbortController().signal,
      page: {}, phase: events.push.bind(events), activeChildren: () => [...currentChildren],
      ownedFilePickerInputRoot: '/fixture', ownedFilePickerInputs: { source: { stable: true } },
      filePickerNativeObserver: { path: '/private/observer.node', bytes: 1, sha256: 'a'.repeat(64) },
      userData: '/private/profile', ownedFilePickerOnly: true,
      evaluateOwnedMain: async (fn: unknown, inputs: unknown[], _phase: string, activeSignal: AbortSignal, opts: { observerReleaseCleanup?: boolean } = {}) => {
        if (fn === activation) { events.push(`activate:${currentIndex}`); return { ready: true, windowId: currentIndex } }
        if (fn === observer) { const operation = String(inputs[2]); events.push(`observe:${currentIndex}:${operation}`); assert.equal(opts.observerReleaseCleanup, operation === 'release'); activeSignal.throwIfAborted(); return { succeeded: true } }
        if (fn === interruptRequest) { events.push(`interrupt:${currentIndex}`); return { succeeded: true } }
        assert.equal(fn, quitRequest); events.push(`quit:${currentIndex}`); return { normalQuitRequested: true }
      },
      start: async (_signal: AbortSignal, index: number) => {
        events.push(`start:${index}`); currentIndex = index; currentChildren = [`command-${index}`]
        const row = { pid: 100 + index, parent: 17, group: 100 + index, birth: `app-${index}`, command: '/private/app' }
        observed.set(identity(row), row); context.child = { pid: row.pid }
        context.launched = { output: () => 'bounded output', workbench: { close: () => events.push(`workbench-close:${index}`) } }
        const session = { index }; report.sessions.push(session); return session
      },
      child: undefined, launched: undefined,
      waitForAppExit: async () => { events.push(`exit:${currentIndex}`); currentChildren = []; return { code: 0, signal: null } },
      waitFor: async (read: () => unknown, predicate: (value: any) => boolean) => { const value = read(); assert.ok(predicate(value)); return value },
      collectInstalledProcesses: () => [], census: () => rawRows, observed, identity,
      root: '/private/proof-root', profileRoot: '/private/profile-root', process: { pid: 17 },
      stopTrackedChild: async (actual: { pid: number }) => events.push(`stop:${actual.pid}`),
      cdp: { detach: async () => events.push(`cdp-close:${currentIndex}`) },
      browser: { close: async () => events.push(`browser-close:${currentIndex}`) },
    }
    let error: unknown
    try { await runInNewContext('(async()=>{' + code + '})()', context) } catch (caught) { error = caught }
    return { events, report, observed, error }
  }

  const clean = await execute([])
  assert.equal(clean.report.checksPassed, true)
  assert.deepEqual(clean.events.filter(event => event.startsWith('start:')), ['start:1', 'start:2'])
  assert.ok(clean.events.indexOf('stop:101') < clean.events.indexOf('start:2'), 'First owned group retirement must precede the next launch')

  const orphan = { pid: 999, parent: 1, group: 101, birth: 'new-orphan', command: '/unrelated/orphan' }
  for (const rawRows of [
    [orphan],
    [{ pid: 998, parent: 1, group: 998, birth: 'profile-marker', command: '/private/profile-root/stray-marker' }],
  ]) {
    const result = await execute(rawRows)
    assert.ok(result.error, 'Raw orphan groups and private-profile markers must fail the transition')
    assert.equal(result.events.filter(event => event.startsWith('start:')).length, 1,
      'A raw orphan group or unobserved profile marker must stop the next launch')
    assert.ok(!result.events.includes('stop:999') && !result.events.includes('stop:998'), 'Never signal an unowned census actor')
  }

  const failedFirst = await execute([], { failKind: 'owner-close' })
  assert.match(String(failedFirst.error), /simulated first-case failure/u)
  assert.equal(failedFirst.events.filter(event => event.startsWith('start:')).length, 1, 'A failed first case must prevent the second launch')
  const incomplete = await execute([], { incompleteKind: 'replacement' })
  assert.ok(incomplete.error, 'Every selected case must pass before the report can pass')
  assert.equal(incomplete.report.checksPassed, false)
  assert.equal(incomplete.report.ownedFilePicker.interruptionRuns?.length, 2)
})

test('owned foreground FilePicker is exclusive and requires the separate single-install gates', () => {
  assert.equal(packagedProofScene({ ownedFilePickerOnly: true }), 'owned-file-picker')
  for (const other of ['formEditingOnly', 'ownedWindowCloseOnly', 'collectionChoicesOnly']) {
    assert.throws(() => packagedProofScene({ ownedFilePickerOnly: true, [other]: true }), /exclusive proof scene/u)
  }
  const admitted = { scene: 'owned-file-picker', foregroundMainDisplayApproved: true,
    mainDisplayAuthorized: true, disposableInstalled: true, singleInstall: true,
    inputRoot: '/private/tmp/raycast-owned-file-picker-inputs.noindex-Fixture' }
  assert.equal(assertOwnedFilePickerMode(admitted), true)
  for (const key of ['foregroundMainDisplayApproved', 'mainDisplayAuthorized', 'disposableInstalled', 'singleInstall']) {
    assert.throws(() => assertOwnedFilePickerMode({ ...admitted, [key]: false }), /Foreground approval|requires --main-display-authorized/u)
  }
  assert.throws(() => assertOwnedFilePickerMode({ ...admitted, inputRoot: undefined }), /canonical.*input-root/u)
  assert.throws(() => assertOwnedFilePickerMode({ ...admitted, inputRoot: 'relative/fixture' }), /canonical.*input-root/u)
  for (const inputRoot of [null, '', 'relative/fixture', admitted.inputRoot]) {
    assert.throws(() => assertOwnedFilePickerMode({ scene: 'form-editing', inputRoot }), /input-root.*exclusive/u)
  }
  assert.throws(() => assertOwnedFilePickerMode({ scene: 'form-editing', foregroundMainDisplayApproved: true }), /exclusive/u)
  assert.equal(assertOwnedFilePickerMode({ scene: 'form-editing' }), false)
})

test('owned FilePicker reader bounds bytes and refuses wrong digests, symlinks, and hardlinks', async t => {
  // @ts-expect-error Scene-only first-party bounded fixture reader.
  const { readPinnedOwnedFile } = await import('../scripts/raycast-owned-file-picker-proof-scene.mjs')
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'raycast-owned-file-picker-fixture-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const bytes = Buffer.from('ok')
  const pin = { bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }
  const validPath = join(root, 'valid.txt')
  writeFileSync(validPath, bytes, { mode: 0o600, flag: 'wx' })
  assert.deepEqual(readPinnedOwnedFile(validPath, pin).bytes, bytes)
  assert.throws(() => readPinnedOwnedFile(validPath, { ...pin, bytes: 4097 }), /fixture read bound/u)

  const wrongDigestPath = join(root, 'wrong-digest.txt')
  writeFileSync(wrongDigestPath, Buffer.from('no'), { mode: 0o600, flag: 'wx' })
  assert.throws(() => readPinnedOwnedFile(wrongDigestPath, pin), /source digest changed/u)

  const oversizedPath = join(root, 'oversized.txt')
  writeFileSync(oversizedPath, Buffer.from('okay'), { mode: 0o600, flag: 'wx' })
  assert.throws(() => readPinnedOwnedFile(oversizedPath, pin), /size changed before reading/u)

  const symlinkPath = join(root, 'symlink.txt')
  symlinkSync(validPath, symlinkPath)
  assert.throws(() => readPinnedOwnedFile(symlinkPath, pin), /owned private regular file/u)

  const hardlinkPath = join(root, 'hardlink.txt')
  linkSync(validPath, hardlinkPath)
  assert.throws(() => readPinnedOwnedFile(hardlinkPath, pin), /owned private regular file/u)
})

test('owned FilePicker snapshot validates source directory entries before file reads', async t => {
  // @ts-expect-error First-party manual scene with bounded fixture-only reads.
  const { snapshotOwnedFilePickerInputs } = await import('../scripts/raycast-owned-file-picker-proof-scene.mjs')
  const inputRoot = realpathSync(mkdtempSync(join(tmpdir(), 'raycast-owned-picker-inputs-')))
  t.after(() => rmSync(inputRoot, { recursive: true, force: true }))
  for (const name of ['extension', 'sample']) mkdirSync(join(inputRoot, name), { mode: 0o700 })
  assert.throws(() => snapshotOwnedFilePickerInputs(inputRoot), /extension source entries changed/u)
})

function filePickerInputSnapshot() {
  const directory = { dev: 1, ino: 2, uid: 501, mode: 0o40700, mtimeMs: 1000, ctimeMs: 1000 }
  const file = { dev: 1, ino: 3, uid: 501, mode: 0o100600, mtimeMs: 1000, ctimeMs: 1000,
    bytes: 28, sha256: 'a'.repeat(64) }
  return {
    root: { ...directory }, extension: { ...directory }, sample: { ...directory },
    members: { 'package.json': { ...file }, 'check-files.js': { ...file }, 'replacement.js': { ...file } },
    files: { '.hidden.txt': { ...file }, 'second.txt': { ...file }, 'visible.txt': { ...file } },
    folder: { ...directory }, plan: { ...file },
  }
}

test('owned FilePicker CLI preserves chosen sample contents across metadata-only changes', async () => {
  // @ts-expect-error First-party scene; this check exercises both actual CLI checkpoints without an app.
  const scene = await import('../scripts/raycast-owned-file-picker-proof-scene.mjs')
  const source = readFileSync(join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), 'utf8')
  const parsed = ts.createSourceFile('proof.mjs', source, ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  const checkpoints = new Map<string, Array<{ mode: string; code: string }>>([
    ['sourceInputsAfterInteraction', []], ['inputsAfterQuit', []],
  ])
  const modeFor = (node: ts.Node): string | undefined => {
    for (let current: ts.Node | undefined = node.parent; current; current = current.parent) {
      if (!ts.isIfStatement(current)) continue
      const expression = current.expression.getText(parsed)
      if (expression.includes('ownedFilePickerNativeInterruption')) return 'interruption'
      if (expression === 'ownedFilePickerNativeTimeout') return 'timeout'
      if (expression === 'ownedFilePickerOnly') return 'manual'
    }
    return undefined
  }
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && checkpoints.has(node.name.text)
      && node.initializer?.getText(parsed).includes('snapshotOwnedFilePickerInputs')
      && ts.isBlock(node.parent.parent.parent)) {
      const statement = node.parent.parent, statements = node.parent.parent.parent.statements, index = statements.indexOf(statement)
      const mode = modeFor(node)
      if (mode) {
        let end = index + 1
        const expected = node.name.text === 'sourceInputsAfterInteraction' ? 'inputComparisonAfterInteraction' : 'inputComparisonAfterQuit'
        while (end < statements.length && end <= index + 3 && !statements[end]!.getText(parsed).includes(expected)) end++
        if (end < statements.length && statements[end]!.getText(parsed).includes(expected)) {
          if (node.name.text === 'inputsAfterQuit' && end + 1 < statements.length
            && statements[end + 1]!.getText(parsed).includes('.inputsAfterQuit=')) end++
          checkpoints.get(node.name.text)!.push({ mode, code: statements.slice(index, end + 1).map(statement => statement.getText(parsed)).join('\n') })
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(parsed)
  assert.deepEqual([...checkpoints.get('sourceInputsAfterInteraction')!.map(row => row.mode)].sort(), ['interruption', 'manual', 'timeout'])
  assert.deepEqual([...checkpoints.get('inputsAfterQuit')!.map(row => row.mode)].sort(), ['interruption', 'manual', 'timeout'])
  for (const [variable, comparison] of [
    ['sourceInputsAfterInteraction', 'inputComparisonAfterInteraction'], ['inputsAfterQuit', 'inputComparisonAfterQuit'],
  ] as const) {
    const before = filePickerInputSnapshot(), after = structuredClone(before)
    for (const file of Object.values(after.files)) file.ctimeMs = 2000
    after.folder.ctimeMs = 3000
    for (const { mode, code } of checkpoints.get(variable)!) {
      const owner: Record<string, unknown> = {}
      assert.doesNotThrow(() => runInNewContext(code, {
        assert, ownedFilePickerInputRoot: '/fixture-only', ownedFilePickerInputs: { source: before }, commandReport: owner, run: owner,
        session: {}, cdp: undefined, browser: undefined,
        ownedFilePickerScene: { ...scene, snapshotOwnedFilePickerInputs: () => after },
      }), `${mode} ${variable} must distinguish selected sample metadata from changed contents`)
      assert.equal((owner[comparison] as { sampleCtimeChanges: unknown[] }).sampleCtimeChanges.length, 4)
      if (variable === 'inputsAfterQuit') assert.equal(owner.inputsAfterQuit, after, `${mode} must retain raw observed timestamps`)
    }
  }
})

test('owned FilePicker reports only the four selected data-sample ctime deltas without rewriting snapshots', async () => {
  // @ts-expect-error First-party scene comparison; no app, picker or external fixture is loaded.
  const { compareOwnedFilePickerInputsAfterInteraction } = await import('../scripts/raycast-owned-file-picker-proof-scene.mjs')
  const before = filePickerInputSnapshot(), after = structuredClone(before)
  assert.deepEqual(compareOwnedFilePickerInputsAfterInteraction(before, after).sampleCtimeChanges, [])
  for (const file of Object.values(after.files)) file.ctimeMs = 2000
  after.folder.ctimeMs = 3000
  const rawBefore = JSON.stringify(before), rawAfter = JSON.stringify(after)
  const result = compareOwnedFilePickerInputsAfterInteraction(before, after)
  assert.deepEqual(result.sampleCtimeChanges, [
    { name: '.hidden.txt', beforeCtimeMs: 1000, afterCtimeMs: 2000 },
    { name: 'second.txt', beforeCtimeMs: 1000, afterCtimeMs: 2000 },
    { name: 'visible.txt', beforeCtimeMs: 1000, afterCtimeMs: 2000 },
    { name: 'Sample Folder', beforeCtimeMs: 1000, afterCtimeMs: 3000 },
  ])
  assert.match(result.metadataScope, /extended attributes.*unverified/u)
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result.sampleCtimeChanges))
  for (const row of result.sampleCtimeChanges) assert.ok(Object.isFrozen(row))
  assert.equal(JSON.stringify(before), rawBefore)
  assert.equal(JSON.stringify(after), rawAfter)
})

test('owned FilePicker metadata comparison rejects all other data or protected source changes', async () => {
  // @ts-expect-error First-party scene comparison; snapshots have already passed the strict bounded reader.
  const { compareOwnedFilePickerInputsAfterInteraction: compare } = await import('../scripts/raycast-owned-file-picker-proof-scene.mjs')
  const before = filePickerInputSnapshot()
  for (const name of ['.hidden.txt', 'second.txt', 'visible.txt'] as const) {
    for (const key of ['dev', 'ino', 'uid', 'mode', 'bytes', 'mtimeMs', 'sha256'] as const) {
      const after = structuredClone(before)
      const file = after.files[name]
      file.ctimeMs++
      if (key === 'sha256') file[key] = 'b'.repeat(64)
      else file[key]++
      assert.throws(() => compare(before, after), /contents or protected input identities changed/u, name + ':' + key)
    }
  }
  for (const key of ['dev', 'ino', 'uid', 'mode', 'mtimeMs'] as const) {
    const after = structuredClone(before)
    after.folder.ctimeMs++
    after.folder[key]++
    assert.throws(() => compare(before, after), /contents or protected input identities changed/u, 'folder:' + key)
  }
  for (const key of ['root', 'extension', 'sample', 'plan'] as const) {
    const after = structuredClone(before)
    after[key].ctimeMs++
    assert.throws(() => compare(before, after), /contents or protected input identities changed/u, key)
  }
  for (const key of ['package.json', 'check-files.js', 'replacement.js'] as const) {
    const after = structuredClone(before)
    after.members[key].ctimeMs++
    assert.throws(() => compare(before, after), /contents or protected input identities changed/u, key)
  }
  for (const mutate of [
    (after: ReturnType<typeof filePickerInputSnapshot>) => { delete (after.files as Partial<typeof after.files>)['visible.txt'] },
    (after: ReturnType<typeof filePickerInputSnapshot>) => { Object.assign(after.files, { 'other.txt': after.files['visible.txt'] }) },
  ]) {
    const after = structuredClone(before); mutate(after)
    assert.throws(() => compare(before, after), /sample names changed/u)
  }
  for (const invalid of [NaN, Infinity, undefined]) {
    const after = structuredClone(before)
    Object.assign(after.files['visible.txt'], { ctimeMs: invalid })
    assert.throws(() => compare(before, after), /sample ctime must be finite/u)
    assert.throws(() => compare(after, before), /sample ctime must be finite/u)
    const folderAfter = structuredClone(before)
    Object.assign(folderAfter.folder, { ctimeMs: invalid })
    assert.throws(() => compare(before, folderAfter), /sample ctime must be finite/u)
  }
})

test('owned FilePicker report assembly preserves the frozen observation result', async () => {
  // @ts-expect-error Manual-only first-party fixture report helper; load only in this scene test.
  const { assembleOwnedFilePickerReport } = await import('../scripts/raycast-owned-file-picker-proof-scene.mjs')
  const flow = Object.freeze({ command: 'check-files', fixtureDigest: '9fff0a3d830a2a143bdfd76ff9286164aedea300efdc894c08f189ae333ebab4',
    statuses: ['File Picker Ready', 'Fixture Selections Verified', 'Cancel Kept Selections'], childWitnesses: ['original'],
    runnerSentPickerInput: false, nativeCancelEventObserved: false, nativeDialogOpenAndCancelIndependentlyObserved: false,
    verificationScope: 'The operator performs the sheet open/cancel steps.' })
  const sourceInputsAfterInteraction = Object.freeze({ files: ['same-pinned-inputs'] })
  const childWitnesses = Object.freeze([{ pid: 123, group: 123 }])
  const report = assembleOwnedFilePickerReport(flow, { sourceInputsAfterInteraction, childWitnesses })
  assert.notEqual(report, flow)
  assert.equal(flow.childWitnesses[0], 'original')
  assert.equal(report.childWitnesses[0], childWitnesses[0])
  assert.equal(report.sourceInputsAfterInteraction, sourceInputsAfterInteraction)
  assert.equal(Object.isFrozen(flow), true)
})

test('owned FilePicker opens its form before asking for manual selections', async () => {
  const source = readFileSync(join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), 'utf8')
  const begin = source.indexOf('      commandReport.sessionIndex=session.index')
  const end = source.indexOf('\n      const sourceInputsAfterInteraction=', begin)
  assert.ok(begin >= 0 && end > begin)
  let ready = false, observed = false
  const notices: { phase: string; actions: string[]; automatedPickerInput: boolean }[] = []
  const childWitnesses = [{ pid: 123, group: 123 }]
  const commandPreparation = Object.freeze({ commandReadyObserved: true, runnerSentPickerInput: false, childWitnesses })
  const result = await runInNewContext('(async()=>{' + source.slice(begin, end) + ';return commandReport})()', {
    assert, commandReport: {}, session: { index: 1 }, page: {}, phase: () => {},
    activeChildren: () => [], signal: new AbortController().signal, ownedFilePickerNativeTimeout: false,
    ownedFilePickerScene: {
      openOwnedFilePickerCommand: async () => { ready = true; return commandPreparation },
      runOwnedFilePickerProof: async () => { assert.equal(ready, true); observed = true; return Object.freeze({ childWitnesses }) },
    },
    console: { log: (line: string) => {
      assert.equal(ready, true, 'Manual instructions must wait until the fixed FilePicker form is ready')
      notices.push(JSON.parse(line))
    } },
  })
  assert.equal(observed, true)
  assert.equal(result.commandPreparation, commandPreparation)
  assert.equal(notices.length, 1)
  const notice = notices[0]
  assert.ok(notice)
  assert.equal(notice.phase, 'manual-file-picker-actions-required')
  assert.equal(notice.automatedPickerInput, false)
  assert.equal(notice.actions.some(action => action.includes('open Check File Picker')), false)
})

async function exerciseFilePickerCommandStart(options: {
  existingChild?: boolean; changedOwner?: boolean; selectedCount?: number; readyCount?: number;
  readyChildren?: number; abortAfterSearch?: boolean; refuseOpen?: boolean; signal?: AbortSignal
} = {}) {
  // @ts-expect-error App-scoped first-party scene setup; no native chooser is used.
  const { openOwnedFilePickerCommand } = await import('../scripts/raycast-owned-file-picker-proof-scene.mjs')
  const controller = new AbortController(), calls: string[] = [], phases: string[] = []
  let opened = false, searched = false
  const child = { pid: 123, group: 123 }
  const page = {
    locator: (selector: string) => {
      if (selector === '#launcher-search') return {
        waitFor: async () => {},
        fill: async (text: string) => {
          assert.equal(text, 'Check File Picker'); searched = true; calls.push('search')
          if (options.abortAfterSearch) controller.abort(Error('FilePicker setup interrupted'))
        },
        press: async (key: string) => {
          assert.equal(key, 'Enter'); calls.push('open')
          if (options.refuseOpen) throw Error('Command open refused')
          opened = true
        },
      }
      assert.equal(selector, '[data-result-id="user-raycast:legacy:check-files"][aria-selected="true"]')
      return { waitFor: async () => {}, count: async () => options.selectedCount ?? 1 }
    },
    getByText: (text: string, matching: unknown) => {
      assert.equal(text, 'File Picker Ready'); assert.deepEqual(matching, { exact: true })
      return { waitFor: async () => { assert.equal(opened, true) }, count: async () => options.readyCount ?? 1 }
    },
  }
  const activeChildren = () => opened ? Array.from({ length: options.readyChildren ?? 1 }, () => child)
    : options.existingChild || (options.changedOwner && searched) ? [child] : []
  return { calls, phases, execute: () => openOwnedFilePickerCommand({ page,
    phase: (value: string) => phases.push(value), activeChildren,
    signal: options.signal ?? controller.signal, waitMs: 100 }) }
}

test('owned FilePicker refuses a command replacement after its automatic setup', async () => {
  const source = readFileSync(join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), 'utf8')
  const begin = source.indexOf('      commandReport.sessionIndex=session.index')
  const end = source.indexOf('\n      const sourceInputsAfterInteraction=', begin)
  assert.ok(begin >= 0 && end > begin)
  const execute = () => runInNewContext('(async()=>{' + source.slice(begin, end) + '})()', {
    assert, commandReport: {}, session: { index: 1 }, page: {}, phase: () => {},
    activeChildren: () => [], signal: new AbortController().signal, ownedFilePickerNativeTimeout: false, console: { log: () => {} },
    ownedFilePickerScene: {
      openOwnedFilePickerCommand: async () => ({ childWitnesses: [{ pid: 123, group: 123 }] }),
      runOwnedFilePickerProof: async () => ({ childWitnesses: [{ pid: 456, group: 456 }] }),
    },
  })
  await assert.rejects(execute(), /command child changed after automatic setup/u)
})

test('owned FilePicker setup opens only its fixed form and leaves native choices manual', async () => {
  const proof = await exerciseFilePickerCommandStart()
  const result = await proof.execute()
  assert.deepEqual(proof.calls, ['search', 'open'])
  assert.deepEqual(proof.phases, ['file-picker-command-opening', 'file-picker-command-ready-observed'])
  assert.equal(result.command, 'check-files')
  assert.equal(result.commandOpenRequestedByRunner, true)
  assert.equal(result.commandReadyObserved, true)
  assert.equal(result.runnerSentPickerInput, false)
  assert.deepEqual(result.childWitnesses, [{ pid: 123, group: 123 }])
  assert.equal(Object.isFrozen(result), true)
})

test('owned FilePicker setup refuses interrupted or changed owners before opening', async () => {
  const controller = new AbortController(); controller.abort(Error('Already interrupted'))
  for (const [options, message] of [
    [{ signal: controller.signal }, /Already interrupted/u],
    [{ existingChild: true }, /inactive command owner/u],
    [{ changedOwner: true }, /owner changed before opening/u],
    [{ abortAfterSearch: true }, /setup interrupted/u],
    [{ selectedCount: 0 }, /exact selected FilePicker command/u],
    [{ selectedCount: 2 }, /exact selected FilePicker command/u],
  ] as const) {
    const proof = await exerciseFilePickerCommandStart(options)
    await assert.rejects(proof.execute(), message)
    assert.equal(proof.calls.includes('open'), false)
    assert.equal(proof.phases.includes('file-picker-command-ready-observed'), false)
  }
})

test('owned FilePicker setup does not announce readiness for a failed or ambiguous form', async () => {
  for (const [options, message] of [
    [{ refuseOpen: true }, /Command open refused/u],
    [{ readyCount: 2 }, /one ready FilePicker form/u],
    [{ readyChildren: 0 }, /Exactly one owned command child/u],
    [{ readyChildren: 2 }, /Exactly one owned command child/u],
  ] as const) {
    const proof = await exerciseFilePickerCommandStart(options)
    await assert.rejects(proof.execute(), message)
    assert.equal(proof.phases.includes('file-picker-command-ready-observed'), false)
  }
})

test('owned FilePicker observer waits for the three statuses without sending picker input', async () => {
  // @ts-expect-error Manual-only first-party observation helper.
  const { runOwnedFilePickerProof } = await import('../scripts/raycast-owned-file-picker-proof-scene.mjs')
  const statuses: string[] = [], phases: string[] = [], children = [{ pid: 123, group: 123 }]
  const page = { getByText: (text: string, options: unknown) => {
    assert.deepEqual(options, { exact: true })
    return { waitFor: async (wait: unknown) => { assert.deepEqual(wait, { state: 'visible', timeout: 100 }); statuses.push(text) }, count: async () => 1 }
  } }
  const result = await runOwnedFilePickerProof({ page, phase: (value: string) => phases.push(value),
    activeChildren: () => children, signal: new AbortController().signal, waitMs: 100 })
  assert.deepEqual(statuses, ['File Picker Ready', 'Fixture Selections Verified', 'Cancel Kept Selections'])
  assert.deepEqual(phases, ['file-picker-command-ready', 'file-picker-selections-verified', 'file-picker-cancel-preserved-selections'])
  assert.deepEqual(result.childWitnesses, children)
  assert.equal(result.runnerSentPickerInput, false)
  assert.equal(result.nativeCancelEventObserved, false)
  assert.equal(result.nativeDialogOpenAndCancelIndependentlyObserved, false)
  assert.equal(Object.isFrozen(result), true)
})

test('owned FilePicker observer refuses interrupted, ambiguous, and replaced command observations', async () => {
  // @ts-expect-error Manual-only first-party observation helper.
  const { runOwnedFilePickerProof } = await import('../scripts/raycast-owned-file-picker-proof-scene.mjs')
  const controller = new AbortController(); controller.abort(Error('Fixture interrupted'))
  let reads = 0
  await assert.rejects(runOwnedFilePickerProof({ page: { getByText: () => { reads++; throw Error('Unexpected read') } },
    phase: () => {}, activeChildren: () => [], signal: controller.signal, waitMs: 100 }), /Fixture interrupted/u)
  assert.equal(reads, 0)
  for (const scenario of ['ambiguous', 'replacement']) {
    let observations = 0
    const page = { getByText: () => ({ waitFor: async () => {}, count: async () => scenario === 'ambiguous' ? 2 : 1 }) }
    await assert.rejects(runOwnedFilePickerProof({ page, phase: () => {},
      activeChildren: () => [{ pid: ++observations === 1 ? 123 : 456, group: 123 }],
      signal: new AbortController().signal, waitMs: 100 }), /Expected one visible FilePicker status|command child changed/u)
  }
})

test('owned FilePicker timeout requires the original pending sheet, timeout error, dismissal and command retirement', async () => {
  // @ts-expect-error First-party owned native observation scene; this test supplies simulated readbacks.
  const scene = await import('../scripts/raycast-owned-file-picker-proof-scene.mjs')
  assert.equal(typeof scene.runOwnedFilePickerTimeoutProof, 'function')
  const child = { pid: 123, group: 123 }, phases: string[] = [], operations: string[] = []
  let reads = 0, clicks = 0
  const native = { observationId: 1, panelObserved: false, parentListedInAppWindows: true, parentVisible: true, parentKey: true,
    parentSheetCount: 0, panelVisible: false, panelAttached: false, panelListedByParent: false,
    panelHasParent: false, panelIsAttachedSheet: false, panelKey: false, differentSheetPresent: false, flags: null as unknown }
  const flags = { canChooseFiles: true, canChooseDirectories: false, showsHiddenFiles: false, allowsMultipleSelection: false }
  const result = await scene.runOwnedFilePickerTimeoutProof({
    signal: new AbortController().signal, phase: (value: string) => phases.push(value), waitMs: 1000,
    activeChildren: () => reads < 2 ? [child] : [],
    observe: async (operation: string) => {
      operations.push(operation)
      const snapshot = operation === 'arm' ? native : ++reads === 1
        ? { ...native, panelObserved: true, parentKey: false, parentSheetCount: 1, panelVisible: true,
          panelAttached: true, panelListedByParent: true, panelHasParent: true, panelIsAttachedSheet: true, panelKey: true, flags }
        : { ...native, panelObserved: true, flags, ...(operation === 'release' ? { released: true } : {}) }
      return { succeeded: true, pid: 99, executable: '/owned/electron', windowId: 1, webContentsId: 2, ownerDestroyed: false, snapshot }
    },
    page: {
      getByRole: (role: string, options: unknown) => {
        assert.equal(role, 'button'); assert.deepEqual(options, { name: 'Files Only', exact: true })
        return { click: async () => { clicks++ } }
      },
      getByText: (text: string, options: unknown) => {
        assert.equal(text, 'File selection timed out'); assert.deepEqual(options, { exact: true })
        return { isVisible: async () => reads >= 2, count: async () => 1 }
      },
    },
  })
  assert.equal(clicks, 1)
  assert.equal(operations[0], 'arm'); assert.equal(operations.at(-1), 'release')
  assert.equal(result.checksPassed, true)
  assert.equal(result.nativeSheetObserved, true)
  assert.equal(result.originalNativeSheetDetached, true)
  assert.equal(result.timeoutMessageObserved, true)
  assert.equal(result.originalChildRetired, true)
  assert.equal(result.completeFilePickerAcceptance, false)
  assert.ok(phases.includes('file-picker-native-pending-observed'))
})

test('native FilePicker CLI records its scoped window preparation before opening a dialog and refuses unready state', async () => {
  const source = ts.createSourceFile('proof.mjs', readFileSync(join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), 'utf8'), ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  const branches: ts.Block[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isIfStatement(node) && node.expression.getText(source) === 'ownedFilePickerNativeTimeout'
      && ts.isBlock(node.thenStatement) && node.thenStatement.getText(source).includes('runOwnedFilePickerTimeoutProof')) branches.push(node.thenStatement)
    ts.forEachChild(node, visit)
  }
  visit(source); assert.equal(branches.length, 1)
  const block = branches[0]!, end = block.statements.findIndex(node => node.getText(source).startsWith('assert.deepEqual(commandReport.timeoutObservation.childWitnesses'))
  assert.ok(end > 0)
  const code = block.statements.slice(0, end).map(node => node.getText(source)).join('\n')
  for (const ready of [true, false]) {
    const events: string[] = [], report: Record<string, unknown> = {}, activation = { ready, before: { focused: false }, after: { focused: ready } }
    const activate = () => {}, observer = () => {}
    const run = runInNewContext('(async()=>{' + code + '})', {
      assert, commandReport: report, filePickerNativeObserver: { path: '/owned/observer', bytes: 1, sha256: 'a'.repeat(64) },
      userData: '/owned/profile', page: {}, phase: () => {}, activeChildren: () => [], signal: new AbortController().signal, AbortController,
      ownedFilePickerScene: { activateOwnedFilePickerWindow: activate, observeOwnedFilePickerSheet: observer,
        runOwnedFilePickerTimeoutProof: async ({ observe, expectedOwner }: { observe: (operation: string) => Promise<unknown>, expectedOwner: unknown }) => { assert.equal(expectedOwner, activation); events.push('dialog'); return observe('arm') } },
      evaluateOwnedMain: async (fn: unknown) => { if (fn === activate) { events.push('activate'); return activation }; assert.equal(fn, observer); events.push('arm'); return {} },
    }) as () => Promise<unknown>
    if (ready) { await run(); assert.deepEqual(events, ['activate', 'dialog', 'arm']) }
    else { await assert.rejects(run(), /window.*ready/iu); assert.deepEqual(events, ['activate']) }
    assert.equal(report.windowActivation, activation)
  }
})

test('native FilePicker observer release remains available after the proof signal is aborted', async () => {
  const source = ts.createSourceFile('proof.mjs', readFileSync(join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), 'utf8'), ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  const callbacks: ts.Expression[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === 'observe'
      && node.initializer.getText(source).includes('evaluateOwnedMain(ownedFilePickerScene.observeOwnedFilePickerSheet')) callbacks.push(node.initializer)
    ts.forEachChild(node, visit)
  }
  visit(source)
  assert.equal(callbacks.length, 2, 'Timeout and interruption each retain their source-owned observer callback')
  const controller = new AbortController(); controller.abort(Error('proof interrupted'))
  for (const [index, callback] of callbacks.entries()) {
    const seen: Array<{ operation: string; aborted: boolean; cleanup: unknown }> = []
    const observe = runInNewContext('(' + callback.getText(source) + ')', {
      AbortController, signal: controller.signal, kind: 'owner-close', userData: '/owned/profile', path: '/owned/native-menu-observer.node', bytes: 1, sha256: 'a'.repeat(64),
      ownedFilePickerScene: { observeOwnedFilePickerSheet: () => {} },
      evaluateOwnedMain: async (_fn: unknown, inputs: unknown[], _phase: string, activeSignal: AbortSignal, options: { observerReleaseCleanup?: boolean }) => {
        seen.push({ operation: String(inputs[2]), aborted: activeSignal.aborted, cleanup: options.observerReleaseCleanup })
        activeSignal.throwIfAborted()
        return 'released'
      },
    }) as (operation: string, requestSignal: AbortSignal) => Promise<string>
    await assert.rejects(observe('read', controller.signal), /proof interrupted/u, `callback ${index} must reject an ordinary read after abort`)
    assert.equal(await observe('release', new AbortController().signal), 'released')
    assert.deepEqual(seen, [
      { operation: 'read', aborted: true, cleanup: false },
      { operation: 'release', aborted: false, cleanup: true },
    ])
  }
})

test('owned Main bounds CDP connect and evaluate work on abort and closes only its owned client', async () => {
  const source = ts.createSourceFile('proof.mjs', readFileSync(join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), 'utf8'), ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  let expression: ts.Expression | undefined
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.name.text === 'evaluateOwnedMain') expression = node.initializer
    ts.forEachChild(node, visit)
  }
  visit(source); assert.ok(expression)
  const release = function ownedProof() {}
  const row = { pid: 4242, parent: 17, group: 4242 }
  const makeEvaluate = (connect: () => Promise<unknown>) => {
    const context: Record<string, unknown> = {
      assert, URL, Buffer, JSON, Date, phase: () => {}, process: { pid: 17 }, deadline: Date.now() + 10000,
      child: { pid: 4242, exitCode: null, signalCode: null }, executable: '/owned/electron',
      census: () => [row], observed: new Set(['owner']), identity: () => 'owner',
      imageOnly: false, signedCommandScene: false, reviewedInstalled: false, systemUrlPermissionOnly: false,
      collectInstalledProcesses: () => [], report: {}, root: '/owned/proof', join, existsSync: () => false,
      ownedViewer: undefined, runtimeInterruption: undefined, securityAgentAppeared: false,
      progress: { inspectSecurityAgent: () => {} }, ownedFilePickerNativeTimeout: false, ownedFilePickerNativeMode: true,
      ownedFilePickerScene: { observeOwnedFilePickerSheet: release },
      launched: { output: () => 'Debugger listening on ws://127.0.0.1:12345/abcde' },
      execFileSync: () => 'p4242\nn127.0.0.1:12345\n',
      CdpPage: { connect }, inspect: () => {},
    }
    return runInNewContext('(' + expression!.getText(source) + ')', context) as
      (fn: () => void, inputs: unknown[], phase: string, signal: AbortSignal, options?: Record<string, boolean>) => Promise<unknown>
  }
  const bounded = async <T>(promise: Promise<T>) => {
    let timer: NodeJS.Timeout | undefined
    try { return await Promise.race([
      promise,
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('abort response exceeded test bound')), 500) }),
    ]) } finally { clearTimeout(timer) }
  }

  for (const stage of ['connect', 'evaluate'] as const) {
    const controller = new AbortController(), calls: string[] = []
    let signalStarted!: () => void
    const started = new Promise<void>(resolve => { signalStarted = resolve })
    let releaseConnect!: (client: unknown) => void
    const client = { call: async () => { calls.push('call'); signalStarted(); return new Promise(() => {}) }, close: () => calls.push('close') }
    const connect = stage === 'connect'
      ? async () => { calls.push('connect'); signalStarted(); return new Promise(resolve => { releaseConnect = resolve }) }
      : async () => { calls.push('connect'); signalStarted(); return client }
    const evaluate = makeEvaluate(connect)
    const result = evaluate(release, ['/owned/profile', {}, 'arm'], 'arm', controller.signal)
    await started
    if (stage === 'evaluate') await new Promise(resolve => setImmediate(resolve))
    controller.abort(Error('proof interrupted'))
    await assert.rejects(bounded(result), /proof interrupted/u, `${stage} should reject promptly after abort`)
    if (stage === 'connect') {
      releaseConnect(client)
      await new Promise(resolve => setImmediate(resolve))
    }
    assert.equal(calls.filter(call => call === 'close').length, 1, `${stage} must close only the owned CDP client`)
  }
})

test('owned Main permits only observer release through an interruption and keeps the security guard', async () => {
  const source = ts.createSourceFile('proof.mjs', readFileSync(join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), 'utf8'), ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  const arrows = new Map<string, ts.Expression>()
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name) && node.initializer
      && (node.name.text === 'evaluateOwnedMain' || node.name.text === 'inspect'
        && node.initializer.getText(source).includes('Packaged Desktop proof deadline exceeded'))) arrows.set(node.name.text, node.initializer)
    ts.forEachChild(node, visit)
  }
  visit(source); assert.equal(arrows.size, 2)
  const release = function observeOwnedFilePickerSheet() {}
  const row = { pid: 4242, parent: 17, group: 4242 }, calls: string[] = []
  const context = {
    assert, URL, Buffer, JSON, Date, phase: () => {}, process: { pid: 17 }, deadline: Date.now() + 10000,
    child: { pid: 4242, exitCode: null, signalCode: null }, executable: '/owned/electron',
    census: () => [row], observed: new Set(['original-owner']), identity: () => 'original-owner',
    imageOnly: false, signedCommandScene: false, reviewedInstalled: false, systemUrlPermissionOnly: false,
    collectInstalledProcesses: () => {}, report: {}, root: '/owned/proof', join, existsSync: () => false,
    ownedViewer: undefined as { inspect: () => void } | undefined, runtimeInterruption: Error('proof interrupted'), securityAgentAppeared: false,
    progress: { inspectSecurityAgent: () => {} }, ownedFilePickerNativeTimeout: true, ownedFilePickerNativeMode: true,
    ownedFilePickerScene: { observeOwnedFilePickerSheet: release },
    launched: { output: () => 'Debugger listening on ws://127.0.0.1:12345/abcde' },
    execFileSync: () => 'p4242\nn127.0.0.1:12345\n',
    CdpPage: { connect: async () => ({ call: async () => { calls.push('native'); return { result: { value: {
      succeeded: true, pid: 4242, executable: '/owned/electron',
    } } } }, close: () => { calls.push('close') } }) },
    inspect: undefined as unknown,
  }
  context.inspect = runInNewContext('(' + arrows.get('inspect')!.getText(source) + ')', context)
  const evaluate = runInNewContext('(' + arrows.get('evaluateOwnedMain')!.getText(source) + ')', context) as
    (fn: () => void, inputs: unknown[], phase: string, signal: AbortSignal, options: Record<string, boolean>) => Promise<unknown>
  const signal = new AbortController().signal
  await evaluate(release, ['/owned/profile', {}, 'release'], 'release', signal, { observerReleaseCleanup: true })
  assert.deepEqual(calls, ['native', 'close'])
  calls.length = 0
  context.ownedFilePickerNativeTimeout = false
  await evaluate(release, ['/owned/profile', {}, 'release'], 'release', signal, { observerReleaseCleanup: true })
  assert.deepEqual(calls, ['native', 'close'], 'Interruption mode keeps the same observer release path')
  context.ownedFilePickerNativeTimeout = true
  await assert.rejects(evaluate(release, ['/owned/profile', {}, 'arm'], 'arm', signal, { observerReleaseCleanup: true }), /observer release/u)
  await assert.rejects(evaluate(() => {}, ['/owned/profile', {}, 'release'], 'release', signal, { observerReleaseCleanup: true }), /observer release/u)
  calls.length = 0
  context.progress.inspectSecurityAgent = () => { throw Error('SecurityAgent appeared') }
  await assert.rejects(evaluate(release, ['/owned/profile', {}, 'release'], 'release', signal, { observerReleaseCleanup: true }), /SecurityAgent/u)
  assert.deepEqual(calls, [], 'Interruption cleanup must preserve the SecurityAgent refusal')
  context.ownedViewer = { inspect: () => { throw Error('Viewer failed') } }
  await assert.rejects(evaluate(release, ['/owned/profile', {}, 'release'], 'release', signal, { observerReleaseCleanup: true }), /SecurityAgent/u)
  assert.deepEqual(calls, [], 'A viewer failure cannot bypass the SecurityAgent observation')
})

test('owned FilePicker CLI validates inputs before allocating any proof root', async t => {
  // @ts-expect-error First-party fixed input reader; no app or picker is loaded.
  const { snapshotOwnedFilePickerInputs } = await import('../scripts/raycast-owned-file-picker-proof-scene.mjs')
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'raycast-file-picker-admission-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const nonprivate = join(root, 'nonprivate'), stale = join(root, 'stale')
  mkdirSync(nonprivate, { mode: 0o755 }); chmodSync(nonprivate, 0o755)
  mkdirSync(stale, { mode: 0o700 })
  for (const name of ['extension', 'sample']) mkdirSync(join(stale, name), { mode: 0o700 })
  const source = ts.createSourceFile('proof.mjs', readFileSync(join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), 'utf8'), ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  const mains = source.statements.filter((node): node is ts.FunctionDeclaration => ts.isFunctionDeclaration(node) && node.name?.text === 'main')
  assert.equal(mains.length, 1)
  const code = ts.transpileModule('(' + mains[0]!.getText(source) + ')', { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
  for (const [inputRoot, refusal] of [[join(root, 'missing'), /ENOENT/u], [nonprivate, /owned private directory/u], [stale, /extension source entries changed/u]] as const) {
    let allocations = 0, nativeCommands = 0
    const values = { 'main-display-authorized': true, 'foreground-main-display-approved': true, 'owned-file-picker-only': true,
      'owned-file-picker-input-root': inputRoot, 'disposable-installed': true, 'single-install': true }
    const context = {
      assert, join, resolve, repo, process: { platform: 'darwin' }, parseArgs: () => ({ values }),
      packagedProofScene, assertOwnedFilePickerMode, assertOwnedPreferencePickersMode, assertOwnedKeyboardSessionMode, assertKeyboardSessionExtendedDisplayMode, assertOwnedApplicationOpenMode, assertOwnedClipboardMode, assertFinderConfirmationCancelMode, assertFinderConfirmationPrimaryMode, assertSystemUrlPermissionMode: () => false, assertSystemUrlDeliveryMode: () => false,
      dateProofAppearances: { 'default-dark': { activeId: null, fallbackTheme: 'dark' } },
      require: (name: string) => { assert.equal(name, './raycast-owned-file-picker-proof-scene.mjs'); return { snapshotOwnedFilePickerInputs } },
      readPrivateMacProof: () => ({ inspection: { appPath: '/fixture-only/app.asar' }, privateApp: '/fixture-only/App', bundle: {} }),
      fileHash: () => 'a'.repeat(64), resolvePlaywrightBinding: () => ({}),
      createPrivateMacInstallation: () => { throw Error('Unexpected installation') },
      execFileSync: () => { nativeCommands++; return '' },
      realpathSync: (path: string) => path,
      mkdtempSync: () => { allocations++; throw Error('Allocated before input validation') },
    }
    const run = runInNewContext(code, context)
    await assert.rejects(run(), refusal)
    assert.equal(allocations, 0, 'Invalid inputs must be refused before an allocation')
    assert.equal(nativeCommands, 0, 'Invalid inputs must be refused before native tool calls')
  }
})

test('owned FilePicker progress uses its registered profile root before app launch', async t => {
  // @ts-expect-error Private setup ownership helper; inert temporary directories only.
  const { createOwnedFilePickerSetupOwnership } = await import('../scripts/raycast-owned-file-picker-setup.mjs')
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'raycast-file-picker-progress-')))
  const initial = lstatSync(root)
  t.after(() => {
    const current = lstatSync(root)
    for (const key of ['dev', 'ino', 'uid', 'mode'] as const) assert.equal(current[key], initial[key])
    rmSync(root, { recursive: true, force: false })
  })
  const owner = createOwnedFilePickerSetupOwnership({ root })
  owner.publish()
  const source = readFileSync(join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), 'utf8')
  const start = source.indexOf('const appExits=new WeakMap()')
  const end = source.indexOf('const observeCommandSceneChildren=', start)
  assert.ok(start >= 0 && end > start, 'Locate the real prelaunch progress setup')
  const context = { root, join, census: () => [], createPackagedProofProgress,
    ownedFilePickerOnly: true, setupOwnership: owner,
    progress: undefined as { phase(name: string): { path: string } } | undefined }
  runInNewContext(source.slice(start, end) + '\nglobalThis.progress = progress', context, { timeout: 1000 })
  assert.ok(context.progress)
  const event = context.progress.phase('fixture-prepared')
  assert.equal(existsSync(event.path), true)
  assert.equal(event.path.startsWith(root + '/'), true)
  const handoff = owner.transferToSupervisor()
  assert.deepEqual(handoff.roots.map((row: { path: string }) => row.path), [root])
  assert.equal(existsSync(join(root, 'supervisor-progress')), false)
  assert.equal(handoff.appSpawned, false)
})

test('owned FilePicker setup failure holds changed roots and preserves their bytes', async t => {
  // @ts-expect-error Private setup ownership helper; inert temporary directories only.
  const { createOwnedFilePickerSetupOwnership } = await import('../scripts/raycast-owned-file-picker-setup.mjs')
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'raycast-file-picker-setup-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const owner = createOwnedFilePickerSetupOwnership({ root })
  owner.publish()
  const staging = join(root, 'partial-staging'), moved = join(root, 'original-staging')
  mkdirSync(staging, { mode: 0o700 }); owner.registerDirectory(staging, 'partial-fixture-staging')
  renameSync(staging, moved); mkdirSync(staging, { mode: 0o700 })
  writeFileSync(join(staging, 'partial.txt'), 'preserve replacement bytes', { mode: 0o600, flag: 'wx' })
  const ownership = owner.recordFailure(Error('Injected setup failure'))
  const receipt = JSON.parse(readFileSync(owner.receiptPath, 'utf8'))
  assert.equal(ownership.status, 'held-for-review'); assert.equal(ownership.receiptWritten, true)
  assert.equal(receipt.appSpawned, false); assert.match(receipt.failure, /Injected setup failure/u)
  assert.equal(receipt.roots.find((row: { path: string }) => row.path === root)?.status, 'held-identity-confirmed')
  assert.equal(receipt.roots.find((row: { path: string }) => row.path === staging)?.status, 'held-identity-changed')
  assert.equal(existsSync(moved), true)
  assert.equal(readFileSync(join(staging, 'partial.txt'), 'utf8'), 'preserve replacement bytes')
})

test('owned FilePicker setup preserves an externally changed ownership receipt', async t => {
  // @ts-expect-error Private setup ownership helper; inert temporary directories only.
  const { createOwnedFilePickerSetupOwnership } = await import('../scripts/raycast-owned-file-picker-setup.mjs')
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'raycast-file-picker-receipt-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const owner = createOwnedFilePickerSetupOwnership({ root })
  owner.publish()
  const child = join(root, 'partial'); mkdirSync(child, { mode: 0o700 })
  writeFileSync(owner.receiptPath, 'External receipt bytes', { flag: 'w' })
  assert.throws(() => owner.registerDirectory(child, 'partial-fixture'), /receipt.*changed/u)
  const failure = owner.recordFailure(Error('Ownership interrupted'))
  assert.equal(failure.receiptWritten, false)
  assert.equal(readFileSync(owner.receiptPath, 'utf8'), 'External receipt bytes')
})

test('owned FilePicker setup transfers confirmed roots once to the runtime supervisor', async t => {
  // @ts-expect-error Private setup ownership helper; inert temporary directories only.
  const { createOwnedFilePickerSetupOwnership } = await import('../scripts/raycast-owned-file-picker-setup.mjs')
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'raycast-file-picker-transfer-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const owner = createOwnedFilePickerSetupOwnership({ root }), child = join(root, 'fixture')
  owner.publish(); mkdirSync(child, { mode: 0o700 }); owner.registerDirectory(child, 'fixture-root')
  const transferred = owner.transferToSupervisor()
  assert.equal(transferred.phase, 'supervisor-owns-runtime-cleanup')
  assert.equal(transferred.roots.length, 2); assert.equal(transferred.appSpawned, false)
  const receipt = readFileSync(owner.receiptPath, 'utf8')
  assert.throws(() => owner.registerDirectory(child, 'late-root'), /already transferred/u)
  assert.equal(owner.recordFailure(Error('Late setup report')).status, 'already-transferred')
  assert.equal(readFileSync(owner.receiptPath, 'utf8'), receipt)
})

test('packaged symbol job proof refuses plain Node before reading files', async () => {
  assert.equal(typeof verifyPackagedSymbolJobs, 'function')
  await assert.rejects(verifyPackagedSymbolJobs('/not/a/native/file', '0'.repeat(64)), /macOS Electron Main/u)
})

test('packaged icon editor proof admits a direct signed app or one disposable installation', t => {
  assert.equal(packagedProofScene({ iconEditorOnly: true }), 'icon-editor')
  for (const other of ['imageOnly', 'storageOnly', 'nativeOnly']) {
    assert.throws(() => packagedProofScene({ iconEditorOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
  if (process.platform !== 'darwin') return
  const root = realpathSync(mkdtempSync(join(repo, '.cache', 'raycast-private-mac-package.noindex-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const proof = join(root, 'result.json')
  const run = (...args: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--icon-editor-only', ...args, '--package-proof=' + proof], { encoding: 'utf8', timeout: 5000 })
  const assertReadsMissingProof = (result: ReturnType<typeof run>) => {
    assert.equal(result.status, 1)
    assert.match(result.stderr, /ENOENT/u)
    assert.ok(result.stderr.includes(proof), result.stderr)
  }

  assertReadsMissingProof(run())
  assertReadsMissingProof(run('--disposable-installed', '--single-install'))

  const missingSingle = run('--disposable-installed')
  assert.equal(missingSingle.status, 1)
  assert.match(missingSingle.stderr, /Icon editor disposable installation requires --single-install/u)
  assert.doesNotMatch(missingSingle.stderr, /ENOENT|result\.json/u)
})

test('packaged saved menu restore selects a dedicated scene before launch', () => {
  assert.equal(packagedProofScene({ savedMenuRestoreOnly: true }), 'saved-menu-restore')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'iconEditorOnly', 'artworkOnly', 'nativeOwnerOnly', 'nativeQuitOnly']) {
    assert.throws(() => packagedProofScene({ savedMenuRestoreOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
})

test('packaged saved menu restore refuses disposable installation before reading a package', () => {
  if (process.platform !== 'darwin') return
  const result = spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--saved-menu-restore-only', '--disposable-installed',
    '--package-proof=/absent/result.json'], { encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /requires the direct private signed app/u)
})

test('packaged background refresh admits a direct signed app or one disposable installation', () => {
  assert.equal(packagedProofScene({ backgroundRefreshOnly: true }), 'background-refresh')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'iconEditorOnly', 'artworkOnly', 'nativeOwnerOnly', 'nativeQuitOnly', 'savedMenuRestoreOnly']) {
    assert.throws(() => packagedProofScene({ backgroundRefreshOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
  if (process.platform !== 'darwin') return
  const run = (...flags: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--background-refresh-only', '--package-proof=/absent/result.json', ...flags],
  { encoding: 'utf8', timeout: 5000 })
  for (const result of [run(), run('--disposable-installed', '--single-install')]) {
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Require a private package proof/u)
  }
  const multiple = run('--disposable-installed')
  assert.equal(multiple.status, 1)
  assert.match(multiple.stderr, /Background refresh disposable installation requires --single-install/u)
  assert.doesNotMatch(multiple.stderr, /Require a private package proof/u)
})

test('packaged background refresh keeps the child witness if ps replaces its command line', () => {
  const child = { pid: 41, parent: 40, group: 41, birth: 'initial birth', command: '/private/tmp/tockteam-user-raycast-owned/child.mjs' }
  const exiting = { ...child, command: '(node)' }
  const reused = { ...exiting, birth: 'other birth' }
  const witnesses = new Map()
  assert.deepEqual(observePackagedExtensionChildren([child], witnesses), [child])
  assert.deepEqual(observePackagedExtensionChildren([exiting], witnesses), [exiting])
  assert.deepEqual(observePackagedExtensionChildren([reused], witnesses), [])
  assert.deepEqual([...witnesses.values()], [child])
})

test('packaged owned window close admits a direct signed app or one disposable installation', t => {
  assert.equal(packagedProofScene({ ownedWindowCloseOnly: true }), 'owned-window-close')
  for (const other of ['storageOnly', 'nativeOnly', 'backgroundRefreshOnly', 'coldCommandLinkOnly', 'openUrlCommandLinkOnly']) {
    assert.throws(() => packagedProofScene({ ownedWindowCloseOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
  if (process.platform !== 'darwin') return
  const root = realpathSync(mkdtempSync(join(repo, '.cache', 'raycast-private-mac-package.noindex-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const proof = join(root, 'result.json')
  const run = (...args: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--owned-window-close-only', ...args, '--package-proof=' + proof], { encoding: 'utf8', timeout: 5000 })

  for (const result of [run(), run('--disposable-installed', '--single-install')]) {
    assert.equal(result.status, 1)
    assert.match(result.stderr, /ENOENT/u)
    assert.ok(result.stderr.includes(proof), result.stderr)
  }
  const multiple = run('--disposable-installed')
  assert.equal(multiple.status, 1)
  assert.match(multiple.stderr, /Owned window close disposable installation requires --single-install/u)
})

test('packaged command preferences requires one disposable installation and an exclusive scene', () => {
  assert.equal(packagedProofScene({ commandPreferencesOnly: true }), 'command-preferences')
  for (const other of ['preferencesEditorOnly', 'ownedWindowCloseOnly', 'reviewedInstalledOnly']) {
    assert.throws(() => packagedProofScene({ commandPreferencesOnly: true, [other]: true }), /exclusive proof scene/u)
  }
  if (process.platform !== 'darwin') return
  for (const flags of [[], ['--disposable-installed']]) {
    const result = spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
      '--main-display-authorized', '--command-preferences-only', ...flags, '--package-proof=/absent/result.json'], { encoding: 'utf8', timeout: 5000 })
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Command preferences requires --disposable-installed and --single-install/u)
    assert.doesNotMatch(result.stderr, /ENOENT|\/absent\/result\.json/u)
  }
})

test('packaged install approval selects an exclusive direct signed proof scene', () => {
  assert.equal(packagedProofScene({ installApprovalOnly: true }), 'install-approval')
  for (const other of ['storageOnly', 'nativeOnly', 'reviewedInstalledOnly', 'ownedWindowCloseOnly']) {
    assert.throws(() => packagedProofScene({ installApprovalOnly: true, [other]: true }), /exclusive proof scene/u)
  }
  if (process.platform !== 'darwin') return
  const result = spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--install-approval-only', '--disposable-installed',
    '--package-proof=/absent/result.json'], { encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /requires the direct private signed app/u)
})

test('packaged collection viewport requires an exclusive direct signed proof scene', () => {
  assert.equal(packagedProofScene({ collectionViewportOnly: true }), 'collection-viewport')
  assert.throws(() => packagedProofScene({ collectionViewportOnly: true, ownedWindowCloseOnly: true }), /exclusive proof scene/u)
  if (process.platform !== 'darwin') return
  const result = spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--collection-viewport-only', '--disposable-installed',
    '--package-proof=/absent/result.json'], { encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /requires the direct private signed app/u)
  assert.doesNotMatch(result.stderr, /ENOENT|absent\/result\.json/u)
})

test('packaged window options select an exclusive signed scene with a single-install route', () => {
  assert.equal(packagedProofScene({ ownedWindowOptionsOnly: true }), 'owned-window-options')
  assert.throws(() => packagedProofScene({ ownedWindowOptionsOnly: true, ownedWindowCloseOnly: true }), /exclusive proof scene/u)
  if (process.platform !== 'darwin') return
  const run = (...flags: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--owned-window-options-only', '--package-proof=/absent/result.json', ...flags],
    { encoding: 'utf8', timeout: 5000 })
  for (const result of [run(), run('--disposable-installed', '--single-install')]) {
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Require a private package proof/u)
  }
  const multiple = run('--disposable-installed')
  assert.equal(multiple.status, 1)
  assert.match(multiple.stderr, /requires --single-install/u)
})

test('owned HUD selects an exclusive packaged proof scene', () => {
  assert.equal(packagedProofScene({ ownedHudOnly: true }), 'owned-hud')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'iconEditorOnly', 'artworkOnly', 'nativeOwnerOnly', 'nativeQuitOnly',
    'savedMenuRestoreOnly', 'backgroundRefreshOnly', 'commandNicknamesOnly', 'commandVisibilityOnly', 'commandArgumentsOnly',
    'formEditingOnly', 'searchFallbacksOnly', 'noViewLifecycleOnly', 'noViewFeedbackOnly', 'noViewSchedulerOnly', 'bundledInstalledOnly',
    'reviewedInstalledOnly', 'reviewedInstalledGuardsOnly', 'reviewedInstalledColorMenuOnly', 'reviewedInstalledNotionDefaultOnly',
    'coldCommandLinkOnly', 'warmCommandLinkOnly', 'openUrlCommandLinkOnly', 'dateControlsOnly', 'formPresentationOnly',
    'preferencesEditorOnly', 'commandPreferencesOnly', 'extensionActionsOnly', 'sdkStorageOnly', 'sdkEnvironmentOnly', 'sdkToastOnly',
    'sdkToastExpiryOnly', 'ownedWindowCloseOnly', 'ownedWindowOptionsOnly', 'ownedFinderArtworkOnly', 'ownedFinderPresentationsOnly',
    'collectionViewportOnly', 'collectionGridOnly', 'collectionGridArtworkOnly', 'detailOnly', 'detailMediaOnly', 'installApprovalOnly']) {
    assert.throws(() => packagedProofScene({ ownedHudOnly: true, [other]: true }), /exclusive proof scene/u)
  }
})

test('packaged collection grid accepts an exclusive signed app or one disposable installation', () => {
  assert.equal(packagedProofScene({ collectionGridOnly: true }), 'collection-grid')
  for (const other of ['collectionViewportOnly', 'ownedWindowCloseOnly']) {
    assert.throws(() => packagedProofScene({ collectionGridOnly: true, [other]: true }), /exclusive proof scene/u)
  }
  if (process.platform !== 'darwin') return
  const run = (scene: string, ...flags: string[]) => spawnSync(process.execPath,
    [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), '--main-display-authorized', scene,
      '--package-proof=/absent/result.json', ...flags], { encoding: 'utf8', timeout: 5000 })
  const grid = '--collection-grid-only', disposable = '--disposable-installed', single = '--single-install'
  for (const result of [run(grid), run(grid, disposable, single)]) {
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Require a private package proof/u)
  }
  const multiple = run(grid, disposable)
  assert.equal(multiple.status, 1)
  assert.match(multiple.stderr, /requires --single-install/u)
  assert.doesNotMatch(multiple.stderr, /Require a private package proof/u)
  const other = run('--collection-viewport-only', disposable, single)
  assert.equal(other.status, 1)
  assert.match(other.stderr, /requires the direct private signed app/u)
})

test('packaged Grid artwork selects a dedicated direct signed proof for its sealed fixture', () => {
  assert.equal(packagedProofScene({ collectionGridArtworkOnly: true }), 'collection-grid-artwork')
  assert.throws(() => packagedProofScene({ collectionGridArtworkOnly: true, collectionGridOnly: true }), /exclusive proof scene/u)
  if (process.platform !== 'darwin') return
  const run = (...flags: string[]) => spawnSync(process.execPath,
    [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), '--main-display-authorized',
      '--collection-grid-artwork-source=/absent/fixture', '--package-proof=/absent/result.json', ...flags],
    { encoding: 'utf8', timeout: 5000 })
  const direct = run()
  assert.equal(direct.status, 1)
  assert.match(direct.stderr, /Require a private package proof/u)
  const installed = run('--disposable-installed', '--single-install')
  assert.equal(installed.status, 1)
  assert.match(installed.stderr, /Grid artwork requires the direct private signed app/u)
})

test('packaged Grid artwork refuses changed source bytes before staging a command', async t => {
  // @ts-expect-error First-party signed Grid proof fixture admission.
  const { prepareCollectionGridArtworkProof } = await import('../scripts/raycast-collection-grid-artwork-proof-scene.mjs')
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'raycast-grid-artwork-fixture-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source'), assets = join(source, 'assets')
  const target = join(root, 'target'), userData = join(root, 'user-data')
  mkdirSync(source, { mode: 0o700 })
  mkdirSync(assets, { mode: 0o700 })
  mkdirSync(target, { mode: 0o700 })
  mkdirSync(userData, { mode: 0o700 })
  for (const name of ['package.json', 'show.js', 'assets/artwork-dark.png', 'assets/artwork-light.png', 'assets/oversized-owned.png']) {
    writeFileSync(join(source, name), 'changed fixture', { mode: 0o600 })
  }
  assert.throws(() => prepareCollectionGridArtworkProof(target, userData, source), /Grid artwork source seal changed/u)
  assert.deepEqual([readdirSync(target), readdirSync(userData)], [[], []])
})

test('packaged search fallbacks select one exclusive signed private scene', () => {
  assert.equal(packagedProofScene({ searchFallbacksOnly: true }), 'search-fallbacks')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'iconEditorOnly', 'artworkOnly', 'nativeOwnerOnly', 'nativeQuitOnly', 'savedMenuRestoreOnly', 'backgroundRefreshOnly']) {
    assert.throws(() => packagedProofScene({ searchFallbacksOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
  if (process.platform !== 'darwin') return
  const run = (...flags: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--search-fallbacks-only', '--package-proof=/absent/result.json', ...flags],
    { encoding: 'utf8', timeout: 5000 })
  const multiple = run('--disposable-installed')
  assert.equal(multiple.status, 1)
  assert.match(multiple.stderr, /Search fallbacks disposable installation requires --single-install/u)
  for (const result of [run(), run('--disposable-installed', '--single-install')]) {
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Require a private package proof/u)
  }
})

test('packaged command nicknames admit a direct signed app or one disposable installation', t => {
  assert.equal(packagedProofScene({ commandNicknamesOnly: true }), 'command-nicknames')
  for (const other of ['searchFallbacksOnly', 'reviewedInstalledOnly', 'iconEditorOnly']) {
    assert.throws(() => packagedProofScene({ commandNicknamesOnly: true, [other]: true }), /exclusive proof scene/u)
  }
  if (process.platform !== 'darwin') return
  const root = realpathSync(mkdtempSync(join(repo, '.cache', 'raycast-private-mac-package.noindex-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const proof = join(root, 'result.json')
  const run = (...args: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--command-nicknames-only', ...args, '--package-proof=' + proof], { encoding: 'utf8', timeout: 5000 })
  const assertReadsMissingProof = (result: ReturnType<typeof run>) => {
    assert.equal(result.status, 1)
    assert.match(result.stderr, /ENOENT/u)
    assert.ok(result.stderr.includes(proof), result.stderr)
  }

  assertReadsMissingProof(run())
  assertReadsMissingProof(run('--disposable-installed', '--single-install'))

  const missingSingle = run('--disposable-installed')
  assert.equal(missingSingle.status, 1)
  assert.match(missingSingle.stderr, /Command nicknames disposable installation requires --single-install/u)
  assert.doesNotMatch(missingSingle.stderr, /ENOENT|result\.json/u)
})

test('packaged command visibility and order admit a direct signed app or one disposable installation', t => {
  assert.equal(packagedProofScene({ commandVisibilityOnly: true }), 'command-visibility')
  assert.throws(() => packagedProofScene({ commandVisibilityOnly: true, commandNicknamesOnly: true }), /exclusive proof scene/u)
  if (process.platform !== 'darwin') return
  const root = realpathSync(mkdtempSync(join(repo, '.cache', 'raycast-private-mac-package.noindex-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const proof = join(root, 'result.json')
  const run = (...args: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--command-visibility-only', ...args, '--package-proof=' + proof], { encoding: 'utf8', timeout: 5000 })
  const assertReadsMissingProof = (result: ReturnType<typeof run>) => {
    assert.equal(result.status, 1)
    assert.match(result.stderr, /ENOENT/u)
    assert.ok(result.stderr.includes(proof), result.stderr)
  }

  assertReadsMissingProof(run())
  assertReadsMissingProof(run('--disposable-installed', '--single-install'))

  const missingSingle = run('--disposable-installed')
  assert.equal(missingSingle.status, 1)
  assert.match(missingSingle.stderr, /Command visibility and order disposable installation requires --single-install/u)
  assert.doesNotMatch(missingSingle.stderr, /ENOENT|result\.json/u)
})

test('packaged command visibility prepares an initially empty Launcher profile', async t => {
  // @ts-expect-error Offline first-party fixture for the signed app proof.
  const { prepareCommandVisibilityProof } = await import('../scripts/raycast-command-visibility-proof-scene.mjs')
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'raycast-visibility-fixture-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const fixture = join(root, 'first-party-command'), profile = join(root, 'user-data')
  for (const path of [fixture, profile]) mkdirSync(path, { mode: 0o700 })
  const prepared = await prepareCommandVisibilityProof(fixture, profile)
  const settings = JSON.parse(readFileSync(join(profile, 'launcher', 'settings.json'), 'utf8'))
  assert.deepEqual(settings.favorites, prepared.initialOrder)
  assert.deepEqual(settings['searchEngine.commandFallbacks'], prepared.choices)
})

test('packaged Detail requires an exclusive direct signed proof scene', () => {
  assert.equal(packagedProofScene({ detailOnly: true }), 'detail')
  for (const other of ['collectionGridOnly', 'imageOnly', 'reviewedInstalledOnly']) {
    assert.throws(() => packagedProofScene({ detailOnly: true, [other]: true }), /exclusive proof scene/u)
  }
  if (process.platform !== 'darwin') return
  const result = spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--detail-only', '--disposable-installed', '--single-install',
    '--package-proof=/absent/result.json'], { encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /requires the direct private signed app/u)
  assert.doesNotMatch(result.stderr, /ENOENT|absent\/result\.json/u)
})

test('packaged Detail Media accepts a direct signed app or one disposable installation', () => {
  assert.equal(packagedProofScene({ detailMediaOnly: true }), 'detail-media')
  for (const other of ['detailOnly', 'imageOnly', 'collectionGridOnly', 'reviewedInstalledOnly']) {
    assert.throws(() => packagedProofScene({ detailMediaOnly: true, [other]: true }), /exclusive proof scene/u)
  }
  if (process.platform !== 'darwin') return
  const run = (...flags: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--detail-media-only', '--package-proof=/absent/result.json', ...flags], { encoding: 'utf8', timeout: 5000 })
  for (const result of [run(), run('--disposable-installed', '--single-install')]) {
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Require a private package proof/u)
  }
  const multiple = run('--disposable-installed')
  assert.equal(multiple.status, 1)
  assert.match(multiple.stderr, /Detail Media disposable installation requires --single-install/u)
  assert.doesNotMatch(multiple.stderr, /Require a private package proof/u)
})

test('packaged no-view lifecycle selects one exclusive signed private scene', () => {
  assert.equal(packagedProofScene({ noViewLifecycleOnly: true }), 'no-view-lifecycle')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'iconEditorOnly', 'artworkOnly', 'nativeOwnerOnly', 'nativeQuitOnly', 'savedMenuRestoreOnly', 'backgroundRefreshOnly', 'searchFallbacksOnly']) {
    assert.throws(() => packagedProofScene({ noViewLifecycleOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
  if (process.platform !== 'darwin') return
  const run = (...flags: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--no-view-lifecycle-only', '--package-proof=/absent/result.json', ...flags],
  { encoding: 'utf8', timeout: 5000 })
  const multiple = run('--disposable-installed')
  assert.equal(multiple.status, 1)
  assert.match(multiple.stderr, /No-view lifecycle disposable installation requires --single-install/u)
  for (const result of [run(), run('--disposable-installed', '--single-install')]) {
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Require a private package proof/u)
  }
})

test('packaged bundled installed scene is exclusive and requires disposable single-install before package validation', () => {
  assert.equal(packagedProofScene({ bundledInstalledOnly: true }), 'bundled-installed')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'iconEditorOnly', 'artworkOnly', 'nativeOwnerOnly', 'nativeQuitOnly', 'savedMenuRestoreOnly', 'backgroundRefreshOnly', 'searchFallbacksOnly', 'noViewLifecycleOnly']) {
    assert.throws(() => packagedProofScene({ bundledInstalledOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
  if (process.platform !== 'darwin') return
  const result = spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--bundled-installed-only', '--package-proof=/absent/result.json'], { encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /requires --disposable-installed and --single-install/u)
})

test('packaged bundled inputs read identities only for reviewed archive digests', t => {
  const app = mkdtempSync(join(repo, '.cache/bundled-archive-proof.noindex-'))
  t.after(() => rmSync(app, { recursive: true, force: true }))
  assert.throws(() => readBundledInstalledInputs(app, '0'.repeat(64)), /requires the reviewed effect guards/u)
  for (const sha256 of [
    '49f8b47faf8dc53f80c4998acdfce17173cc92cca934ed7b5504d66694d2e3ab',
    '70c14c3226a262797d045ac943b0b1be078399889b5fb7d7b7df503485a273c9',
    '9db1f9aca5d1359f40208b059a16c8d759aaeed34dbe6a24fba49416f4d8b6d6',
    '1279e9013ab68aca2f524ca237dc8e179bf79602438081d7edb3b8b05a4026e2',
    'bf531a0c3f2e27709026507c928051bb3c831b4a18dc2cc207affa487d00b189',
    '14e8a77ced45e0f208d676693323708b42128838a005aad1d06225450b103909',
    '04052767354940929efd54d352dda33b2ef7175b50e04b61134a44abdbc41862',
    '24da1724e81412da9fb1ad2109c77482c8369794266fd842a8ed0e74f43228f5',
    '97f809a868698d740495b9bf8902ba9730cfc6698d348c4540418ef5ac12ab17',
  ]) {
    assert.throws(() => readBundledInstalledInputs(app, sha256), { code: 'ENOENT' })
  }
})

test('bundled installed proof keeps browser and copy effects denied by the current Main bindings', async () => {
  const source = ts.createSourceFile('main.ts', readFileSync(resolve(repo, 'src/main.ts'), 'utf8'), ts.ScriptTarget.ES2024, true)
  const bindings = new Map<string, string>()
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && node.expression.getText(source) === 'TrustedRaycastManager') {
      const options = node.arguments?.[0]
      assert.ok(options && ts.isObjectLiteralExpression(options))
      for (const property of options.properties) {
        if (!ts.isPropertyAssignment(property)) continue
        const name = property.name.getText(source)
        if (!['openCanIUse', 'copyText'].includes(name)) continue
        assert.equal(bindings.has(name), false, 'Each bundled effect must have exactly one Main binding')
        bindings.set(name, property.initializer.getText(source))
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  assert.equal(bindings.size, 2)
  const effects: unknown[][] = [], clipboard = { fixture: 'Inert Clipboard' }
  const context = {
    trustedRaycastDenyEffectsProofEnabled: true, clipboard, app: { isPackaged: true },
    openDesktopExternal: async (...args: unknown[]) => { effects.push(['browser', ...args]) },
    copyTrustedRaycastText: async (...args: unknown[]) => { effects.push(['copy', ...args]) },
  }
  const evaluate = (name: string): ((value: string) => Promise<void>) => runInNewContext(ts.transpileModule(`(${bindings.get(name)})`, {
    compilerOptions: { target: ts.ScriptTarget.ES2024 },
  }).outputText, context)
  const open = evaluate('openCanIUse'), copy = evaluate('copyText')
  await assert.rejects(open('https://fixture.invalid'), /Browser opening is disabled in the bounded visual proof/u)
  await assert.rejects(copy('Inert Clipboard Text'), /Clipboard Copy is disabled in the bounded visual proof/u)
  assert.deepEqual(effects, [], 'Deny mode must refuse before calling either effect helper')
  context.trustedRaycastDenyEffectsProofEnabled = false
  await open('https://fixture.invalid'); await copy('Inert Clipboard Text')
  assert.deepEqual(effects, [['browser', 'https://fixture.invalid'], ['copy', 'Inert Clipboard Text', clipboard, undefined]])
})

test('packaged reviewed installed view is an exclusive scene', () => {
  assert.equal(packagedProofScene({ reviewedInstalledOnly: true }), 'reviewed-installed')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'iconEditorOnly', 'artworkOnly', 'nativeOwnerOnly', 'nativeQuitOnly', 'savedMenuRestoreOnly', 'backgroundRefreshOnly', 'searchFallbacksOnly', 'noViewLifecycleOnly', 'bundledInstalledOnly', 'reviewedInstalledGuardsOnly', 'coldCommandLinkOnly', 'warmCommandLinkOnly', 'dateControlsOnly']) {
    assert.throws(() => packagedProofScene({ reviewedInstalledOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
})

test('packaged reviewed installed view flags are gated before package access', () => {
  if (process.platform !== 'darwin') return
  const run = (...args: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', ...args, '--package-proof=/absent/result.json'], { encoding: 'utf8', timeout: 5000 })
  const assertRefusedBeforePackage = (args: string[], message: RegExp) => {
    const result = run(...args)
    assert.equal(result.status, 1)
    assert.match(result.stderr, message)
    assert.doesNotMatch(result.stderr, /ENOENT|absent\/result\.json/u)
  }

  for (const args of [
    ['--reviewed-installed-only'],
    ['--reviewed-installed-only', '--disposable-installed'],
  ]) {
    assertRefusedBeforePackage(args, /Reviewed command verification requires --disposable-installed and --single-install/u)
  }
  assertRefusedBeforePackage(['--reviewed-installed-only', '--disposable-installed', '--single-install'], /Requires separate reviewed runtime approval/u)
  assertRefusedBeforePackage(['--reviewed-runtime-approved'], /--reviewed-runtime-approved requires --reviewed-installed-only/u)
})

test('packaged reviewed installed guard scene is exclusive', () => {
  assert.equal(packagedProofScene({ reviewedInstalledGuardsOnly: true }), 'reviewed-installed-guards')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'iconEditorOnly', 'artworkOnly', 'nativeOwnerOnly', 'nativeQuitOnly', 'savedMenuRestoreOnly', 'backgroundRefreshOnly', 'searchFallbacksOnly', 'noViewLifecycleOnly', 'bundledInstalledOnly', 'reviewedInstalledOnly', 'coldCommandLinkOnly', 'warmCommandLinkOnly', 'dateControlsOnly']) {
    assert.throws(() => packagedProofScene({ reviewedInstalledGuardsOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
})

test('packaged reviewed installed guard flags require disposable single-install and runtime approval', () => {
  if (process.platform !== 'darwin') return
  const run = (...args: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', ...args, '--package-proof=/absent/result.json'], { encoding: 'utf8', timeout: 5000 })
  const assertRefusedBeforePackage = (args: string[], message: RegExp) => {
    const result = run(...args)
    assert.equal(result.status, 1)
    assert.match(result.stderr, message)
    assert.doesNotMatch(result.stderr, /ENOENT|absent\/result\.json/u)
    return result.stderr
  }

  for (const args of [
    ['--reviewed-installed-guards-only'],
    ['--reviewed-installed-guards-only', '--disposable-installed'],
  ]) {
    assertRefusedBeforePackage(args, /Reviewed command verification requires --disposable-installed and --single-install/u)
  }
  assertRefusedBeforePackage(['--reviewed-installed-guards-only', '--disposable-installed', '--single-install'], /Requires separate reviewed runtime approval/u)
  const misplacedApproval = assertRefusedBeforePackage(['--reviewed-runtime-approved'], /--reviewed-runtime-approved requires --reviewed-installed-only/u)
  assert.match(misplacedApproval, /--reviewed-installed-guards-only/u)
})

test('packaged reviewed installed color menu scene is exclusive', () => {
  assert.equal(packagedProofScene({ reviewedInstalledColorMenuOnly: true }), 'reviewed-installed-color-menu')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'iconEditorOnly', 'artworkOnly', 'nativeOwnerOnly', 'nativeQuitOnly', 'savedMenuRestoreOnly', 'backgroundRefreshOnly', 'searchFallbacksOnly', 'noViewLifecycleOnly', 'bundledInstalledOnly', 'reviewedInstalledOnly', 'reviewedInstalledGuardsOnly', 'coldCommandLinkOnly', 'warmCommandLinkOnly', 'openUrlCommandLinkOnly', 'dateControlsOnly']) {
    assert.throws(() => packagedProofScene({ reviewedInstalledColorMenuOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
})

test('packaged reviewed installed color menu flags require disposable single-install and runtime approval', () => {
  if (process.platform !== 'darwin') return
  const run = (...args: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', ...args, '--package-proof=/absent/result.json'], { encoding: 'utf8', timeout: 5000 })
  const assertRefusedBeforePackage = (args: string[], message: RegExp) => {
    const result = run(...args)
    assert.equal(result.status, 1)
    assert.match(result.stderr, message)
    assert.doesNotMatch(result.stderr, /ENOENT|absent\/result\.json/u)
    return result.stderr
  }

  for (const args of [
    ['--reviewed-installed-color-menu-only'],
    ['--reviewed-installed-color-menu-only', '--disposable-installed'],
  ]) {
    assertRefusedBeforePackage(args, /Reviewed command verification requires --disposable-installed and --single-install/u)
  }
  assertRefusedBeforePackage(['--reviewed-installed-color-menu-only', '--disposable-installed', '--single-install'], /Requires separate reviewed runtime approval/u)
  const misplacedApproval = assertRefusedBeforePackage(['--reviewed-runtime-approved'], /--reviewed-runtime-approved requires --reviewed-installed-only/u)
  assert.match(misplacedApproval, /--reviewed-installed-color-menu-only/u)
})

test('packaged Notion default proof requires an exclusive approved scene and its exact signed package', () => {
  assert.equal(packagedProofScene({ reviewedInstalledNotionDefaultOnly: true }), 'reviewed-installed-notion-default')
  for (const other of ['reviewedInstalledOnly', 'reviewedInstalledGuardsOnly', 'reviewedInstalledColorMenuOnly', 'storageOnly']) {
    assert.throws(() => packagedProofScene({ reviewedInstalledNotionDefaultOnly: true, [other]: true }), /exclusive proof scene/u)
  }
  if (process.platform !== 'darwin') return
  const installed = ['--disposable-installed', '--single-install']
  const display = '--main-display-authorized', approved = '--reviewed-runtime-approved'
  const refuse = (args: string[], reason: RegExp) => {
    const result = spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
      '--reviewed-installed-notion-default-only', '--package-proof=/absent/result.json', ...args], { encoding: 'utf8', timeout: 5000 })
    assert.equal(result.status, 1)
    assert.match(result.stderr, reason)
    assert.doesNotMatch(result.stderr, /ENOENT|absent\/result\.json/u)
  }
  refuse([display, '--disposable-installed', approved], /requires --disposable-installed and --single-install/u)
  refuse([display, ...installed], /separate reviewed runtime approval/u)
  refuse([...installed, approved], /direct human main-display authorization/u)
  refuse([display, ...installed, approved, '--package-proof-sha256=' + 'a'.repeat(64)], /exact signed Notion default package/u)

  const current = '1a80926a0e69a327ff33d2187001af1b6532b35b9e8cb8c8ce4a930d88ddec47'
  const missing = join(repo, '.cache/raycast-private-mac-package.noindex-fixtureNoPackage20261109', 'result.json')
  assert.equal(existsSync(missing), false)
  const currentPackage = spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--reviewed-installed-notion-default-only', display, approved, ...installed,
    '--package-proof=' + missing, '--package-proof-sha256=' + current], { encoding: 'utf8', timeout: 5000 })
  assert.equal(currentPackage.status, 1)
  assert.match(currentPackage.stderr, /ENOENT/u)
})

test('reviewed installed verification admits the current signed package and its exact Main hook positions', () => {
  const packages = [
    {
      proof: '1a80926a0e69a327ff33d2187001af1b6532b35b9e8cb8c8ce4a930d88ddec47',
      asar: '70c14c3226a262797d045ac943b0b1be078399889b5fb7d7b7df503485a273c9',
      main: 'b6589106376c195d8cc131e315da5e9e3fd0b87fa70cb31fa8b6dba06a76e6f8',
      bundle: '3e16d4fb31bce80d0d218b0e6864dad8c231403ebddd80723cf143afa4de634e',
      color: { beforeLine: 108553, nativeLine: 108556 },
      notion: { beforeLine: 25234, startLine: 33632 },
    },
    {
      proof: 'fef037ac6dedf0c14ddeaf01006f5065993cf0ae8d7d9d858da97afc1db2378d',
      asar: '9db1f9aca5d1359f40208b059a16c8d759aaeed34dbe6a24fba49416f4d8b6d6',
      main: '6376b30f608e82f6263c0cbc2460a8df999abccbfde864ca870a6518f81ea1e6',
      bundle: 'd2841049a2517a400237a0175fdc5abb6298cd264b170888a23ac79c009f68db',
      color: { beforeLine: 108590, nativeLine: 108593 },
      notion: { beforeLine: 25259, startLine: 33657 },
    },
    {
      proof: 'babbbb8d6e20f55303fffafe19e6e77f294fd39be375af04e961619b15967ef7',
      asar: '1279e9013ab68aca2f524ca237dc8e179bf79602438081d7edb3b8b05a4026e2',
      main: '37473440bf568a2a63f7d7b9c828966c7900edf81dec3c91f10bd9e60b186440',
      bundle: 'dad5b74b20700e6bf8c31191f10c7527c5c8499a9857e05c8510e9124a0ef803',
      color: { beforeLine: 108599, nativeLine: 108602 },
      notion: { beforeLine: 25268, startLine: 33666 },
    },
    {
      proof: '37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535',
      asar: 'bf531a0c3f2e27709026507c928051bb3c831b4a18dc2cc207affa487d00b189',
      main: '6f03987a51d2ad00e8a1cd627e3ebb56609c83c0759257a3f4a60acbbbff84f5',
      bundle: 'de16dc53778829883c69f2508960e48252563984dfc0a5d562c586a656ca7189',
      color: { beforeLine: 108940, nativeLine: 108943 },
      notion: { beforeLine: 25408, startLine: 33807 },
    },
    {
      proof: '52b9390c3f3df228c7e3b6cc4e21028f7e275e5e1953c9fe9ab665e05622515a',
      asar: '14e8a77ced45e0f208d676693323708b42128838a005aad1d06225450b103909',
      main: '4b42c922d822a99c8199c409b8262557f3dc2d18d8ca22893ce28203baeba274',
      bundle: '6bb00a8ee07d7508f559f1cf5389a587df9b3a77dce512a55996c9d08138b4c9',
      color: { beforeLine: 109381, nativeLine: 109384 },
      notion: { beforeLine: 25432, startLine: 33849 },
    },
    {
      proof: 'cff561ddd931bb407bc96cdfe94467f9478c0f0eaddfe6cc52deccd68e5a0119',
      asar: '04052767354940929efd54d352dda33b2ef7175b50e04b61134a44abdbc41862',
      main: '4b42c922d822a99c8199c409b8262557f3dc2d18d8ca22893ce28203baeba274',
      bundle: 'ed2ef308c3d454625436a5cc888182d09862af2f3d6b65d08e55e0e92d74aaad',
      color: { beforeLine: 109381, nativeLine: 109384 },
      notion: { beforeLine: 25432, startLine: 33849 },
    },
    {
      proof: '2c623f3e9929d8cd24e071b5597f1da4a3e5541a0361fcd5356087d184a489a4',
      asar: '24da1724e81412da9fb1ad2109c77482c8369794266fd842a8ed0e74f43228f5',
      main: '4b42c922d822a99c8199c409b8262557f3dc2d18d8ca22893ce28203baeba274',
      bundle: 'ba8967d701f716c627b061ec146e73aaec22569ce1565ca3f650c304b2ead063',
      color: { beforeLine: 109381, nativeLine: 109384 },
      notion: { beforeLine: 25432, startLine: 33849 },
    },
    {
      proof: 'f4824fbf04d9c1567d5fc7b20192aa15a86fe1e52c041d38a95991fab9cfa71d',
      asar: '97f809a868698d740495b9bf8902ba9730cfc6698d348c4540418ef5ac12ab17',
      main: '4b42c922d822a99c8199c409b8262557f3dc2d18d8ca22893ce28203baeba274',
      bundle: '36dafb4eb140ae3d6b0122fb31de2e6b99d4911757e93b637ba780e7a35daa51',
      color: { beforeLine: 109381, nativeLine: 109384 },
      notion: { beforeLine: 25432, startLine: 33849 },
    },
  ]
  for (const { proof, asar, main, bundle, color, notion } of packages) {
    const pkg = { bundle: { sha256: bundle }, inspection: { main: { sha256: main } } }
    for (const notionOnly of [false, true]) {
      const expected = reviewedInstalledPackage(proof, notionOnly)
      assert.doesNotThrow(() => assertReviewedInstalledPackage(pkg, asar, expected))
      assert.deepEqual(expected.color, color)
      assert.deepEqual(expected.notion, notion)
      assert.throws(() => assertReviewedInstalledPackage(pkg, 'f'.repeat(64), expected), /reviewed application archive/u)
      assert.throws(() => assertReviewedInstalledPackage({ ...pkg, bundle: { sha256: 'f'.repeat(64) } }, asar, expected), /reviewed bundle seal/u)
      assert.throws(() => assertReviewedInstalledPackage({ ...pkg, inspection: { main: { sha256: 'f'.repeat(64) } } }, asar, expected), /reviewed Main/u)
    }
  }
})

test('only the four installed command scenes accept the archived matrix receipt location', t => {
  if (process.platform !== 'darwin') return t.skip('Mac package verifier')
  const folder = mkdtempSync(join(repo, '.cache/archived-command-matrix.noindex-'))
  t.after(() => rmSync(folder, { recursive: true, force: true }))
  const path = join(folder, 'package-result.json')
  const digests = [
    'cff561ddd931bb407bc96cdfe94467f9478c0f0eaddfe6cc52deccd68e5a0119',
    '2c623f3e9929d8cd24e071b5597f1da4a3e5541a0361fcd5356087d184a489a4',
    'f4824fbf04d9c1567d5fc7b20192aa15a86fe1e52c041d38a95991fab9cfa71d',
  ]
  const run = (digest: string, ...sceneFlags: string[]) => spawnSync(process.execPath, [
    resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--disposable-installed', '--single-install', ...sceneFlags,
    '--package-proof=' + path, '--package-proof-sha256=' + digest,
  ], { encoding: 'utf8', timeout: 5000 })
  assert.equal(existsSync(path), false)
  const scenes = [
    ['--bundled-installed-only'],
    ['--reviewed-installed-only', '--reviewed-runtime-approved'],
    ['--reviewed-installed-guards-only', '--reviewed-runtime-approved'],
    ['--reviewed-installed-color-menu-only', '--reviewed-runtime-approved'],
  ]
  for (const digest of digests) {
    for (const flags of scenes) {
      const result = run(digest, ...flags)
      assert.equal(result.status, 1)
      assert.match(result.stderr, /ENOENT/u, flags.join(' '))
    }
    const separate = run(digest, '--reviewed-installed-notion-default-only', '--reviewed-runtime-approved')
    assert.equal(separate.status, 1)
    assert.match(separate.stderr, /Require a private package proof/u)
  }
  writeFileSync(path, '{"built":true}')
  for (const digest of digests) assert.throws(() => readPrivateMacProof(path, digest, { archivedMatrix: true }), /proof changed/u)
  const replacement = createHash('sha256').update(readFileSync(path)).digest('hex')
  assert.throws(() => readPrivateMacProof(path, replacement, { archivedMatrix: true }), /reviewed archived matrix receipt/u)
})

test('reviewed installed verification keeps historical and current package scopes separate', () => {
  const original = '214e84763dddaa8541c32dab2239192964030775c4064622a52df84d62952623'
  const notion = '042eb7e70293c6830590dfc68ecd83f39c055c67e01824e1db5dab317fb938f4'
  assert.deepEqual(reviewedInstalledPackage(original).color, { beforeLine: 108456, nativeLine: 108459 })
  assert.deepEqual(reviewedInstalledPackage(notion, true).notion, { beforeLine: 25185, startLine: 33583 })
  assert.throws(() => reviewedInstalledPackage(original, true), /exact signed Notion default package/u)
  assert.throws(() => reviewedInstalledPackage(notion), /exact signed reviewed command package/u)
  assert.throws(() => reviewedInstalledPackage('f'.repeat(64)), /exact signed reviewed command package/u)
})

test('reviewed package derives missing Main only from dist/main.js in its canonical signed ASAR', async t => {
  mkdirSync(join(repo, '.cache'), { recursive: true, mode: 0o700 })
  const work = mkdtempSync(join(repo, '.cache/raycast-private-mac-package.noindex-'))
  t.after(() => rmSync(work, { recursive: true, force: true }))
  const app = join(work, 'output/mac-arm64/TockTeam Desktop.app')
  const archive = join(app, 'Contents/Resources/app.asar')
  const source = join(work, 'fixture-source')
  const main = 'inert Main archive fixture\n'
  mkdirSync(join(source, 'dist'), { recursive: true })
  mkdirSync(resolve(archive, '..'), { recursive: true })
  writeFileSync(join(source, 'dist/main.js'), main)
  await finished(await packageAsar.createPackage(source, archive))
  const mainSha256 = createHash('sha256').update(main).digest('hex')
  const asarSha256 = createHash('sha256').update(readFileSync(archive)).digest('hex')
  const bundleSha256 = 'b'.repeat(64)
  const expected = { asarSha256, mainSha256, bundleSha256 }
  const rawPackage = { work, privateApp: app, executable: join(app, 'Contents/MacOS/TockTeam Desktop'),
    signatureVerified: true, installed: false, launched: false, bundle: { sha256: bundleSha256 }, inspection: { appPath: archive } }
  assert.doesNotThrow(() => assertReviewedInstalledPackage(rawPackage, asarSha256, expected))
  assert.throws(() => assertReviewedInstalledPackage(rawPackage, 'f'.repeat(64), expected), /reviewed application archive/u)
  assert.throws(() => assertReviewedInstalledPackage({ ...rawPackage, bundle: { sha256: 'f'.repeat(64) } }, asarSha256, expected), /reviewed bundle seal/u)
  assert.throws(() => assertReviewedInstalledPackage(rawPackage, asarSha256, { ...expected, mainSha256: 'f'.repeat(64) }), /reviewed Main/u)
  assert.throws(() => assertReviewedInstalledPackage({ ...rawPackage, inspection: { appPath: archive, main: {} } }, asarSha256, expected), /Malformed legacy reviewed Main metadata/u)
  assert.throws(() => assertReviewedInstalledPackage({ ...rawPackage, inspection: { appPath: join(source, 'dist/main.js') } }, asarSha256, expected), /application archive/u)
})

test('reviewed installed spawn requires the exact owned view snapshot and preload', t => {
  const f = privateMacFixture(t)
  const temporary = realpathSync(f.root), workspace = join(temporary, 'tockteam-user-raycast-Abc123')
  const source = join(workspace, 'source')
  mkdirSync(source, { recursive: true, mode: 0o700 })
  const entry = join(source, 'index.js'), preload = join(temporary, 'control.cjs')
  const hash = (value: string) => createHash('sha256').update(value).digest('hex')
  writeFileSync(entry, 'approved bytes', { mode: 0o600 })
  writeFileSync(preload, 'control bytes', { mode: 0o600 })
  const target = { extensionId: 'proof', command: 'index', mode: 'view', preload, sha256: hash('control bytes'),
    files: [{ path: 'index.js', bytes: 14, sha256: hash('approved bytes'), executable: false }] }
  const plan = { node: join(temporary, 'fixture-node'), temporary, controls: [], targets: [target] }
  const args = [join(workspace, 'child.mjs')]
  const env = { HOME: workspace, TMPDIR: join(workspace, 'tmp'), TOCKTEAM_USER_RAYCAST_ID: 'proof',
    TOCKTEAM_USER_RAYCAST_COMMAND: 'index', TOCKTEAM_USER_RAYCAST_MODE: 'view',
    TOCKTEAM_USER_RAYCAST_LAUNCH: '{"launchType":"userInitiated","arguments":{}}' }
  const options = { cwd: workspace, detached: true, env }
  const unrelated = ['--normal-app-worker']
  assert.equal(reviewedInstalledSpawnArgs(plan, '/unrelated', unrelated, {}), unrelated)
  assert.deepEqual(reviewedInstalledSpawnArgs(plan, plan.node, args, options), ['--require', preload, ...args])
  assert.throws(() => reviewedInstalledSpawnArgs(plan, plan.node, args, { ...options, env: {} }), /outside the authorized view matrix/u)
  assert.throws(() => reviewedInstalledSpawnArgs(plan, plan.node, args, { ...options, env: { ...env, TOCKTEAM_USER_RAYCAST_MODE: 'menu-bar' } }), /outside the authorized view matrix/u)
  assert.throws(() => reviewedInstalledSpawnArgs(plan, plan.node, args, { ...options, cwd: '/foreign/tockteam-user-raycast-Abc123' }))
  assert.throws(() => reviewedInstalledSpawnArgs(plan, plan.node, args, { ...options, env: { ...env, NODE_OPTIONS: '--require /unrelated' } }))
  writeFileSync(entry, 'modified bytes')
  assert.throws(() => reviewedInstalledSpawnArgs(plan, plan.node, args, options), /snapshot changed/u)
  writeFileSync(entry, 'approved bytes')
  writeFileSync(preload, 'modified control')
  assert.throws(() => reviewedInstalledSpawnArgs(plan, plan.node, args, options), /control changed/u)
})

test('reviewed installed proof recognizes only the recorded Search Tabs fetch denial', () => {
  const chrome = { folder: 'google-chrome', command: 'search-tab' }
  const allowed = { pid: 41, kind: 'process', method: 'execFile', file: 'osascript', allowed: true }
  const fetch = { pid: 41, kind: 'network', method: 'fetch', allowed: false }
  const deniedProcess = { ...allowed, allowed: false }
  assert.deepEqual(reviewedUnexpectedDenials(chrome, 41, [allowed, fetch]), [])
  assert.deepEqual(reviewedUnexpectedDenials(chrome, 41, [allowed, fetch, deniedProcess]), [deniedProcess])
  assert.deepEqual(reviewedUnexpectedDenials(chrome, 41, [fetch, fetch]), [fetch])
  assert.deepEqual(reviewedUnexpectedDenials({ ...chrome, command: 'new-window' }, 41, [fetch]), [fetch])
  assert.throws(() => reviewedUnexpectedDenials(chrome, 42, [fetch]), /journal identity/u)
})

function assertCommandLinkInstallAdmission(scene: string, label: string): void {
  if (process.platform !== 'darwin') return
  const run = (...flags: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', `--${scene}-only`, '--package-proof=/absent/result.json', ...flags],
  { encoding: 'utf8', timeout: 5000 })
  for (const result of [run(), run('--disposable-installed', '--single-install')]) {
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Require a private package proof/u)
  }
  const multiple = run('--disposable-installed')
  assert.equal(multiple.status, 1)
  assert.ok(multiple.stderr.includes(`${label} disposable installation requires --single-install`), multiple.stderr)
}

test('packaged cold command links select one exclusive signed private scene', () => {
  assert.equal(packagedProofScene({ coldCommandLinkOnly: true }), 'cold-command-link')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'iconEditorOnly', 'artworkOnly', 'nativeOwnerOnly', 'nativeQuitOnly', 'savedMenuRestoreOnly', 'backgroundRefreshOnly', 'searchFallbacksOnly', 'noViewLifecycleOnly', 'bundledInstalledOnly']) {
    assert.throws(() => packagedProofScene({ coldCommandLinkOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
  assertCommandLinkInstallAdmission('cold-command-link', 'Cold command link')
})

test('packaged warm command links select one exclusive signed private scene', () => {
  assert.equal(packagedProofScene({ warmCommandLinkOnly: true }), 'warm-command-link')
  for (const other of ['coldCommandLinkOnly', 'storageOnly', 'nativeOwnerOnly', 'bundledInstalledOnly']) {
    assert.throws(() => packagedProofScene({ warmCommandLinkOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
  assertCommandLinkInstallAdmission('warm-command-link', 'Warm command link')
})

test('packaged open-url command links admit a direct signed app or one disposable installation', () => {
  assert.equal(packagedProofScene({ openUrlCommandLinkOnly: true }), 'open-url-command-link')
  for (const other of ['coldCommandLinkOnly', 'warmCommandLinkOnly', 'reviewedInstalledOnly', 'storageOnly']) {
    assert.throws(() => packagedProofScene({ openUrlCommandLinkOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
  assertCommandLinkInstallAdmission('open-url-command-link', 'Open URL command link')
})

test('packaged date controls select an exclusive signed private scene', () => {
  assert.equal(packagedProofScene({ dateControlsOnly: true }), 'date-controls')
  for (const other of ['coldCommandLinkOnly', 'warmCommandLinkOnly', 'backgroundRefreshOnly', 'bundledInstalledOnly']) {
    assert.throws(() => packagedProofScene({ dateControlsOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
})

test('packaged Finder artwork selects an exclusive proof scene', () => {
  assert.equal(packagedProofScene({ ownedFinderArtworkOnly: true }), 'owned-finder-artwork')
  for (const other of ['ownedWindowOptionsOnly', 'imageOnly', 'collectionGridArtworkOnly']) {
    assert.throws(() => packagedProofScene({ ownedFinderArtworkOnly: true, [other]: true }), /exclusive proof scene/u)
  }
})

test('packaged Finder presentations proof selects an exclusive scene', () => {
  assert.equal(packagedProofScene({ ownedFinderPresentationsOnly: true }), 'owned-finder-presentations')
  for (const other of ['ownedFinderArtworkOnly', 'nativeOwnerOnly', 'artworkOnly']) {
    assert.throws(() => packagedProofScene({ ownedFinderPresentationsOnly: true, [other]: true }), /exclusive proof scene/u)
  }
})

test('packaged SDK Toast Menu selects an exclusive scene and guards install mode before proof read', t => {
  assert.equal(packagedProofScene({ sdkToastMenuOnly: true }), 'sdk-toast-menu')
  for (const other of ['sdkToastOnly', 'sdkToastExpiryOnly', 'noViewFeedbackOnly', 'ownedWindowCloseOnly']) {
    assert.throws(() => packagedProofScene({ sdkToastMenuOnly: true, [other]: true }), /one.*scene|exclusive/iu)
  }
  if (process.platform !== 'darwin') return
  const root = realpathSync(mkdtempSync(join(repo, '.cache', 'raycast-private-mac-package.noindex-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const proof = join(root, 'result.json')
  const run = (...flags: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', '--sdk-toast-menu-only', ...flags, '--package-proof=' + proof], { encoding: 'utf8', timeout: 5000 })
  for (const flags of [[], ['--disposable-installed']]) {
    const result = run(...flags)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /SDK Toast Menu verification requires --disposable-installed and --single-install/u)
    assert.doesNotMatch(result.stderr, /ENOENT|result\.json/u)
  }
  const valid = run('--disposable-installed', '--single-install')
  assert.equal(valid.status, 1)
  assert.match(valid.stderr, /ENOENT/u)
  assert.ok(valid.stderr.includes(proof), valid.stderr)
})

for (const { title, label, scene, flag, otherScenes } of [
  { title: 'Form presentation', label: 'Form presentation', scene: 'form-presentation', flag: 'formPresentationOnly',
    otherScenes: ['dateControlsOnly'] },
  { title: 'Preferences Editor', label: 'Preferences editor', scene: 'preferences-editor', flag: 'preferencesEditorOnly',
    otherScenes: ['iconEditorOnly', 'formPresentationOnly', 'reviewedInstalledOnly'] },
  { title: 'Extension Actions', label: 'Extension Actions', scene: 'extension-actions', flag: 'extensionActionsOnly',
    otherScenes: ['collectionViewportOnly', 'formPresentationOnly', 'reviewedInstalledOnly'] },
  { title: 'SDK Storage', label: 'SDK Storage', scene: 'sdk-storage', flag: 'sdkStorageOnly',
    otherScenes: ['storageOnly', 'imageOnly', 'extensionActionsOnly', 'reviewedInstalledOnly'] },
  { title: 'SDK Environment', label: 'SDK Environment', scene: 'sdk-environment', flag: 'sdkEnvironmentOnly',
    otherScenes: ['sdkStorageOnly', 'dateControlsOnly', 'extensionActionsOnly', 'reviewedInstalledOnly'] },
  { title: 'SDK Toast', label: 'SDK Toast', scene: 'sdk-toast', flag: 'sdkToastOnly',
    otherScenes: ['sdkEnvironmentOnly', 'noViewLifecycleOnly', 'extensionActionsOnly', 'reviewedInstalledOnly'] },
  { title: 'SDK Toast Expiry', label: 'SDK Toast Expiry', scene: 'sdk-toast-expiry', flag: 'sdkToastExpiryOnly',
    otherScenes: ['sdkToastOnly', 'noViewLifecycleOnly', 'reviewedInstalledOnly'] },
  { title: 'Installed Command Arguments', label: 'Installed Command Arguments', scene: 'command-arguments', flag: 'commandArgumentsOnly',
    otherScenes: ['sdkEnvironmentOnly', 'searchFallbacksOnly', 'ownedWindowCloseOnly'] },
  { title: 'No-View Feedback', label: 'No-View Feedback', scene: 'no-view-feedback', flag: 'noViewFeedbackOnly',
    otherScenes: ['noViewSchedulerOnly', 'backgroundRefreshOnly', 'sdkToastOnly'] },
  { title: 'No-View Scheduler', label: 'No-View Scheduler', scene: 'no-view-scheduler', flag: 'noViewSchedulerOnly',
    otherScenes: ['noViewLifecycleOnly', 'backgroundRefreshOnly', 'reviewedInstalledOnly'] },
  { title: 'Installed Form Editing', label: 'Installed Form Editing', scene: 'form-editing', flag: 'formEditingOnly',
    otherScenes: ['formPresentationOnly', 'commandArgumentsOnly', 'sdkEnvironmentOnly'] },
]) {
  test('packaged ' + title + ' requires an exclusive signed disposable installation', t => {
    assert.equal(packagedProofScene({ [flag]: true }), scene)
    for (const other of otherScenes) {
      assert.throws(() => packagedProofScene({ [flag]: true, [other]: true }), /exclusive proof scene/u)
    }
    if (process.platform !== 'darwin') return

    const root = realpathSync(mkdtempSync(join(repo, '.cache', 'raycast-private-mac-package.noindex-')))
    t.after(() => rmSync(root, { recursive: true, force: true }))
    const proof = join(root, 'result.json')
    const unsigned = JSON.stringify({ built: true, signatureVerified: false })
    writeFileSync(proof, unsigned, { flag: 'wx', mode: 0o600 })
    const digest = createHash('sha256').update(unsigned).digest('hex')
    const run = (...args: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
      '--main-display-authorized', '--' + scene + '-only', '--package-proof=' + proof, '--package-proof-sha256=' + digest,
      ...args], { encoding: 'utf8', timeout: 5000 })

    for (const args of [[], ['--disposable-installed']]) {
      const result = run(...args)
      assert.equal(result.status, 1)
      assert.ok(result.stderr.includes(label + ' verification requires --disposable-installed and --single-install'), result.stderr)
    }
    const rejected = run('--disposable-installed', '--single-install')
    assert.equal(rejected.status, 1)
    assert.match(rejected.stderr, /Private package proof requires a verified signature/u)
  })
}

test('packaged date appearance options are scoped, allowlisted, and admit a direct signed app or one disposable installation', t => {
  if (process.platform !== 'darwin') return
  const root = realpathSync(mkdtempSync(join(repo, '.cache', 'raycast-private-mac-package.noindex-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const proof = join(root, 'result.json')
  const run = (...args: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', ...args, '--package-proof=' + proof], { encoding: 'utf8', timeout: 5000 })
  const assertReadsMissingProof = (result: ReturnType<typeof run>) => {
    assert.equal(result.status, 1)
    assert.match(result.stderr, /ENOENT/u)
    assert.ok(result.stderr.includes(proof), result.stderr)
  }

  for (const appearance of ['default-light', 'unknown']) {
    const result = run('--date-appearance=' + appearance)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /--date-appearance requires --date-controls-only/u)
    assert.doesNotMatch(result.stderr, /Unknown date proof appearance|ENOENT|result\.json/u)
  }

  const unknown = run('--date-controls-only', '--date-appearance=unknown')
  assert.equal(unknown.status, 1)
  assert.match(unknown.stderr, /Unknown date proof appearance/u)
  assert.doesNotMatch(unknown.stderr, /ENOENT|result\.json/u)

  for (const appearance of ['default-light', 'jade-light']) {
    assertReadsMissingProof(run('--date-controls-only', '--date-appearance=' + appearance))
    assertReadsMissingProof(run('--date-controls-only', '--date-appearance=' + appearance,
      '--disposable-installed', '--single-install'))
  }

  const missingSingle = run('--date-controls-only', '--date-appearance=default-light', '--disposable-installed')
  assert.equal(missingSingle.status, 1)
  assert.match(missingSingle.stderr, /Date controls disposable installation requires --single-install/u)
  assert.doesNotMatch(missingSingle.stderr, /ENOENT|result\.json/u)
})

test('packaged remaining date callbacks use the shared exclusive date scene admission', t => {
  assert.equal(packagedProofScene({ dateControlsOnly: true }), 'date-controls')
  if (process.platform !== 'darwin') return
  const root = realpathSync(mkdtempSync(join(repo, '.cache', 'raycast-private-mac-package.noindex-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const proof = join(root, 'result.json')
  const run = (...args: string[]) => spawnSync(process.execPath, [resolve(repo, 'scripts/raycast-packaged-desktop-proof.mjs'),
    '--main-display-authorized', ...args, '--package-proof=' + proof], { encoding: 'utf8', timeout: 5000 })
  const assertReadsMissingProof = (result: ReturnType<typeof run>) => {
    assert.equal(result.status, 1)
    assert.match(result.stderr, /ENOENT/u)
    assert.ok(result.stderr.includes(proof), result.stderr)
  }

  assertReadsMissingProof(run('--date-controls-remaining-only', '--date-appearance=default-light'))
  const unknownAppearance = run('--date-controls-remaining-only', '--date-appearance=unknown')
  assert.equal(unknownAppearance.status, 1)
  assert.match(unknownAppearance.stderr, /Unknown date proof appearance/u)
  assert.doesNotMatch(unknownAppearance.stderr, /ENOENT|result\.json/u)

  const ambiguous = run('--date-controls-only', '--date-controls-remaining-only')
  assert.equal(ambiguous.status, 1)
  assert.match(ambiguous.stderr, /Choose either --date-controls-only or --date-controls-remaining-only/u)
  assert.doesNotMatch(ambiguous.stderr, /ENOENT|result\.json/u)

  const missingSingle = run('--date-controls-remaining-only', '--date-appearance=default-light', '--disposable-installed')
  assert.equal(missingSingle.status, 1)
  assert.match(missingSingle.stderr, /Date controls disposable installation requires --single-install/u)
  assert.doesNotMatch(missingSingle.stderr, /ENOENT|result\.json/u)
})

test('packaged image proof selects an exclusive scene before launching', () => {
  assert.equal(typeof packagedProofScene, 'function')
  assert.equal(packagedProofScene({}), 'commands')
  assert.equal(packagedProofScene({ imageOnly: true }), 'images')
  assert.equal(packagedProofScene({ storageOnly: true }), 'storage')
  assert.equal(packagedProofScene({ nativeOnly: true }), 'native')
  assert.throws(() => packagedProofScene({ imageOnly: true, storageOnly: true }), /one.*scene|exclusive/iu)
  assert.throws(() => packagedProofScene({ imageOnly: true, nativeOnly: true }), /one.*scene|exclusive/iu)
  assert.throws(() => packagedProofScene({ storageOnly: true, nativeOnly: true }), /one.*scene|exclusive/iu)
  assert.throws(() => packagedProofScene({ imageOnly: true, storageOnly: true, nativeOnly: true }), /one.*scene|exclusive/iu)
})

function packagedProgress(root:string, baseline: {pid:number;birth:string;command:string}[], clock:()=>Date) {
  assert.equal(typeof createPackagedProofProgress,'function','Packaged proof exposes a progress and interruption recorder')
  return createPackagedProofProgress(root,{baseline,now:clock})
}
function privateMacFixture(t: import('node:test').TestContext, options: { copyBundle?: (from:string,pending:string)=>Promise<void>, validateBundle?: (path:string)=>Promise<void>|void } = {}) {
  const root=mkdtempSync(join(repo,'.cache/raycast-installed-proof.noindex-')),source=join(root,'source.app')
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  for(const file of ['Contents/MacOS/TockTeam Desktop','Contents/Frameworks/Electron Framework.framework/Electron Framework','Contents/Resources/app.asar']) {
    const path=join(source,file);mkdirSync(resolve(path,'..'),{recursive:true});writeFileSync(path,'Inert Signed-Payload Fixture')
  }
  const sha=createHash('sha256').update(readFileSync(join(source,'Contents/Resources/app.asar'))).digest('hex')
  const create=()=>createPrivateMacInstallation({root,source,asarSha256:sha,validateBundle:options.validateBundle??((path:string)=>validateMacBundle(path,{verifySignature:false})),...(options.copyBundle?{copyBundle:options.copyBundle}:{})})
  return {root,source,sha,create}
}

test('private Mac installation exposes its owned container separately from the proof root', t => {
  const fixture = privateMacFixture(t)
  const installation = fixture.create()
  assert.equal(installation.installationRoot, fixture.root)
  assert.equal(installation.root, join(installation.installationRoot, 'transition.noindex'))
  assert.equal(installation.destination, join(installation.root, 'Applications/TockTeam Desktop.app'))
  assert.equal(existsSync(installation.destination), false, 'Reporting the roots must not install or launch the app')
})

test('private Mac installation preserves its source and profile through reinstall and forced rollback', async t => {
  const repo=resolve(import.meta.dirname,'..'),root=mkdtempSync(join(repo,'.cache/raycast-installed-proof.noindex-')),source=join(root,'source.app')
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  for(const file of ['Contents/MacOS/TockTeam Desktop','Contents/Frameworks/Electron Framework.framework/Electron Framework','Contents/Resources/app.asar']) {
    const path=join(source,file);mkdirSync(resolve(path,'..'),{recursive:true});writeFileSync(path,'Inert Signed-Payload Fixture')
  }
  const sha=createHash('sha256').update(readFileSync(join(source,'Contents/Resources/app.asar'))).digest('hex')
  assert.equal(typeof createPrivateMacInstallation,'function','A guarded private install transaction is available')
  const installation=createPrivateMacInstallation({root,source,asarSha256:sha,bundle:fingerprintMacBundle(source),validateBundle:(path:string)=>validateMacBundle(path,{verifySignature:false})})
  mkdirSync(join(installation.root,'user-data'));const profile=join(installation.root,'user-data/keep.json');writeFileSync(profile,'{"Keep":"Private Profile"}')
  const first=await installation.install()
  assert.equal(first.backup,undefined)
  assert.equal(readFileSync(join(installation.destination,'Contents/Resources/app.asar'),'utf8'),'Inert Signed-Payload Fixture')
  const second=await installation.install()
  assert.ok(second.backup);assert.ok(existsSync(second.backup))
  const rollback=await installation.forceRollback()
  assert.equal(rollback.validationFailureRecovered,true)
  assert.equal(readFileSync(profile,'utf8'),'{"Keep":"Private Profile"}')
  assert.equal(readFileSync(join(source,'Contents/Resources/app.asar'),'utf8'),'Inert Signed-Payload Fixture')
  await installation.removeOwnedCopies()
  assert.equal(existsSync(installation.destination),false)
  assert.equal(existsSync(second.backup),false)
  assert.equal(readFileSync(profile,'utf8'),'{"Keep":"Private Profile"}')
})

test('private installation rejects non-private, symlinked, or replaced owner roots before touching their data', async t => {
  await t.test('non-private root', async t => {
    const f=privateMacFixture(t);chmodSync(f.root,0o755)
    assert.throws(()=>f.create(),/owner-only/u)
    assert.equal(existsSync(join(f.root,'transition.noindex')),false)
    assert.equal(readFileSync(join(f.source,'Contents/Resources/app.asar'),'utf8'),'Inert Signed-Payload Fixture')
  })
  await t.test('symlink root', async t => {
    const f=privateMacFixture(t),link=join(repo,'.cache','raycast-installed-proof.noindex-'+Math.random().toString(16).slice(2).padEnd(12,'0'))
    symlinkSync(f.root,link,'dir');t.after(()=>rmSync(link,{force:true}))
    assert.throws(()=>createPrivateMacInstallation({root:link,source:f.source,asarSha256:f.sha,validateBundle:(path:string)=>validateMacBundle(path,{verifySignature:false})}),/Private install directory is unavailable/u)
    assert.equal(existsSync(join(f.root,'transition.noindex')),false)
    assert.equal(readFileSync(join(f.source,'Contents/Resources/app.asar'),'utf8'),'Inert Signed-Payload Fixture')
  })
  await t.test('replaced owner root', async t => {
    const f=privateMacFixture(t),sentinel=join(f.root,'outside-sentinel.txt'),moved=join(repo,'.cache','raycast-owner-root-moved-'+process.pid+'-'+Date.now())
    writeFileSync(sentinel,'Keep outside data')
    const installation=f.create()
    renameSync(f.root,moved);mkdirSync(f.root,{mode:0o700})
    t.after(()=>rmSync(moved,{recursive:true,force:true}))
    await assert.rejects(installation.install(),/Private install directory changed/u)
    assert.equal(readFileSync(join(moved,'outside-sentinel.txt'),'utf8'),'Keep outside data')
    assert.equal(readFileSync(join(moved,'source.app/Contents/Resources/app.asar'),'utf8'),'Inert Signed-Payload Fixture')
    assert.deepEqual(readdirSync(f.root),[])
  })
})

test('private installation refuses foreign Applications and Backups entries without deleting them', async t => {
  await t.test('Applications entry', async t => {
    const f=privateMacFixture(t),installation=f.create(),first=await installation.install()
    const foreign=join(installation.root,'Applications','foreign.txt');writeFileSync(foreign,'Keep foreign entry')
    const installedAsar=readFileSync(join(installation.destination,'Contents/Resources/app.asar'))
    await assert.rejects(installation.install(),/Private Applications contains unowned entries/u)
    await assert.rejects(installation.removeOwnedCopies(),/Private Applications contains unowned entries/u)
    assert.equal(readFileSync(foreign,'utf8'),'Keep foreign entry')
    assert.deepEqual(readFileSync(join(installation.destination,'Contents/Resources/app.asar')),installedAsar)
    assert.equal(first.destination,installation.destination)
  })
  await t.test('Backups entry', async t => {
    const f=privateMacFixture(t),installation=f.create()
    await installation.install();const second=await installation.install()
    assert.ok(second.backup)
    const foreign=join(installation.backupDirectory,'foreign.txt');writeFileSync(foreign,'Keep foreign backup entry')
    const installedAsar=readFileSync(join(installation.destination,'Contents/Resources/app.asar'))
    const ownedBackupAsar=readFileSync(join(second.backup,'Contents/Resources/app.asar'))
    await assert.rejects(installation.install(),/Private Backups contains unowned entries/u)
    await assert.rejects(installation.removeOwnedCopies(),/Private Backups contains unowned entries/u)
    assert.equal(readFileSync(foreign,'utf8'),'Keep foreign backup entry')
    assert.deepEqual(readFileSync(join(installation.destination,'Contents/Resources/app.asar')),installedAsar)
    assert.deepEqual(readFileSync(join(second.backup,'Contents/Resources/app.asar')),ownedBackupAsar)
  })
})

test('private installation validates source and installed ASAR before reinstall or removal', async t => {
  for(const changed of ['source','installed'] as const) await t.test(changed+' payload', async t => {
    const f=privateMacFixture(t),installation=f.create();await installation.install()
    const path=join(changed==='source'?f.source:installation.destination,'Contents/Resources/app.asar')
    writeFileSync(path,'Changed payload')
    await assert.rejects(installation.install(),/Source package changed|Owned installed payload changed/u)
    await assert.rejects(installation.removeOwnedCopies(),/Source package changed|Owned installed payload changed/u)
    assert.equal(readFileSync(path,'utf8'),'Changed payload')
    const other=join(changed==='source'?installation.destination:f.source,'Contents/Resources/app.asar')
    assert.equal(readFileSync(other,'utf8'),'Inert Signed-Payload Fixture')
  })
})

test('a failed bundle copy preserves the existing private installation and profile', async t => {
  let failCopy=false
  const f=privateMacFixture(t,{copyBundle:async(from,pending)=>{if(failCopy)throw Error('Controlled bundle copy failure');await cp(from,pending,{recursive:true,force:false,errorOnExist:true})}})
  const installation=f.create(),first=await installation.install(),profile=join(installation.root,'user-data/keep.json')
  mkdirSync(join(installation.root,'user-data'));writeFileSync(profile,'{"Keep":"Private Profile"}')
  const installedAsar=readFileSync(join(installation.destination,'Contents/Resources/app.asar'))
  failCopy=true
  await assert.rejects(installation.install(),/Controlled bundle copy failure/u)
  assert.deepEqual(readFileSync(join(installation.destination,'Contents/Resources/app.asar')),installedAsar)
  assert.equal(readFileSync(profile,'utf8'),'{"Keep":"Private Profile"}')
  assert.equal(readFileSync(join(f.source,'Contents/Resources/app.asar'),'utf8'),'Inert Signed-Payload Fixture')
  assert.deepEqual(readdirSync(join(installation.root,'Applications')),['TockTeam Desktop.app'])
  assert.equal(first.backup,undefined)
})

test('aborting an in-flight bundle copy waits for transaction settlement before owned removal', async t => {
  const copied=Promise.withResolvers<void>(),releaseCopy=Promise.withResolvers<void>()
  let holdCopy=false,pendingPath:string|undefined
  const f=privateMacFixture(t,{copyBundle:async(from,pending)=>{
    await cp(from,pending,{recursive:true,force:false,errorOnExist:true})
    if(holdCopy){pendingPath=pending;copied.resolve();await releaseCopy.promise}
  }})
  const installation=f.create();await installation.install()
  const profile=join(installation.root,'user-data/keep.json')
  mkdirSync(join(installation.root,'user-data'));writeFileSync(profile,'{"Keep":"Private Profile"}')
  const installedAsar=readFileSync(join(installation.destination,'Contents/Resources/app.asar'))
  holdCopy=true
  const controller=new AbortController(),installing=installation.install(controller.signal)
  await copied.promise
  assert.ok(pendingPath)
  assert.equal(readFileSync(join(pendingPath!,'Contents/Resources/app.asar'),'utf8'),'Inert Signed-Payload Fixture')
  controller.abort()
  let settling:Promise<void>|undefined,settled=false
  try {
    assert.equal(typeof installation.settle,'function','The adapter exposes a public transaction drain')
    settling=installation.settle().then(()=>{settled=true})
    await Promise.resolve()
    assert.equal(settled,false,'Settlement remains pending while the copy barrier is held')
    await assert.rejects(installation.removeOwnedCopies(),'Owned removal refuses to race the active copy transaction')
  } finally {
    releaseCopy.resolve()
    await installing.catch(()=>{})
    await settling?.catch(()=>{})
  }
  await assert.rejects(installing,{name:'AbortError'})
  await installation.settle()
  assert.deepEqual(readFileSync(join(installation.destination,'Contents/Resources/app.asar')),installedAsar)
  assert.equal(readFileSync(profile,'utf8'),'{"Keep":"Private Profile"}')
  assert.deepEqual(readdirSync(join(installation.root,'Applications')),['TockTeam Desktop.app'])
  await installation.removeOwnedCopies()
  assert.equal(existsSync(installation.destination),false)
  assert.equal(readFileSync(profile,'utf8'),'{"Keep":"Private Profile"}')
})

test('aborting final validation rolls back to the original private installation', async t => {
  const controller=new AbortController(),destinationName='/Applications/TockTeam Desktop.app'
  let abortDestinationValidation=false
  const f=privateMacFixture(t,{validateBundle:async path=>{
    await validateMacBundle(path,{verifySignature:false})
    if(abortDestinationValidation&&path.endsWith(destinationName))controller.abort()
  }})
  const installation=f.create(),profile=join(installation.root,'user-data/keep.json')
  mkdirSync(join(installation.root,'user-data'));writeFileSync(profile,'{"Keep":"Private Profile"}')
  await installation.install()
  const original=lstatSync(installation.destination),originalAsar=readFileSync(join(installation.destination,'Contents/Resources/app.asar'))
  abortDestinationValidation=true
  const replacement=installation.install(controller.signal)
  await assert.rejects(replacement,{name:'AbortError'})
  await installation.settle()

  const restored=lstatSync(installation.destination)
  assert.equal(restored.dev,original.dev,'Rollback restores the original destination device identity')
  assert.equal(restored.ino,original.ino,'Rollback restores the original destination inode')
  assert.deepEqual(readFileSync(join(installation.destination,'Contents/Resources/app.asar')),originalAsar)
  assert.equal(readFileSync(profile,'utf8'),'{"Keep":"Private Profile"}')
  assert.deepEqual(readdirSync(join(installation.root,'Applications')),['TockTeam Desktop.app'])
  assert.deepEqual(readdirSync(installation.backupDirectory),[])
  assert.equal(existsSync(join(installation.root,'Applications','.TockTeam Desktop.app.install.lock')),false)
  await installation.removeOwnedCopies()
  assert.equal(existsSync(installation.destination),false)
  assert.equal(readFileSync(profile,'utf8'),'{"Keep":"Private Profile"}')
})

test('owned removal excludes a new install while its destination validation is pending', async t => {
  const validationEntered=Promise.withResolvers<void>(),releaseValidation=Promise.withResolvers<void>()
  let holdRemovalValidation=false
  const f=privateMacFixture(t,{validateBundle:async path=>{
    await validateMacBundle(path,{verifySignature:false})
    if(holdRemovalValidation&&path.endsWith('/Applications/TockTeam Desktop.app')){
      validationEntered.resolve()
      await releaseValidation.promise
    }
  }})
  const installation=f.create()
  await installation.install()
  holdRemovalValidation=true
  let removal:ReturnType<typeof installation.removeOwnedCopies>|undefined
  let unexpectedlyStarted:ReturnType<typeof installation.install>|undefined
  try {
    removal=installation.removeOwnedCopies()
    await validationEntered.promise
    assert.throws(()=>{unexpectedlyStarted=installation.install()},/transaction is already active/u,
      'Install is rejected synchronously for the entire removal transaction')
  } finally {
    releaseValidation.resolve()
    await removal?.catch(()=>{})
    await unexpectedlyStarted?.catch(()=>{})
  }
  assert.deepEqual(await removal,{temporaryInstallRemoved:true,backupsRemoved:true,sourcePreserved:true})
  assert.equal(existsSync(installation.destination),false)
})

test('packaged native loader refuses plain Node before reading files or scheduling app work', () => {
  const electron=new Proxy({},{get:()=>{throw Error('Must not access Electron outside Main')}})
  assert.throws(()=>installPackagedNativeLoad(electron,'/not/a/native/file','0'.repeat(64),()=>{throw Error('Must not write outside Main')}),/macOS Electron Main/u)
})

test('packaged proof progress records phases and detects only new SecurityAgent identities', t => {
  const root=mkdtempSync(join(repo,'.cache/raycast-proof-progress.noindex-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const original={pid:9123,birth:'Mon Oct 26 10:00:00 2026',command:'/System/Library/CoreServices/SecurityAgent.app/Contents/MacOS/SecurityAgent'}
  const baseline=[{...original}],times=[new Date('2026-10-30T10:00:00.000Z'),new Date('2026-10-30T10:00:01.000Z')]
  let clockCalls=0
  const progress=packagedProgress(root,baseline,()=>times[clockCalls++]!)
  baseline[0]!.birth='mutated after recorder creation'

  const initial=progress.phase('proof-started')
  assert.equal(initial.sequence,1)
  assert.equal(initial.recordedAt,times[0]!.toISOString())
  const phase=progress.phase('desktop-capture-started')
  assert.equal(phase.phase,'desktop-capture-started')
  assert.equal(phase.sequence,2)
  assert.equal(phase.recordedAt,times[1]!.toISOString())
  assert.equal(resolve(phase.path),phase.path)
  assert.ok(phase.path.startsWith(root+'/'))
  const savedPhase=JSON.parse(readFileSync(phase.path,'utf8'))
  assert.equal(savedPhase.phase,phase.phase)
  assert.equal(savedPhase.sequence,phase.sequence)
  assert.equal(savedPhase.recordedAt,phase.recordedAt)

  const oldIdentity={...original}
  assert.doesNotThrow(()=>progress.inspectSecurityAgent([
    oldIdentity,
    {pid:9124,birth:'Mon Oct 26 10:01:00 2026',command:'/System/Library/CoreServices/Finder.app/Contents/MacOS/Finder'}
  ]),'A captured baseline identity and unrelated processes do not interrupt the proof')

  const reusedPid={...original,birth:'Tue Oct 27 11:00:00 2026'}
  times.push(new Date('2026-10-30T10:00:02.000Z'))
  let interruption: Error & {proofInterruption?: {kind:string;detectedAt:string;phase:string;processes:typeof reusedPid[]}}
  assert.throws(()=>progress.inspectSecurityAgent([reusedPid]),error=>{
    interruption=error as typeof interruption
    assert.match(interruption.message,/SecurityAgent appeared/u)
    return true
  })
  const receiptPath=join(root,'security-agent-interruption.json')
  const firstBytes=readFileSync(receiptPath)
  assert.deepEqual(JSON.parse(firstBytes.toString()),interruption!.proofInterruption)
  assert.equal(interruption!.proofInterruption?.kind,'security-agent')
  assert.equal(interruption!.proofInterruption?.phase,'desktop-capture-started')
  assert.equal(interruption!.proofInterruption?.detectedAt,times[2]!.toISOString())
  assert.deepEqual(interruption!.proofInterruption?.processes,[reusedPid])
  reusedPid.command='mutated after detection'
  assert.equal(interruption!.proofInterruption?.processes[0]?.command,original.command,'The interruption records process values at detection time')

  let repeated: typeof interruption | undefined
  assert.throws(()=>progress.inspectSecurityAgent([{...original,birth:'Tue Oct 27 11:00:00 2026'}]),error=>{
    repeated=error as typeof interruption
    assert.match(repeated.message,/SecurityAgent appeared/u)
    return true
  })
  assert.deepEqual(repeated!.proofInterruption,interruption!.proofInterruption)
  assert.deepEqual(readFileSync(receiptPath),firstBytes,'Repeated inspection does not overwrite the first interruption receipt')
  assert.throws(()=>progress.phase('after-interruption'),/interruption|stopped|SecurityAgent/u)
  assert.equal(readdirSync(root).some(name=>/after-interruption/u.test(name)),false)
})

test('packaged proof progress preserves a replaced evidence root', t => {
  const root=mkdtempSync(join(repo,'.cache/raycast-proof-progress-owner.noindex-')),moved=root+'-moved'
  t.after(()=>{rmSync(root,{recursive:true,force:true});rmSync(moved,{recursive:true,force:true})})
  const progress=packagedProgress(root,[],()=>new Date('2026-10-30T11:00:00.000Z'))
  const first=progress.phase('prepared')
  renameSync(root,moved);mkdirSync(root,{mode:0o700})
  writeFileSync(join(root,'keep.txt'),'Keep replacement data')
  assert.throws(()=>progress.phase('capture-started'),/directory changed/u)
  assert.deepEqual(readdirSync(root),['keep.txt'])
  assert.equal(readFileSync(join(root,'keep.txt'),'utf8'),'Keep replacement data')
  assert.equal(JSON.parse(readFileSync(join(moved,first.path.split('/').at(-1)!),'utf8')).phase,'prepared')
})

test('packaged proof checkpoint snapshots pre-cleanup checks and refuses overwrite', t => {
  const root=mkdtempSync(join(repo,'.cache/raycast-proof-checkpoint.noindex-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const progress=packagedProgress(root,[],()=>new Date('2026-10-30T11:00:00.000Z'))
  const report={checksPassed:false,errors:['before cleanup'],failedRequests:[{url:'before cleanup'}],cleanupPassed:false}
  const path=progress.checkpoint(report),expected=join(root,'checks-before-cleanup.json')
  assert.equal(path,expected)
  const original=readFileSync(path)
  report.errors.push('during cleanup');report.failedRequests[0]!.url='during cleanup';report.cleanupPassed=true
  const snapshot:Record<string,unknown>=JSON.parse(readFileSync(path,'utf8'))
  assert.deepEqual(snapshot,{checksPassed:false,errors:['before cleanup'],failedRequests:[{url:'before cleanup'}],cleanupPassed:false})
  assert.equal(Object.hasOwn(snapshot,'terminal'),false,'The checkpoint is not a terminal receipt')
  assert.throws(()=>progress.checkpoint(report),/EEXIST|already exists/u)
  assert.deepEqual(readFileSync(path),original,'An existing pre-cleanup checkpoint is immutable')
})

test('packaged proof checkpoint rejects a replaced symlink root but finalization still cleans up', async t => {
  const root=mkdtempSync(join(repo,'.cache/raycast-proof-checkpoint-owner.noindex-')),moved=root+'-moved',foreign=root+'-foreign'
  t.after(()=>{rmSync(root,{recursive:true,force:true});rmSync(moved,{recursive:true,force:true});rmSync(foreign,{recursive:true,force:true})})
  const progress=packagedProgress(root,[],()=>new Date('2026-10-30T11:00:00.000Z'))
  renameSync(root,moved);mkdirSync(foreign,{mode:0o700});symlinkSync(foreign,root,'dir')
  const report={cleanupPassed:false}
  assert.throws(()=>progress.checkpoint(report),/directory changed/u)
  let cleanupCalls=0
  await assert.rejects(progress.finalize(report,async()=>{cleanupCalls++;report.cleanupPassed=true}),/directory changed/u)
  assert.equal(cleanupCalls,1,'Checkpoint failure must not bypass final cleanup')
  assert.equal(report.cleanupPassed,true)
  assert.deepEqual(readdirSync(moved),[])
  assert.deepEqual(readdirSync(foreign),[])
})

test('packaged proof finalization waits for cleanup and preserves an existing terminal receipt', async t => {
  const root=mkdtempSync(join(repo,'.cache/raycast-proof-finalize.noindex-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const progress=packagedProgress(root,[],()=>new Date('2026-10-30T11:00:00.000Z'))
  const resultPath=join(root,'result.json'),report={cleanupPassed:false}
  const entered=Promise.withResolvers<void>(),release=Promise.withResolvers<void>()
  const finalizing=progress.finalize(report,async()=>{entered.resolve();await release.promise;report.cleanupPassed=true})
  try {
    await entered.promise
    assert.equal(existsSync(resultPath),false,'A terminal receipt cannot precede full cleanup')
  } finally { release.resolve() }
  assert.equal(await finalizing,resultPath)
  const saved=readFileSync(resultPath)
  assert.deepEqual(JSON.parse(saved.toString()),{cleanupPassed:true})
  let stopped=false
  await assert.rejects(progress.finalize(report,async()=>{stopped=true}),/EEXIST|already exists/u)
  assert.equal(stopped,true,'An existing receipt cannot prevent cleanup')
  assert.deepEqual(readFileSync(resultPath),saved)
})

test('packaged proof finalization refuses replaced evidence roots after completing process stop', async t => {
  for(const replacement of ['directory','symlink'])await t.test(replacement,async t=>{
    const root=mkdtempSync(join(repo,'.cache/raycast-proof-finalize-owner.noindex-')),moved=root+'-moved',foreign=root+'-foreign'
    t.after(()=>{rmSync(root,{recursive:true,force:true});rmSync(moved,{recursive:true,force:true});rmSync(foreign,{recursive:true,force:true})})
    const progress=packagedProgress(root,[],()=>new Date('2026-10-30T11:00:00.000Z'))
    const first=progress.phase('prepared')
    renameSync(root,moved)
    if(replacement==='directory')mkdirSync(root,{mode:0o700})
    else {mkdirSync(foreign,{mode:0o700});symlinkSync(foreign,root,'dir')}
    writeFileSync(join(root,'keep.txt'),'Keep replacement data')
    const report:{cleanupPassed:boolean;progressFailure?:string}={cleanupPassed:false}
    let stopCalls=0
    await assert.rejects(progress.finalize(report,async()=>{
      try { progress.phase('cleanup-stop-processes') } catch(error) { report.progressFailure=String(error) }
      await Promise.resolve()
      stopCalls++
      report.cleanupPassed=true
    }),/directory changed/u,'Cleanup must not write the terminal report into a replacement directory')
    assert.equal(stopCalls,1,'Root validation failure must not bypass process stopping')
    assert.equal(report.cleanupPassed,true)
    assert.match(report.progressFailure??'',/directory changed/u)
    assert.deepEqual(readdirSync(root),['keep.txt'])
    assert.equal(readFileSync(join(root,'keep.txt'),'utf8'),'Keep replacement data')
    assert.deepEqual(readdirSync(moved),[first.path.split('/').at(-1)!])
  })
})

test('packaged proof saves a SecurityAgent interruption before supervised stop and preserves an existing receipt', async t => {
  const root=mkdtempSync(join(repo,'.cache/raycast-proof-progress-supervisor.noindex-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const baseline=[{pid:41,birth:'baseline',command:'/System/Library/CoreServices/SecurityAgent.app/Contents/MacOS/SecurityAgent'}]
  const newAgent={pid:42,birth:'new-process',command:'/System/Library/CoreServices/SecurityAgent.app/Contents/MacOS/SecurityAgent'}

  await t.test('the supervisor stop sees the already persisted event',async()=>{
    const caseRoot=join(root,'saved-before-stop');mkdirSync(caseRoot,{mode:0o700})
    const caseReceipt=join(caseRoot,'security-agent-interruption.json')
    const progress=packagedProgress(caseRoot,baseline,()=>new Date('2026-10-30T11:00:00.000Z'))
    progress.phase('capture-started')
    let captureStarted=false,stopCalls=0,receiptAtStop:unknown
    await assert.rejects(superviseMainDisplayCapture({
      inspect:()=>progress.inspectSecurityAgent([newAgent]),
      capture:async()=>{captureStarted=true},
      stop:()=>{stopCalls++;receiptAtStop=JSON.parse(readFileSync(caseReceipt,'utf8'))}
    }),/SecurityAgent appeared/u)
    assert.equal(captureStarted,false,'The faulting process check prevents capture work')
    assert.equal(stopCalls,1)
    assert.equal((receiptAtStop as {kind?:string}).kind,'security-agent','The stop path observes a persisted interruption receipt')
  })

  await t.test('a receipt write failure still interrupts and reaches supervised stop',async()=>{
    const caseRoot=join(root,'receipt-write-failure');mkdirSync(caseRoot,{mode:0o700})
    const caseReceipt=join(caseRoot,'security-agent-interruption.json')
    const sentinel=Buffer.from('preserve pre-existing interruption evidence\n')
    writeFileSync(caseReceipt,sentinel,{flag:'wx'})
    const progress=packagedProgress(caseRoot,baseline,()=>new Date('2026-10-30T11:01:00.000Z'))
    let stopCalls=0,receiptAtStop:Buffer|undefined
    let rejection:unknown
    try {
      await superviseMainDisplayCapture({
        inspect:()=>progress.inspectSecurityAgent([newAgent]),
        capture:async()=>{},
        stop:()=>{stopCalls++;receiptAtStop=readFileSync(caseReceipt)}
      })
      assert.fail('A new SecurityAgent must stop the supervised proof')
    } catch(error) { rejection=error }
    const errorText=(error:unknown):string=>error instanceof AggregateError
      ?[String(error),...error.errors.map(errorText)].join('\n')
      :error instanceof Error?`${error.name}: ${error.message}`:String(error)
    assert.match(errorText(rejection),/SecurityAgent appeared/u)
    assert.match(errorText(rejection),/EEXIST|already exists|interrupt.*(record|write)|record.*interrupt/iu,'The failure reports that interruption evidence could not be saved')
    assert.equal(stopCalls,1,'A receipt write failure does not suppress supervised stop')
    assert.deepEqual(receiptAtStop,sentinel)
    assert.deepEqual(readFileSync(caseReceipt),sentinel,'The existing receipt remains untouched')
  })
})

test('packaged outer supervision records the consumer phase before stopping during final cleanup', async t => {
  const root=mkdtempSync(join(repo,'.cache/raycast-proof-outer.noindex-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const consumerRoot=join(root,'consumer'),outerRoot=join(root,'supervisor-progress')
  mkdirSync(consumerRoot,{mode:0o700})
  const consumer=packagedProgress(consumerRoot,[],()=>new Date('2026-10-30T12:00:00.000Z'))
  let consumerPhase=consumer.phase('launch-2-stopped')
  const agent={pid:4242,birth:'new-system-process',command:'/System/Library/CoreServices/SecurityAgent.app/Contents/MacOS/SecurityAgent'}
  let rows:typeof agent[]=[],cleanupReached=false,stopCalls=0,receiptAtStop:any
  await assert.rejects(supervisePackagedProof({
    root,baseline:[],now:()=>new Date('2026-10-30T12:00:01.000Z'),
    readConsumerPhase:()=>JSON.parse(readFileSync(consumerPhase.path,'utf8')),
    capture:async()=> 'consumer-finished',
    cleanup:async(signal:AbortSignal)=>{
      cleanupReached=true
      consumerPhase=consumer.phase('cleanup-source-bundle-validation')
      rows=[agent]
      await new Promise<void>(resolve=>{signal.addEventListener('abort',()=>resolve(),{once:true});setTimeout(resolve,50)})
    },
    inspect:()=>rows,
    stop:()=>{stopCalls++;receiptAtStop=JSON.parse(readFileSync(join(outerRoot,'security-agent-interruption.json'),'utf8'))},
    intervalMs:1,
  }),/SecurityAgent appeared/u)
  assert.equal(cleanupReached,true,'Monitoring includes the final cleanup callback')
  assert.equal(stopCalls,1)
  assert.equal(receiptAtStop.detectedAt,'2026-10-30T12:00:01.000Z')
  assert.deepEqual(receiptAtStop.processes,[agent])
  assert.deepEqual(receiptAtStop.consumerPhase,JSON.parse(readFileSync(consumerPhase.path,'utf8')))
  assert.equal(existsSync(join(consumerRoot,'security-agent-interruption.json')),false,'Outer and consumer receipts never share an output root')
})

test('packaged outer supervision keeps recording while a failed consumer stops', async t => {
  const root=mkdtempSync(join(repo,'.cache/raycast-proof-outer-stopping.noindex-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const agent={pid:4243,birth:'new-during-stop',command:'/System/Library/CoreServices/SecurityAgent.app/Contents/MacOS/SecurityAgent'}
  let rows:typeof agent[]=[],stops=0,cleaned=false
  const failure=Error('Consumer failed before cleanup')
  await assert.rejects(supervisePackagedProof({
    root,baseline:[],readConsumerPhase:()=>null,intervalMs:1,
    inspect:()=>rows,
    capture:async()=>{throw failure},
    stop:async()=>{stops++;rows=[agent];await new Promise(resolve=>setTimeout(resolve,20))},
    cleanup:async()=>{cleaned=true},
  }),error=>error instanceof AggregateError&&error.errors.includes(failure)&&error.errors.some(cause=>/SecurityAgent appeared/u.test(String(cause))))
  assert.equal(stops,1)
  assert.equal(cleaned,true)
  const receipt=JSON.parse(readFileSync(join(root,'supervisor-progress/security-agent-interruption.json'),'utf8'))
  assert.deepEqual(receipt.processes,[agent])
})

test('packaged outer supervision retains inspection failures when cleanup is absent or fails', async t => {
  for(const cleanup of ['omitted','throws'])for(const polling of ['during-stop','terminal-only'])await t.test(`${cleanup} / ${polling}`,async t=>{
    const root=mkdtempSync(join(repo,'.cache/raycast-proof-outer-terminal.noindex-'))
    t.after(()=>rmSync(root,{recursive:true,force:true}))
    const agent={pid:4244,birth:'new-at-stopping-boundary',command:'/System/Library/CoreServices/SecurityAgent.app/Contents/MacOS/SecurityAgent'}
    let rows:typeof agent[]=[],stops=0
    const original=Error('Original consumer failure'),cleanupFailure=Error('Cleanup could not finish')
    await assert.rejects(supervisePackagedProof({
      root,baseline:[],readConsumerPhase:()=>null,
      intervalMs:polling==='during-stop'?1:60000,
      inspect:()=>rows,capture:async()=>{throw original},
      stop:async()=>{stops++;rows=[agent];if(polling==='during-stop')await new Promise(resolve=>setTimeout(resolve,20))},
      ...(cleanup==='throws'?{cleanup:async()=>{throw cleanupFailure}}:{}),
    }),error=>{
      assert.ok(error instanceof AggregateError,'Original and inspection failures must both survive teardown')
      assert.ok(error.errors.includes(original))
      assert.ok(error.errors.some(cause=>/SecurityAgent appeared/u.test(String(cause))))
      if(cleanup==='throws')assert.ok(error.errors.includes(cleanupFailure))
      return true
    })
    assert.equal(stops,1)
    const receipt=JSON.parse(readFileSync(join(root,'supervisor-progress/security-agent-interruption.json'),'utf8'))
    assert.deepEqual(receipt.processes,[agent])
  })
})

test('packaged cleanup failures still stop and cannot become a successful result', async t => {
  for(const failure of [undefined,Error('Cleanup failed')])await t.test(String(failure),async()=>{
    let stops=0,cleanups=0,rejected=false
    try {
      await superviseMainDisplayCapture({capture:async()=> 'finished',inspect:()=>{},stop:()=>{stops++},cleanup:async()=>{cleanups++;throw failure}})
    } catch(error) {rejected=true;assert.equal(error,failure)}
    assert.equal(rejected,true)
    assert.equal(stops,1)
    assert.equal(cleanups,1)
  })
})

test('packaged outer interruption preserves process evidence when its consumer phase is unreadable', t => {
  const root=mkdtempSync(join(repo,'.cache/raycast-proof-outer-phase-fault.noindex-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const progress=createPackagedProofProgress(root,{baseline:[],readConsumerPhase:()=>{throw Error('Consumer phase directory changed')}})
  const agent={pid:4242,birth:'new-system-process',command:'/System/Library/CoreServices/SecurityAgent.app/Contents/MacOS/SecurityAgent'}
  assert.throws(()=>progress.inspectSecurityAgent([agent]),/SecurityAgent appeared/u)
  const receipt=JSON.parse(readFileSync(join(root,'security-agent-interruption.json'),'utf8'))
  assert.deepEqual(receipt.processes,[agent])
  assert.equal(receipt.consumerPhase,null)
  assert.match(receipt.consumerPhaseFailure,/Consumer phase directory changed/u)
})

test('packaged fault recorder preserves fatal exception behavior', () => {
  const result=spawnSync(process.execPath,['-e',`(${recordPackagedMainFaults.toString()})(process, proof=>console.log(JSON.stringify(proof)));throw new Error('Isolated Startup Fault')`],{encoding:'utf8',timeout:5000})
  assert.equal(result.status,1)
  assert.match(result.stderr,/Isolated Startup Fault/u)
  const proof=JSON.parse(result.stdout)
  assert.equal(proof.origin,'uncaughtException')
  assert.equal(proof.message,'Isolated Startup Fault')
  assert.match(proof.stack,/Error: Isolated Startup Fault/u)
})

test('packaged Desktop proof accepts only pinned private app evidence', t => {
  const repo=resolve(import.meta.dirname,'..'),root=mkdtempSync(join(repo,'.cache/raycast-private-mac-package.noindex-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const app=join(root,'output/TockTeam Desktop.app'),executable=join(app,'Contents/MacOS/TockTeam Desktop'),asar=join(app,'Contents/Resources/app.asar'),path=join(root,'result.json')
  mkdirSync(join(app,'Contents/MacOS'),{recursive:true});mkdirSync(join(app,'Contents/Resources'),{recursive:true})
  writeFileSync(executable,'inert fixture, never execute');writeFileSync(asar,'inert archive')
  const proof={built:true,launched:false,installed:false,work:root,privateApp:app,executable,inspection:{appPath:asar}}
  writeFileSync(path,JSON.stringify(proof));const sha=createHash('sha256').update(readFileSync(path)).digest('hex')
  assert.equal(readPrivateMacProof(path,sha).executable,executable)
  assert.throws(()=>readPrivateMacProof(path,sha,{requireBundleSeal:true}),/producer-sealed bundle/u)
  const native=join(app,'Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node')
  mkdirSync(resolve(native,'..'),{recursive:true});writeFileSync(native,'inert native fixture')
  const node=join(app,'Contents/Resources/node-runtime/bin/node')
  mkdirSync(resolve(node,'..'),{recursive:true});writeFileSync(node,'inert Node fixture')
  const sealedProof={...proof,bundle:fingerprintMacBundle(app)}
  writeFileSync(path,JSON.stringify(sealedProof));const sealedSha=createHash('sha256').update(readFileSync(path)).digest('hex')
  assert.equal(readPrivateMacProof(path,sealedSha).executable,executable)
  assert.throws(()=>readPrivateMacProof(path,sealedSha,{requireSigned:true}),/verified signature/u)
  const signedLegacy={...sealedProof,signatureVerified:true}
  writeFileSync(path,JSON.stringify(signedLegacy));const signedSha=createHash('sha256').update(readFileSync(path)).digest('hex')
  assert.equal(readPrivateMacProof(path,signedSha,{requireSigned:true}).executable,executable)
  writeFileSync(executable,'changed executable with unchanged ASAR and native bytes')
  assert.throws(()=>readPrivateMacProof(path,signedSha),/Private package bundle differs/u)
  assert.throws(()=>readPrivateMacProof(path,'0'.repeat(64)),/proof changed/)
  assert.throws(()=>readPrivateMacProof('/Applications/TockTeam Desktop.app/result.json',sha),/private package/)
})

test('packaged Desktop proof accepts and strictly validates private signed-copy evidence', t => {
  const root=mkdtempSync(join(repo,'.cache/raycast-private-mac-package.noindex-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const app=join(root,'output/TockTeam Desktop.app'),executable=join(app,'Contents/MacOS/TockTeam Desktop'),asar=join(app,'Contents/Resources/app.asar'),path=join(root,'result.json')
  mkdirSync(join(app,'Contents/MacOS'),{recursive:true});mkdirSync(join(app,'Contents/Resources'),{recursive:true})
  writeFileSync(executable,'inert fixture, never execute');writeFileSync(asar,'inert archive')
  const proof={schema:'private-mac-signed-copy/v1',copyAndSignComplete:true,buildPerformed:false,installed:false,launched:false,adHoc:true,notarized:false,homePreserved:true,sourceUnchanged:true,copyMatchedSourceBeforeSigning:true,signatureVerified:true,
    sourceBuildResult:{path:join(root,'source-build-result.json'),sha256:'a'.repeat(64)},sourceStaticInspection:{path:join(root,'source-inspection.json'),sha256:'b'.repeat(64)},sourceBundle:{schemaVersion:1,sha256:'c'.repeat(64)},
    work:root,privateApp:app,executable,inspection:{appPath:asar},bundle:fingerprintMacBundle(app)}
  const writeProof=(value:Record<string,unknown>)=>{writeFileSync(path,JSON.stringify(value));return createHash('sha256').update(readFileSync(path)).digest('hex')}
  const sha=writeProof(proof)
  assert.equal(readPrivateMacProof(path,sha).schema,'private-mac-signed-copy/v1')
  for(const flag of ['copyAndSignComplete','buildPerformed','installed','launched','adHoc','notarized','homePreserved','sourceUnchanged','copyMatchedSourceBeforeSigning','signatureVerified'] as const) {
    assert.throws(()=>readPrivateMacProof(path,writeProof({...proof,[flag]:flag==='buildPerformed'||flag==='installed'||flag==='launched'||flag==='notarized'?true:false})))
  }
  const {sourceBundle:_sourceBundle,...withoutSourceBundle}=proof
  assert.throws(()=>readPrivateMacProof(path,writeProof(withoutSourceBundle)))
  const {bundle:_bundle,...withoutBundle}=proof
  assert.throws(()=>readPrivateMacProof(path,writeProof(withoutBundle)))
  assert.throws(()=>readPrivateMacProof(path,writeProof({...proof,schema:'private-mac-signed-copy/v2'})),/schema/u)
})

test('packaged protected-file enumeration includes sorted regular files and skips links', t => {
  const fixtureRoot=mkdtempSync(join(repo,'.cache/raycast-protected-files-fixture.noindex-'))
  t.after(()=>rmSync(fixtureRoot,{recursive:true,force:true}))
  const root=join(fixtureRoot,'protected'),external=join(fixtureRoot,'external'),nested=join(root,'nested')
  mkdirSync(nested,{recursive:true,mode:0o700});mkdirSync(external,{mode:0o700})
  const top=join(root,'top.txt'),hidden=join(root,'.hidden'),inside=join(nested,'inside.txt'),outside=join(external,'preserve.txt')
  writeFileSync(top,'top fixture stays intact',{flag:'wx'});writeFileSync(hidden,'hidden fixture stays intact',{flag:'wx'})
  writeFileSync(inside,'nested fixture stays intact',{flag:'wx'});writeFileSync(outside,'external fixture stays intact',{flag:'wx'})
  symlinkSync(top,join(root,'file-link'),'file');symlinkSync(external,join(root,'external-directory-link'),'dir')

  assert.deepEqual(packagedProofFiles(root),[hidden,inside,top])
  assert.equal(readFileSync(top,'utf8'),'top fixture stays intact')
  assert.equal(readFileSync(hidden,'utf8'),'hidden fixture stays intact')
  assert.equal(readFileSync(inside,'utf8'),'nested fixture stays intact')
  assert.equal(readFileSync(outside,'utf8'),'external fixture stays intact')

  const rootAlias=join(fixtureRoot,'protected-link')
  symlinkSync(root,rootAlias,'dir')
  assert.throws(()=>packagedProofFiles(rootAlias))
  assert.equal(readFileSync(outside,'utf8'),'external fixture stays intact')
})
