import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-refresh-discovery-')), identity = lstatSync(root), installRoot = join(root, 'install')
  mkdirSync(installRoot)
  t.diagnostic('Owned refresh discovery fixture: ' + JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  t.after(() => { rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false); t.diagnostic('Removed refresh discovery fixture: ' + root) })
  return { root, installRoot, install: new UserRaycastInstall(installRoot) }
}

test('refresh discovery skips only the proven absence of its own sidecar without creating state', t => {
  const f = fixture(t), state = join(f.installRoot, 'state')
  assert.equal(f.install.mayHaveNoViewRefreshState('extension'), false)
  assert.equal(existsSync(state), false)
  mkdirSync(state)
  writeFileSync(join(state, 'extension.json.menu-commands.v1.json'), 'unrelated menu state')
  writeFileSync(join(state, 'peer.json.command-refresh.v1.json'), 'unrelated refresh state')
  assert.equal(f.install.mayHaveNoViewRefreshState('extension'), false, 'Other metadata cannot opt a command into refresh')
  writeFileSync(join(state, 'extension.json.command-refresh.v1.json'), '{malformed')
  assert.equal(f.install.mayHaveNoViewRefreshState('extension'), true, 'Presence always needs full authentication')
  assert.equal(f.install.mayHaveNoViewRefreshState('../invalid'), true, 'An invalid identity never proves absence')
})

test('refresh discovery retains linked, non-directory and missing ownership paths for full authentication', t => {
  const f = fixture(t), state = join(f.installRoot, 'state'), elsewhere = join(f.root, 'elsewhere')
  mkdirSync(elsewhere)
  symlinkSync(elsewhere, state)
  assert.equal(f.install.mayHaveNoViewRefreshState('extension'), true)
  rmSync(state); writeFileSync(state, 'not a directory')
  assert.equal(f.install.mayHaveNoViewRefreshState('extension'), true)
  rmSync(state); mkdirSync(state)
  symlinkSync(join(f.root, 'missing'), join(state, 'extension.json.command-refresh.v1.json'))
  assert.equal(f.install.mayHaveNoViewRefreshState('extension'), true, 'A dangling link still needs authentication')
  const rootLink = join(f.root, 'linked-install'); symlinkSync(f.installRoot, rootLink)
  assert.equal(new UserRaycastInstall(rootLink).mayHaveNoViewRefreshState('extension'), true)
  assert.equal(new UserRaycastInstall(join(f.root, 'missing-install')).mayHaveNoViewRefreshState('extension'), true)
})
