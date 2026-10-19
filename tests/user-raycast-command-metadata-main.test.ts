import assert from 'node:assert/strict'
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
// @ts-expect-error First-party selected production binding helper.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'

test('production Main distinguishes unavailable saved details from unsupported arguments without leaking private paths', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-metadata-main-')), directory = join(root, 'source'), legacyRoot = join(root, 'installed')
  mkdirSync(directory); t.after(() => rmSync(root, { recursive: true, force: true }))
  writeFileSync(join(directory, 'package.json'), JSON.stringify({ name: 'metadata-main', title: 'Metadata Fixture', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(directory, 'run.js'), "throw Error('Metadata reads must never execute code')")
  const install = new UserRaycastInstall(legacyRoot), candidate = install.prepare(directory); install.approve(candidate.digest); install.enable()
  const metadata = install.statePath(candidate.extensionId) + '.command-metadata.v1.json'
  writeFileSync(metadata, '{}', { mode: 0o600 }); chmodSync(metadata, 0o000)
  const userRaycastSelection = new UserRaycastInstallSelection({ catalog: new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot }), close: async () => {}, blocked: () => false })
  const source = ts.transpileModule(`(${argumentMainBindings().state})`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
  try {
    const state = await runInNewContext(source, { Error, userRaycastRegistry: undefined, userRaycastSelection, quitting: false, launcherOwnerGeneration: 0 })()
    assert.equal(isUserRaycastStatus(state), true); assert.equal(state.launch, undefined); assert.equal(state.launchError, 'Command details could not be read. Review this installation.')
    assert.ok(!JSON.stringify(state).includes(root)); assert.ok(!JSON.stringify(state).includes('/private/'))
  } finally { chmodSync(metadata, 0o600) }
})
