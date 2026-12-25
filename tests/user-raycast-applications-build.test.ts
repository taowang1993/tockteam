import assert from 'node:assert/strict'
import { type ChildProcess, execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { hasOwnedChildRetired, spawnOwnedChild as spawn, stopOwnedChild } from '../src/user-raycast-process.ts'
// @ts-expect-error This first-party build script is JavaScript-only and has no declaration file.
import { buildUserRaycastApplications, userRaycastMacToolchain } from '../scripts/user-raycast-applications-build.mjs'

type ProbeOptions = { args?: string[]; env?: NodeJS.ProcessEnv; timeoutMs?: number; outputLimit?: number }

async function runHelper(binary: string, request: string, onProcess: (pid: number, child: ChildProcess) => void, options: ProbeOptions = {}): Promise<{ code: number | null; stderr: string; stdout: string }> {
  const child = spawn(binary, options.args ?? [], { detached: true, shell: false, stdio: ['pipe', 'pipe', 'pipe'], env: options.env ?? process.env })
  let stdout = '', stderr = '', total = 0, timer: NodeJS.Timeout | undefined, rejectAbort: ((error: Error) => void) | undefined, aborted = false
  const abortPromise = new Promise<never>((_, reject) => { rejectAbort = reject })
  abortPromise.catch(() => {})
  const abort = (message: string) => { if (!aborted) { aborted = true; rejectAbort?.(Error(message)) } }
  const outputLimit = options.outputLimit ?? 64 * 1024
  const collect = (target: 'stdout' | 'stderr') => (chunk: Buffer) => {
    total += chunk.byteLength
    if (total > outputLimit) { abort('probe output exceeded its bound'); return }
    if (target === 'stdout') stdout += chunk.toString('utf8')
    else stderr += chunk.toString('utf8')
  }
  child.stdout.on('data', collect('stdout'))
  child.stderr.on('data', collect('stderr'))
  const completed = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal }))
  })
  completed.catch(() => {})
  try {
    assert.ok(child.pid)
    onProcess(child.pid!, child)
    // The standalone permission probes can exit before reading. Send only EOF for an empty request.
    if (request) child.stdin.end(request)
    else child.stdin.end()
    timer = setTimeout(() => abort('probe timed out'), options.timeoutMs ?? 5_500)
    const result = await Promise.race([completed, abortPromise])
    return { code: result.code, stderr, stdout }
  } finally {
    clearTimeout(timer)
    await stopOwnedChild(child, 100, true)
    assert.equal(hasOwnedChildRetired(child, { group: true }), true)
  }
}

test('the universal applications helper build owns compiler cleanup and rejects malformed selection input', { skip: process.platform !== 'darwin', timeout: 90_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-applications-build.noindex-'))
  const compilerChildren: ChildProcess[] = [], helperChildren: ChildProcess[] = []
  let allProcessesRetired = false
  try {
    let observerError: unknown
    try {
      await buildUserRaycastApplications(root, { onProcess(_pid: number, child: ChildProcess) { compilerChildren.push(child); throw Error('fixture observer failure') } })
    } catch (error) { observerError = error }
    assert.match(String(observerError), /fixture observer failure/)
    assert.equal(compilerChildren.length, 1)
    assert.deepEqual(readdirSync(root), [])
    const observerChild = compilerChildren[0]
    assert.ok(observerChild)
    assert.equal(observerChild.exitCode, 0, 'observer failure must let the compiler driver reap its own workers')
    assert.equal(hasOwnedChildRetired(observerChild, { group: true }), true)

    await buildUserRaycastApplications(root, { onProcess(_pid: number, child: ChildProcess) { compilerChildren.push(child) } })
    assert.equal(compilerChildren.length, 2)
    const manifest = readdirSync(root)
    assert.deepEqual(manifest, ['applications-helper'])
    const binary = readFileSync(join(root, manifest[0]!))
    assert.equal(binary.readUInt32BE(0), 0xcafebabe)
    assert.equal(binary.readUInt32BE(4), 2)
    assert.deepEqual([binary.readUInt32BE(8), binary.readUInt32BE(28)].sort(), [0x1000007, 0x100000c])
    for (const child of compilerChildren.slice(1)) {
      assert.ok(child.pid)
      assert.equal(hasOwnedChildRetired(child, { group: true }), true)
    }

    for (const request of ['not-json', JSON.stringify({ kind: 'selected-text', target: { pid: 0 } }), JSON.stringify({ kind: 'selected-finder-items', target: { pid: 0 } }),
      JSON.stringify({ kind: 'file-icon', path: 'relative.app' }), JSON.stringify({ kind: 'file-icon', path: '/fixture/../Other.app' }),
      JSON.stringify({ kind: 'file-icon', path: '/must-not-read/Fixture.app', extra: true })]) {
      const result = await runHelper(join(root, 'applications-helper'), request, (_pid, child) => helperChildren.push(child))
      assert.equal(result.code, 2)
      assert.match(result.stderr, /Application lookup failed/)
      assert.match(result.stdout, /^$/)
    }
    // A standalone helper has no Desktop owner. It must exit before consulting macOS.
    for (const flag of ['--request-finder-access', '--check-selection-access']) {
      const standalone = await runHelper(join(root, 'applications-helper'), '', (_pid, child) => helperChildren.push(child), { args: [flag] })
      assert.equal(standalone.code, 2)
      assert.equal(standalone.stdout, '')
    }
    assert.equal(helperChildren.length, 8)
    for (const child of helperChildren) {
      assert.ok(child.pid)
      assert.equal(hasOwnedChildRetired(child, { group: true }), true)
    }
    allProcessesRetired = [...compilerChildren, ...helperChildren].every(child => Boolean(child.pid) && hasOwnedChildRetired(child, { group: true }))
    assert.equal(allProcessesRetired, true)
    execFileSync('/usr/bin/codesign', ['--verify', '--strict', '--all-architectures', join(root, 'applications-helper')])
  } finally {
    const knownChildren = [...compilerChildren, ...helperChildren]
    const safeToRemove = allProcessesRetired && compilerChildren.length === 2 && helperChildren.length === 8 && knownChildren.every(child => Boolean(child?.pid) && hasOwnedChildRetired(child, { group: true }))
    if (safeToRemove) {
      rmSync(root, { recursive: true, force: true })
      const compilerPids = compilerChildren.map(child => child.pid).join(',')
      const helperPids = helperChildren.map(child => child.pid).join(',')
      t.diagnostic(`private output root=${root} removed; compiler PIDs=${compilerPids} and helper PIDs=${helperPids} are publicly retired`)
    }
    else t.diagnostic(`preserved private output root=${root}; process handles were incomplete or not publicly retired`)
  }
})

test('only the owning desktop app can check selection access, with no target or selection input', { skip: process.platform !== 'darwin', timeout: 90_000 }, async () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-selection-permission.noindex-'))
  const children: ChildProcess[] = []
  const observe = (_pid: number, child: ChildProcess) => { children.push(child) }
  try {
    // Run the real CLI parser and wire encoder. Stand in for the signed parent and the macOS trust decision.
    const source = readFileSync(new URL('../src/user-raycast-applications.m', import.meta.url), 'utf8')
    const entry = source.indexOf('int main(')
    assert.ok(entry > 0)
    const fixture = join(root, 'access.m'), binary = join(root, 'check-access')
    writeFileSync(fixture, [
      source.slice(0, entry),
      '#define desktopHelperOwner(parent) ((parent) == getppid())',
      '#define AXIsProcessTrusted() (getenv("FIXTURE_TRUSTED") != NULL)',
      '#define requestFinderAccess(parent) (abort(), @"unexpected")',
      '#define selectionSession() (abort(), 1)',
      '#define lookup(request) (abort(), nil)',
      source.slice(entry),
    ].join('\n'))
    const [clang, sdk] = userRaycastMacToolchain()
    const compiled = await runHelper(clang, '', observe, {
      args: ['-isysroot', sdk, '-I', join(process.cwd(), 'src'), '-fobjc-arc', '-O2', '-framework', 'Foundation',
        '-framework', 'AppKit', '-framework', 'ApplicationServices', '-framework', 'CoreServices', fixture, '-o', binary],
      env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: join(root, 'modules') },
      timeoutMs: 60_000,
    })
    assert.equal(compiled.code, 0, compiled.stderr)
    const args = ['--check-selection-access']
    for (const trusted of [true, false]) {
      const result = await runHelper(binary, '', observe, { args, env: trusted ? { FIXTURE_TRUSTED: '1' } : {} })
      assert.deepEqual(result, { code: 0, stdout: String(trusted) + '\n', stderr: '' })
    }
    for (const [input, extra] of [['{}', []], ['', ['unexpected']]] as const) {
      const result = await runHelper(binary, input, observe, { args: [...args, ...extra] })
      assert.equal(result.code, 2)
      assert.equal(result.stdout, '')
    }
  } finally {
    for (const child of children) assert.equal(hasOwnedChildRetired(child, { group: true }), true)
    rmSync(root, { recursive: true, force: true })
  }
})

test('oversized native selected text leaves the same helper ready for a smaller read', { skip: process.platform !== 'darwin', timeout: 90_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-selected-text-wire.noindex-'))
  const children: ChildProcess[] = []
  const observe = (_pid: number, child: ChildProcess): void => { children.push(child) }
  try {
    const source = readFileSync(new URL('../src/user-raycast-applications.m', import.meta.url), 'utf8')
    // Use the native serialization and stream writer with fixed data in place of AX and process reads.
    const extract = (start: string, end: string): string => {
      const from = source.indexOf(start), to = source.indexOf(end, from)
      assert.ok(from >= 0 && to > from)
      return source.slice(from, to)
    }
    const fixture = join(root, 'selection-wire.m')
    const native = [
      '#import <Foundation/Foundation.h>',
      '#import <ApplicationServices/ApplicationServices.h>',
      extract('static const NSUInteger ByteLimit', 'static BOOL text('),
      'static NSString *selection;',
      'static Boolean fixtureTrusted(void) { return true; }',
      'static BOOL TockTeamCurrentSelectionTarget(NSDictionary *target) { return [target[@"pid"] intValue] == 7; }',
      'static AXError fixtureGetPID(AXUIElementRef element, pid_t *pid) { if (!element) return kAXErrorIllegalArgument; *pid = 7; return kAXErrorSuccess; }',
      'static AXError fixtureRead(AXUIElementRef element, CFStringRef attribute, CFTypeRef *value) {',
      '  if (!element || !CFEqual(attribute, kAXSelectedTextAttribute)) return kAXErrorIllegalArgument;',
      '  *value = CFBridgingRetain(selection); return kAXErrorSuccess;',
      '}',
      '#define AXIsProcessTrusted fixtureTrusted',
      '#define AXUIElementGetPid fixtureGetPID',
      '#define AXUIElementCopyAttributeValue fixtureRead',
      extract('static id selectedTextInField(', 'static id selectedText('),
      extract('static void writeBoundedResult(', 'static NSDictionary *selectionFrame('),
      'int main(void) { @autoreleasepool {',
      '  uint64_t sequence = 1;',
      '  for (NSString *text in @[@"Before", [@"" stringByPaddingToLength:32768 withString:@"\\n" startingAtIndex:0],',
      '    [@"" stringByPaddingToLength:65535 withString:@"x" startingAtIndex:0],',
      '    [@"" stringByPaddingToLength:32767 withString:@"\\n" startingAtIndex:0], @"Smaller selection 李"]) {',
      '    selection = text;',
      '    AXUIElementRef field = (__bridge AXUIElementRef)text;',
      '    writeSelectionResult(sequence++, selectedTextInField(@{@"pid":@7}, field));',
      '  }',
      '  return 0;',
      '} }',
    ].join('\n')
    writeFileSync(fixture, native)
    const [clang, sdk] = userRaycastMacToolchain()
    const binary = join(root, 'selection-wire')
    const compiled = await runHelper(clang, '', observe, {
      args: ['-isysroot', sdk, '-fobjc-arc', '-O2', '-framework', 'Foundation', '-framework', 'ApplicationServices', fixture, '-o', binary],
      env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: join(root, 'modules') },
      timeoutMs: 60_000,
    })
    assert.equal(compiled.code, 0, compiled.stderr)
    const result = await runHelper(binary, '', observe, { outputLimit: 128 * 1024 })
    assert.equal(result.code, 0, 'the same native helper must return the rejection and later selected-text replies')
    assert.equal(result.stderr, '')
    const expected = [
      { sequence: 1, value: 'Before' },
      { sequence: 2, value: { unavailable: 'unavailable' } },
      { sequence: 3, value: { unavailable: 'unavailable' } },
      { sequence: 4, value: '\n'.repeat(32767) },
      { sequence: 5, value: 'Smaller selection 李' },
    ]
    assert.deepEqual(result.stdout.trimEnd().split('\n').map(line => JSON.parse(line)), expected)
    t.diagnostic('Both oversized selections were refused, and the same native process returned the exact-boundary and smaller selections')
  } finally {
    for (const child of children) assert.equal(hasOwnedChildRetired(child, { group: true }), true)
    rmSync(root, { recursive: true, force: true })
  }
})
