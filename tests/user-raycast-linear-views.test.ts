import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { Script } from 'node:vm'
import { readSavedMenuBundle } from '../src/user-raycast-bundle-files.ts'
import { readLinearBuildOutput } from '../src/user-raycast-build-output.ts'
import { digestFiles, readFiles, UserRaycastInstall } from '../src/user-raycast-install.ts'
import { LINEAR_BUILD, LINEAR_SEARCH, LINEAR_VIEWS } from '../src/user-raycast-linear-package.ts'
// @ts-expect-error First-party preparation tool is JavaScript.
import * as preparation from '../scripts/prepare-linear-search.mjs'

const names = ['search-issues', 'assigned-issues', 'created-issues', 'active-cycle', 'search-projects',
  'search-custom-views', 'search-documents', 'notifications', 'favorites']
const digestPin = '0a866591a9b758233b06abf5c23edfab221cd5d06aeff7f3b7bbcc416ef6bc07'
const output = process.env.TOCKTEAM_LINEAR_OUTPUT

test('the read-only command list is fixed and carries a separate package identity', () => {
  assert.deepEqual(LINEAR_VIEWS.commands, names)
  assert.ok(Object.isFrozen(LINEAR_VIEWS.commands))
  assert.equal(LINEAR_VIEWS.digest, digestPin)
  assert.notEqual(digestPin, LINEAR_BUILD.digest)
  assert.notEqual(digestPin, LINEAR_SEARCH.digest)
})

test('the additional read-only views require a separate reviewed input and a new output', t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'linear-views-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  assert.equal(typeof preparation.prepareLinearViews, 'function')
  assert.throws(() => preparation.prepareLinearViews(root, join(root, 'copy')), /reviewed Linear/)
  assert.equal(existsSync(join(root, 'copy')), false)
})

test('read-only preparation omits write and background commands and has independent approval', { skip: !output }, t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'linear-views-')))
  t.after(() => {
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false)
  })
  const dest = join(root, 'views')
  const original = readLinearBuildOutput(output!)!
  const digest = preparation.prepareLinearViews(output, dest)
  assert.equal(digest, digestPin)
  assert.throws(() => preparation.prepareLinearViews(output, dest))
  const files = readFiles(dest)
  const manifest = JSON.parse(files.get('package.json')!.toString())
  assert.deepEqual(manifest.commands.map((c: { name: string }) => c.name), names)
  assert.ok(manifest.commands.every((c: { mode: string }) => c.mode === 'view'))
  assert.deepEqual([...files.keys()].filter(p => p.endsWith('.js')).sort(), names.map(n => n + '.js').sort())
  for (const [path, bytes] of original) {
    if (!path.endsWith('.svg')) continue
    const source = bytes.toString()
    const icon = files.get(path)!.toString()
    assert.doesNotMatch(icon, /\sstyle=|<style\b/, path)
    assert.equal(icon, source.replace(/ style="[^"]*"/g, ''), path)
  }
  for (const name of names) {
    const code = files.get(name + '.js')!.toString()
    new Script(code, { filename: name + '.js' }) // Parse only. No SDK code runs in this test.
    assert.ok(code.includes('scope: "read"') && code.includes('TOCKTEAM_LINEAR_SEARCH_CLIENT_ID'), name)
    assert.doesNotMatch(code, /scope: "read write"|checkLinearApp\(\);/)
    const ui = (component: string) => {
      const from = code.indexOf('function ' + component + '(')
      assert.ok(from >= 0, component)
      return code.slice(from, code.indexOf('\n}\n', from))
    }
    if (name !== 'search-documents') assert.doesNotMatch(ui('IssueActions'), /Create|Delete|Edit|Update|Archive/)
    if (name === 'search-projects' || name === 'search-documents') {
      assert.doesNotMatch(ui('DocumentActions'), /MoveDocument|DeleteDocument/)
      assert.match(ui('DocumentActions'), /Open Document in Browser/)
    }
    if (name === 'search-projects') {
      assert.doesNotMatch(ui('Project2'), /MilestoneForm|EditProject|archiveProject|Delete Project/)
      assert.match(ui('Project2'), /Show Issues/)
    }
    if (name === 'notifications') {
      assert.doesNotMatch(ui('Notifications'), /markAs|markAll|deleteNotification|updateNotification/i)
      assert.match(ui('Notifications'), /Show Issue/)
    }
    if (name === 'favorites') assert.doesNotMatch(ui('Favorites'), /Open View in Linear/)
    if (name === 'active-cycle') {
      assert.match(ui('ActiveCycle'), /value: activeTeam\?\.id/)
      assert.match(ui('ActiveCycle'), /issues: cycleId \? issues : \[\]/)
    }
    const lists: Record<string, string> = {
      'assigned-issues': 'MyIssues', 'created-issues': 'CreatedIssues', 'active-cycle': 'ActiveCycle',
      'search-projects': 'ProjectIssues', 'search-custom-views': 'CustomViewIssues', favorites: 'CustomViewIssues',
    }
    if (lists[name]) assert.doesNotMatch(ui(lists[name]), /CreateIssueForm|usePriorities|useMe\(/)
    assert.equal(files.isExecutable(name + '.js'), original.isExecutable(name + '.js'))
  }
  assert.equal(digestFiles(files), digest)
  assert.equal(readSavedMenuBundle(dest).digest, digest)
  const install = new UserRaycastInstall(join(root, 'install'))
  assert.equal(install.prepare(dest, 'assigned-issues').digest, digest)
  assert.throws(() => install.approve(LINEAR_SEARCH.digest))
  install.approve(digest)
  assert.equal(install.status().enabled, false)
  assert.equal(install.inventory()?.commands.length, names.length)
  writeFileSync(join(dest, 'assigned-issues.js'), original.get('assigned-issues.js')!)
  assert.throws(() => readFiles(dest), /bound|digest/)
  assert.throws(() => readSavedMenuBundle(dest), /bound|digest/)
})
