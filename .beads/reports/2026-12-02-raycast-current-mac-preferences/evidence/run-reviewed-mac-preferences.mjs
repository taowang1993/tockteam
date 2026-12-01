import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { closeSync, constants, fstatSync, openSync, readFileSync, realpathSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'

const reviewedModules = [
  {
    "path": "/private/var/tmp/tockteam-current-mac-preferences.noindex-1gQDe7Jb/run-current-preferences-and-fallback.mjs",
    "bytes": 71621,
    "sha256": "e9ce382b03a59cafe32f64d5349748d1e9089e5ad2df299bb03b66386c5a21be"
  },
  {
    "path": "/private/var/tmp/tockteam-current-mac-preferences.noindex-1gQDe7Jb/run-operator-search-fallback.mjs",
    "bytes": 17823,
    "sha256": "4234e4e9ae69f29287d97cc1fc2230223247cbd578b215db2fc3df7df70f4541"
  },
  {
    "path": "/private/var/tmp/tockteam-ipad-current-release.noindex-0mmrWdI9/read-current-ipad-package.mjs",
    "bytes": 4113,
    "sha256": "5869917ed3b70e3777c20721f2c470bffafcbdd54224309aef10a25eceab8ece"
  },
  {
    "path": "/private/var/tmp/tockteam-action-icon-package.noindex-OvepUN/source/scripts/trusted-raycast-process.mjs",
    "bytes": 14563,
    "sha256": "96813c5d315009672419c256fda83fb2f7079c3be1673368a19e482b295d14cd"
  },
  {
    "path": "/private/var/tmp/tockteam-release-ed10.noindex-zyWbfLP1/source/scripts/raycast-private-bundle.mjs",
    "bytes": 13735,
    "sha256": "b8a5f4e6e8f897061863cb53c0e0fb06eb891160b5029c551b487c117f2c5f3b"
  },
  {
    "path": "/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs",
    "bytes": 13735,
    "sha256": "b8a5f4e6e8f897061863cb53c0e0fb06eb891160b5029c551b487c117f2c5f3b"
  }
]
const entry = pathToFileURL(reviewedModules[0].path).href

function reviewedSource(ref) {
  const descriptor = openSync(ref.path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const stat = fstatSync(descriptor)
    assert.ok(stat.isFile() && stat.uid === process.getuid() && realpathSync(ref.path) === ref.path,
      `Reviewed preference module is outside its pinned path: ${ref.path}`)
    const changed = `Reviewed preference module changed: ${ref.path}`
    assert.equal(stat.size, ref.bytes, changed)
    const bytes = readFileSync(descriptor)
    assert.equal(bytes.length, ref.bytes, changed)
    assert.equal(hash('sha256', bytes), ref.sha256, changed)
    return bytes
  } finally {
    closeSync(descriptor)
  }
}

// Verify every prepared module before loading the entry. Supplying the verified
// bytes to the loader preserves their file URLs and prevents a second disk read.
const verified = new Map(reviewedModules.map(ref => [pathToFileURL(ref.path).href, reviewedSource(ref)]))
registerHooks({
  load(url, context, nextLoad) {
    const source = verified.get(url)
    return source ? { format: 'module', shortCircuit: true, source } : nextLoad(url, context)
  },
})
// Preserve the reviewed runner's command-line entry check.
process.argv[1] = reviewedModules[0].path
await import(entry)
