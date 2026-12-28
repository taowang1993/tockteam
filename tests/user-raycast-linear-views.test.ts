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
// @ts-expect-error First-party preparation tool is JavaScript.
import { notificationLabels } from '../scripts/prepare-linear-views.mjs'

const names = ['search-issues', 'assigned-issues', 'created-issues', 'active-cycle', 'search-projects',
  'search-custom-views', 'search-documents', 'notifications', 'favorites']
const digestPin = '8e76c62fdceaf15e7564bf1113a9c971d59ecc1e08665c7fed5794b83b2f81f4'
const output = process.env.TOCKTEAM_LINEAR_OUTPUT

test('the read-only command list is fixed and carries a separate package identity', () => {
  assert.deepEqual(LINEAR_VIEWS.commands, names)
  assert.ok(Object.isFrozen(LINEAR_VIEWS.commands))
  assert.equal(LINEAR_VIEWS.digest, digestPin)
  assert.notEqual(digestPin, LINEAR_BUILD.digest)
  assert.notEqual(digestPin, LINEAR_SEARCH.digest)
})

test('notification rows use returned issue, project and event data without private comment text', () => {
  assert.deepEqual(notificationLabels({ type: 'issueAssignedToYou', issue: { identifier: 'ABC-12', title: 'Review Patch' } }, 'Rae'),
    { title: 'Review Patch', subtitle: 'ABC-12 · Issue Assigned to You · Rae' })
  assert.deepEqual(notificationLabels({ type: 'projectUpdateCreated', project: { name: 'Launch' } }, 'Linear'),
    { title: 'Launch', subtitle: 'Project Update Created · Linear' })
  assert.deepEqual(notificationLabels({ type: 'issueNewComment', comment: { body: 'private' } }, 'Rae'),
    { title: 'Issue New Comment', subtitle: 'Rae' })
  assert.deepEqual(notificationLabels({ type: '' }, ''), { title: 'Notification', subtitle: '' })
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
  assert.equal([...files.values()].reduce((sum, bytes) => sum + bytes.length, 0), LINEAR_VIEWS.bytes)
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
      assert.match(ui('Notifications'), /getUserIcon\(notification\.actor\) : Icon\.Bell,/)
      assert.doesNotMatch(ui('Notifications'), /linear-app-icon\.png|getBotIcon/)
      const query = ui('getNotifications')
      assert.doesNotMatch(query, /\bsnoozedUntilAt\s+(?:title|subtitle|url)\b/)
      assert.match(query, /snoozedUntilAt\s+actor\s*\{/)
      assert.match(query, /comment\s*\{\s*url\s*\}/)
      assert.doesNotMatch(ui('Notifications'), /notification\.(title|subtitle)\b/)
      assert.doesNotMatch(ui('getNotificationURL'), /notification\.url\b/)
      assert.match(ui('useNotifications'), /Date\.parse\(notification\.snoozedUntilAt\)/)
    }
    if (name === 'favorites') assert.doesNotMatch(ui('Favorites'), /Open View in Linear/)
    if (name === 'active-cycle') {
      const teams = ui('getTeams')
      assert.match(teams, /query\s*\{\s*viewer\s*\{\s*id\s*\}\s*\}/)
      assert.doesNotMatch(teams, /linearClient2\.viewer/)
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
