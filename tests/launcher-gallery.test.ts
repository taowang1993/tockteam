import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const gallery = new URL('../.agents/uiux/tocklauncher/', import.meta.url)
const page = readFileSync(new URL('tocklauncher.html', gallery), 'utf8')
type Shots = Partial<Record<'light' | 'dark' | 'native', string>>
type State = {
  id: string
  group: string
  title: string
  command?: string
  native?: boolean
  captured?: string
  preview?: boolean
  labels: string[]
  now: Shots
  before: Shots
  original: Shots
  changed: boolean
}
const states: State[] = JSON.parse(page.match(/^const states = (.+)$/mu)![1]!)
const source = new URL('../scripts/launcher-gallery/', import.meta.url)
const catalog: { id: string, light?: string[], dark?: string[] }[] = JSON.parse(readFileSync(new URL('catalog.json', source), 'utf8'))
const menus: { id: string, sha256: string, source: string, report: string }[] = JSON.parse(readFileSync(new URL('native.json', source), 'utf8'))

test('the gallery shows the filtered root Actions menu in both appearances', () => {
  const filtered = states.find(state => state.id === 'search-actions-filtered')
  assert.ok(filtered, 'The filtered main search menu is missing')
  assert.deepEqual(Object.keys(filtered.now).sort(), ['dark', 'light'])
  assert.match(filtered.labels.join(' '), /Copy Path/)
})

test('every Linear command has a named example, with native evidence separate from previews', () => {
  const commands = ['search-issues', 'assigned-issues', 'created-issues', 'active-cycle', 'search-projects',
    'search-custom-views', 'search-documents', 'notifications', 'favorites', 'create-issue', 'create-project',
    'create-issue-for-myself', 'quick-add-comment-to-issue', 'unread-notifications']
  for (const command of commands) {
    assert.ok(states.some(state => state.command === command && state.id === 'linear-' + command), command)
  }
  const native = states.filter(s => s.native)
  assert.ok(native.some(s => s.command === 'unread-notifications' && s.labels.join('').includes('Mark All as Read')))
  assert.ok(native.every(s => Object.keys(s.now).join() === 'native' && s.captured))
  for (const id of ['finder-denied', 'selected-text', 'paste']) {
    assert.ok(states.find(s => s.id === 'permission-' + id)?.preview, id)
  }
})

test('all 153 December pairs and the 151 older comparisons remain available', () => {
  assert.equal(states.filter(s => s.before.light && s.before.dark).length, 153)
  assert.equal(states.filter(s => s.original?.light && s.original?.dark).length, 151)
  assert.equal(new Set(states.map(state => state.id)).size, states.length)
})

test('focus after closing Actions, a language update, and the open Brief Mode menu are included', () => {
  for (const id of ['keyboard-search-selection', 'keyboard-actions-locale', 'bundled-can-i-use-brief']) {
    const state = states.find(s => s.id === id)
    assert.ok(state?.now.dark && state?.now.light, id)
  }
})

test('every gallery capture has the expected size, appearance, and file contents', () => {
  const index = new Map(states.map(s => [s.id, s]))
  assert.equal(index.size, catalog.length + menus.length)
  function hash(path: string | undefined, native = false) {
    assert.ok(path)
    assert.match(path, /^screenshots\/(?:(?:mac|current)\/)?[a-z0-9-]+\.png$/u)
    const data = readFileSync(new URL(path, gallery))
    assert.equal(data.subarray(0,8).toString('hex'), '89504e470d0a1a0a')
    if (!native) assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20)], [3024,1898])
    return createHash('sha256').update(data).digest('hex')
  }
  for (const item of catalog) {
    const state = index.get(item.id)
    assert.ok(state && !state.native, item.id)
    let changed = false
    for (const mode of ['dark','light'] as const) {
      const [december, earlier] = item[mode] ?? []
      const photo: string | undefined = state.now[mode]
      const current = hash(photo)
      if (december) assert.equal(hash(state.before[mode]), december)
      else assert.equal(state.before[mode], undefined)
      if (earlier) assert.equal(hash(state.original[mode]), earlier)
      else assert.equal(state.original[mode], undefined)
      if (current !== december && current !== earlier) {
        assert.equal(photo, 'screenshots/current/' + item.id + '-' + mode + '-' + current.slice(0,16) + '.png')
      }
      if (december && current !== december) changed = true
    }
    assert.equal(state.changed, changed)
  }
  for (const menu of menus) {
    const state = index.get(menu.id)
    assert.equal(state?.native, true)
    assert.equal(hash(state?.now.native, true), menu.sha256)
  }
})

test('the distributed page matches the reusable offline template', () => {
  const template = readFileSync(new URL('index.html', source), 'utf8')
  const published = page.replace(/^const states = .+$/mu, 'const states = /*CAPTURES*/[]')
    .replace(/data:image\/svg\+xml;base64,[^"]+/u, 'data:image/svg+xml;base64,APP_ICON')
    .replace(/const updated = '\d{4}-\d\d-\d\d'/u, "const updated = 'REVIEW_DATE'")
  assert.ok(published === template, 'Regenerate the gallery after editing the template')
})

test('each Mac crop matches the dated capture record and uses only sample data', () => {
  for (const { id, source, report, sha256 } of menus) {
    const folder = new URL('../.beads/reports/' + report + '/', import.meta.url)
    const record = (name: string) => JSON.parse(readFileSync(new URL(name, folder), 'utf8'))
    const state = states.find(s => s.id === id)
    assert.equal(state?.captured, report.slice(0, 10))
    assert.equal(state?.now.native, 'screenshots/mac/' + id + '.png')
    if (report.endsWith('release-verification')) {
      const linear = record('installed-linear-samples.json')
      assert.equal(linear.liveAccountUsed, false)
      assert.equal(linear.screenshots.imageSha256[source], sha256)
    } else if (report.endsWith('menu-actions')) {
      assert.equal(record('result.json').images[source.slice(0,-4)].sha256, sha256)
    } else {
      assert.equal(record('manifest.json').sha256[source], sha256)
    }
  }
})
