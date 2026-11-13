import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import type { Stats } from 'node:fs'
import * as fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { EventEmitter } from 'node:events'
import { runInNewContext } from 'node:vm'
import test, { type TestContext } from 'node:test'
import ts from 'typescript'
import { userRaycastSVGModel } from '../src/user-raycast-svg-model.ts'

const fixtures = [
  ['user-raycast-svg-arcs-coverage-native.test.ts', 'fixed first-party SVG arcs Sink pixel coverage'],
  ['user-raycast-svg-curved-outline-native.test.ts', 'opt-in fixed CoreGraphics path geometry is captured without rendering'],
  ['user-raycast-svg-stroke-coverage-native.test.ts', 'opt-in fixed first-party CoreGraphics fill coverage characterization'],
] as const

type FixtureIdentity = Pick<Stats, 'dev' | 'ino' | 'uid' | 'gid' | 'mode' | 'isDirectory' | 'isSymbolicLink'>
interface FixtureFileSystem {
  mkdtempSync(prefix: string): string
  renameSync(oldPath: string, newPath: string): void
  chmodSync(path: string, mode: number): void
  mkdirSync(path: string, options?: { recursive?: boolean; mode?: number }): void
  writeFileSync(path: string, data: string | Uint8Array): void
  lstatSync(path: fs.PathLike): FixtureIdentity
  realpathSync(path: fs.PathLike): string
  existsSync(path: fs.PathLike): boolean
  readFileSync(path: fs.PathLike): Buffer
  rmSync(path: fs.PathLike, options: { recursive: boolean }): void
}

interface InertChild extends EventEmitter {
  pid: number
  role: 'compiler' | 'reader'
  exitCode: number | null
  signalCode: NodeJS.Signals | null
  stdout: EventEmitter
  stderr: EventEmitter
  stdin: EventEmitter & { end(): void }
}

type FixtureCallback = (context: Pick<TestContext, 'diagnostic'>) => void | Promise<void>
type RetirementOptions = { group?: boolean } | undefined
type FailingRole = InertChild['role']

async function exercise(
  filename: string,
  title: string,
  failingRole: FailingRole,
  retirementUncertain: boolean,
): Promise<{ removed: boolean; failure: unknown }> {
  const fixtureUrl = new URL(filename, import.meta.url)
  const fixturePath = fileURLToPath(fixtureUrl)
  const source = fs.readFileSync(fixturePath, 'utf8')
    .replaceAll('import.meta.url', () => JSON.stringify(fixtureUrl.href))
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2024,
      esModuleInterop: true,
    },
  }).outputText

  let callback: FixtureCallback | undefined
  let removed = false
  let spawned = 0
  const fatHeader = Buffer.alloc(48)
  fatHeader.writeUInt32BE(0xcafebabe, 0)
  fatHeader.writeUInt32BE(2, 4)
  fatHeader.writeUInt32BE(0x01000007, 8)
  fatHeader.writeUInt32BE(0x0100000c, 28)
  const certified = new Set<InertChild>()
  const identity: FixtureIdentity = {
    dev: 1,
    ino: 2,
    uid: 501,
    gid: 20,
    mode: 0o40700,
    isDirectory: () => true,
    isSymbolicLink: () => false,
  }
  const fakeFs: FixtureFileSystem = {
    mkdtempSync: () => '/controlled/fixture-root',
    renameSync: () => undefined,
    chmodSync: () => undefined,
    mkdirSync: () => undefined,
    writeFileSync: () => undefined,
    lstatSync: () => identity,
    realpathSync: value => String(value),
    existsSync: () => !removed,
    readFileSync: () => Buffer.from(fatHeader),
    rmSync: (root, options) => {
      assert.equal(root, '/controlled/fixture-root.noindex')
      assert.equal(options.recursive, true)
      removed = true
    },
  }
  const spawn = (): InertChild => {
    spawned += 1
    const role: FailingRole = spawned === 1 ? 'compiler' : 'reader'
    const child = Object.assign(new EventEmitter(), {
      pid: 4321,
      role,
      exitCode: null as number | null,
      signalCode: null as NodeJS.Signals | null,
      stdout: new EventEmitter(),
      stderr: new EventEmitter(),
      stdin: Object.assign(new EventEmitter(), { end: () => undefined }),
    }) as InertChild
    queueMicrotask(() => {
      child.exitCode = role === failingRole ? 1 : 0
      child.signalCode = null
      child.emit('close', child.exitCode, null)
    })
    return child
  }
  const processOwnership = {
    spawnOwnedChild: spawn,
    stopOwnedChild: async (child: InertChild): Promise<void> => {
      if (retirementUncertain && child.role === failingRole) {
        throw new Error(`Synthetic ${child.role} process-group retirement unknown`)
      }
      certified.add(child)
    },
    hasOwnedChildRetired: (child: InertChild, options: RetirementOptions): boolean => {
      assert.equal(options?.group, true)
      return certified.has(child)
    },
  }
  const registerTest = (...args: unknown[]): void => {
    if (args[0] !== title) return
    const candidate = args.at(-1)
    if (typeof candidate === 'function') callback = candidate as FixtureCallback
  }
  const modules: Record<string, unknown> = {
    'node:assert/strict': assert,
    'node:crypto': { createHash },
    'node:fs': fakeFs,
    'node:os': { tmpdir: () => '/controlled' },
    'node:path': path,
    'node:url': { fileURLToPath },
    'node:test': { test: registerTest },
    '../src/user-raycast-svg-model.ts': { userRaycastSVGModel },
    '../scripts/user-raycast-applications-build.mjs': {
      userRaycastMacToolchain: () => ['/owned/clang', '/owned/sdk'],
    },
    '../src/user-raycast-process.ts': processOwnership,
  }
  const requireFixtureModule = (name: string): unknown => {
    assert.ok(Object.hasOwn(modules, name), `Unapproved inert fixture dependency: ${name}`)
    return modules[name]
  }

  runInNewContext(output, {
    exports: {},
    require: requireFixtureModule,
    Buffer,
    URL,
    setTimeout,
    clearTimeout,
    process: {
      platform: 'darwin',
      arch: 'arm64',
      getuid: () => 501,
      getgid: () => 20,
      env: {
        HOME: '/controlled/home',
        TOCKTEAM_RAYCAST_ARCS_COVERAGE_MODE: 'run',
        TOCKTEAM_RAYCAST_FIXED_NATIVE_GEOMETRY: '1',
        TOCKTEAM_RAYCAST_FIXED_NATIVE_COVERAGE_MODE: 'run',
      },
    },
  })

  assert.equal(typeof callback, 'function')
  const runCallback = callback
  assert.ok(runCallback)
  let failure: unknown
  try {
    await runCallback({ diagnostic: () => undefined })
  } catch (error) {
    failure = error
  }
  assert.equal(spawned, failingRole === 'compiler' ? 1 : 2, 'The synthetic callback reaches its selected owned lifetime boundary')
  assert.ok(failure, 'Synthetic compiler/retirement failure must propagate')
  return { removed, failure }
}

for (const [filename, title] of fixtures) {
  test(`${filename} retains its work root when compiler retirement is unproved`, async () => {
    const result = await exercise(filename, title, 'compiler', true)
    assert.match(String(result.failure), /Synthetic compiler process-group retirement unknown/)
    assert.equal(result.removed, false, 'Uncertain compiler retirement must retain the private work root')
  })
  test(`${filename} removes its work root after positively retired compiler failure`, async () => {
    const result = await exercise(filename, title, 'compiler', false)
    assert.equal(result.removed, true)
  })
  test(`${filename} retains its work root when reader retirement is unproved`, async () => {
    const result = await exercise(filename, title, 'reader', true)
    assert.match(String(result.failure), /Synthetic reader process-group retirement unknown/)
    assert.equal(result.removed, false, 'Uncertain reader retirement must retain the private work root')
  })
  test(`${filename} removes its work root after positively retired reader failure`, async () => {
    const result = await exercise(filename, title, 'reader', false)
    assert.equal(result.removed, true)
  })
}
