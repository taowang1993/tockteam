import assert from 'node:assert/strict'
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
const { copyGraphRuntimeResources } = await import('../scripts/tocktutor-graph-runtime-copy.mjs')

function fixture(t: { after: (fn: () => void) => void }) {
  const root = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'graph-runtime-copy-test.noindex-')))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const stageRoot = join(root, 'stage'), ownedRoot = join(root, 'run')
  fs.mkdirSync(ownedRoot, { mode: 0o700 })
  fs.mkdirSync(join(stageRoot, 'dsh-runtime/package'), { recursive: true, mode: 0o700 })
  fs.writeFileSync(join(stageRoot, 'dsh-runtime/package/index.js'), 'export const runtime = true\n')
  fs.symlinkSync('package', join(stageRoot, 'dsh-runtime/alias'))
  fs.mkdirSync(join(stageRoot, 'node-runtime/bin'), { recursive: true, mode: 0o700 })
  fs.writeFileSync(join(stageRoot, 'node-runtime/bin/node'), 'fixture node executable', { mode: 0o700 })
  fs.symlinkSync('../lib/node_modules/pnpm/bin/pnpm.mjs', join(stageRoot, 'node-runtime/bin/pnpm'))
  return { root, stageRoot, ownedRoot }
}

test('Graph verification copies only DSH and Node without following package-manager shortcuts', t => {
  const { stageRoot, ownedRoot } = fixture(t)
  const node = join(stageRoot, 'node-runtime/bin/node'), before = fs.statSync(node, { bigint: true })
  const result = copyGraphRuntimeResources({ stageRoot, ownedRoot })
  assert.equal(result.resourcesRoot, join(ownedRoot, 'resources'))
  assert.equal(fs.readFileSync(join(result.resourcesRoot, 'node-runtime/bin/node'), 'utf8'), 'fixture node executable')
  assert.equal(fs.readFileSync(join(result.resourcesRoot, 'dsh-runtime/alias/index.js'), 'utf8'), 'export const runtime = true\n')
  assert.deepEqual(fs.readdirSync(join(result.resourcesRoot, 'node-runtime/bin')), ['node'])
  assert.equal(fs.readlinkSync(join(stageRoot, 'node-runtime/bin/pnpm')), '../lib/node_modules/pnpm/bin/pnpm.mjs')
  assert.equal(fs.statSync(join(result.resourcesRoot, 'node-runtime/bin/node')).nlink, 1)
  assert.equal(fs.statSync(join(result.resourcesRoot, 'node-runtime/bin/node')).mode & 0o777, 0o700)
  const after = fs.statSync(node, { bigint: true })
  for (const field of ['dev', 'ino', 'uid', 'gid', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs'] as const) assert.equal(after[field], before[field])
  assert.throws(() => copyGraphRuntimeResources({ stageRoot, ownedRoot }), /EEXIST|exists/)
})

test('Graph verification still rejects DSH content aliases and escaping directory aliases', t => {
  const { stageRoot, ownedRoot } = fixture(t), dsh = join(stageRoot, 'dsh-runtime')
  fs.symlinkSync('package/index.js', join(dsh, 'content-alias'))
  assert.throws(() => copyGraphRuntimeResources({ stageRoot, ownedRoot }), /Content-leaf alias refused/)
  assert.equal(fs.existsSync(join(ownedRoot, 'resources')), false)
  fs.unlinkSync(join(dsh, 'content-alias'))
  fs.symlinkSync('..', join(dsh, 'escape'))
  assert.throws(() => copyGraphRuntimeResources({ stageRoot, ownedRoot }), /Alias escapes source/)
  assert.equal(fs.existsSync(join(ownedRoot, 'resources')), false)
})

test('Graph verification rejects a linked Node executable without creating resources', t => {
  const { stageRoot, ownedRoot, root } = fixture(t), node = join(stageRoot, 'node-runtime/bin/node')
  fs.linkSync(node, join(root, 'second-node-name'))
  assert.throws(() => copyGraphRuntimeResources({ stageRoot, ownedRoot }), /Regular input fence/)
  assert.equal(fs.existsSync(join(ownedRoot, 'resources')), false)
})

test('Graph verification rejects overlapping roots before changing any source directory', t => {
  for (const scope of ['stage', 'dsh']) {
    const { stageRoot } = fixture(t), dsh = join(stageRoot, 'dsh-runtime')
    const before = fs.readdirSync(stageRoot), dshBefore = fs.readdirSync(dsh)
    assert.throws(() => copyGraphRuntimeResources({ stageRoot, ownedRoot: scope === 'stage' ? stageRoot : dsh }), /disjoint/)
    assert.deepEqual(fs.readdirSync(stageRoot), before)
    assert.deepEqual(fs.readdirSync(dsh), dshBefore)
  }
})

test('Graph verification requires a canonical private temporary root', t => {
  const { stageRoot, ownedRoot, root } = fixture(t)
  fs.chmodSync(ownedRoot, 0o755)
  assert.throws(() => copyGraphRuntimeResources({ stageRoot, ownedRoot }), /0700/)
  fs.chmodSync(ownedRoot, 0o700)
  fs.symlinkSync('run', join(root, 'alias-run'))
  assert.throws(() => copyGraphRuntimeResources({ stageRoot, ownedRoot: join(root, 'alias-run') }), /canonical/)
  assert.equal(fs.existsSync(join(ownedRoot, 'resources')), false)
})
