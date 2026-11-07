import assert from 'node:assert/strict'
import fs from 'node:fs'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { digestFiles, readFiles, UserRaycastInstall } from '../src/user-raycast-install.ts'
import { readTrustedRaycastFileSnapshot } from '../src/trusted-raycast-artifact-admission.ts'

for (const boundary of ['opening', 'reading'] as const) {
  test(`a helper mode change while ${boundary} rejects the read and closes its descriptor`, () => {
    const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-helper-mode-race-'))
    const helper = join(root, 'helper'), bytes = Buffer.from('inert reviewed helper\n')
    const open = fs.openSync, read = fs.readSync
    let descriptor: number | undefined
    let changed = false
    try {
      writeFileSync(helper, bytes, { mode: 0o700 })
      chmodSync(helper, 0o700)
      const selected = readTrustedRaycastFileSnapshot(helper, bytes.length)
      assert.deepEqual(selected.bytes, bytes)
      assert.equal(selected.mode, 0o700)
      fs.openSync = ((...args: Parameters<typeof fs.openSync>) => {
        const fd = open(...args)
        if (args[0] === helper) {
          descriptor = fd
          if (boundary === 'opening') { chmodSync(helper, 0o600); changed = true }
        }
        return fd
      }) as typeof fs.openSync
      fs.readSync = ((...args: Parameters<typeof fs.readSync>) => {
        const count = read(...args)
        if (args[0] === descriptor && boundary === 'reading') { chmodSync(helper, 0o600); changed = true }
        return count
      }) as typeof fs.readSync
      syncBuiltinESMExports()
      assert.throws(() => readFiles(root), new RegExp(`changed while ${boundary}`))
      assert.equal(changed, true, 'The real private file mode changed at the selected filesystem boundary')
      assert.ok(descriptor !== undefined)
      const opened = descriptor
      assert.throws(() => fs.fstatSync(opened), { code: 'EBADF' }, 'Rejected reads close the opened descriptor')
    } finally {
      fs.openSync = open; fs.readSync = read; syncBuiltinESMExports()
      rmSync(root, { recursive: true, force: true })
    }
  })
}

test('executable helper mode changes the reviewed digest without running helper code', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-helper-mode-'))
  try {
    const source = join(root, 'source'), data = join(root, 'install'), assets = join(source, 'assets')
    mkdirSync(assets, { recursive: true })
    const manifest = JSON.stringify({ name: 'helper-modes', title: 'Helper Modes', version: '1.0.0', commands: [{ name: 'show', title: 'Show', mode: 'view' }] })
    const command = 'export default function show() {}\n'
    const marker = join(root, 'unexpected-execution')
    const helper = `import { writeFileSync } from 'node:fs'; writeFileSync(${JSON.stringify(marker)}, 'executed')\n`
    writeFileSync(join(source, 'package.json'), manifest)
    writeFileSync(join(source, 'show.js'), command)
    writeFileSync(join(assets, 'helper.js'), helper)
    const helperPath = join(assets, 'helper.js')
    chmodSync(helperPath, 0o700)

    const sameBytes = new Map([
      ['package.json', Buffer.from(manifest)],
      ['show.js', Buffer.from(command)],
      ['assets/helper.js', Buffer.from(helper)],
    ])
    const legacyByteDigest = digestFiles(sameBytes)
    const executableDigest = digestFiles(readFiles(source))
    assert.notEqual(executableDigest, legacyByteDigest, 'The executable helper mode must affect the reviewed digest')

    chmodSync(helperPath, 0o600)
    assert.equal(digestFiles(readFiles(source)), legacyByteDigest, 'Clearing owner execute restores the byte-only digest')
    chmodSync(helperPath, 0o700)
    assert.equal(digestFiles(readFiles(source)), executableDigest, 'Restoring owner execute restores the reviewed executable digest')

    const install = new UserRaycastInstall(data)
    const candidate = install.prepare(source)
    assert.match(candidate.digest, /^[a-f0-9]{64}$/)
    assert.equal(existsSync(marker), false, 'Preparing a candidate leaves bundled helper code inert')
    assert.equal(readFileSync(helperPath, 'utf8'), helper)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('legacy non-executable files retain their established byte digest', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-legacy-byte-digest-'))
  try {
    const source = join(root, 'source')
    mkdirSync(join(source, 'assets'), { recursive: true })
    const files = new Map([
      ['README.md', Buffer.from('Legacy 文\n')],
      ['assets/data.bin', Buffer.from([0, 1, 127, 255])],
      ['main.js', Buffer.from('exports.default=()=>42\n')],
    ])
    assert.equal(digestFiles(files), '2d9127d76a3fb8f1baa206462e3589362cbbbf57b83f5a15e1256cc3a302fea7')

    for (const [path, bytes] of files) {
      const target = join(source, path)
      writeFileSync(target, bytes)
      chmodSync(target, path === 'README.md' ? 0o600 : 0o644)
    }
    const read = readFiles(source)
    const byPath = (left: [string, Buffer], right: [string, Buffer]) => left[0].localeCompare(right[0], 'en')
    assert.deepEqual([...read].sort(byPath), [...files].sort(byPath), 'Ordinary files preserve their exact paths and bytes')
    assert.equal(digestFiles(read), '2d9127d76a3fb8f1baa206462e3589362cbbbf57b83f5a15e1256cc3a302fea7')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('cold saved-menu snapshots accept legacy digests and refuse an owner-execute change', t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-saved-mode-parity-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source'), helper = join(source, 'assets/z-run')
  mkdirSync(join(source, 'assets'), { recursive: true })
  writeFileSync(join(source, 'package.json'), JSON.stringify({
    name: 'saved-mode-parity', title: 'Saved Mode Parity', commands: [{ name: 'run', mode: 'view' }],
  }))
  writeFileSync(join(source, 'run.js'), "throw Error('Saved menu reads cannot execute this command')\n")
  writeFileSync(join(source, 'assets/data.bin'), Buffer.from([0, 1, 127, 255]))
  writeFileSync(join(source, 'assets/A-first'), '')
  writeFileSync(helper, '#!/bin/sh\nexit 1\n')

  // Digests recorded with the pre-streaming reader for these exact files.
  for (const [mode, digest] of [
    [0o600, '57d479b84b9e37ec688d381f7b9f00fcde30390b7b786cb129a82c6fff4aa8bd'],
    [0o700, 'e03d3aeff5e3a4060af5b51709e9a79bc3ec2c48cf46919011fa96837f2b5bb8'],
  ] as const) {
    chmodSync(helper, mode)
    const data = join(root, `install-${mode}`), install = new UserRaycastInstall(data)
    assert.equal(install.prepare(source).digest, digest)
    install.approve(digest)
    install.enable()
    chmodSync(join(data, 'current/selection.json'), 0o700)
    assert.equal(install.savedMenuSnapshot()?.candidate.digest, digest)
    chmodSync(join(data, 'current/assets/z-run'), mode === 0o600 ? 0o700 : 0o600)
    assert.equal(install.savedMenuSnapshot(), undefined)
  }
})

test('review, approval and snapshot preserve executable and ordinary file modes', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-helper-mode-lifecycle-'))
  try {
    const source = join(root, 'source'), assets = join(source, 'assets')
    mkdirSync(assets, { recursive: true, mode: 0o700 })
    const manifest = JSON.stringify({ name: 'helper-modes', title: 'Helper Modes', version: '1.0.0', commands: [{ name: 'show', title: 'Show', mode: 'view' }] })
    const command = 'export default function show() {}\n'
    const marker = join(root, 'unexpected-execution')
    const helper = `import { writeFileSync } from 'node:fs'; writeFileSync(${JSON.stringify(marker)}, 'executed')\n`
    const privateData = Buffer.from([0, 8, 255, 17])
    const publicData = Buffer.from('read-only companion data\n')
    writeFileSync(join(source, 'package.json'), manifest, { mode: 0o644 })
    writeFileSync(join(source, 'show.js'), command, { mode: 0o644 })
    writeFileSync(join(assets, 'helper.js'), helper, { mode: 0o700 })
    writeFileSync(join(assets, 'private.bin'), privateData, { mode: 0o600 })
    writeFileSync(join(assets, 'public.txt'), publicData, { mode: 0o644 })
    for (const [path, mode] of [['package.json', 0o644], ['show.js', 0o644], ['assets/helper.js', 0o700], ['assets/private.bin', 0o600], ['assets/public.txt', 0o644]] as const) chmodSync(join(source, path), mode)

    const original = new UserRaycastInstall(join(root, 'review-source'))
    const selected = original.prepare(source)
    const originalStage = join(root, 'review-source', 'stage')
    const assertModes = (directory: string) => {
      assert.equal(statSync(join(directory, 'assets/helper.js')).mode & 0o777, 0o700, 'Helper remains executable only by its owner')
      assert.equal(statSync(join(directory, 'assets/private.bin')).mode & 0o777, 0o600, 'Private data remains owner-only')
      assert.equal(statSync(join(directory, 'assets/public.txt')).mode & 0o777, 0o600, 'Copied ordinary data remains private')
      assert.equal(statSync(join(directory, 'assets')).mode & 0o777, 0o700, 'Created nested directories are private')
    }
    assertModes(originalStage)

    const receiver = new UserRaycastInstall(join(root, 'receiver'))
    const reviewed = receiver.prepareReviewed(original, selected.digest)
    assert.equal(reviewed.digest, selected.digest)
    const receiverStage = join(root, 'receiver', 'stage')
    assertModes(receiverStage)
    assert.equal(existsSync(marker), false, 'Review transfer never executes helper code')

    receiver.approve(reviewed.digest)
    assert.equal(receiver.status().enabled, false, 'Approval remains separate from enablement')
    assert.equal(receiver.runtimeDir(), undefined)
    receiver.enable()
    const reopened = new UserRaycastInstall(join(root, 'receiver'))
    assert.equal(reopened.status().digest, selected.digest, 'A cold installer reads the same mode-bound approval')
    assert.equal(reopened.status().enabled, true, 'Enablement survives reopening independently of source metadata')
    const snapshot = join(root, 'snapshot')
    const launched = reopened.snapshotTo(snapshot)
    assert.equal(launched.digest, selected.digest)
    assert.equal(digestFiles(readFiles(snapshot)), selected.digest, 'Snapshot bytes and executable mode retain the reviewed identity')
    assertModes(snapshot)
    assert.equal(readFileSync(join(snapshot, 'assets/helper.js'), 'utf8'), helper)
    assert.deepEqual(readFileSync(join(snapshot, 'assets/private.bin')), privateData)
    assert.deepEqual(readFileSync(join(snapshot, 'assets/public.txt')), publicData)
    assert.equal(existsSync(marker), false, 'Approval, enablement and snapshot remain inert')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('mode tampering blocks rotation and launch while preserving recovery state', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-helper-mode-recovery-'))
  try {
    const source = join(root, 'source'), assets = join(source, 'assets'), marker = join(root, 'unexpected-execution')
    mkdirSync(assets, { recursive: true, mode: 0o700 })
    const manifest = JSON.stringify({ name: 'helper-modes', title: 'Helper Modes', version: '1.0.0', commands: [{ name: 'show', title: 'Show', mode: 'view' }] })
    const command = 'export default function show() {}\n'
    const helperV1 = `import { writeFileSync } from 'node:fs'; writeFileSync(${JSON.stringify(marker)}, 'v1')\n`
    const helperV2 = `import { writeFileSync } from 'node:fs'; writeFileSync(${JSON.stringify(marker)}, 'v2')\n`
    writeFileSync(join(source, 'package.json'), manifest, { mode: 0o644 })
    writeFileSync(join(source, 'show.js'), command, { mode: 0o644 })
    writeFileSync(join(assets, 'helper.js'), helperV1, { mode: 0o700 })
    chmodSync(join(source, 'package.json'), 0o644)
    chmodSync(join(source, 'show.js'), 0o644)
    chmodSync(join(assets, 'helper.js'), 0o700)

    const install = new UserRaycastInstall(join(root, 'install'))
    const first = install.prepare(source)
    install.approve(first.digest)
    assert.equal(install.status().enabled, false)
    install.enable()
    const privateState = Buffer.from('{"saved":"private"}')
    const state = install.statePath('helper-modes')
    writeFileSync(state, privateState, { mode: 0o600 })
    chmodSync(state, 0o600)

    writeFileSync(join(assets, 'helper.js'), helperV2)
    chmodSync(join(assets, 'helper.js'), 0o700)
    const next = install.prepare(source)
    const stageHelper = join(root, 'install', 'stage', 'assets', 'helper.js')
    chmodSync(stageHelper, 0o600)
    assert.throws(() => install.approve(next.digest), /digest|changed|candidate/i, 'Changing staged execute mode invalidates approval')
    assert.equal(install.status().digest, first.digest)
    assert.equal(install.status().installed, true)
    assert.equal(install.status().enabled, true)
    assert.equal(install.status().hasPrevious, false)
    assert.equal(statSync(join(root, 'install', 'current', 'assets', 'helper.js')).mode & 0o777, 0o700)
    assert.deepEqual(readFileSync(state), privateState)

    chmodSync(stageHelper, 0o700)
    install.approve(next.digest)
    assert.equal(install.status().enabled, false, 'Approval does not implicitly enable the new candidate')
    assert.equal(install.status().hasPrevious, true)
    install.enable()
    const currentHelper = join(root, 'install', 'current', 'assets', 'helper.js')
    chmodSync(currentHelper, 0o600)
    assert.equal(install.status().installed, false, 'A current helper with changed mode is not admitted')
    assert.equal(install.runtimeDir(), undefined)
    assert.throws(() => install.snapshotTo(join(root, 'tampered-snapshot')), /enabled/)
    assert.throws(() => install.prepareCommandLaunch(), { code: 'not-installed' })

    chmodSync(currentHelper, 0o700)
    assert.equal(install.status().installed, true, 'Restoring the approved mode restores current admission')
    assert.ok(install.runtimeDir())
    install.recoverPrevious()
    assert.equal(install.status().digest, first.digest)
    assert.equal(install.status().installed, true)
    assert.equal(install.status().enabled, false, 'Recovery restores the previous candidate separately from enablement')
    assert.equal(install.runtimeDir(), undefined)
    assert.equal(statSync(currentHelper).mode & 0o777, 0o700)
    assert.equal(readFileSync(currentHelper, 'utf8'), helperV1)
    assert.deepEqual(readFileSync(state), privateState, 'Private state survives rejected rotation and recovery')
    assert.equal(existsSync(marker), false, 'Mode checks and recovery never execute helper code')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('source setuid, setgid and sticky modes cannot replace a reviewed candidate', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-helper-mode-privileged-'))
  try {
    const source = join(root, 'source'), assets = join(source, 'assets'), helper = join(assets, 'helper.js')
    mkdirSync(assets, { recursive: true, mode: 0o700 })
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'helper-modes', title: 'Helper Modes', commands: [{ name: 'show', title: 'Show', mode: 'view' }] }), { mode: 0o644 })
    writeFileSync(join(source, 'show.js'), 'export default function show() {}\n', { mode: 0o644 })
    writeFileSync(helper, 'export const inertHelper = true\n', { mode: 0o700 })
    chmodSync(helper, 0o700)

    const install = new UserRaycastInstall(join(root, 'install'))
    const selected = install.prepare(source)
    for (const special of [0o4000, 0o2000, 0o1000]) {
      chmodSync(helper, 0o700 | special)
      assert.equal(lstatSync(helper).mode & special, special, `The filesystem applies special mode ${special.toString(8)}`)
      assert.throws(() => install.prepare(source), /mode|privileg|file|artifact/i, `Source special mode ${special.toString(8)} is rejected`)
      assert.equal(install.status().candidate?.digest, selected.digest, 'Rejected source metadata preserves the prior reviewed stage')
      chmodSync(helper, 0o700)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('private helper snapshots retain canonical permissions under restrictive process defaults', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-helper-mode-umask-'))
  const source = join(root, 'source'), snapshot = join(root, 'snapshot')
  const previousMask = process.umask()
  try {
    mkdirSync(join(source, 'assets'), { recursive: true, mode: 0o700 })
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'helper-umask', title: 'Helper Umask', commands: [{ name: 'run', title: 'Run', mode: 'no-view' }] }))
    writeFileSync(join(source, 'run.js'), 'exports.default = () => {}\n')
    writeFileSync(join(source, 'assets/helper'), 'inert helper\n', { mode: 0o700 })
    chmodSync(join(source, 'assets/helper'), 0o700)
    const install = new UserRaycastInstall(join(root, 'install'))
    const reviewed = install.prepare(source)
    install.approve(reviewed.digest); install.enable()
    process.umask(0o177)
    assert.equal(install.snapshotTo(snapshot).digest, reviewed.digest)
    assert.equal(statSync(snapshot).mode & 0o777, 0o700, 'Private snapshot directories remain readable and traversable')
    assert.equal(statSync(join(snapshot, 'assets')).mode & 0o777, 0o700)
    assert.equal(statSync(join(snapshot, 'assets/helper')).mode & 0o777, 0o700)
    assert.equal(statSync(join(snapshot, 'run.js')).mode & 0o777, 0o600)
    assert.equal(digestFiles(readFiles(snapshot)), reviewed.digest)
    process.umask(0o400)
    const refused = join(root, 'unreadable-snapshot')
    assert.throws(() => install.snapshotTo(refused), { code: 'EACCES' }, 'Unreadable new directories are refused before copying')
    assert.equal(existsSync(refused), false)
    assert.equal(install.status().digest, reviewed.digest)
  } finally {
    process.umask(previousMask)
    for (const path of [snapshot, join(snapshot, 'assets')]) if (existsSync(path)) chmodSync(path, 0o700)
    rmSync(root, { recursive: true, force: true })
  }
})

test('a destination created during snapshot copying is preserved unchanged', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-helper-mode-destination-'))
  const source = join(root, 'source'), destination = join(root, 'snapshot'), marker = join(destination, 'external.txt')
  const makeDirectory = fs.mkdirSync
  try {
    mkdirSync(source, { mode: 0o700 })
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'helper-destination', title: 'Helper Destination', commands: [{ name: 'run', title: 'Run', mode: 'no-view' }] }))
    writeFileSync(join(source, 'run.js'), 'exports.default = () => {}\n')
    const install = new UserRaycastInstall(join(root, 'install'))
    const reviewed = install.prepare(source)
    install.approve(reviewed.digest); install.enable()
    fs.mkdirSync = ((...args: Parameters<typeof fs.mkdirSync>) => {
      if (args[0] === destination) {
        makeDirectory(destination, { mode: 0o755 })
        chmodSync(destination, 0o755)
        writeFileSync(marker, 'untouched destination\n')
      }
      return makeDirectory(...args)
    }) as typeof fs.mkdirSync
    syncBuiltinESMExports()
    assert.throws(() => install.snapshotTo(destination), { code: 'EEXIST' })
    assert.equal(readFileSync(marker, 'utf8'), 'untouched destination\n')
    assert.equal(statSync(destination).mode & 0o777, 0o755, 'A failed exclusive create never changes an existing directory')
  } finally {
    fs.mkdirSync = makeDirectory; syncBuiltinESMExports()
    rmSync(root, { recursive: true, force: true })
  }
})

test('failed helper permission copying preserves the review and closes the new file', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-helper-mode-copy-failure-'))
  const source = join(root, 'source'), installed = join(root, 'install')
  const chmodFile = fs.fchmodSync
  let descriptor: number | undefined
  try {
    mkdirSync(join(source, 'assets'), { recursive: true, mode: 0o700 })
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'helper-copy-failure', title: 'Helper Copy Failure', commands: [{ name: 'run', title: 'Run', mode: 'no-view' }] }))
    writeFileSync(join(source, 'run.js'), 'exports.default = () => {}\n')
    writeFileSync(join(source, 'assets/helper'), 'inert helper\n', { mode: 0o700 })
    chmodSync(join(source, 'assets/helper'), 0o700)
    const install = new UserRaycastInstall(installed)
    const selected = install.prepare(source)
    writeFileSync(join(source, 'run.js'), 'exports.default = () => 2\n')
    fs.fchmodSync = (fd, mode) => {
      if (mode === 0o700 && fs.fstatSync(fd).isFile()) { descriptor = fd; throw new Error('Fixture copy permission failure') }
      return chmodFile(fd, mode)
    }
    syncBuiltinESMExports()
    assert.throws(() => install.prepare(source), /Fixture copy permission failure/)
    assert.equal(install.status().candidate?.digest, selected.digest, 'An incomplete copy cannot replace the reviewed stage')
    assert.deepEqual(readdirSync(installed), ['stage'], 'The incomplete owned tree is removed')
    assert.ok(descriptor !== undefined)
    const opened = descriptor
    assert.throws(() => fs.fstatSync(opened), { code: 'EBADF' })
  } finally {
    fs.fchmodSync = chmodFile; syncBuiltinESMExports()
    rmSync(root, { recursive: true, force: true })
  }
})

test('a replacement snapshot directory survives a later copy failure', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-helper-mode-replacement-'))
  const source = join(root, 'source'), destination = join(root, 'snapshot'), moved = join(root, 'owned-snapshot')
  const marker = join(destination, 'external.txt'), open = fs.openSync
  let replaced = false
  try {
    mkdirSync(source, { mode: 0o700 })
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'helper-replacement', title: 'Helper Replacement', commands: [{ name: 'run', title: 'Run', mode: 'no-view' }] }))
    writeFileSync(join(source, 'run.js'), 'exports.default = () => {}\n')
    const install = new UserRaycastInstall(join(root, 'install'))
    const selected = install.prepare(source)
    install.approve(selected.digest); install.enable()
    fs.openSync = ((...args: Parameters<typeof fs.openSync>) => {
      if (!replaced && typeof args[0] === 'string' && args[0].startsWith(destination + '/')) {
        replaced = true
        renameSync(destination, moved)
        mkdirSync(destination, { mode: 0o755 }); chmodSync(destination, 0o755)
        writeFileSync(marker, 'replacement stays intact\n')
        throw new Error('Fixture replaced copy destination')
      }
      return open(...args)
    }) as typeof fs.openSync
    syncBuiltinESMExports()
    assert.throws(() => install.snapshotTo(destination), /Fixture replaced copy destination/)
    assert.equal(replaced, true)
    assert.equal(readFileSync(marker, 'utf8'), 'replacement stays intact\n')
    assert.equal(statSync(destination).mode & 0o777, 0o755)
    assert.equal(existsSync(moved), true, 'Unprovable moved custody is retained rather than recursively removed')
    assert.equal(install.status().digest, selected.digest)
  } finally {
    fs.openSync = open; syncBuiltinESMExports()
    rmSync(root, { recursive: true, force: true })
  }
})

test('directory normalization never follows a replacement link outside the snapshot', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-helper-mode-directory-link-'))
  const source = join(root, 'source'), destination = join(root, 'snapshot'), moved = join(root, 'owned-snapshot'), external = join(root, 'external')
  const makeDirectory = fs.mkdirSync
  let replaced = false
  try {
    mkdirSync(source, { mode: 0o700 }); mkdirSync(external, { mode: 0o755 }); chmodSync(external, 0o755)
    writeFileSync(join(external, 'external.txt'), 'untouched target\n')
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'helper-directory-link', title: 'Helper Directory Link', commands: [{ name: 'run', title: 'Run', mode: 'no-view' }] }))
    writeFileSync(join(source, 'run.js'), 'exports.default = () => {}\n')
    const install = new UserRaycastInstall(join(root, 'install'))
    const selected = install.prepare(source)
    install.approve(selected.digest); install.enable()
    fs.mkdirSync = ((...args: Parameters<typeof fs.mkdirSync>) => {
      const result = makeDirectory(...args)
      if (args[0] === destination) { replaced = true; renameSync(destination, moved); symlinkSync(external, destination, 'dir') }
      return result
    }) as typeof fs.mkdirSync
    syncBuiltinESMExports()
    let rejected = false
    try { install.snapshotTo(destination) } catch { rejected = true }
    assert.equal(replaced, true)
    assert.equal(statSync(external).mode & 0o777, 0o755, 'Normalization cannot chmod the replacement link target')
    assert.deepEqual(readdirSync(external), ['external.txt'], 'No copied command is written through the replacement link')
    assert.equal(readFileSync(join(external, 'external.txt'), 'utf8'), 'untouched target\n')
    assert.equal(rejected, true, 'Changed directory ownership refuses the copy')
  } finally {
    fs.mkdirSync = makeDirectory; syncBuiltinESMExports()
    rmSync(root, { recursive: true, force: true })
  }
})
