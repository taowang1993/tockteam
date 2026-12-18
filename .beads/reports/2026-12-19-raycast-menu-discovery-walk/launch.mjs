// Supply an isolated TMPDIR and a freshly compiled reader. Run from the measured repository root.
import { registerHooks } from 'node:module'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'

const name = pathToFileURL(resolve('scripts/user-raycast-roster-benchmark.mjs')).href
assert.ok(['--smoke-saved-menus','--max-capacity-saved-menus'].includes(process.argv[2]))
const url = new URL('./scan.mjs',import.meta.url).href
const hook = registerHooks({ load(path,context,next) {
  const loaded = next(path,context)
  if (path !== name) return loaded
  let source = String(loaded.source)
  assert.equal(createHash('sha256').update(source).digest('hex'),'0c7ebecc74938d83bd8f530bfb1b795fab3f11eed5b50439265272510a272bd9')
  const start = source.indexOf('    const search = createUserRaycastLauncherSearch(() => catalog)')
  const end = source.indexOf('    for (const [path, digest] of Object.entries(sourceSha256))',start)
  assert.ok(start > 0 && end > start)
  // Keep the existing fixture writer, content check, source pins and cleanup.
  source = source.slice(0,start) + `
    const { measureScan } = await import(${JSON.stringify(url)})
    report = await measureScan({ catalogRoot, legacyRoot, keyed, smoke, ensureCurrent, totals:fixtureSnapshot.totals })
    assert.deepEqual(captureRosterFixture(createdRoot),fixtureSnapshot)
` + source.slice(end)
  return { ...loaded, source:source.replace('failure = error instanceof Error ? error.message : String(error)',
    'failure = error instanceof Error ? error.stack : String(error)') }
} })
try { await import(name) } finally { hook.deregister() }
