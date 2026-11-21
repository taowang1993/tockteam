import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

type ProcessRow = { pid: number; parent: number; group: number; birth: string; command: string }
type CleanupReport = {
  cleanupPassed?: boolean
  cleanupFailure?: string
  remainingOwned?: ProcessRow[]
  unownedGroupMatches?: ProcessRow[]
  unownedMarkerMatches?: ProcessRow[]
}

const source = readFileSync(resolve(import.meta.dirname, '../scripts/raycast-packaged-desktop-proof.mjs'), 'utf8')
const begin = source.lastIndexOf('    try {\n      const rows=census()')
const end = source.indexOf("    cleanupPhase('cleanup-source-payload-validation')", begin)
const root = '/inert/private-install/transition.noindex'
const profileRoot = '/inert/private-profile'
const verifier: ProcessRow = {
  pid: 4001, parent: 4000, group: 4001, birth: 'verifier',
  command: `node proof.mjs --prepared-owned-file-picker ${root}/prepared-file-picker.json`,
}
const app: ProcessRow = { pid: 4100, parent: 4001, group: 4100, birth: 'app', command: `${root}/Applications/Test.app` }
const identity = (row: ProcessRow) => `${row.pid}:${row.birth}`

async function cleanupDecision(rows: ProcessRow[], cleanupFailure?: string) {
  assert.ok(begin >= 0 && end > begin, 'Locate the actual terminal census and copy-removal block')
  const observed = new Map([[identity(app), app]])
  const report: CleanupReport & Record<string, unknown> = { privateInstallation: {}, ...(cleanupFailure ? { cleanupFailure } : {}) }
  let removals = 0
  const context = {
    report, observed, identity, root, profileRoot, process: { pid: verifier.pid },
    ownedApplicationOpenOnly: false,
    census: () => rows,
    collectInstalledProcesses: (fresh: ProcessRow[]) => fresh.filter(row => observed.has(identity(row))),
    asar: '/inert/asar', nativePath: '/inert/native', asarSha256: 'asar', nativeSha256: 'native',
    existsSync: () => true,
    fileHash: (path: string) => path === '/inert/asar' ? 'asar' : 'native',
    securityAgentAppeared: false,
    privateInstall: { removeOwnedCopies: async () => { removals++; return { temporaryInstallRemoved: true } } },
    cleanupPhase: () => {}, runtimeApp: '/inert/Test.app',
    scene: 'owned-file-picker',
    ownedViewer: undefined,
    fingerprintMacBundle: () => ({ fixture: true }), pkg: { bundle: { fixture: true } },
    userData: '/inert/profile/user-data', profileInventory: () => ['unchanged'], hash: () => 'profile-seal', assert,
  }
  await runInNewContext('(async()=>{' + source.slice(begin, end) + '})()', context, { timeout: 1000 })
  return { report, removals }
}

test('prepared verifier can clean its stopped app while its own manifest argument names the root', async () => {
  const { report, removals } = await cleanupDecision([verifier])
  assert.equal(report.cleanupPassed, true)
  assert.equal(report.unownedMarkerMatches?.length, 0)
  assert.equal(removals, 1, 'The current runner must not retain its own stopped test app')
})

for (const marker of [root, profileRoot]) {
  test(`a different process naming the ${marker === root ? 'installation' : 'profile'} still prevents removal`, async () => {
    const foreign = { ...verifier, pid: 4002, group: 4002, birth: 'foreign', command: `helper ${marker}/file` }
    const { report, removals } = await cleanupDecision([verifier, foreign])
    assert.equal(report.cleanupPassed, false)
    assert.equal(report.unownedMarkerMatches?.some(row => row.pid === foreign.pid), true)
    assert.equal(removals, 0)
  })
}

test('a remaining observed app process still prevents removal', async () => {
  const { report, removals } = await cleanupDecision([verifier, app])
  assert.equal(report.cleanupPassed, false)
  assert.equal(report.remainingOwned?.length, 1)
  assert.equal(removals, 0)
})

test('an unknown member of an observed app group still prevents removal without a marker', async () => {
  const unknown = { ...app, pid: 4101, birth: 'unknown', command: 'unmarked helper' }
  const { report, removals } = await cleanupDecision([verifier, unknown])
  assert.equal(report.cleanupPassed, false)
  assert.equal(report.unownedGroupMatches?.length, 1)
  assert.equal(removals, 0)
})

test('an earlier cleanup failure still prevents removal after app retirement', async () => {
  const { report, removals } = await cleanupDecision([verifier], 'Original stop failure')
  assert.equal(report.cleanupPassed, false)
  assert.equal(report.cleanupFailure, 'Original stop failure')
  assert.equal(removals, 0)
})
