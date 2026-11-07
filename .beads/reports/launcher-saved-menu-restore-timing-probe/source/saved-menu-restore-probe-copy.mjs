import assert from 'node:assert/strict'
import { closeSync, fsyncSync, mkdirSync, openSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkedFile, directoryPin } from './saved-menu-snapshot-custody-prepare.mjs'

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const source = '/Users/taowang/projects/tockteam/src'
const menus = 'user-raycast-desktop-menus.ts'
const catalog = 'user-raycast-catalog.ts'
const install = 'user-raycast-install.ts'
const pins = {
  [menus]: [7430, '2b639a8e1fda509a5526d4d0705d7dfe3f99d71044028db5bc87c20211ed5a69'],
  [catalog]: [22445, '6f5edc7f1d36ff2fd21b7384b842c1edae74ed0137cb6d5661393a6d2b754aa4'],
  [install]: [62476, '85dbef9d7b68cd779828157d3522bffc44e3dec023bdea07c9183f330f7ab010'],
}

function splice(body, before, after) {
  const start = body.indexOf(before)
  assert.ok(start >= 0 && start === body.lastIndexOf(before), `Uncertain probe splice: ${before}`)
  return body.slice(0, start) + after + body.slice(start + before.length)
}

function instrumentMenus(body) {
  const before = '      const checked = new Map<string, UserRaycastSavedMenuSnapshot>()'
  const after = '\n      return current()\n    },'
  const start = body.indexOf(before), finish = body.indexOf(after, start)
  assert.ok(start >= 0 && finish > start && finish === body.lastIndexOf(after))
  const finalBody = body.slice(start, finish + '\n      return current()'.length)
  assert.doesNotMatch(finalBody, /\bawait\b/u)
  let measured = splice(finalBody, 'value = options.catalog.savedMenuSnapshot(item.id)',
    "value = probe.measure('catalog', () => options.catalog.savedMenuSnapshot(item.id))")
  measured = splice(measured, '      for (const item of verified) {',
    "      probe.end(activeSpan)\n      activeSpan = probe.start('publication')\n      for (const item of verified) {")
  measured = splice(measured, 'try { create(item.target, item.saved, item.icon) }',
    "try { probe.measure('controller', () => create(item.target, item.saved, item.icon)) }")
  return splice(body, finalBody, [
    "      const finalSpan = probe.start('final')",
    "      let activeSpan = probe.start('validation')",
    '      try {',
    ...measured.split('\n').map(line => `  ${line}`),
    '      } finally {',
    '        probe.end(activeSpan)',
    '        probe.end(finalSpan)',
    '      }',
  ].join('\n'))
}

function instrumentCatalog(body) {
  return splice(body, [
    '    const snapshot = this.installation(id).savedMenuSnapshot()',
    '    if (snapshot) this.assertNamespace(id, snapshot)',
  ].join('\n'), [
    "    const installation = probe.measure('lookup', () => this.installation(id))",
    "    const snapshot = probe.measure('install', () => installation.savedMenuSnapshot())",
    "    if (snapshot) probe.measure('namespace', () => this.assertNamespace(id, snapshot))",
  ].join('\n'))
}

function instrumentInstall(body) {
  body = splice(body, "const files = readFiles(directory), selection = files.get('selection.json')",
    "const files = probe.measure('files', () => readFiles(directory)), selection = files.get('selection.json')")
  body = splice(body, 'digest: verifiedDigest ?? digestFiles(files),',
    "digest: verifiedDigest ?? probe.measure('digest', () => digestFiles(files)),")
  const declaration = '  savedMenuSnapshot(): UserRaycastSavedMenuSnapshot | undefined {\n'
  const reads = "    const snapshot = this.inspectSnapshot(this.path('current')), decision = this.readDecision()"
  body = splice(body, declaration + reads,
    declaration + "    const snapshot = this.inspectSnapshot(this.path('current')), decision = probe.measure('trust', () => this.readDecision())")
  return splice(body, 'const records = this.snapshotMenuRecords(snapshot)',
    "const records = probe.measure('state', () => this.snapshotMenuRecords(snapshot))")
}

const instruments = { [menus]: instrumentMenus, [catalog]: instrumentCatalog, [install]: instrumentInstall }

function copySource(name) {
  const path = join(source, name), [size, sha256] = pins[name]
  const original = checkedFile(path, size)
  assert.equal(original.bytes, size)
  assert.equal(original.sha256, sha256)
  const relocated = original.content.toString('utf8').replace(
    /^(import .+ from ')\.\/([a-z0-9-]+\.ts)(')$/gmu,
    (line, prefix, specifier, quote) => Object.hasOwn(pins, specifier) ? line : prefix + pathToFileURL(join(source, specifier)).href + quote,
  )
  return "import { probe } from './restore-timing-instance.mjs'\n" + instruments[name](relocated)
}

function fixtureOwner(root) {
  const pin = directoryPin(root, true)
  return { path: root, canonical: root, dev: String(pin.dev), ino: String(pin.ino), uid: String(pin.uid), mode: pin.mode }
}

export function emitRestoreTimingProbe(root, owner, maxSpans = 2048) {
  assert.equal(dirname(root), work)
  assert.match(basename(root), /^tockteam-user-raycast-roster-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\.noindex$/u)
  assert.deepEqual(owner, fixtureOwner(root))
  assert.ok(Number.isSafeInteger(maxSpans) && maxSpans > 0 && maxSpans <= 2048)

  const inputs = Object.keys(pins).map(name => [name, copySource(name)])
  const instance = 'restore-timing-instance.mjs'
  const recorder = pathToFileURL(join(work, 'saved-menu-restore-timing.mjs')).href
  inputs.push([instance, `import { createRestoreTiming } from ${JSON.stringify(recorder)}\nexport const probe = createRestoreTiming(() => performance.now(), ${maxSpans})\n`])

  const probeDir = join(root, 'probe')
  assert.deepEqual(fixtureOwner(root), owner)
  mkdirSync(probeDir, { mode: 0o700 })
  const probePin = directoryPin(probeDir, true)
  assert.equal(probePin.mode & 0o777, 0o700)
  for (const [name, contents] of inputs) {
    assert.deepEqual(fixtureOwner(root), owner)
    assert.deepEqual(directoryPin(probeDir, true), probePin)
    const path = join(probeDir, name), bytes = Buffer.from(contents)
    const fd = openSync(path, 'wx', 0o600)
    try {
      writeFileSync(fd, bytes)
      fsyncSync(fd)
    } finally { closeSync(fd) }
    const written = checkedFile(path, bytes.length)
    assert.equal(Number(written.identity.mode) & 0o777, 0o600)
    assert.ok(written.content.equals(bytes))
  }
  assert.deepEqual(fixtureOwner(root), owner)
  assert.deepEqual(directoryPin(probeDir, true), probePin)
  return Object.freeze({
    catalogPath: join(probeDir, catalog), menusPath: join(probeDir, menus),
    timingPath: join(probeDir, instance), installPath: join(probeDir, install),
  })
}
