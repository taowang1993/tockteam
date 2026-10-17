import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import type { TestContext } from 'node:test'
import { UserRaycastInstall } from '../../src/user-raycast-install.ts'
import { createUserRaycastCache } from '../../src/user-raycast-cache.ts'
import { createUserRaycastStorage } from '../../src/user-raycast-storage.ts'

export function nativeFixture(t: TestContext) {
  assert.equal(createHash('sha256').update(readFileSync(process.execPath)).digest('hex'), '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a', 'Use the exact reviewed packaged Node for native Cache checks')
  const root = mkdtempSync(join(tmpdir(), 'tockteam-native-cache-')), source = join(root, 'source'), install = new UserRaycastInstall(join(root, 'installed'))
  mkdirSync(source); writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'native-cache', title: 'Offline Native Cache', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(source, 'run.js'), 'exports.default = function Offline() {};')
  const selected = install.prepare(source, 'run'); install.approve(selected.digest); install.enable(); install.prepareSupportDirectory(selected.extensionId, selected.digest)
  const locators = install.cacheLocators(selected.extensionId, selected.digest), rawPath = install.statePath(selected.extensionId)
  const open = () => createUserRaycastCache(locators, createUserRaycastStorage(rawPath).legacyCache)
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const inspect = <T>(run: (database: DatabaseSync) => T): T => {
    const database = new DatabaseSync(join(locators.root, 'index.v1.sqlite'), { readOnly: true, allowExtension: false, defensive: true, timeout: 250 })
    try { return run(database) } finally { database.close() }
  }
  return { root, locators, rawPath, open, inspect }
}
