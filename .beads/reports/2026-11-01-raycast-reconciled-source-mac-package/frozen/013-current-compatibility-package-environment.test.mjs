import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
const require = createRequire('/Users/taowang/projects/tockteam/package.json'), ts = require('typescript')
const path = '/Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-package-v3-driver.mjs'
const text = readFileSync(path, 'utf8'), source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
assert.equal(source.parseDiagnostics.length, 0)
const matches = source.statements.filter(node => ts.isFunctionDeclaration(node) && node.name?.text === 'createPackageEnvironment')
assert.equal(matches.length, 1)
const createEnvironment = vm.runInNewContext('(' + matches[0].getText(source) + ')', { join })
const root = '/owned-private-package'
test('Preserves HOME and leaves the caller environment unchanged', () => {
  const input = Object.freeze({ HOME: '/original-home', PATH: '/owned-node:/usr/bin', KEEP: 'yes' })
  const result = createEnvironment(input, root)
  assert.equal(result.HOME, input.HOME); assert.equal(result.PATH, input.PATH); assert.equal(result.KEEP, 'yes')
  assert.equal(Object.keys(input).length, 3)
})
test('Removes Node preload and Electron mode overrides', () => {
  const result = createEnvironment({ NODE_OPTIONS: '--import=fake', NODE_PATH: '/fake', ELECTRON_RUN_AS_NODE: '1' }, root)
  for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'ELECTRON_RUN_AS_NODE']) assert.equal(Object.hasOwn(result, key), false)
})
test('Removes ambient registry, package-manager home and auth overrides', () => {
  const keys = ['NPM_TOKEN', 'npm_token', 'NPM_CONFIG_CUSTOM_AUTH', 'npm_config_//private/:_authToken', 'PNPM_HOME', 'pnpm_config_registry', 'NODE_AUTH_TOKEN', 'YARN_NPM_AUTH_TOKEN', 'YARN_NPM_AUTH_IDENT']
  const result = createEnvironment(Object.fromEntries(keys.map(key => [key, 'fake-test-only'])), root)
  for (const key of keys) assert.equal(Object.hasOwn(result, key), false, key)
})
test('Uses the public registry and disables package scripts and version management', () => {
  const result = createEnvironment({ NPM_CONFIG_REGISTRY: 'https://private.invalid/', PNPM_CONFIG_IGNORE_SCRIPTS: 'false' }, root)
  assert.equal(result.NPM_CONFIG_REGISTRY, 'https://registry.npmjs.org/')
  assert.equal(result.PNPM_CONFIG_REGISTRY, 'https://registry.npmjs.org/')
  assert.equal(result.PNPM_CONFIG_IGNORE_SCRIPTS, 'true')
  assert.equal(result.PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS, 'false')
  assert.equal(result.PNPM_CONFIG_IGNORE_PNPMFILE, 'true')
})
test('Uses fixed private configuration, cache and store paths', () => {
  const result = createEnvironment({}, root)
  assert.equal(result.NPM_CONFIG_USERCONFIG, root + '/package.npmrc')
  assert.equal(result.NPM_CONFIG_GLOBALCONFIG, root + '/package-global.npmrc')
  assert.equal(result.NPM_CONFIG_CACHE, root + '/package-npm-cache')
  assert.equal(result.PNPM_CONFIG_STORE_DIR, root + '/package-pnpm-store')
})
test('Forces ad-hoc signing and prevents ambient hard-link mode', () => {
  const result = createEnvironment({ CSC_LINK: 'fake', APPLE_ID: 'fake', APPLE_API_KEY_PATH: '/fake', VITEST: '1', USE_HARD_LINKS: 'true', DSH_DESKTOP_SIGN_IDENTITY: 'fake' }, root)
  for (const key of ['CSC_LINK', 'APPLE_ID', 'APPLE_API_KEY_PATH', 'VITEST']) assert.equal(Object.hasOwn(result, key), false)
  assert.equal(result.DSH_DESKTOP_SIGN_IDENTITY, '-')
  assert.equal(result.CSC_IDENTITY_AUTO_DISCOVERY, 'false')
  assert.equal(result.USE_HARD_LINKS, 'false')
})
