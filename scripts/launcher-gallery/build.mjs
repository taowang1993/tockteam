// Render an offline, portable page. The catalog pins both archived generations.
// An empty history is permitted only for newly approved state IDs.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import catalog from './catalog.json' with { type: 'json' }
import native from './native.json' with { type: 'json' }

export const root = resolve(import.meta.dirname, '../..')
export const gallery = join(root, '.agents/uiux/tocklauncher')
export const scopes = [...new Set(catalog.map(state => state.scope))]
export const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const modes = ['light', 'dark']
const viewport = { width: 1512, height: 949 }
const sizes = { main: [750, 475], settings: [1120, 780], alert: [520, 420], hud: [640, 160], permissions: [520, 228] }
const json = async path => JSON.parse(await readFile(path, 'utf8'))
const idPattern = /^[a-z0-9-]+$/u

export function validateScope(scope, ids, { rows, surface, scale, skinId, viewport: actual }, exit) {
  assert.deepEqual(exit.remaining, [], 'The browser is still running')
  assert.deepEqual(exit.issues, [], 'Capture failed for ' + scope)
  assert.deepEqual(actual, viewport)
  assert.equal(scale, 2)
  assert.equal(skinId, null)
  const [width, height] = sizes[scope]
  assert.deepEqual(surface, {
    width, height, left: Math.floor((viewport.width - width) / 2), top: Math.floor((viewport.height - height) / 2),
  })
  const expected = new Set(ids)
  const result = new Map()
  for (const row of rows) {
    const { id, title, group, mode, command, preview, windowState } = row
    assert.ok(expected.has(id) && idPattern.test(id) && modes.includes(mode), 'Unexpected capture ' + id)
    assert.equal(row.file, id + '-' + mode + '.png')
    assert.match(row.hash, /^[0-9a-f]{64}$/u)
    assert.ok(!row.error && title?.trim() && group?.trim() && row.text?.trim(), 'Missing content in ' + row.file)
    assert.equal(!!preview, scope === 'permissions')
    if (preview) assert.match(row.text, /Permission Message Preview/u)
    if (group === 'Linear') assert.ok(command && idPattern.test(command))
    const route = ['main','settings'].includes(scope) ? '/launcher.html' : '/' + id + '-' + mode + '.html'
    assert.deepEqual(windowState, { mode, route, width, height })
    assert.deepEqual(row.observed, { scheme: mode, broken: 0, skin: null })
    const meta = { id, group, title, command, preview, ...viewport, surface, scale }
    const state = result.get(id) ?? { meta }
    assert.deepEqual(state.meta, meta)
    assert.ok(!state[mode], 'Duplicate ' + row.file)
    state[mode] = row
    result.set(id, state)
  }
  assert.equal(rows.length, ids.length * 2)
  assert.deepEqual(new Set(result.keys()), expected)
  return result
}

export function checkPNG(bytes, hash, path) {
  assert.equal(digest(bytes), hash, 'Digest mismatch for ' + path)
  assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
}

export async function buildGallery(work, date, nativeDir = join(gallery, 'screenshots/mac')) {
  assert.match(date, /^\d{4}-\d\d-\d\d$/u)
  const output = join(work, 'stage')
  await mkdir(output)
  await mkdir(join(output, 'screenshots'))
  for (const name of ['current', 'mac']) await mkdir(join(output, 'screenshots', name))
  const states = [], files = new Map(), receipts = {}
  async function include(source, path, hash, full = true) {
    assert.ok(!files.has(path), 'Duplicate screenshot ' + path)
    const bytes = await readFile(source)
    const pixels = checkPNG(bytes, hash, source)
    if (full) assert.deepEqual(pixels, [3024, 1898])
    await writeFile(join(output, path), bytes, { flag: 'wx' })
    files.set(path, hash)
    return pixels
  }
  for (const scope of scopes) {
    const dir = join(work, 'round-' + scope)
    const report = await json(join(dir, 'captures.json'))
    const exit = await json(join(dir, 'exit.json'))
    const approved = catalog.filter(state => state.scope === scope)
    const rows = validateScope(scope, approved.map(state => state.id), report, exit)
    receipts[scope] = {
      version: report.version, surface: report.surface, count: report.rows.length, pid: exit.pid, retired: exit.retired.length,
      remaining: exit.remaining, issues: exit.issues, resources: digest(JSON.stringify(report.resources)),
    }
    for (const entry of approved) {
      const row = rows.get(entry.id)
      const labels = [...new Set(modes.map(mode => row[mode].text))]
      const state = { ...row.meta, labels, now: {}, before: {}, original: {}, changed: false }
      for (const mode of modes) {
        const { file, hash } = row[mode]
        const [baseline, previous] = entry[mode] ?? []
        if (baseline) {
          const path = 'screenshots/' + file
          await include(join(gallery, path), path, baseline)
          state.before[mode] = path
          if (previous === baseline) state.original[mode] = path
          else if (previous) {
            const old = 'screenshots/before-' + file
            await include(join(gallery, old), old, previous)
            state.original[mode] = old
          }
          if (baseline !== hash) state.changed = true
        }
        const shot = join(dir, file)
        if (hash === baseline || hash === previous) {
          checkPNG(await readFile(shot), hash, shot)
          state.now[mode] = hash === baseline ? state.before[mode] : state.original[mode]
        } else {
          const path = 'screenshots/current/' + file.slice(0,-4) + '-' + hash.slice(0,16) + '.png'
          await include(shot, path, hash)
          state.now[mode] = path
        }
      }
      states.push(state)
    }
  }
  for (const { id, title, labels, sha256, report } of native) {
    assert.match(id, idPattern)
    const linear = id.startsWith('linear-')
    const path = 'screenshots/mac/' + id + '.png'
    const [w, h] = await include(join(nativeDir, id + '.png'), path, sha256, false)
    const size = { width: w / 2, height: h / 2 }
    states.push({
      id, title, group: linear ? 'Linear' : 'Mac Menus', command: linear ? 'unread-notifications' : undefined,
      ...size, surface: { ...size, left: 0, top: 0 }, scale: 2, native: true, captured: report.slice(0,10),
      now: { native: path }, before: {}, original: {}, changed: false, labels: [labels],
    })
  }
  assert.equal(new Set(states.map(s => s.id)).size, states.length)
  assert.equal(states.filter(s => s.before.light && s.before.dark).length, 153)
  assert.equal(states.filter(s => s.original.light && s.original.dark).length, 151)
  const groups = [...new Set(states.map(s => s.group))]
  states.sort((a,b) => groups.indexOf(a.group) - groups.indexOf(b.group))
  const template = await readFile(join(import.meta.dirname, 'index.html'), 'utf8')
  const icon = await readFile(join(root, 'assets/tockteam-logo.svg'), 'base64')
  const html = template.replace('APP_ICON', icon).replace('REVIEW_DATE', date)
    .replace('/*CAPTURES*/[]', () => JSON.stringify(states).replaceAll('<', '\\u003c'))
  await writeFile(join(output, 'tocklauncher.html'), html, { flag: 'wx' })
  return { output, files, receipts, html, date, states }
}
