import assert from 'node:assert/strict'
import type { Dir } from 'node:fs'
import fsPromises, { lstat, mkdtemp, mkdir, opendir, rm, stat, symlink, writeFile } from 'node:fs/promises'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join, win32 } from 'node:path'
import { test } from 'node:test'
import {
  createLauncherFileSearchScanners,
  LAUNCHER_FILE_SEARCH_LIMITS,
  macFileSearchInvocation,
  scanSimpleFileSearchFolder,
  windowsFileSearchInvocation,
} from '../src/launcher-file-search-scanners.ts'

const signal = () => new AbortController().signal

test('Windows drive and UNC homes search and revalidate dot-prefixed children inside their scope', async t => {
  for (const homePath of ['C:\\Users\\max', '\\\\server\\homes\\max']) {
    const root = win32.join(homePath, '..notes')
    const target = win32.join(root, '..draft.md')
    const outside = win32.join(homePath, '..', 'escape.md')
    const stats = new Map([homePath, root, target].map((name, index) => [name, {
      dev: 1n, ino: BigInt(index + 1),
      isSymbolicLink: () => false,
      isDirectory: () => name !== target,
      isFile: () => name === target,
    }]))
    const statFixture = t.mock.method(fsPromises, 'lstat', async (name: Parameters<typeof fsPromises.lstat>[0]) => {
      const result = stats.get(String(name))
      assert.ok(result, `Unexpected fixture path: ${String(name)}`)
      return result as any
    })
    const realpathFixture = t.mock.method(fsPromises, 'realpath', async (name: Parameters<typeof fsPromises.realpath>[0]) => {
      assert.ok(stats.has(String(name)), `Unexpected fixture path: ${String(name)}`)
      return String(name)
    })
    syncBuiltinESMExports()
    try {
      let read = false, closes = 0
      const indexed = await scanSimpleFileSearchFolder({
        folder: { id: 'notes', path: root, recursive: false, searchFor: 'files' },
        homePath, maxResults: 20, maxVisitedEntries: 100, signal: signal(),
        openDirectory: async () => ({
          read: async () => {
            if (read) return null
            read = true
            return { name: '..draft.md', isSymbolicLink: () => false, isFile: () => true, isDirectory: () => false }
          },
          close: async () => { closes += 1 },
        }) as unknown as Dir,
      })
      const expected = [{ path: target, type: 'file', identity: { dev: '1', ino: '3' } }]
      assert.deepEqual(indexed, expected)
      assert.equal(closes, 1)
      const scanners = createLauncherFileSearchScanners({
        runFile: async () => ({ stdout: `${outside}\n${target}` }),
        validateEverythingCliPath: async () => ({ dev: '4', ino: '5' }),
      })
      assert.deepEqual(await scanners.queryFileSearch({
        everythingCliFilePath: 'C:\\Program Files\\Everything\\es.exe', homePath,
        platform: 'Windows', maxResults: 20, searchTerm: 'draft', signal: signal(),
      }), expected)
      assert.equal(await scanners.validatePath({ homePath, path: target, root, platform: 'Windows', identity: { dev: '1', ino: '3' }, expectedKind: 'file', signal: signal() }), true)
      assert.equal(await scanners.validatePath({ homePath, path: outside, root, platform: 'Windows', identity: { dev: '1', ino: '3' }, expectedKind: 'file', signal: signal() }), false)
    } finally {
      statFixture.mock.restore(); realpathFixture.mock.restore(); syncBuiltinESMExports()
    }
  }
})

test('file-search adapters preserve hostile terms as direct argv data', () => {
  const term = 'report" & | > < ^ ; ` spaces'
  assert.deepEqual(macFileSearchInvocation(term), { executable: '/usr/bin/mdfind', args: ['-name', term] })
  assert.deepEqual(windowsFileSearchInvocation('C:\\Program Files\\Everything\\es.exe', 'C:\\Users\\max', term, 20), {
    executable: 'C:\\Program Files\\Everything\\es.exe',
    args: ['-max-results', '20', 'path:"C:\\Users\\max\\" "report & | > < ^ ; ` spaces"'],
  })
})

test('file-search query uses fixed bounded process options and filters stale/outside/symlink rows', { skip: process.platform === 'win32' }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'tockteam-file-search-'))
  const outside = await mkdtemp(join(tmpdir(), 'tockteam-file-search-outside-'))
  try {
    const valid = join(home, 'report.txt')
    await writeFile(valid, 'report', 'utf8')
    await writeFile(join(outside, 'outside.txt'), 'outside', 'utf8')
    await symlink(join(outside, 'outside.txt'), join(home, 'linked.txt'))
    let options: Record<string, unknown> | undefined
    const scanners = createLauncherFileSearchScanners({
      runFile: async (_executable, _args, received) => { options = received; return { stdout: [valid, join(outside, 'outside.txt'), join(home, 'linked.txt'), join(home, 'missing.txt')].join('\n') } },
      validateEverythingCliPath: async () => ({ dev: '1', ino: '1' }),
    })
    const metadata = await stat(valid, { bigint: true })
    assert.deepEqual(await scanners.queryFileSearch({
      everythingCliFilePath: '', homePath: home, maxResults: 20, platform: 'macOS', searchTerm: 'report', signal: signal(),
    }), [{ path: valid, type: 'file', identity: { dev: String(metadata.dev), ino: String(metadata.ino) } }])
    assert.equal(options?.maxBuffer, 2 * 1024 * 1024)
    assert.equal(options?.timeout, 8_000)
    assert.equal(options?.shell, false)
  } finally {
    await rm(home, { force: true, recursive: true }); await rm(outside, { force: true, recursive: true })
  }
})

test('file-search output is rejected before unbounded row parsing', async () => {
  const scanners = createLauncherFileSearchScanners({
    runFile: async () => ({ stdout: 'x'.repeat(2 * 1024 * 1024 + 1) }),
  })
  await assert.rejects(scanners.queryFileSearch({
    everythingCliFilePath: '', homePath: '/home/max', maxResults: 20, platform: 'macOS', searchTerm: 'report', signal: signal(),
  }), /output exceeds/u)
})

test('Simple File Search traverses deterministically without following hidden or symlink entries', async () => {
  const home = await mkdtemp(join(tmpdir(), 'tockteam-simple-search-'))
  const outside = await mkdtemp(join(tmpdir(), 'tockteam-simple-search-outside-'))
  try {
    await mkdir(join(home, 'root', 'nested'), { recursive: true })
    await writeFile(join(home, 'root', 'z.txt'), 'z', 'utf8')
    await writeFile(join(home, 'root', 'nested', 'a.txt'), 'a', 'utf8')
    await writeFile(join(home, 'root', '.hidden.txt'), 'hidden', 'utf8')
    await writeFile(join(outside, 'escape.txt'), 'escape', 'utf8')
    await symlink(outside, join(home, 'root', 'escape'))
    const entries = await scanSimpleFileSearchFolder({
      folder: { id: 'root', path: join(home, 'root'), recursive: true, excludeHiddenFiles: true, searchFor: 'filesAndFolders' },
      homePath: home, maxResults: 20, maxVisitedEntries: 100, signal: signal(),
    })
    assert.deepEqual(entries.map(({ path, type }) => ({ path, type })), [
      { path: join(home, 'root', 'nested'), type: 'folder' },
      { path: join(home, 'root', 'z.txt'), type: 'file' },
      { path: join(home, 'root', 'nested', 'a.txt'), type: 'file' },
    ])
    assert.ok(entries.every(entry => entry.identity.dev.length > 0 && entry.identity.ino.length > 0))
  } finally { await rm(home, { force: true, recursive: true }); await rm(outside, { force: true, recursive: true }) }
})

test('Simple File Search rejects home and symlink roots and honors cancellation', async () => {
  const home = await mkdtemp(join(tmpdir(), 'tockteam-simple-root-'))
  const outside = await mkdtemp(join(tmpdir(), 'tockteam-simple-outside-'))
  try {
    await mkdir(join(home, 'safe'))
    await symlink(outside, join(home, 'linked'))
    await assert.rejects(scanSimpleFileSearchFolder({ folder: { id: 'home', path: home, recursive: true, searchFor: 'files' }, homePath: home, maxResults: 2, maxVisitedEntries: 10, signal: signal() }), /home scope|root/i)
    await assert.rejects(scanSimpleFileSearchFolder({ folder: { id: 'linked', path: join(home, 'linked'), recursive: true, searchFor: 'files' }, homePath: home, maxResults: 2, maxVisitedEntries: 10, signal: signal() }), /home scope|root/i)
    const controller = new AbortController(); controller.abort(new Error('canceled'))
    await assert.rejects(scanSimpleFileSearchFolder({ folder: { id: 'safe', path: join(home, 'safe'), recursive: true, searchFor: 'files' }, homePath: home, maxResults: 2, maxVisitedEntries: 10, signal: controller.signal }), /canceled/u)
  } finally { await rm(home, { force: true, recursive: true }); await rm(outside, { force: true, recursive: true }) }
})

test('Simple File Search closes a directory that resolves after cancellation before registration', async () => {
  const home = await mkdtemp(join(tmpdir(), 'tockteam-simple-delayed-opendir-'))
  let openStarted: (() => void) | undefined
  let releaseOpen: ((directory: Dir) => void) | undefined
  let closeCalls = 0
  const openReady = new Promise<void>(resolve => { openStarted = resolve })
  const delayedOpen = new Promise<Dir>(resolve => { releaseOpen = resolve })
  const directory = {
    close: async () => { closeCalls += 1 },
    read: async () => null,
  } as unknown as Dir
  const controller = new AbortController()
  try {
    await mkdir(join(home, 'root'))
    const scanning = scanSimpleFileSearchFolder({
      folder: { id: 'root', path: join(home, 'root'), recursive: true, searchFor: 'files' },
      homePath: home, maxResults: 1, maxVisitedEntries: 10, openDirectory: async () => {
        openStarted?.(); return await delayedOpen
      }, signal: controller.signal,
    })
    await openReady
    controller.abort(new Error('canceled during opendir'))
    releaseOpen?.(directory)
    await assert.rejects(scanning, /canceled during opendir/u)
    assert.equal(closeCalls, 1)
  } finally { await rm(home, { force: true, recursive: true }) }
})

test('Windows File Search uses the allowlisted executable and fixed bounded argv', async () => {
  let invocation: { executable: string; args: readonly string[]; options: unknown } | undefined
  const scanners = createLauncherFileSearchScanners({
    validateEverythingCliPath: async () => ({ dev: '1', ino: '1' }),
    runFile: async (executable, args, options) => { invocation = { executable, args, options }; return { stdout: '' } },
  })
  await scanners.queryFileSearch({
    everythingCliFilePath: 'C:\\Program Files\\Everything\\es.exe', homePath: 'C:\\Users\\max', maxResults: 20,
    platform: 'Windows', searchTerm: 'report & | > < ^ " spaces', signal: signal(),
  })
  assert.equal(invocation?.executable, 'C:\\Program Files\\Everything\\es.exe')
  assert.deepEqual(invocation?.args, ['-max-results', '20', 'path:"C:\\Users\\max\\" "report & | > < ^  spaces"'])
  assert.deepEqual(invocation?.options, { maxBuffer: 2 * 1024 * 1024, shell: false, signal: invocation?.options && (invocation.options as { signal: AbortSignal }).signal, timeout: 8_000, windowsHide: true })
})

test('Windows File Search trims after removing quotes and accepts 512 user characters', async () => {
  let args: readonly string[] | undefined
  const scanners = createLauncherFileSearchScanners({
    validateEverythingCliPath: async () => ({ dev: '1', ino: '1' }),
    runFile: async (_executable, received) => { args = received; return { stdout: '' } },
  })
  const term = `  ${'x'.repeat(510)}"  `
  await scanners.queryFileSearch({
    everythingCliFilePath: 'C:\\Program Files\\Everything\\es.exe', homePath: 'C:\\Users\\max', maxResults: 20,
    platform: 'Windows', searchTerm: term, signal: signal(),
  })
  assert.equal(args?.[2], `path:"C:\\Users\\max\\" "${'x'.repeat(510)}"`)
  await scanners.queryFileSearch({
    everythingCliFilePath: 'C:\\Program Files\\Everything\\es.exe', homePath: 'C:\\Users\\max', maxResults: 20,
    platform: 'Windows', searchTerm: 'x'.repeat(512), signal: signal(),
  })
})

test('Everything executable identity is revalidated immediately before spawn', async () => {
  let validations = 0
  let spawned = 0
  const scanners = createLauncherFileSearchScanners({
    validateEverythingCliPath: async () => {
      validations += 1
      return validations === 1 ? { dev: '7', ino: '8' } : undefined
    },
    runFile: async () => { spawned += 1; return { stdout: '' } },
  })
  await assert.rejects(scanners.queryFileSearch({
    everythingCliFilePath: 'C:\\Program Files\\Everything\\es.exe', homePath: 'C:\\Users\\max', maxResults: 20,
    platform: 'Windows', searchTerm: 'report', signal: signal(),
  }), /changed before spawn|unavailable/u)
  assert.equal(validations, 2)
  assert.equal(spawned, 0)
})

test('Simple File Search applies result, visit, type, and recursive bounds during enumeration', async () => {
  const home = await mkdtemp(join(tmpdir(), 'tockteam-simple-bounds-'))
  try {
    await mkdir(join(home, 'root', 'folder-a'), { recursive: true })
    await mkdir(join(home, 'root', 'folder-b'), { recursive: true })
    await mkdir(join(home, 'folders-only', 'folder-a'), { recursive: true })
    await mkdir(join(home, 'folders-only', 'folder-b'), { recursive: true })
    await writeFile(join(home, 'root', 'a.txt'), 'a', 'utf8')
    await writeFile(join(home, 'root', 'b.txt'), 'b', 'utf8')
    await writeFile(join(home, 'root', 'folder-a', 'child.txt'), 'child', 'utf8')
    const entries = await scanSimpleFileSearchFolder({
      folder: { id: 'root', path: join(home, 'folders-only'), recursive: true, searchFor: 'folders' },
      homePath: home, maxResults: 1, maxVisitedEntries: 1, signal: signal(),
    })
    assert.equal(entries.length, 1)
    assert.equal(entries[0]?.type, 'folder')
    const files = await scanSimpleFileSearchFolder({
      folder: { id: 'root', path: join(home, 'root'), recursive: false, searchFor: 'files' },
      homePath: home, maxResults: 200, maxVisitedEntries: 10_000, signal: signal(),
    })
    assert.deepEqual(files.map(entry => entry.path), [join(home, 'root', 'a.txt'), join(home, 'root', 'b.txt')])
  } finally { await rm(home, { force: true, recursive: true }) }
})

test('Simple File Search stops on a deadline while traversing a bounded fixture', async () => {
  const home = await mkdtemp(join(tmpdir(), 'tockteam-file-timeout-'))
  try {
    await mkdir(join(home, 'root'))
    await Promise.all(Array.from({ length: 256 }, (_, index) => writeFile(join(home, 'root', `entry-${index}.txt`), 'entry', 'utf8')))
    await assert.rejects(scanSimpleFileSearchFolder({
      folder: { id: 'root', path: join(home, 'root'), recursive: false, searchFor: 'files' },
      homePath: home, maxResults: 200, maxVisitedEntries: 10_000, scanTimeoutMs: 1, signal: signal(),
    }), /timed out/u)
  } finally { await rm(home, { force: true, recursive: true }) }
})

test('path revalidation rejects kind changes and a retargeted configured root', { skip: process.platform === 'win32' }, async () => {
  const home = await mkdtemp(join(tmpdir(), 'tockteam-file-revalidation-'))
  const outside = await mkdtemp(join(tmpdir(), 'tockteam-file-revalidation-outside-'))
  try {
    const root = join(home, 'root'); const target = join(root, 'target.txt')
    await mkdir(root); await writeFile(target, 'target', 'utf8')
    const metadata = await lstat(target, { bigint: true })
    const scanners = createLauncherFileSearchScanners()
    assert.equal(await scanners.validatePath({ expectedKind: 'file', homePath: home, identity: { dev: String(metadata.dev), ino: String(metadata.ino) }, path: target, platform: 'macOS', root, signal: signal() }), true)
    assert.equal(await scanners.validatePath({ expectedKind: 'folder', homePath: home, identity: { dev: String(metadata.dev), ino: String(metadata.ino) }, path: target, platform: 'macOS', root, signal: signal() }), false)
    await rm(root, { force: true, recursive: true }); await symlink(outside, root)
    assert.equal(await scanners.validatePath({ expectedKind: 'file', homePath: home, identity: { dev: String(metadata.dev), ino: String(metadata.ino) }, path: target, platform: 'macOS', root, signal: signal() }), false)
  } finally { await rm(home, { force: true, recursive: true }); await rm(outside, { force: true, recursive: true }) }
})

test('Simple File Search keeps the visit cap at or above the requested result count', async () => {
  const home = await mkdtemp(join(tmpdir(), 'tockteam-file-caps-'))
  try {
    await mkdir(join(home, 'root'))
    await Promise.all(Array.from({ length: 220 }, (_, index) => writeFile(join(home, 'root', `entry-${String(index).padStart(3, '0')}.txt`), 'entry', 'utf8')))
    const results = await scanSimpleFileSearchFolder({
      folder: { id: 'root', path: join(home, 'root'), recursive: false, searchFor: 'files' },
      homePath: home, maxResults: 200, maxVisitedEntries: 10_000, signal: signal(),
    })
    assert.equal(results.length, 200)
    const visited = await scanSimpleFileSearchFolder({
      folder: { id: 'root', path: join(home, 'root'), recursive: false, searchFor: 'files' },
      homePath: home, maxResults: 200, maxVisitedEntries: 5, signal: signal(),
    })
    assert.equal(visited.length, 200)
  } finally { await rm(home, { force: true, recursive: true }) }
})

test('Simple File Search enforces the real queued-directory cap', async () => {
  const home = await mkdtemp(join(tmpdir(), 'tockteam-simple-queue-cap-'))
  try {
    const root = join(home, 'root')
    await mkdir(root)
    await Promise.all(Array.from({ length: LAUNCHER_FILE_SEARCH_LIMITS.maxQueue + 1 }, async (_, index) => {
      const folder = join(root, `queued-${String(index).padStart(4, '0')}`)
      await mkdir(folder)
      if (index === LAUNCHER_FILE_SEARCH_LIMITS.maxQueue) await writeFile(join(folder, 'late.txt'), 'late', 'utf8')
    }))
    const results = await scanSimpleFileSearchFolder({
      folder: { id: 'root', path: root, recursive: true, searchFor: 'files' },
      homePath: home, maxResults: 1, maxVisitedEntries: 10_000, scanTimeoutMs: 60_000, signal: signal(),
    })
    assert.equal(results.some(entry => entry.path.endsWith('late.txt')), false)
  } finally { await rm(home, { force: true, recursive: true }) }
})

test('Simple File Search cancels after a delayed directory read and closes the handle', async () => {
  const home = await mkdtemp(join(tmpdir(), 'tockteam-simple-delayed-read-'))
  const controller = new AbortController()
  let readStarted: (() => void) | undefined
  let closed = false
  const readReady = new Promise<void>(resolve => { readStarted = resolve })
  try {
    const root = join(home, 'root')
    await mkdir(root)
    await writeFile(join(root, 'entry.txt'), 'entry', 'utf8')
    const scanning = scanSimpleFileSearchFolder({
      folder: { id: 'root', path: root, recursive: false, searchFor: 'files' },
      homePath: home, maxResults: 1, maxVisitedEntries: 10, openDirectory: async directoryPath => {
        const directory = await opendir(directoryPath)
        return {
          close: async () => { closed = true; await directory.close() },
          read: async () => { readStarted?.(); await new Promise<void>(resolve => setImmediate(resolve)); return await directory.read() },
        } as unknown as import('node:fs').Dir
      }, signal: controller.signal,
    })
    await readReady
    controller.abort(new Error('delayed traversal canceled'))
    await assert.rejects(scanning, /delayed traversal canceled/u)
    assert.equal(closed, true)
  } finally { await rm(home, { force: true, recursive: true }) }
})

test('Simple File Search times out during a delayed directory read', async () => {
  const home = await mkdtemp(join(tmpdir(), 'tockteam-simple-delayed-timeout-'))
  try {
    const root = join(home, 'root')
    await mkdir(root)
    await writeFile(join(root, 'entry.txt'), 'entry', 'utf8')
    await assert.rejects(scanSimpleFileSearchFolder({
      folder: { id: 'root', path: root, recursive: false, searchFor: 'files' },
      homePath: home, maxResults: 1, maxVisitedEntries: 10, scanTimeoutMs: 1, openDirectory: async directoryPath => {
        const directory = await opendir(directoryPath)
        return {
          close: async () => { await directory.close() },
          read: async () => { await new Promise<void>(resolve => setTimeout(resolve, 20)); return await directory.read() },
        } as unknown as import('node:fs').Dir
      }, signal: signal(),
    }), /timed out/u)
  } finally { await rm(home, { force: true, recursive: true }) }
})

test('Simple File Search rejects a queued directory retargeted to a symlink', async () => {
  const home = await mkdtemp(join(tmpdir(), 'tockteam-simple-queued-race-'))
  const outside = await mkdtemp(join(tmpdir(), 'tockteam-simple-queued-race-outside-'))
  try {
    const root = join(home, 'root'); const queued = join(root, 'queued'); const escape = join(outside, 'escape.txt')
    await mkdir(root); await mkdir(queued); await writeFile(join(queued, 'inside.txt'), 'inside', 'utf8'); await writeFile(escape, 'escape', 'utf8')
    let retargeted = false
    let readRetargetedPath = false
    const results = await scanSimpleFileSearchFolder({
      folder: { id: 'root', path: root, recursive: true, searchFor: 'files' },
      homePath: home, maxResults: 10, maxVisitedEntries: 100, openDirectory: async directoryPath => {
        if (directoryPath === queued && !retargeted) {
          retargeted = true
          await rm(queued, { recursive: true, force: true })
          await symlink(outside, queued)
        }
        const directory = await opendir(directoryPath)
        if (directoryPath === queued && (await lstat(directoryPath)).isSymbolicLink()) {
          return {
            close: async () => await directory.close(),
            read: async () => { readRetargetedPath = true; return await directory.read() },
          } as unknown as import('node:fs').Dir
        }
        return directory
      }, signal: signal(),
    })
    assert.equal(retargeted, true)
    assert.equal(readRetargetedPath, false)
    assert.equal(results.some(entry => entry.path === escape), false)
  } finally { await rm(home, { force: true, recursive: true }); await rm(outside, { force: true, recursive: true }) }
})

test('Simple File Search stops recursion at its depth bound', async () => {
  const home = await mkdtemp(join(tmpdir(), 'tockteam-file-depth-'))
  try {
    const root = join(home, 'root'); await mkdir(root)
    let current = root
    for (let level = 1; level <= 40; level += 1) {
      current = join(current, `level-${level}`); await mkdir(current)
      if (level === 32 || level === 33) await writeFile(join(current, `inside-${level}.txt`), 'entry', 'utf8')
    }
    const results = await scanSimpleFileSearchFolder({
      folder: { id: 'root', path: root, recursive: true, searchFor: 'files' },
      homePath: home, maxResults: 200, maxVisitedEntries: 10_000, signal: signal(),
    })
    assert.ok(results.some(entry => entry.path.endsWith('inside-32.txt')))
    assert.equal(results.some(entry => entry.path.endsWith('inside-33.txt')), false)
  } finally { await rm(home, { force: true, recursive: true }) }
})

test('File Search rejects unsupported Linux and malformed query terms before invoking a child', async () => {
  let calls = 0
  const scanners = createLauncherFileSearchScanners({ runFile: async () => { calls++; return { stdout: '' } } })
  await assert.rejects(scanners.queryFileSearch({ everythingCliFilePath: '', homePath: '/home/max', maxResults: 20, platform: 'Linux', searchTerm: 'report', signal: signal() }), /unsupported/i)
  await assert.deepEqual(await scanners.queryFileSearch({ everythingCliFilePath: '', homePath: '/home/max', maxResults: 20, platform: 'macOS', searchTerm: 'bad\nterm', signal: signal() }), [])
  assert.equal(calls, 0)
})
