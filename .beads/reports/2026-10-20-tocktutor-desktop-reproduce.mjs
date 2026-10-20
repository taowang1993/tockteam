import fs from 'node:fs/promises'
import cp from 'node:child_process'
import crypto from 'node:crypto'
import assert from 'node:assert/strict'
import { stripTypeScriptTypes } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DesktopPopOutOwner } from '../../src/desktop-popout-owner.ts'
import { DesktopPopOutProvider } from '../../src/desktop-popout-provider.ts'
import { DesktopPickerOwner } from '../../src/desktop-picker-owner.ts'
import * as limits from '../../src/host-contract.ts'

process.chdir(resolve(import.meta.dirname, '../..'))
const owned = await fs.realpath(await fs.mkdtemp(join(tmpdir(), 'tocktutor-desktop-reproduction-')))
const beforeSources = {}, baseRevision = '3eaf0596'
const identity = { operationId: 'open', requestId: 'request', sessionId: 'session', windowId: 'main', vaultId: 'vault', vaultGeneration: 1 }

async function oldModule(name) {
  const path = `src/${name}.ts`
  const source = cp.execFileSync('git', ['show', `${baseRevision}:${path}`], { encoding: 'utf8' })
  beforeSources[path] = crypto.createHash('sha256').update(source).digest('hex')
  const js = stripTypeScriptTypes(source, { mode: 'strip' }).replace(/(from\s+['"])(\.\/[^'"]+)(['"])/gu,
    (_match, prefix, spec, suffix) => prefix + pathToFileURL(resolve('src', spec)).href + suffix)
  const file = join(owned, `${name}.mjs`)
  await fs.writeFile(file, js, { flag: 'wx', mode: 0o600 })
  return await import(pathToFileURL(file).href)
}

async function popout(Provider) {
  const windows = new Set(), closed = []
  let current = true, announce, release
  const started = new Promise(resolve => { announce = resolve })
  const blocked = new Promise(resolve => { release = resolve })
  const owner = new DesktopPopOutOwner({ isAvailable: () => true, isCurrent: () => current, native: {
    close: id => { closed.push(id); windows.delete(id) }, focus: id => windows.has(id), isOpen: id => windows.has(id),
    open: async path => { windows.add(path); return path },
  } })
  const fetcher = async (_url, init) => {
    const { method, request } = JSON.parse(init.body)
    const value = method === 'open' ? await owner.open(request, new AbortController().signal)
      : method === 'rollbackOpen' ? owner.rollbackOpen(request)
        : method === 'disposeProvider' ? owner.disposeProvider() : await owner.close(request, new AbortController().signal)
    if (method === 'open' && request.relativePath === 'C.md') { announce(); await blocked }
    return new Response(JSON.stringify(value), { status: 200 })
  }
  const provider = new Provider({ endpoint: 'http://127.0.0.1:43127/tockteam/desktop-popout', token: 'a'.repeat(64) }, fetcher,
    () => current ? { active: true, id: 'vault', generation: 1 } : undefined)
  try {
    for (const path of ['A.md', 'B.md']) assert.equal((await provider.open({ identity: { ...identity, operationId: path, requestId: path }, relativePath: path }, new AbortController().signal)).status, 'opened')
    const controller = new AbortController()
    const pending = provider.open({ identity: { ...identity, operationId: 'C', requestId: 'C' }, relativePath: 'C.md' }, controller.signal)
    await started
    const before = [...windows]
    current = false; controller.abort(); release()
    const result = await pending
    return { before, after: [...windows].sort(), closed: [...closed], status: result.status }
  } finally { release(); await provider.dispose(); owner.dispose() }
}

async function picker(Picker, label) {
  const root = join(owned, label), vault = join(root, 'vault'), source = join(root, 'source')
  await fs.mkdir(root); await fs.mkdir(vault); await fs.mkdir(source); await fs.mkdir(join(source, 'nested'))
  await fs.writeFile(join(source, 'a.md'), 'abc'); await fs.writeFile(join(source, 'nested', 'empty.md'), '')
  const pickerIdentity = { ...identity, vaultId: `vault:${'a'.repeat(64)}` }
  const owner = new Picker({ recoveryRoot: join(root, 'recovery'), isAvailable: () => true,
    showOpenDialog: async () => ({ canceled: false, filePath: source }), showSaveDialog: async () => ({ canceled: true }) })
  try {
    const adopted = await owner.adoptVaultSelection({ canonicalPath: vault, operationId: 'adopt', vaultGeneration: 1, vaultId: pickerIdentity.vaultId }, new AbortController().signal)
    assert.equal(adopted.status, 'bound')
    const selected = await owner.pick({ identity: pickerIdentity, kind: 'source', purpose: 'markdown-folder' }, new AbortController().signal)
    assert.equal(selected.status, 'selected')
    const begun = await owner.beginSource({ authorization: selected.authorization, identity: pickerIdentity, purpose: 'markdown-folder', limits: {
      maxDepth: limits.MAX_DESKTOP_SOURCE_DEPTH, maxEntries: limits.MAX_DESKTOP_SOURCE_ENTRIES,
      maxEntryBytes: limits.MAX_DESKTOP_SOURCE_ENTRY_BYTES, maxRelativePathBytes: limits.MAX_DESKTOP_SOURCE_RELATIVE_PATH_BYTES, maxTotalBytes: 3,
    } }, new AbortController().signal)
    const page = await owner.listSource({ limit: 20, session: begun.session }, new AbortController().signal)
    return { entries: page.entries.map(entry => entry.relativePath ?? entry.kind), scannedBytes: page.scannedBytes,
      scannedEntries: page.scannedEntries, complete: page.complete, truncated: page.truncated, truncationReason: page.truncationReason }
  } finally { await owner.dispose() }
}

try {
  const OldPop = (await oldModule('desktop-popout-provider')).DesktopPopOutProvider
  const OldPicker = (await oldModule('desktop-picker-owner')).DesktopPickerOwner
  const popBefore = await popout(OldPop), popAfter = await popout(DesktopPopOutProvider)
  const scanBefore = await picker(OldPicker, 'before'), scanAfter = await picker(DesktopPickerOwner, 'after')
  assert.deepEqual(popBefore.after, []); assert.deepEqual(popAfter.after, ['A.md', 'B.md'])
  assert.deepEqual(scanBefore.entries, ['a.md']); assert.deepEqual(scanAfter.entries, ['a.md', 'nested', 'nested/empty.md'])
  const report = { createdAt: new Date().toISOString(), reviewer: '/root', baseRevision, beforeSources,
    method: 'Execute pinned pre-fix classes after Node type stripping with current absolute imports; compare current public operations with disposable canonical files and native window adapters.',
    popout: { before: popBefore, after: popAfter }, sourceScan: { before: scanBefore, after: scanAfter },
    cleanup: { ownedTemporaryRootRemovedInFinally: true, noBrowserElectronOrServerStarted: true },
    limitations: ['Transport dispatch controlled in memory; the separate 26-test gate exercises authenticated HTTP.', 'No native Electron or installed-artifact evidence.'],
    setupFailure: 'First disposable probe used a noncanonical vault id for adoption and returned stale; corrected to the real opaque vault-id shape before the recorded comparison.',
  }
  await fs.writeFile('.beads/reports/2026-10-20-tocktutor-desktop-parent-reproduction.json', JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
  console.log(JSON.stringify({ popoutBefore: popBefore.after, popoutAfter: popAfter.after, scanBefore: scanBefore.entries, scanAfter: scanAfter.entries }))
} finally { await fs.rm(owned, { recursive: true, force: true }) }
