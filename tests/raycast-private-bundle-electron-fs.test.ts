import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as fs from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error Existing first-party bundle sealer.
import { fingerprintMacBundle } from '../scripts/raycast-private-bundle.mjs'

const sourcePath = join(process.cwd(), 'scripts/raycast-private-bundle.mjs')
const require = createRequire(import.meta.url)

function loadSealer(electron: boolean) {
  let originalFsLoads = 0, virtualArchiveReads = 0
  const virtualFs = {
    ...fs,
    lstatSync(path: string, options: { bigint: true }) {
      const stat = fs.lstatSync(path, options)
      if (!path.endsWith('/app.asar')) return stat
      virtualArchiveReads++
      return { ...stat, dev: 1n, ino: BigInt(virtualArchiveReads), isFile: () => false, isDirectory: () => true, isSymbolicLink: () => false }
    },
    readdirSync(path: string) { return path.endsWith('/app.asar') ? [] : fs.readdirSync(path) },
  }
  const module = { exports: {} as { fingerprintMacBundle(path: string): unknown } }
  const source = fs.readFileSync(sourcePath, 'utf8').replaceAll('import.meta.url', JSON.stringify(pathToFileURL(sourcePath).href))
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2024 } }).outputText
  runInNewContext(code, {
    module, exports: module.exports, Buffer, TextDecoder,
    process: { versions: electron ? { electron: '42.3.0' } : {}, type: electron ? 'browser' : undefined, getuid: process.getuid },
    require(id: string) {
      if (id === 'node:fs') return electron ? virtualFs : fs
      if (id === 'node:module') return { createRequire: () => (name: string) => { assert.equal(name, 'original-fs'); originalFsLoads++; return fs } }
      return require(id)
    },
  })
  return { seal: module.exports.fingerprintMacBundle, counters: () => ({ originalFsLoads, virtualArchiveReads }) }
}

for (const electron of [true, false]) test(`physical archive bytes have the same seal in ${electron ? 'Electron Main' : 'Node'}`, t => {
  const root = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'raycast-raw-seal.noindex-')))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const app = join(root, 'Owned.app')
  fs.mkdirSync(join(app, 'Contents/Resources'), { recursive: true })
  fs.writeFileSync(join(app, 'Contents/Resources/app.asar'), 'Fixed physical archive bytes')
  const loaded = loadSealer(electron)
  assert.deepEqual(JSON.parse(JSON.stringify(loaded.seal(app))), fingerprintMacBundle(app))
  assert.deepEqual(loaded.counters(), { originalFsLoads: electron ? 1 : 0, virtualArchiveReads: 0 })
})
