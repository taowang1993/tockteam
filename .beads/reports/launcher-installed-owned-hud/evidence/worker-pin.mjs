import assert from 'node:assert/strict'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkedFile, directoryPin } from '../saved-menu-snapshot-custody-prepare.mjs'

const repo = '/Users/taowang/projects/tockteam'
const node = join(repo, '.stage/node-runtime/bin/node')
const [path, expected] = process.argv.slice(2)
assert.equal(dirname(path), import.meta.dirname)
assert.deepEqual([process.execPath, process.version, process.umask()], [node, 'v24.20.0', 0o022])
const receipt = checkedFile(path, 65536)
assert.equal(receipt.sha256, expected)
const scope = JSON.parse(receipt.content)
assert.equal(scope.role, 'installed-owned-hud')
assert.deepEqual({ ...process.env }, scope.environment)
assert.deepEqual(directoryPin(scope.parent), scope.cacheIdentity)
for (const pin of scope.codePins) {
  assert.deepEqual({ path: pin.path, ...checkedFile(pin.path, 256 * 1024 ** 2, false) }, pin)
}
assert.equal(scope.proofModule.path, join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'))
assert.equal(scope.sourceRevision, '8365dbf209e59a6b9f2fbe1aef86ed56ecbfd188')
assert.equal(scope.signedProduct, 'f25c66a9')
assert.equal(scope.packageProof.path, '/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-dDaNco/result.json')
assert.equal(scope.packageProof.sha256, '37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535')
process.argv = [node, scope.proofModule.path, ...scope.appArgs]
await import(pathToFileURL(scope.proofModule.path).href)
