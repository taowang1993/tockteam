import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { captureFullVariantScope } from './saved-menu-full-variant-scope.mjs'

const expectedRepo = '/Users/taowang/projects/tockteam'
const originals = [
  ['user-raycast-install.ts', '85dbef9d7b68cd779828157d3522bffc44e3dec023bdea07c9183f330f7ab010'],
  ['user-raycast-catalog.ts', '6f5edc7f1d36ff2fd21b7384b842c1edae74ed0137cb6d5661393a6d2b754aa4'],
  ['user-raycast-desktop-menus.ts', '2b639a8e1fda509a5526d4d0705d7dfe3f99d71044028db5bc87c20211ed5a69'],
]
const privateNames = new Set(originals.map(([name]) => name))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const pin = path => {
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink())
  assert.equal(realpathSync(path), path)
  const bytes = readFileSync(path)
  return { path, bytes:bytes.length, sha256:sha256(bytes), mode:stat.mode, dev:stat.dev, ino:stat.ino, uid:stat.uid }
}

function relocateImports(source, repoRoot) {
  const relocations = []
  const output = source.split('\n').map(line => {
    if (!/^import\b/u.test(line)) return line
    return line.replace(/\bfrom (['"])(\.\/[^'"\r\n]+)\1(;?)$/u, (match, quote, target, semicolon) => {
      const name = target.slice(2)
      if (privateNames.has(name)) return match
      assert.ok(!name.includes('..') && !name.includes('\\'))
      const absolute = join(repoRoot, 'src', name)
      relocations.push({ from:target, to:absolute })
      return `from ${quote}${absolute}${quote}${semicolon}`
    })
  }).join('\n')
  return { source:output, relocations }
}

function replaceOnce(source, before, after) {
  assert.equal(source.split(before).length, 2, 'Private transformation anchor must occur exactly once')
  return source.replace(before, after)
}

function batchInstall(source) {
  source = replaceOnce(source, "import { createHash, randomUUID } from 'node:crypto'", "import { createHash, randomUUID } from 'node:crypto'\nimport { isProxy } from 'node:util/types'")
  source = replaceOnce(source, '\nfunction candidate(', `
type SavedMenuCapture = { files: UserRaycastFiles; declared: UserRaycastCandidate }
export type UserRaycastHashBatch = (jobs: Uint8Array[][]) => readonly string[]
export type UserRaycastSavedMenuOutcome = Readonly<{ ok: true; snapshot?: UserRaycastSavedMenuSnapshot } | { ok: false; error: unknown }>

/** Same framing and original mode-module instance as digestFiles. */
export function frameSavedMenuFiles(files: UserRaycastFiles): Uint8Array[] {
  const executable = [...files.keys()].some(path => userRaycastFileMode(files, path) === 0o700)
  const spans: Uint8Array[] = []
  if (executable) spans.push(Buffer.from('tockteam-executable-files-v1\\0'))
  for (const [path, bytes] of [...files].sort(([left], [right]) => left.localeCompare(right, 'en'))) {
    if (executable) spans.push(Buffer.from(userRaycastFileMode(files, path) === 0o700 ? 'x' : '-'))
    spans.push(Buffer.from(\`\${Buffer.byteLength(path)}:\${path}:\${bytes.length}:\`), bytes)
  }
  return spans
}

function candidate(`)
  source = replaceOnce(source, `  private inspectSnapshot(directory: string): InstallSnapshot | undefined {
    try {
      const files = readFiles(directory), selection = files.get('selection.json')
      if (!selection || selection.length > 4096) return
      const declared = JSON.parse(selection.toString('utf8')) as UserRaycastCandidate | null
      if (!declared || typeof declared !== 'object' || Array.isArray(declared)) return
      files.delete('selection.json')
      const actual = candidate(files, declared.command)
      return JSON.stringify(actual) === JSON.stringify(declared) ? { candidate: actual, files } : undefined
    } catch { return undefined }
  }`, `  private captureSnapshot(directory: string): SavedMenuCapture | undefined {
    let files: UserRaycastFiles | undefined
    try {
      files = readFiles(directory)
      const selection = files.get('selection.json')
      if (!selection || selection.length > 4096) throw new Error('Saved selection is unavailable')
      const declared = JSON.parse(selection.toString('utf8')) as UserRaycastCandidate | null
      if (!declared || typeof declared !== 'object' || Array.isArray(declared)) throw new Error('Saved selection is invalid')
      files.delete('selection.json')
      return { files, declared }
    } catch { files?.clear(); return undefined }
  }
  private completeSnapshot(capture: SavedMenuCapture, digest?: string): InstallSnapshot | undefined {
    try {
      const actual = candidate(capture.files, capture.declared.command, digest)
      return JSON.stringify(actual) === JSON.stringify(capture.declared) ? { candidate: actual, files: capture.files } : undefined
    } catch { return undefined }
  }
  private inspectSnapshot(directory: string): InstallSnapshot | undefined {
    const capture = this.captureSnapshot(directory)
    return capture && this.completeSnapshot(capture)
  }`)
  source = replaceOnce(source, `  savedMenuSnapshot(): UserRaycastSavedMenuSnapshot | undefined {
    const snapshot = this.inspectSnapshot(this.path('current')), decision = this.readDecision()`, `  /** Captures never escape this synchronous call; each digest slot completes its own creator once. */
  static savedMenuSnapshotBatch(installs: readonly UserRaycastInstall[], hashBatch: UserRaycastHashBatch): readonly UserRaycastSavedMenuOutcome[] {
    if (!Array.isArray(installs) || installs.length < 1 || installs.length > 8
      || installs.some((install, index) => installs.slice(0, index).some(previous => previous.sameInstallation(install)))) throw new Error('Invalid saved-menu snapshot batch')
    const captures: Array<{ install: UserRaycastInstall; capture?: SavedMenuCapture; job?: number }> = []
    const jobs: Uint8Array[][] = []
    const submitted: Uint8Array[][] = []
    try {
      for (const install of installs) {
        const capture = install.captureSnapshot(install.path('current'))
        const item = { install, ...(capture ? { capture, job: jobs.length } : {}) }
        captures.push(item)
        if (capture) jobs.push(frameSavedMenuFiles(capture.files))
      }
      const digests: string[] = []
      let hashFailure: { error: unknown } | undefined
      try {
        const jobCount = jobs.length
        submitted.push(...jobs)
        const result = jobCount ? hashBatch(submitted) : []
        if (submitted.length !== jobCount) throw new Error('Invalid saved-menu batch digests')
        for (let index = 0; index < jobCount; index++) {
          const slot = Object.getOwnPropertyDescriptor(submitted, String(index))
          if (!slot || !Object.hasOwn(slot, 'value') || slot.value !== jobs[index]) throw new Error('Invalid saved-menu batch digests')
        }
        if (isProxy(result) || !Array.isArray(result) || result.length !== jobCount) throw new Error('Invalid saved-menu batch digests')
        for (let index = 0; index < result.length; index++) {
          const item = Object.getOwnPropertyDescriptor(result, String(index))
          if (!item || !Object.hasOwn(item, 'value') || typeof item.value !== 'string' || !/^[a-f0-9]{64}$/.test(item.value)) throw new Error('Invalid saved-menu batch digest')
          digests.push(item.value)
        }
      } catch (error) { hashFailure = { error } }
      return Object.freeze(captures.map(({ install, capture, job }): UserRaycastSavedMenuOutcome => {
        if (capture && hashFailure) return Object.freeze({ ok: false, error: hashFailure.error })
        try {
          const digest = capture ? digests[job!] : undefined
          if (capture && typeof digest !== 'string') throw new Error('Missing saved-menu batch digest')
          const snapshot = install.savedMenuSnapshotFrom(capture ? install.completeSnapshot(capture, digest) : undefined)
          return Object.freeze({ ok: true, ...(snapshot ? { snapshot } : {}) })
        } catch (error) { return Object.freeze({ ok: false, error }) }
      }))
    } finally {
      for (const item of captures) item.capture?.files.clear()
      for (const spans of jobs) spans.length = 0
      submitted.length = 0
      jobs.length = 0
      captures.length = 0
    }
  }
  savedMenuSnapshot(): UserRaycastSavedMenuSnapshot | undefined {
    return this.savedMenuSnapshotFrom(this.inspectSnapshot(this.path('current')))
  }
  private savedMenuSnapshotFrom(snapshot: InstallSnapshot | undefined): UserRaycastSavedMenuSnapshot | undefined {
    const decision = this.readDecision()`)
  return source
}

function batchCatalog(source) {
  source = replaceOnce(source, 'type UserRaycastSavedMenuSnapshot }', 'type UserRaycastSavedMenuSnapshot, type UserRaycastHashBatch, type UserRaycastSavedMenuOutcome }')
  source = replaceOnce(source, '  constructor(options: Readonly<{ root: string; legacyRoot: string }>) {', `  private readonly hashBatch: UserRaycastHashBatch
  constructor(options: Readonly<{ root: string; legacyRoot: string; hashBatch: UserRaycastHashBatch }>) {
    if (typeof options.hashBatch !== 'function') throw new Error('Private saved-menu batch hasher is required')
    this.hashBatch = options.hashBatch`)
  source = replaceOnce(source, '  private *entryIds(requireOwned = false): Generator<string> {', `  /** Private final-authentication batch; never used for discovery or installed-data mutations. */
  savedMenuSnapshots(ids: readonly string[]): readonly UserRaycastSavedMenuOutcome[] {
    if (!Array.isArray(ids) || ids.length < 1 || ids.length > 8 || new Set(ids).size !== ids.length) throw new Error('Invalid saved-menu installation batch')
    const members = ids.map(id => {
      try { return { install: this.installation(id) } }
      catch (error) { return { error } }
    })
    const installs = members.flatMap(member => member.install ? [member.install] : [])
    const outcomes = installs.length ? UserRaycastInstall.savedMenuSnapshotBatch(installs, this.hashBatch) : []
    let completed = 0
    return Object.freeze(members.map((member, index): UserRaycastSavedMenuOutcome => {
      if (!member.install) return Object.freeze({ ok: false, error: member.error })
      const outcome = outcomes[completed++]!
      if (!outcome.ok) return outcome
      try {
        if (outcome.snapshot) this.assertNamespace(ids[index]!, outcome.snapshot)
        return outcome
      } catch (error) { return Object.freeze({ ok: false, error }) }
    }))
  }
  private *entryIds(requireOwned = false): Generator<string> {`)
  return source
}

function batchMenus(source) {
  source = replaceOnce(source, 'import type { UserRaycastMenuCommand }', 'import type { UserRaycastMenuCommand as OriginalUserRaycastMenuCommand }')
  source = replaceOnce(source, 'type Controller =', `// The private graph has its own install class; retain all other original target fields.
type UserRaycastMenuCommand = Omit<OriginalUserRaycastMenuCommand, 'install'> & Readonly<{ install: ReturnType<UserRaycastInstallCatalog['installation']> }>
type Controller =`)
  source = replaceOnce(source, 'import type { UserRaycastSavedMenuSnapshot }', 'import type { UserRaycastSavedMenuOutcome }')
  source = replaceOnce(source, `      const checked = new Map<string, UserRaycastSavedMenuSnapshot>()
      const verified: typeof prepared = []`, `      const checked = new Map<string, UserRaycastSavedMenuOutcome>()
      const ids = [...new Set(prepared.map(item => item.id))]
      let nextId = 0
      const verified: typeof prepared = []`)
  source = replaceOnce(source, `        let value = checked.get(item.id)
        if (!value) {
          value = options.catalog.savedMenuSnapshot(item.id)
          if (!value?.enabled) return false
          if (value.error) throw value.error
          checked.set(item.id, value)
        }`, `        if (!checked.has(item.id)) {
          const batch = ids.slice(nextId, nextId + 8)
          nextId += batch.length
          const snapshots = options.catalog.savedMenuSnapshots(batch)
          for (let index = 0; index < batch.length; index++) {
            const outcome = snapshots[index]
            if (!outcome) throw new Error('Missing saved-menu batch outcome')
            checked.set(batch[index]!, outcome)
          }
        }
        const outcome = checked.get(item.id)!
        if (!outcome.ok) throw outcome.error
        const value = outcome.snapshot
        if (!value?.enabled) return false
        if (value.error) throw value.error`)
  return source
}

const transformations = { 'user-raycast-install.ts':batchInstall, 'user-raycast-catalog.ts':batchCatalog, 'user-raycast-desktop-menus.ts':batchMenus }

/** Emits only deterministic private copies; product source is never written. */
export function emitFullVariant(options) {
  const { repoRoot, directory, fixtureRoot, rootIdentity } = captureFullVariantScope(options)
  const assertOwnedRoot = () => {
    const root = lstatSync(fixtureRoot)
    assert.ok(root.isDirectory() && !root.isSymbolicLink())
    assert.equal(root.uid, process.getuid()); assert.equal(root.mode & 0o777, 0o700)
    assert.equal(realpathSync(fixtureRoot), fixtureRoot)
    assert.deepEqual({ path: fixtureRoot, dev: root.dev, ino: root.ino, uid: root.uid, mode: root.mode }, rootIdentity)
  }
  assertOwnedRoot()
  assert.equal(repoRoot, expectedRepo)
  assert.equal(realpathSync(repoRoot), repoRoot)
  assert.ok(isAbsolute(directory) && resolve(directory) === directory)
  assert.equal(realpathSync(directory), directory)
  const directoryStat = lstatSync(directory)
  assert.ok(directoryStat.isDirectory() && !directoryStat.isSymbolicLink() && directoryStat.uid === process.getuid() && (directoryStat.mode & 0o777) === 0o700)
  assert.deepEqual(readdirSync(directory), [], 'Private source directory must be newly empty')
  const assertDirectory = () => {
    assertOwnedRoot()
    const current = lstatSync(directory)
    assert.ok(current.isDirectory() && !current.isSymbolicLink() && current.dev === directoryStat.dev && current.ino === directoryStat.ino && current.uid === directoryStat.uid && (current.mode & 0o777) === 0o700)
    assert.equal(realpathSync(directory), directory)
  }

  const inputs = originals.map(([name, expected]) => {
    const path = join(repoRoot, 'src', name), originalPin = pin(path), bytes = readFileSync(path)
    assert.equal(originalPin.sha256, expected, 'Original product source changed; do not emit a stale variant')
    assert.equal(sha256(bytes), expected)
    const source = bytes.toString('utf8')
    assert.ok(Buffer.from(source,'utf8').equals(bytes), 'Only exact UTF-8 source copies are supported')
    return { name, originalPin, bytes, ...relocateImports(transformations[name](source), repoRoot) }
  })
  const files = inputs.map(input => {
    assertDirectory()
    const path = join(directory,input.name)
    writeFileSync(path,input.source,{flag:'wx',mode:0o600})
    assertDirectory()
    const result = pin(path)
    assert.equal(result.sha256,sha256(Buffer.from(input.source)))
    return {...result,originalSha256:input.originalPin.sha256,relocations:input.relocations}
  })
  for (const input of inputs) {
    assert.deepEqual(pin(input.originalPin.path),input.originalPin,'Original source changed during the copy')
    assert.ok(readFileSync(input.originalPin.path).equals(input.bytes))
  }
  assertDirectory()
  return { directory, files, originals:inputs.map(input=>input.originalPin), mode:'batch' }
}
