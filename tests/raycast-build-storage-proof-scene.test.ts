import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
type FixtureKey = 'finished' | 'live' | 'pending' | 'unknown'
type Fixture = Readonly<{ id: string; title: string; workspace: string; entry: string }>
type BuildStorageProof = Readonly<{
  fixtures: Record<FixtureKey, Fixture>
  registryRoot: string
  temporaryRoot: string
  assertPreserved: (keys?: FixtureKey[]) => FixtureKey[]
  description: Readonly<{ syntheticFirstPartyOnly: boolean; registryInitiallyAbsent: boolean; noBuildPerformed: boolean
    noExtensionInstalled: boolean; noSavedToolPidCreated: boolean; liveOwnerPid: number; unknownJournalDeliberatelyCorrupted: boolean }>
}>
// @ts-expect-error Offline Build Storage proof fixture helper.
const { prepareBuildStorageProof }: { prepareBuildStorageProof: (userData: string) => BuildStorageProof } = await import('../scripts/raycast-build-storage-proof-scene.mjs')
const { createUserRaycastBuildWorkspaceStore } = await import('../src/user-raycast-build-workspaces.ts')

const repo = fileURLToPath(new URL('..', import.meta.url))
const fixtureKeys: FixtureKey[] = ['finished', 'live', 'pending', 'unknown']

test('Build Storage proof fixtures expose safe public activity and refuse profile reuse', async t => {
  const root = mkdtempSync(join(repo, '.cache/raycast-build-storage-scene.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const userData = join(root, 'user-data')
  mkdirSync(userData, { mode: 0o700 })

  const proof = prepareBuildStorageProof(userData)
  assert.equal(proof.temporaryRoot, join(userData, 'tmp'))
  assert.equal(proof.description.syntheticFirstPartyOnly, true)
  assert.equal(proof.description.registryInitiallyAbsent, true)
  assert.equal(proof.description.noBuildPerformed, true)
  assert.equal(proof.description.noExtensionInstalled, true)
  assert.equal(proof.description.noSavedToolPidCreated, true)

  const store = createUserRaycastBuildWorkspaceStore({ registryRoot: proof.registryRoot, temporaryRoot: proof.temporaryRoot, ownerPid: process.pid })
  const inventory = await store.list()
  assert.equal(inventory.state, 'available')
  assert.equal(inventory.entries.length, 4)
  assert.equal(inventory.unknownEntries, 0)
  const getKnown = (key: FixtureKey) => {
    const fixture = proof.fixtures[key]
    const entry = inventory.entries.find(row => row.id === fixture.id)
    assert.ok(entry, `Missing ${key} inventory row`)
    assert.equal(entry.state, 'known')
    if (entry.state !== 'known') throw new Error(`Unexpected unknown ${key} inventory row`)
    return entry
  }
  const byKey = { finished: getKnown('finished'), live: getKnown('live'), pending: getKnown('pending'), unknown: getKnown('unknown') }

  assert.equal(byKey.finished.activity.state, 'released')
  assert.deepEqual(byKey.finished.activity.tools, [])
  assert.equal(byKey.live.info.ownerPid, process.pid)
  assert.equal(byKey.live.activity.state, 'active')
  assert.deepEqual(byKey.live.activity.tools, [])
  assert.equal(byKey.pending.activity.state, 'active')
  assert.equal(byKey.pending.activity.tools.length, 1)
  const pendingTool = byKey.pending.activity.tools[0]
  assert.ok(pendingTool, 'Pending build tool is missing')
  assert.equal(pendingTool.stage, 'build')
  assert.equal(pendingTool.phase, 'pending')
  assert.equal(Object.hasOwn(pendingTool, 'pid'), false)
  assert.equal(Object.hasOwn(pendingTool, 'group'), false)
  assert.equal(byKey.unknown.info.id, proof.fixtures.unknown.id)
  assert.equal(byKey.unknown.info.workspace, proof.fixtures.unknown.workspace)
  assert.equal(byKey.unknown.info.ownerPid, process.pid)
  assert.equal(byKey.unknown.activity.state, 'unknown')
  assert.deepEqual(byKey.unknown.activity.tools, [])

  for (const key of fixtureKeys) {
    const fixture = proof.fixtures[key]
    assert.equal(readFileSync(join(fixture.workspace, 'fixture-data.txt'), 'utf8'), `Private first-party ${key} build files.\n`)
  }
  assert.deepEqual(proof.assertPreserved(fixtureKeys), fixtureKeys)

  assert.throws(() => prepareBuildStorageProof(userData))
  assert.deepEqual(proof.assertPreserved(fixtureKeys), fixtureKeys)
  assert.equal(readFileSync(join(proof.fixtures.unknown.entry, 'tool-1-intent.json'), 'utf8').includes(proof.fixtures.unknown.id), false)
})
