import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import test from 'node:test'
import ts from 'typescript'
import { validateMacBundle } from '../scripts/install-mac.mjs'
// @ts-expect-error First-party JavaScript installer used with an inert fixture.
import { adoptPrivateMacInstallation, createPrivateMacInstallation } from '../scripts/raycast-private-installation.mjs'
// @ts-expect-error First-party JavaScript bundle fingerprint.
import { fingerprintMacBundle } from '../scripts/raycast-private-bundle.mjs'
// @ts-expect-error First-party CLI parser and scene guard proposed for integration.
import * as proof from '../scripts/raycast-packaged-desktop-proof.mjs'

const { assertOwnedApplicationOpenMode, parseOwnedApplicationOpenInstallationReference } = proof

const repo = resolve(import.meta.dirname, '..')
const cli = join(repo, 'scripts/raycast-packaged-desktop-proof.mjs')
const validReference = {
  schema: 'private-mac-installation-prepared-reference/v1',
  path: join(repo, '.cache/raycast-installed-proof.noindex-Fixture/transition.noindex/prepared-installation.json'),
  sha256: 'a'.repeat(64),
  identity: { dev: 1, ino: 2, uid: 501, mode: 0o100600, size: 192, mtimeMs: 1000.25, ctimeMs: 1001.75 },
}
const referenceText = (patch: Record<string, unknown> = {}) => JSON.stringify({ ...validReference, ...patch })
const runRefused = (args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', timeout: 10_000 })

test('prepared installation reference parser accepts the exact private cache envelope', () => {
  assert.equal(parseOwnedApplicationOpenInstallationReference(undefined), undefined)
  assert.deepEqual(parseOwnedApplicationOpenInstallationReference(JSON.stringify(validReference)), validReference)
  const body = JSON.stringify(validReference)
  const atBound = body + ' '.repeat(4096 - Buffer.byteLength(body, 'utf8'))
  assert.deepEqual(parseOwnedApplicationOpenInstallationReference(atBound), validReference)
  assert.throws(() => parseOwnedApplicationOpenInstallationReference(atBound + ' '), /4096 UTF-8 bytes/u)
})

test('prepared installation reference parser rejects malformed, open, or oversized JSON', () => {
  for (const value of ['{', 'null', '[]', 7, null]) {
    assert.throws(() => parseOwnedApplicationOpenInstallationReference(value), /JSON|string|plain/u)
  }
  assert.throws(() => parseOwnedApplicationOpenInstallationReference(referenceText({ extra: true })), /unexpected fields/u)
  assert.throws(() => parseOwnedApplicationOpenInstallationReference(referenceText({ schema: 'other/v1' })), /Unknown prepared installation reference schema/u)
  assert.throws(() => parseOwnedApplicationOpenInstallationReference(referenceText({ sha256: 'x'.repeat(64) })), /SHA-256/u)
  assert.throws(() => parseOwnedApplicationOpenInstallationReference(JSON.stringify({ ...validReference, identity: { ...validReference.identity, extra: 1 } })), /unexpected fields/u)
  assert.throws(() => parseOwnedApplicationOpenInstallationReference(JSON.stringify({ ...validReference, identity: { dev: 1 } })), /unexpected fields/u)
  assert.throws(() => parseOwnedApplicationOpenInstallationReference(referenceText({ pad: '李'.repeat(1500) })), /4096 UTF-8 bytes/u)
})

test('prepared installation reference parser accepts only the canonical owned cache path', () => {
  for (const path of [
    '/tmp/raycast-installed-proof.noindex-Fixture/transition.noindex/prepared-installation.json',
    '/Users/taowang/projects/other/.cache/raycast-installed-proof.noindex-Fixture/transition.noindex/prepared-installation.json',
    validReference.path.replace('raycast-installed-proof.noindex-Fixture', 'raycast-installed-proof.noindex-Bad-Token'),
    validReference.path.replace('/transition.noindex/', '/transition.noindex/../transition.noindex/'),
    validReference.path.replace('/prepared-installation.json', '/other.json'),
  ]) assert.throws(() => parseOwnedApplicationOpenInstallationReference(referenceText({ path })), /canonical|owned installed-proof|transition reference|cache suffix/u)
})

test('prepared installation reference parser bounds file identity and enforces private regular mode', () => {
  const badIdentities = [
    { dev: -1 }, { ino: 1.5 }, { uid: Number.MAX_SAFE_INTEGER + 1 }, { mode: 0o600 },
    { mode: 0o100644 }, { size: 0 }, { size: 256 * 1024 + 1 }, { size: 1.5 },
    { mtimeMs: -1 }, { ctimeMs: null },
  ]
  for (const fields of badIdentities) {
    assert.throws(() => parseOwnedApplicationOpenInstallationReference(JSON.stringify({
      ...validReference, identity: { ...validReference.identity, ...fields },
    })), /numeric|integer|finite|nonnegative|regular file|mode 0600|bounded nonempty/u)
  }
})

test('prepared installation reference remains exclusive to approved single-install Open scenes', () => {
  assert.throws(() => assertOwnedApplicationOpenMode({
    scene: 'images', installationReferenceText: JSON.stringify(validReference),
  }), /exclusive to their scene/u)
  assert.equal(assertOwnedApplicationOpenMode({
    scene: 'owned-open-with', approved: true, disposableInstalled: true, singleInstall: true,
    preparedPath: '/private/tmp/viewer-preparation.json', preparedSha256: 'b'.repeat(64),
    installationReferenceText: JSON.stringify(validReference),
  }), true)
})

test('CLI refuses the installation reference for another scene before package admission', () => {
  const result = runRefused(['--image-only', '--owned-application-open-installation=' + JSON.stringify(validReference)])
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /installation reference.*exclusive to their scene/u)
  assert.doesNotMatch(result.stderr, /package proof|required.*package/u)
})

test('CLI checks explicit effect approval before parsing or adopting an installation reference', () => {
  const result = runRefused([
    '--owned-application-open-only', '--disposable-installed', '--single-install',
    '--owned-application-open-prepared=/private/tmp/viewer-preparation.json',
    '--owned-application-open-prepared-sha256=' + 'b'.repeat(64),
    '--owned-application-open-installation=' + JSON.stringify(validReference),
  ])
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /explicit effect approval/u)
  assert.doesNotMatch(result.stderr, /package proof|required.*package/u)
})

test('CLI rejects a foreign prepared installation before package admission even with effect approval', () => {
  const result = runRefused([
    '--owned-open-with-only', '--owned-application-open-approved', '--disposable-installed', '--single-install',
    '--owned-application-open-prepared=/private/tmp/viewer-preparation.json',
    '--owned-application-open-prepared-sha256=' + 'b'.repeat(64),
    '--owned-application-open-installation=' + referenceText({ path: '/tmp/foreign/prepared-installation.json' }),
  ])
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /owned installed-proof cache root/u)
  assert.doesNotMatch(result.stderr, /package proof|required.*package/u)
})

async function preparedFixture(t: import('node:test').TestContext) {
  const root = mkdtempSync(join(repo, '.cache/raycast-installed-proof.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source.app')
  for (const name of ['Contents/MacOS/TockTeam Desktop',
    'Contents/Frameworks/Electron Framework.framework/Electron Framework', 'Contents/Resources/app.asar']) {
    const file = join(source, name)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, 'Inert Prepared Open Fixture', { flag: 'wx' })
  }
  const sourcePayload = join(source, 'Contents/Resources/app.asar')
  const asarSha256 = createHash('sha256').update(readFileSync(sourcePayload)).digest('hex')
  const options = { root, source, asarSha256, bundle: fingerprintMacBundle(source),
    validateBundle: (app: string) => validateMacBundle(app, { verifySignature: false }) }
  const producer = createPrivateMacInstallation(options)
  await producer.install()
  const prepared = await producer.prepareForHandoff()
  const profile = join(root, 'retained-profile.txt')
  writeFileSync(profile, 'Retained Private Profile', { flag: 'wx' })
  return { options, prepared, profile, sourcePayload }
}

function adoptionSetupAndCatch() {
  const source = readFileSync(cli, 'utf8')
  const ast = ts.createSourceFile(cli, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  const branches: ts.IfStatement[] = [], tries: ts.TryStatement[] = []
  const visit = (node: ts.Node) => {
    if (ts.isIfStatement(node) && node.expression.getText(ast) === 'ownedApplicationOpenInstallationReference'
      && node.thenStatement.getText(ast).includes('adoptPrivateMacInstallation')) branches.push(node)
    if (ts.isTryStatement(node) && node.catchClause) tries.push(node)
    ts.forEachChild(node, visit)
  }
  visit(ast)
  assert.equal(branches.length, 1, 'One actual prepared-Open adoption branch must own setup')
  const branch = branches[0]!
  const owner = tries.filter(node => node.tryBlock.pos < branch.pos && node.tryBlock.end > branch.end)
    .sort((a, b) => (a.end - a.pos) - (b.end - b.pos))[0]
  assert.ok(owner?.catchClause, 'Prepared-Open setup must have an outer failure handler')
  return { setup: branch.thenStatement.getText(ast), failure: owner.catchClause.getText(ast) }
}

test('a failure after real prepared adoption retires the claimed copy before runtime supervision', async t => {
  const fixture = await preparedFixture(t)
  const { setup, failure } = adoptionSetupAndCatch()
  const receipts: unknown[] = []
  const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor
  const run = new AsyncFunction('adoptPrivateMacInstallation', 'ownedApplicationOpenInstallationReference',
    'dirname', 'pkg', 'asarSha256', 'retireUnlaunchedOwnedApplicationInstallation', 'console', 'injectedFailure',
    `let privateInstall, root, prelaunchCleanup, preferencePrelaunchCleanup;
     try { ${setup}; throw injectedFailure } ${failure}`)
  const injectedFailure = Error('fixture-before-runtime-supervision')
  await assert.rejects(run(
    (options: Record<string, unknown>) => adoptPrivateMacInstallation({ ...options,
      validateBundle: fixture.options.validateBundle }), fixture.prepared, dirname,
    { privateApp: fixture.options.source, bundle: fixture.options.bundle }, fixture.options.asarSha256,
    proof.retireUnlaunchedOwnedApplicationInstallation,
    { error: (value: string) => receipts.push(JSON.parse(value)) }, injectedFailure,
  ), error => error === injectedFailure)
  const transition = dirname(fixture.prepared.path)
  assert.equal(existsSync(join(transition, 'prepared-installation.claimed')), true)
  assert.equal(existsSync(join(transition, 'Applications/TockTeam Desktop.app')), false,
    'An adopted copy must retire when setup fails before the runtime finally')
  assert.equal(readFileSync(fixture.profile, 'utf8'), 'Retained Private Profile')
  assert.equal(readFileSync(fixture.sourcePayload, 'utf8'), 'Inert Prepared Open Fixture')
  assert.equal(receipts.length, 1)
  assert.deepEqual({ ...(receipts[0] as Record<string, unknown>), root: undefined, installationReference: undefined }, {
    schema: 'owned-application-open-prelaunch-failure/v1', root: undefined, installationReference: undefined,
    appSpawned: false, failure: String(injectedFailure), cleanupPassed: true,
    removal: { temporaryInstallRemoved: true, backupsRemoved: true, sourcePreserved: true }, cleanupFailure: null,
  })
})

test('prelaunch cleanup preserves a changed adopted copy and records its cleanup failure', async t => {
  const fixture = await preparedFixture(t)
  const installation = await adoptPrivateMacInstallation({ ...fixture.options, prepared: fixture.prepared })
  const payload = join(installation.destination, 'Contents/Resources/app.asar')
  writeFileSync(payload, 'Changed Owned Copy')
  const receipt = await proof.retireUnlaunchedOwnedApplicationInstallation(installation, Error('fixture-setup-failure'))
  assert.equal(receipt.cleanupPassed, false)
  assert.match(receipt.cleanupFailure, /Owned installed payload changed/u)
  assert.equal(readFileSync(payload, 'utf8'), 'Changed Owned Copy')
  assert.equal(readFileSync(fixture.sourcePayload, 'utf8'), 'Inert Prepared Open Fixture')
  assert.equal(readFileSync(fixture.profile, 'utf8'), 'Retained Private Profile')
})
