import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { digestFiles, readFiles, UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'
import { readSavedMenuBundle } from '../src/user-raycast-bundle-files.ts'
import { readLinearBuildOutput } from '../src/user-raycast-build-output.ts'
// @ts-expect-error First-party preparation tool is JavaScript.
import { prepareLinearSearch } from '../scripts/prepare-linear-search.mjs'

const digest = '03f1279d65a790ab2cdd98fc59e176111261a72f766014bde71510a87cad0664'
const output = process.env.TOCKTEAM_LINEAR_OUTPUT

test('preparation refuses an unreviewed folder and leaves the requested output untouched', t => {
  const root = mkdtempSync(join(tmpdir(), 'linear-unknown-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const manifest = join(root, 'package.json')
  writeFileSync(manifest, '{"name":"linear"}')
  const copy = join(root, 'other')
  assert.throws(() => prepareLinearSearch(root, copy), /reviewed Linear/)
  assert.equal(existsSync(copy), false)
  assert.equal(readFileSync(manifest, 'utf8'), '{"name":"linear"}')
})

test('explicit preparation keeps all 14 commands and changes only Search Issues and its manifest', { skip: !output }, async t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'linear-search-')))
  t.after(() => {
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false)
  })
  const folder = join(root, 'read-only')
  const original = readLinearBuildOutput(output!)!
  assert.equal(prepareLinearSearch(output, folder), digest)
  assert.throws(() => prepareLinearSearch(output, folder))
  const after = readFiles(folder)
  assert.equal(after.size, original.size)
  assert.deepEqual([...after.keys()].filter(key => !after.get(key)!.equals(original.get(key)!)).sort(), ['package.json', 'search-issues.js'])
  for (const path of original.keys()) assert.equal(after.isExecutable(path), original.isExecutable(path))
  assert.equal(digestFiles(after), digest)
  const code = after.get('search-issues.js')!.toString('utf8')
  const actions = code.slice(code.indexOf('function IssueActions('), code.lastIndexOf('// src/components/IssueListItem.tsx'))
  const search = code.slice(code.indexOf('function SearchIssues()'), code.indexOf('function Command()'))
  assert.ok(actions.includes('Open Issue in Browser') && actions.includes('Copy Issue URL'))
  assert.ok(!/updateIssue|deleteIssue|useUsers|Edit Issue|Set Status|Add Comment/.test(actions))
  assert.ok(search.includes('Search Results') && !/useMe\(|usePriorities\(/.test(search))
  assert.ok(!code.includes('checkLinearApp();'))
  assert.equal(createHash('sha256').update(after.get('search-issues.js')!).digest('hex'), '7b2c78adbe99461021ffdc38f471fc8e24fac8f0101bd347cbb0c4b31b8c4623')
  const install = new UserRaycastInstall(join(root, 'install'))
  const chosen = install.prepare(folder)
  assert.equal(chosen.command, 'search-issues')
  assert.equal(chosen.title, 'Linear (Read-Only Issue Search)')
  assert.equal(chosen.digest, digest)
  assert.throws(() => install.approve(digestFiles(original)))
  install.approve(digest)
  assert.equal(install.status().enabled, false)
  assert.equal(install.inventory()?.commands.length, 14)
  assert.equal(readSavedMenuBundle(folder).digest, digest)
  // No runtime or artifact is provided. Registration must block launch before either is read.
  install.enable()
  const manager = new UserRaycastManager({ install, nodePath: process.execPath, runtime: join(root, 'no-runtime'),
    artifact: join(root, 'no-artifact'), linearClientId: 'f'.repeat(32), onError: () => assert.fail(), onMessage: () => assert.fail() })
  try {
    await assert.rejects(manager.start({ webContentsId: 1 }, {}, digest, 'search-issues'), /Linear.*registration/)
    assert.equal(manager.childPid, undefined)
  } finally { await manager.close() }
  writeFileSync(join(folder, 'search-issues.js'), original.get('search-issues.js')!)
  assert.throws(() => readFiles(folder), /bound|digest/)
  assert.throws(() => readSavedMenuBundle(folder), /bound|digest/)
})
