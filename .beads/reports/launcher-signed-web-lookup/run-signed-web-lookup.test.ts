import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { UserRaycastInstall } from '/Users/taowang/projects/tockteam/src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '/Users/taowang/projects/tockteam/src/user-raycast-manager.ts'
import type { UserRaycastApplicationLookup } from '/Users/taowang/projects/tockteam/src/user-raycast-contract.ts'

const repo = '/Users/taowang/projects/tockteam'
const stage = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-signed-web-lookup.noindex-wzce59'
const control = process.env.TOCKTEAM_WEB_LOOKUP_VARIANT === 'control'
assert.ok(control || process.env.TOCKTEAM_WEB_LOOKUP_VARIANT === 'candidate')
assert.equal(lstatSync(stage).ino, 549386772)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0')
assert.equal(process.env.HOME, '/Users/taowang')
const project = join(repo, '.cache', 'raycast-private-mac-package.noindex-' + (control ? 'nGGQpX' : '8VapxC'))
const proofPath = join(project, 'result.json')
const proofSha = process.env.TOCKTEAM_WEB_LOOKUP_PROOF!
const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const checked = (path: string, expected: string) => {
  assert.equal(realpathSync(path), path)
  const before = lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && before.uid === BigInt(process.getuid!()))
  const bytes = readFileSync(path)
  assert.equal(sha(bytes), expected, path)
  const after = lstatSync(path, { bigint: true })
  assert.deepEqual([after.ino, after.size, after.ctimeNs], [before.ino, before.size, before.ctimeNs], path)
  return bytes
}
assert.match(proofSha, /^[a-f0-9]{64}$/u)
const proof = JSON.parse(checked(proofPath, proofSha).toString())
assert.deepEqual([proof.built, proof.signatureVerified, proof.launched, proof.installed], [true, true, false, false])
assert.equal(proof.work, project)
assert.equal(proof.privateApp, join(project, 'output/mac-arm64/TockTeam Desktop.app'))
const resources = join(proof.privateApp, 'Contents/Resources')
const archive = join(resources, 'app.asar')
const runtime = join(resources, 'app.asar.unpacked/dist/user-raycast')
const artifact = join(resources, 'app.asar.unpacked/dist/trusted-raycast/artifact.tar')
const nodePath = join(resources, 'node-runtime/bin/node')
const applicationsHelper = join(runtime, 'applications-helper')
const staticProof = JSON.parse(checked(proof.sourceStaticInspection.path, proof.sourceStaticInspection.sha256).toString())
assert.equal(staticProof.asarPath, archive)
const payload = [
  { path: archive, sha256: proof.inspection.archive.sha256 },
  { path: join(runtime, 'api.mjs'), sha256: control ? '99d2a6b0c54acf46e01075e642773127783c73041c4e722178d7d5c8101d3352' : 'ec3ce6b1ccf9bf91ec193f5832c98f74efffc23bd7a9784f449a4deaeb5f1dab' },
  { path: join(runtime, 'child.mjs'), sha256: control ? '0601836652044e6d5090fa568bb661b8a0cddf4e167121d8c96f40e3eec90792' : '7a309747c3f4e5d1b46aa9467a74fadb3c01885c85e98494ffb610c59ad92070' },
  { path: nodePath, sha256: '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a' },
  { path: artifact, sha256: '7a27b1a75d4ee978fab04281dd93e187a6c32fd1de5de1f01eb66ce7682ea3ac' },
]
if (!control) {
  assert.equal(staticProof.applicationsHelper.path, applicationsHelper)
  assert.equal(staticProof.applicationsHelper.sha256, '052f644f434691d9a561678cee2e52d0d5260b0df2f718c62284b41d7b4d1498')
  payload.push({ path: applicationsHelper, sha256: staticProof.applicationsHelper.sha256 })
}
const checkPackage = () => {
  checked(proofPath, proofSha)
  checked(proof.sourceStaticInspection.path, proof.sourceStaticInspection.sha256)
  for (const record of payload) checked(record.path, record.sha256)
}
checkPackage()

const original = 'HTTPS://EXAMPLE.INVALID:443/entry?fixture=1#section'
const url = 'https://example.invalid/entry?fixture=1#section'
const app = { name: 'Fixture Browser', path: '/Applications/First Party Fixture Browser.app', bundleId: 'com.example.FixtureBrowser' }
const name = 'web-lookup-fixture', command = 'show'
const fixtureSource = [
  "const React=require('react'), { Detail, Action, ActionPanel, getApplications, getDefaultApplication }=require('@raycast/api');",
  "global.fetch=()=>{throw Error('Fixture network access is prohibited')};",
  "const target=" + JSON.stringify(original) + ";",
  "exports.default=function Show(){",
  "const [lookup,setLookup]=React.useState('Loading'), [callbacks,setCallbacks]=React.useState(0);",
  "React.useEffect(()=>{void(async()=>{",
  "const apps=await getApplications(Buffer.from(target)).catch(()=>null);",
  "const defaultApp=await getDefaultApplication(new URL(target)).catch(()=>null);",
  "if(apps===null&&defaultApp===null){setLookup('Lookup Refused');return}",
  "const expected=" + JSON.stringify(app) + ";",
  "setLookup(apps?.length===1&&apps[0].name===expected.name&&apps[0].path===expected.path&&apps[0].bundleId===expected.bundleId&&defaultApp?.name===expected.name&&defaultApp.path===expected.path&&defaultApp.bundleId===expected.bundleId?'Lookups Passed':'Unexpected Metadata');",
  "})()},[]);",
  "const onOpen=value=>{if(value!==target)throw Error('Original callback target changed');setCallbacks(count=>count+1)};",
  "return React.createElement(Detail,{markdown:lookup+' / Callbacks '+callbacks,actions:React.createElement(ActionPanel,null,React.createElement(Action.OpenWith,{path:target,onOpen}))});",
  "};",
].join('\n')

type Projection = { type: string; props: Record<string, unknown>; children: Array<Projection | string> }
const nodes = (root: Projection | string | undefined): Projection[] =>
  !root || typeof root === 'string' ? [] : [root, ...root.children.flatMap(nodes)]

test('signed packaged SDK resolves and opens web targets through the private application protocol', { timeout: 45000 }, async t => {
  const temp = process.env.TMPDIR!
  assert.equal(dirname(temp), '/private/tmp')
  assert.match(temp, /^\/private\/tmp\/tockteam-web-lookup-packaged-[A-Za-z0-9]+$/u)
  assert.equal(realpathSync(temp), temp)
  assert.deepEqual(readdirSync(temp), [])
  const root = mkdtempSync(join(temp, 'proof-'))
  const rootId = lstatSync(root)
  const folder = join(root, 'source'), owner = { webContentsId: 61 }
  const install = new UserRaycastInstall(join(root, 'installed'))
  const frames: UserRaycastMessage[] = [], errors: Error[] = [], reads: UserRaycastApplicationLookup[] = []
  const openings: unknown[] = []
  let prohibited = 0
  const deny = () => { prohibited++; throw Error('External fixture effects are prohibited') }
  const manager = new UserRaycastManager({
    install, runtime, artifact, nodePath, copyText: deny, openWebURL: deny, openFile: deny, showInFinder: deny,
    applicationLookup: (actual, request, current, signal) => {
      assert.deepEqual(actual, owner)
      assert.equal(current(), true)
      assert.equal(signal.aborted, false)
      reads.push({ ...request })
      if (request.kind === 'suitable' && 'url' in request && request.url === url) return [app]
      if (request.kind === 'default' && 'url' in request && request.url === url) return app
      throw Error('Fixture refused a non-web application lookup')
    },
    openApplication: (actual, target, application, current) => {
      assert.deepEqual(actual, owner)
      assert.equal(current(), true)
      openings.push({ target, application })
    },
    onMessage: (_owner, frame) => frames.push(frame),
    onError: (_owner, error) => errors.push(error),
  })
  const latest = () => frames.findLast(frame => frame.type === 'ready' || frame.type === 'patch')!
  const tree = () => nodes(latest()?.root as Projection | undefined)
  const hasMarkdown = (text: string) => tree().some(node => node.props.markdown === text)
  const hasItem = (title: string) => tree().some(node => node.type === 'raycast-list-item' && node.props.title === title)
  const wait = async (check: () => boolean) => {
    const deadline = performance.now() + 7000
    while (!check() && !errors.length && performance.now() < deadline) await delay(20)
    assert.deepEqual(errors, [])
    assert.ok(check(), 'Expected command state was never published')
  }
  const invoke = async (title?: string, succeeded = true) => {
    const frame = latest(), after = frames.length
    const eventId = title === undefined ? (frame.root as Projection).props.navigationEventId
      : tree().find(node => node.type === 'raycast-action' && node.props.title === title)?.props.actionEventId
    assert.equal(typeof eventId, 'string', title ?? 'Back')
    const event = eventId as string
    manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: event, kind: 'action' })
    const result = () => frames.slice(after).find(row => row.type === 'outcome' && row.eventId === event && row.revision === frame.revision)
    await wait(() => !!result())
    assert.equal(result()!.succeeded, succeeded, result()!.message)
    return result()!
  }
  let pid: number | undefined
  try {
    mkdirSync(folder)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name, title: 'Offline Web Lookup', commands: [{ name: command, mode: 'view' }] }))
    writeFileSync(join(folder, command + '.js'), fixtureSource)
    const selected = install.prepare(folder, command)
    install.approve(selected.digest)
    install.enable()
    const started = manager.start(owner, undefined, selected.digest)
    pid = manager.childPid
    assert.ok(pid)
    await started
    const label = control ? 'Lookup Refused' : 'Lookups Passed'
    await wait(() => hasMarkdown(label + ' / Callbacks 0'))
    if (control) {
      assert.equal(reads.length, 1)
      const request = reads[0]
      assert.ok(request.kind === 'suitable' && 'path' in request)
      assert.ok(request.path.startsWith(temp + '/') && request.path.endsWith('/HTTPS:/EXAMPLE.INVALID:443/entry?fixture=1#section'))
      const refused = await invoke('Open With', false)
      assert.equal(refused.message, 'Error: Invalid Open With path')
      assert.deepEqual(reads, [request])
      assert.deepEqual(openings, [])
    } else {
      assert.deepEqual(reads, [{ kind: 'suitable', url }, { kind: 'default', url }])
      await invoke('Open With')
      await wait(() => hasItem(app.name))
      assert.deepEqual(reads, [{ kind: 'suitable', url }, { kind: 'default', url }, { kind: 'suitable', url }])
      assert.deepEqual(openings, [])
      await invoke('Open With ' + app.name)
      assert.deepEqual(openings, [{ target: url, application: { kind: 'path', value: app.path } }])
      await invoke()
      await wait(() => hasMarkdown(label + ' / Callbacks 1'))
    }
    assert.equal(prohibited, 0)
    assert.ok(frames.some(frame => frame.type === 'ready'))
    for (const frame of frames) {
      const visible = JSON.stringify(frame.root ?? {})
      for (const value of [original, url, app.path, app.bundleId]) assert.equal(visible.includes(value), false)
    }
    t.diagnostic(JSON.stringify({ control, proofSha, payload, projection: label,
      requests: reads.map(read => ({ kind: read.kind, target: 'url' in read ? 'url' : 'path' })),
      fakeOpeningCount: openings.length, originalCallbackCount: control ? 0 : 1, nativeHelperExecuted: false, prohibitedEffects: prohibited }))
  } finally {
    await manager.close()
    assert.equal(manager.childPid, undefined)
    if (pid) assert.throws(() => process.kill(-pid!, 0), { code: 'ESRCH' })
    assert.equal(lstatSync(root).ino, rootId.ino)
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
    assert.deepEqual(readdirSync(temp), [])
    checkPackage()
    t.diagnostic(JSON.stringify({ processGroup: pid, processGroupRetired: Boolean(pid), fixtureRootRemoved: true, packagedPayloadUnchanged: true }))
  }
})
