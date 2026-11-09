import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { setImmediate, setTimeout } from 'node:timers/promises'
import { createUserRaycastApplicationReader, type NativeApplicationRequest } from '/Users/taowang/projects/tockteam/src/user-raycast-applications.ts'
import type { UserRaycastApplicationLookup } from '/Users/taowang/projects/tockteam/src/user-raycast-contract.ts'
import { UserRaycastInstall } from '/Users/taowang/projects/tockteam/src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '/Users/taowang/projects/tockteam/src/user-raycast-manager.ts'

const repo = '/Users/taowang/projects/tockteam'
const packageRoot = join(repo, '.cache/raycast-private-mac-package.noindex-5quRbP')
const receiptPath = join(packageRoot, 'result.json')
const receiptDigest = '4493e52e5b5b6805e223bd8d670efbeba77193792700357e591e15a2e5400938'
const archiveDigest = 'c20978e9cc058aaf40f7287312f359a222508a722344ab85af1a7ba94c4edd3d'
const appBundle = join(packageRoot, 'output/mac-arm64/TockTeam Desktop.app')
const resources = join(appBundle, 'Contents/Resources')
const runtime = join(resources, 'app.asar.unpacked/dist/user-raycast')
const artifact = join(resources, 'app.asar.unpacked/dist/trusted-raycast/artifact.tar')
const nodePath = join(resources, 'node-runtime/bin/node')
const applicationsHelper = join(runtime, 'applications-helper')
const payload = [
  [receiptPath, receiptDigest],
  [join(resources, 'app.asar'), archiveDigest],
  [join(runtime, 'api.mjs'), 'ec3ce6b1ccf9bf91ec193f5832c98f74efffc23bd7a9784f449a4deaeb5f1dab'],
  [join(runtime, 'child.mjs'), '7a309747c3f4e5d1b46aa9467a74fadb3c01885c85e98494ffb610c59ad92070'],
  [nodePath, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'],
  [artifact, '7a27b1a75d4ee978fab04281dd93e187a6c32fd1de5de1f01eb66ce7682ea3ac'],
  [applicationsHelper, '052f644f434691d9a561678cee2e52d0d5260b0df2f718c62284b41d7b4d1498'],
] as const
function checkPackage() {
  return payload.map(([path, sha256]) => {
    assert.equal(realpathSync(path), path)
    const before = lstatSync(path, { bigint: true })
    assert.ok(before.isFile() && before.uid === BigInt(process.getuid!()))
    const bytes = readFileSync(path)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, path)
    const after = lstatSync(path, { bigint: true })
    assert.deepEqual([after.ino, after.size, after.ctimeNs], [before.ino, before.size, before.ctimeNs])
    if (path === receiptPath) {
      const receipt = JSON.parse(bytes.toString())
      assert.deepEqual([receipt.built, receipt.signatureVerified, receipt.launched, receipt.installed], [true, true, false, false])
      assert.equal(receipt.privateApp, appBundle)
      assert.equal(receipt.inspection.archive.sha256, archiveDigest)
    }
    return { path, sha256, inode: String(after.ino), bytes: bytes.length }
  })
}

const application = (name: string) => ({
  name: name + ' Fixture', path: '/private/' + name + ' Fixture.app', bundleId: 'invalid.fixture.' + name.toLowerCase(),
})
const browser = application('Browser'), captured = application('Captured'), live = application('Live'), late = application('Late')
const original = 'HTTPS://LOOKUP.EXAMPLE.INVALID:443/path?fixture=1#section'
const url = 'https://lookup.example.invalid/path?fixture=1#section'
const missing = 'https://lookup.example.invalid/missing'
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAEAAAABACAYAAACqaXHeAAAAJ0lEQVR4nO3BAQ0AAADCoPdPbQ43oAAAAAAAAAAAAAAAAAAAAIB3A0BAAAGP8slRAAAAAElFTkSuQmCC', 'base64')
const source = (mode: 'no-view' | 'menu-bar') => [
  "import assert from 'node:assert/strict'; import React from 'react'; import * as api from '@raycast/api';",
  "globalThis.fetch=()=>{throw Error('Fixture network access is prohibited')};",
  'const browser=' + JSON.stringify(browser) + ', frontmost=' + JSON.stringify(mode === 'no-view' ? captured : live) + ';',
  'const installed=await api.getApplications(); assert.deepEqual(installed,[browser]); installed[0].name="Changed by Fixture";',
  'async function read(){',
  'assert.deepEqual(await api.getApplications(Buffer.from(' + JSON.stringify(original) + ')),[browser]);',
  'assert.deepEqual(await api.getDefaultApplication(new URL(' + JSON.stringify(original) + ')),browser);',
  'assert.deepEqual(await api.getApplications(' + JSON.stringify(missing) + '),[]);',
  'await assert.rejects(api.getDefaultApplication(' + JSON.stringify(missing) + '),/No default application was found/);',
  'assert.deepEqual(await api.getFrontmostApplication(),frontmost);',
  '}',
  mode === 'no-view'
    ? 'export default async function Run(){await read(); await api.Clipboard.copy("Application Reads Passed")}'
    : 'export default function Menu(){const [title,setTitle]=React.useState("Application Reads Ready");'
      + 'return React.createElement(api.MenuBarExtra,{title},'
      + 'React.createElement(api.MenuBarExtra.Item,{title:"Read Applications",onAction:async()=>{await read();setTitle("Application Reads Passed")}}),'
      + 'React.createElement(api.MenuBarExtra.Item,{title:"Hold Application Read",onAction:async()=>{await api.getFrontmostApplication();setTitle("Unexpected Late Result")}}))}',
].join('\n')

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (root: Node | string | undefined): Node[] =>
  !root || typeof root === 'string' ? [] : [root, ...root.children.flatMap(nodes)]

test('signed application lookup works before readiness and in both non-view command modes', { timeout: 45000 }, async t => {
  assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
  assert.equal(process.version, 'v24.20.0')
  assert.equal(process.env.HOME, '/Users/taowang')
  assert.equal(process.cwd(), repo)
  const temp = process.env.TMPDIR!
  assert.match(temp, /^\/private\/tmp\/tockteam-signed-app-modes-[A-Za-z0-9]+$/u)
  assert.equal(realpathSync(temp), temp)
  assert.equal(lstatSync(temp).mode, 0o40700)
  assert.deepEqual(readdirSync(temp), [])
  const pins = checkPackage()
  const selection = process.env.TOCKTEAM_APPLICATION_LOOKUP_PROOF_MODE
  assert.ok(selection === undefined || selection === 'no-view')
  const modes = selection === 'no-view' ? ['no-view'] as const : ['no-view', 'menu-bar'] as const
  try {
    for (const mode of modes) {
      await t.test(mode, { timeout: 18000 }, async sub => {
        const root = mkdtempSync(join(temp, mode + '-')), rootInode = lstatSync(root).ino
        const folder = join(root, 'source'), install = new UserRaycastInstall(join(root, 'installed'))
        const owner = { webContentsId: mode === 'no-view' ? 61 : 73 }
        const frames: UserRaycastMessage[] = [], errors: Error[] = [], reads: UserRaycastApplicationLookup[] = []
        const queries: NativeApplicationRequest[] = [], effects: string[] = [], startup: string[] = []
        const waiting = Promise.withResolvers<unknown>()
        let pending: AbortSignal | undefined, selectedMode: string | undefined, liveReads = 0, prohibited = 0
        const deny = () => { prohibited++; throw Error('External fixture effects are prohibited') }
        const reader = createUserRaycastApplicationReader({
          helperPath: applicationsHelper, roots: () => ['/private/Fixture Application Catalog'], ownProcessId: 71231,
          async query(request, signal) {
            assert.equal(signal.aborted, false)
            queries.push(request)
            if (request.kind === 'all') return [browser]
            if (request.kind === 'suitable' && 'url' in request) return request.url === url ? [browser] : []
            if (request.kind === 'default' && 'url' in request) return request.url === url ? browser : null
            if (request.kind !== 'frontmost') throw Error('Unexpected fake system query')
            if (request.excludeProcessId === undefined) return captured
            if (++liveReads === 1) return live
            pending = signal
            return waiting.promise
          },
        })
        const manager = new UserRaycastManager({
          install, runtime, artifact, nodePath, openWebURL: deny, openFile: deny, showInFinder: deny,
          trashPaths: deny, openApplication: deny, clipboardRead: deny,
          applicationLookupForSession(actual, chosenMode) {
            assert.deepEqual(actual, owner)
            assert.equal(chosenMode, mode)
            assert.equal(selectedMode, undefined)
            selectedMode = chosenMode
            const read = reader.forSession(chosenMode)
            return (lookupOwner, request, current, signal) => {
              assert.deepEqual(lookupOwner, owner)
              assert.ok(current() && !signal.aborted)
              reads.push(request)
              startup.push(request.kind)
              return read(request, current, signal)
            }
          },
          copyText(actual, text) { assert.deepEqual(actual, owner); effects.push(text) },
          onMessage(actual, frame) {
            assert.deepEqual(actual, owner)
            frames.push(frame)
            if (frame.type === 'ready') startup.push('ready')
          },
          onError(_actual, error) { errors.push(error) },
        })
        const waitFor = async (description: string, predicate: () => boolean) => {
          const deadline = performance.now() + 8000
          while (!predicate() && errors.length === 0 && performance.now() < deadline) await setTimeout(10)
          assert.deepEqual(errors, [])
          assert.ok(predicate(), description)
        }
        const latest = () => frames.findLast(frame => frame.type === 'ready' || frame.type === 'patch')!
        const click = (title: string) => {
          const frame = latest()
          const item = nodes(frame.root as Node).find(node => node.type === 'raycast-menu-item' && node.props.title === title)
          assert.equal(typeof item?.props.actionEventId, 'string', title)
          manager.setMenuTracking(owner, frame.sessionId, true)
          manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: String(item!.props.actionEventId), kind: 'menuAction', clickType: 'left-click' })
          manager.setMenuTracking(owner, frame.sessionId, false)
        }
        let pid: number | undefined
        try {
          await reader.capture()
          assert.deepEqual(queries, [{ kind: 'frontmost' }])
          mkdirSync(folder)
          writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'signed-lookup-modes-fixture', title: 'Signed Lookup Modes', type: 'module', commands: [{ name: 'run', mode }] }))
          writeFileSync(join(folder, 'run.js'), source(mode))
          if (mode === 'menu-bar') writeFileSync(join(folder, 'icon.png'), png)
          const selected = install.prepare(folder, 'run')
          install.approve(selected.digest)
          install.enable()
          const began = performance.now()
          const started = manager.start(owner, undefined, selected.digest)
          pid = manager.childPid
          const spawned = performance.now()
          try {
            await started
          } catch (error) {
            sub.diagnostic(JSON.stringify({ mode, processGroup: pid, elapsedSinceSpawnMs: performance.now() - spawned,
              setupMs: spawned - began, startup, queries, frameTypes: frames.map(frame => frame.type), errors: errors.map(error => error.message) }))
            throw error
          }
          assert.ok(pid)
          sub.diagnostic(JSON.stringify({ mode, setupMs: spawned - began, readyMs: performance.now() - spawned }))
          assert.deepEqual(startup.slice(0, 2), ['all', 'ready'])
          if (mode === 'menu-bar') click('Read Applications')
          await waitFor('Expected one successful outcome', () => frames.some(frame => frame.type === 'outcome'))
          const outcomes = frames.filter(frame => frame.type === 'outcome')
          assert.equal(outcomes.length, 1)
          assert.equal(outcomes[0].succeeded, true, outcomes[0].message)
          if (mode === 'no-view') assert.equal(outcomes[0].eventId, 'run')
          assert.deepEqual(effects, mode === 'no-view' ? ['Application Reads Passed'] : [])
          const expectedReads = [
            { kind: 'all' }, { kind: 'suitable', url }, { kind: 'default', url },
            { kind: 'suitable', url: missing }, { kind: 'default', url: missing }, { kind: 'frontmost' },
          ]
          assert.deepEqual(reads, expectedReads)
          const expectedQueries = [
            { kind: 'frontmost' }, { kind: 'all', roots: ['/private/Fixture Application Catalog'] }, ...expectedReads.slice(1, -1),
          ]
          if (mode === 'menu-bar') {
            await waitFor('Expected successful menu patch', () => nodes(latest().root as Node)
              .some(node => node.type === 'raycast-menu-bar' && node.props.title === 'Application Reads Passed'))
            expectedQueries.push({ kind: 'frontmost', excludeProcessId: 71231 })
            assert.deepEqual(queries, expectedQueries)
            click('Hold Application Read')
            await waitFor('Expected held live query', () => pending !== undefined)
            assert.equal(pending!.aborted, false)
            const previousFrames = frames.length
            await manager.close()
            assert.equal(pending!.aborted, true)
            waiting.resolve(late)
            await reader.close()
            await setImmediate()
            assert.equal(frames.length, previousFrames)
            assert.deepEqual(reads, [...expectedReads, { kind: 'frontmost' }])
            expectedQueries.push({ kind: 'frontmost', excludeProcessId: 71231 })
          } else {
            await waitFor('No-view child did not retire after its outcome', () => manager.childPid === undefined)
          }
          assert.deepEqual(queries, expectedQueries)
          assert.deepEqual(errors, [])
          assert.equal(prohibited, 0)
          const publicFrames = JSON.stringify(frames)
          for (const value of [original, url, missing, ...[browser, captured, live, late].flatMap(app => Object.values(app))]) {
            assert.equal(publicFrames.includes(value), false, value)
          }
          sub.diagnostic(JSON.stringify({ mode, readyAfterModuleLookup: true, requests: reads, fakeSystemQueries: queries,
            frontmost: mode === 'no-view' ? 'captured' : 'live', lateQueryAborted: pending?.aborted ?? false,
            emptyMatches: true, missingDefaultRejected: true, successfulOutcomes: outcomes.length, fakeCopies: effects.length,
            publicFrames: frames.length, privateValuesExposed: false, prohibitedEffects: prohibited }))
        } finally {
          waiting.resolve(null)
          await Promise.all([manager.close(), reader.close()])
          assert.equal(manager.childPid, undefined)
          if (pid) assert.throws(() => process.kill(-pid!, 0), { code: 'ESRCH' })
          assert.equal(lstatSync(root).ino, rootInode)
          rmSync(root, { recursive: true })
          assert.equal(existsSync(root), false)
          assert.deepEqual(readdirSync(temp), [])
          sub.diagnostic(JSON.stringify({ mode, processGroup: pid, retired: Boolean(pid), fixtureRootRemoved: true }))
        }
      })
    }
  } finally {
    assert.deepEqual(checkPackage(), pins)
    t.diagnostic(JSON.stringify({ receiptDigest, pins, nativeHelperExecuted: false, electronStarted: false, packageUnchanged: true }))
  }
})
