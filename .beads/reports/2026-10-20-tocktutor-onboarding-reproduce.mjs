import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createRequire, stripTypeScriptTypes } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { installDesktopOnboarding } from '../../src/desktop-onboarding.ts'

process.chdir(resolve(import.meta.dirname, '../..'))
const require = createRequire(resolve('package.json'))
const { JSDOM } = createRequire(resolve('plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json'))('jsdom')
const sourcePath = 'src/desktop-onboarding.ts', baseRevision = '0d1dfa96'
const beforeSource = execFileSync('git', ['show', `${baseRevision}:${sourcePath}`], { encoding: 'utf8' })
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const owned = await mkdtemp(join(tmpdir(), 'tocktutor-onboarding-reproduction-'))
const tick = () => new Promise(resolveTick => setTimeout(resolveTick, 0))

async function exercise(install) {
  const dom = new JSDOM('<!doctype html><body></body>'), documentBefore = globalThis.document
  globalThis.document = dom.window.document
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  dom.window.HTMLDialogElement.prototype.close = function () { this.open = false }
  let release, dispose
  const selection = new Promise(resolveSelection => { release = resolveSelection })
  const opened = [], completed = []
  try {
    dispose = install({ bridge: { onboarding: { status: async () => false, complete: async () => { completed.push(true) } }, chooseWorkspace: async () => await selection },
      credentials: { describe: async () => ({ ok: true, value: { OPENROUTER_API_KEY: { configured: true, writable: false } } }), set: async () => { throw Error('No credential write permitted') } },
      openPaths: async paths => { opened.push(...paths) } })
    await tick()
    const choose = [...dom.window.document.querySelectorAll('button')].find(button => button.getAttribute('aria-label') === 'Choose Folder')
    assert.ok(choose)
    choose.click(); dispose()
    release(['/tmp/control-only-late-workspace']); await tick()
    return { opened, completed, dialogRemoved: dom.window.document.querySelector('dialog') === null }
  } finally { release([]); await tick(); dispose?.(); dom.window.close(); globalThis.document = documentBefore }
}

let report
try {
  const source = stripTypeScriptTypes(beforeSource, { mode: 'strip' }).replace("from 'lucide'", `from ${JSON.stringify(pathToFileURL(require.resolve('lucide')).href)}`)
  const oldPath = join(owned, 'before.mjs')
  await writeFile(oldPath, source, { flag: 'wx', mode: 0o600 })
  const before = await exercise((await import(pathToFileURL(oldPath).href)).installDesktopOnboarding)
  const after = await exercise(installDesktopOnboarding)
  assert.deepEqual(before.opened, ['/tmp/control-only-late-workspace']); assert.deepEqual(after.opened, [])
  assert.equal(before.dialogRemoved && after.dialogRemoved, true)
  report = { createdAt: new Date().toISOString(), reviewer: '/root', rootPid: process.pid, baseRevision, sourcePath,
    beforeSha256: sha(beforeSource), currentSha256: sha(await readFile(sourcePath)), before, after,
    method: 'Public setup API with real JSDOM buttons and a deferred controlled chooser; dispose the contribution before returning the selected folder.',
    limitations: ['No native picker, filesystem workspace, credential write or Electron use. Real-browser proof is separate.'] }
} finally { await rm(owned, { recursive: true, force: true }) }
report.cleanup = { privateModuleRootRemoved: true, bothSetupsDisposed: true, bothDomWindowsClosed: true, originalGlobalDocumentRestored: true }
await writeFile('.beads/reports/2026-10-20-tocktutor-onboarding-parent-reproduction.json', JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ rootPid: process.pid, before: report.before.opened, after: report.after.opened, cleanup: report.cleanup }))
