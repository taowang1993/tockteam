import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { validateScope } from '../scripts/launcher-gallery/build.mjs'

const surface = { width: 750, height: 475, left: 381, top: 237 }
const profile = { viewport: { width: 1512, height: 949 }, surface, skinId: null, scale: 2 }
const exit = { remaining: [], issues: [] }
const capture = mode => ({
  mode, id: 'home', title: 'Home', group: 'Search', text: 'Recent',
  windowState: { width: 750, height: 475, route: '/launcher.html', mode },
  file: 'home-' + mode + '.png', hash: '0'.repeat(64), observed: { scheme: mode, broken: 0, skin: null },
})
const verify = (light = {}, dark = {}, overrides = {}, ended = exit) =>
  validateScope('main', ['home'], {
    ...profile, rows: [{ ...capture('light'), ...light }, { ...capture('dark'), ...dark }], ...overrides,
  }, ended)

test('a missing browser verifier stops the gallery before creating the capture workspace', () => {
  // Use an existing file as the temp root so even a broken preflight cannot start a capture.
  const file = import.meta.filename
  const result = spawnSync(process.execPath, ['scripts/launcher-gallery/refresh.mjs'], {
    env: { ...process.env, PATH: '', TMPDIR: file, TEMP: file, TMP: file },
    encoding: 'utf8', timeout: 10_000,
  })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /playwright-cli.*PATH/u)
  assert.doesNotMatch(result.stdout, /Isolated workspace/u)
})

test('a render needs the exact approved state in both appearances', () => {
  verify()
  for (const delta of [capture('light'), { text: ' ' },
    { id: 'other' }, { file: '../home-dark.png' }, { title: 'Something Else' }, { error: 'Partial' },
    { preview: true }, { observed: { scheme: 'light', broken: 0, skin: null } },
    { windowState: { ...capture('dark').windowState, route: '/wrong.html' } }]) {
    assert.throws(() => verify({}, delta))
  }
  assert.throws(() => verify({}, {}, { rows: [capture('light')] }))
})

test('bad geometry, a skin, failed checks and a remaining process all block publication', () => {
  for (const bad of [{ scale: 1 }, { surface: { ...surface, left: 0 } }, { skinId: 'night' }]) {
    assert.throws(() => verify({}, {}, bad))
  }
  for (const bad of [{ issues: ['broken'] }, { remaining: [1] }]) {
    assert.throws(() => verify({}, {}, {}, { ...exit, ...bad }))
  }
})

test('a conflicting image or concurrent edit keeps the original page and assets intact', async t => {
  const { publish } = await import('../scripts/launcher-gallery/publish.mjs')
  const { digest } = await import('../scripts/launcher-gallery/build.mjs')
  const { mkdtemp, mkdir, readFile, writeFile, readdir, rm } = await import('node:fs/promises')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const root = await mkdtemp(join(tmpdir(), 'gallery-check-'))
  t.after(async () => {
    await rm(root, { recursive: true })
    await assert.rejects(readFile(root), { code: 'ENOENT' })
  })
  const output = join(root, 'stage'), dest = join(root, 'gallery')
  const file = 'screenshots/current/a-dark-' + digest('asset').slice(0,16) + '.png'
  const second = 'screenshots/current/b-dark-' + digest('sample').slice(0,16) + '.png'
  for (const dir of [dest,output]) await mkdir(join(dir, 'screenshots/current'), { recursive: true })
  const previous = join(dest, 'tocklauncher.html')
  await writeFile(previous, 'old')
  await writeFile(join(output, file), 'asset')
  await writeFile(join(output, second), 'sample')
  await writeFile(join(dest, second), 'external')
  const result = { output, html: 'new', files: new Map([[file, digest('asset')], [second, digest('sample')]]) }
  await assert.rejects(publish(result, digest('old'), dest), /conflict/i)
  assert.equal(await readFile(previous, 'utf8'), 'old')
  assert.equal(await readFile(join(dest, second), 'utf8'), 'external')
  assert.deepEqual(await readdir(join(dest,'screenshots/current')), [second.split('/').pop()])
  await assert.rejects(publish(result, digest('other'), dest), /changed/i)
  result.files.delete(second)
  const replaced = 'screenshots/current/replaced-light-' + digest('expected').slice(0,16) + '.png'
  result.files.set(replaced, digest('expected'))
  await writeFile(join(output, replaced), 'different')
  await assert.rejects(publish(result, digest('old'), dest), /changed after review/i)
  assert.equal(await readFile(previous, 'utf8'), 'old')
  assert.deepEqual(await readdir(join(dest,'screenshots/current')), [second.split('/').pop()])
  result.files.delete(replaced)
  await publish(result, digest('old'), dest)
  assert.equal(await readFile(previous, 'utf8'), 'new')
  assert.equal(await readFile(join(dest,file), 'utf8'), 'asset')
})
