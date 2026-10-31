import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
const repo = resolve(process.argv[2] || '/Users/taowang/projects/tockteam')
const root = join(repo, '.beads/reports/2026-10-31-raycast-ipc-callback-revocation')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
function read(base, relative) {
  assert.ok(relative && !relative.startsWith('/') && !relative.includes('\\') && relative.split('/').every(part => part && part !== '.' && part !== '..'))
  let current = base
  for (const part of relative.split('/')) { current = join(current, part); assert.equal(lstatSync(current).isSymbolicLink(), false) }
  const stat = lstatSync(current); assert.equal(stat.isFile(), true); assert(stat.size <= 33554432)
  return readFileSync(current)
}
const checks = JSON.parse(read(root, 'checks.json'))
assert.equal(checks.schemaVersion, 1); assert.equal(checks.sourceHead, 'dc1133acd778262b7b20acbce3fe7632a114991e')
const artifactPaths = new Set()
for (const row of checks.artifacts) { assert.equal(artifactPaths.has(row.path), false); artifactPaths.add(row.path); const bytes = read(root, row.path); assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256) }
assert.deepEqual(readdirSync(root).sort(), [...artifactPaths, 'checks.json'].sort())
for (const row of checks.sources) { assert.ok(!row.path.startsWith('.stage/') && !row.path.startsWith('node_modules/')); const bytes = read(repo, row.path); assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256) }
assert.equal(checks.sources.length, 71)
assert.deepEqual(checks.requirementEnvelope, { groups: 37, clauses: 131, exclusions: 3, approvedLauncherControls: true, fullGoalComplete: false })
for (const key of ['fullAcceptance','semanticAcceptance','executionReadiness','productBuild','nativeAcceptance','visualAcceptance','dependenciesSealed','fullGoalComplete']) assert.equal(checks.state[key], false)
assert.equal(checks.state.approvedLauncherControls, true)
assert.deepEqual(read(repo, '.beads/reports/2026-10-31-raycast-ipc-callback-revocation.md'), read(root, 'report.md'))
const before=JSON.parse(read(root,'before.json')), after=JSON.parse(read(root,'after.json'))
assert.equal(before.rows.length,75); assert.equal(after.rows.length,75); assert.deepEqual(after,before)
assert.deepEqual(after.selectors,before.selectors); assert.deepEqual(after.external,before.external); assert.equal(before.external.length,4)
for (const row of checks.sources) assert.equal(before.rows.find(item=>item.path===row.path)?.sha256,row.sha256)
const oldSource=read(root,'red-source.ts').toString('utf8'), currentSource=read(repo,'src/launcher-window-ipc.ts').toString('utf8')
const tick=String.fromCharCode(96), channelExpr='$'+'{channel}'
const oldBlock = [
  '  const handlers = ownedHandlers.get(ipcMain) ?? new Map<string, LauncherIpcHandler>()',
  '  if (handlers.has(channel)) throw new Error(' + tick + 'Launcher IPC channel is already registered: ' + channelExpr + tick + ')',
  '  ipcMain.handle(channel, handler)',
  '  handlers.set(channel, handler)',
  '  ownedHandlers.set(ipcMain, handlers)',
  '  let disposed = false',
  '  return () => {',
  '    if (disposed) return',
  '    disposed = true',
  '    if (handlers.get(channel) !== handler) return',
  '    handlers.delete(channel)',
  '    ipcMain.removeHandler(channel)',
  '  }',
  '}',
].join('\n')
const newBlock = [
  '  const handlers = ownedHandlers.get(ipcMain) ?? new Map<string, LauncherIpcHandler>()',
  '  if (handlers.has(channel)) throw new Error(' + tick + 'Launcher IPC channel is already registered: ' + channelExpr + tick + ')',
  '  let disposed = false',
  '  const invoke: LauncherIpcHandler = (...args) => {',
  "    if (disposed) throw new Error('Launcher IPC handler is closed and unavailable')",
  '    return handler(...args)',
  '  }',
  '  const ownedHandler: LauncherIpcHandler = types.isAsyncFunction(handler) ? async (...args) => invoke(...args) : invoke',
  '  try { ipcMain.handle(channel, ownedHandler) }',
  '  catch (error) { disposed = true; throw error }',
  '  handlers.set(channel, ownedHandler)',
  '  ownedHandlers.set(ipcMain, handlers)',
  '  return () => {',
  '    if (disposed) return',
  '    disposed = true',
  '    if (handlers.get(channel) !== ownedHandler) return',
  '    handlers.delete(channel)',
  '    ipcMain.removeHandler(channel)',
  '  }',
  '}',
].join('\n')
let expectedSource=oldSource.replace("import type { IpcMain } from 'electron'\n","import type { IpcMain } from 'electron'\nimport { types } from 'node:util'\n")
assert.equal(expectedSource.split(oldBlock).length-1,1); expectedSource=expectedSource.replace(oldBlock,newBlock); assert.equal(expectedSource,currentSource)
const oldTest=read(root,'red-test.ts').toString('utf8'), currentTest=read(repo,'tests/launcher-ipc-cleanup.test.ts').toString('utf8')
const marker="test('a batch attempts every owned removal while preserving each failure and leaving another batch alone'"
const oi=oldTest.indexOf(marker), ni=currentTest.indexOf(marker); assert(oi>=0&&ni>=0)
const oldSuffix=oldTest.slice(oi), currentSuffix=currentTest.slice(ni); assert.equal((oldSuffix.match(/\btest\(/gu)||[]).length,2); assert.equal(oldSuffix,currentSuffix)
const red=read(root,'red.tap').toString('utf8'), green=read(root,'green.tap').toString('utf8'), final=read(root,'final.tap').toString('utf8')
for(const line of ['# tests 1','# pass 0','# fail 1']) assert.ok(red.split('\n').includes(line)); assert.ok(red.includes('Missing expected exception'))
for(const line of ['# tests 1','# pass 1','# fail 0']) assert.ok(green.split('\n').includes(line))
for(const line of ['# tests 32','# pass 32','# fail 0','# skipped 0','# cancelled 0']) assert.ok(final.split('\n').includes(line))
const execution=JSON.parse(read(root,'execution.json')); assert.equal(execution.sourceHead,checks.sourceHead)
assert.equal(execution.red.toolReturn.exit_code,1); assert.equal(execution.green.toolReturn.exit_code,0); assert.match(execution.green.phase,/Initial synchronous fence/)
assert.equal(execution.final.result.value.exit_code,0); assert.equal(execution.typecheck.terminal.exit_code,0); assert.equal(execution.whitespace.result.value.exit_code,0)
assert.equal(read(root,'typecheck.log').length,0); assert.equal(execution.finalTests,32); assert.equal(execution.finalPass,32); assert.equal(execution.failed,0); assert.equal(execution.skipped,0); assert.equal(execution.cancelled,0)
assert.equal(execution.frozenRows,75); assert.equal(execution.dependenciesSealed,false); assert.equal(execution.productBuild,false); assert.equal(execution.nativeAcceptance,false); assert.equal(execution.visualAcceptance,false); assert.equal(execution.fullGoalComplete,false)
console.log(JSON.stringify({passed:true,artifacts:artifactPaths.size,sourcePins:checks.sources.length,frozenRows:75,externalImports:4,redFailures:1,greenPasses:1,finalPasses:32,fullAcceptance:false,readsSavedAndPinnedSourceFilesOnly:true}))
