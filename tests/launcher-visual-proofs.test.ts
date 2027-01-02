import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

const scripts = new URL('../scripts/', import.meta.url)
const source = (file: string) => readFileSync(new URL(file, scripts), 'utf8')

for (const [name, factory, files] of [
  ['first-use-browser', 'firstUseScene', ['built-in-dark.png', 'built-in-light.png', 'extensions-dark.png', 'extensions-light.png']],
  ['preference-keyboard', 'preferenceKeyboardScene', []],
] as const) {
  test(`bundled ${name} uses the shared isolated browser without a second launcher`, async () => {
    const path = `trusted-raycast-${name}-proof.mts`
    // Never import the old self-launching tools when checking the migration.
    assert.equal(/node:child_process|node:http|process\.kill|playwright-cli|mkdtemp/.test(source(path)), false)
    assert.ok(source('user-raycast-submenu-browser-proof.mjs').includes(`./${path}`))
    const scene = (await import(new URL(path, scripts).href))[factory]('/sample/captures')
    assert.deepEqual([...scene.files].sort(), files)
    assert.ok(scene.source.includes('src/'))
    assert.ok(scene.check.includes('pageerror') && scene.check.includes('console'))
    assert.ok(scene.check.includes('1512') && scene.check.includes('949') && scene.check.includes('devicePixelRatio'))
    assert.ok(scene.check.includes('location.pathname') && scene.check.includes('tockteamSkin'))
    for (const file of files) assert.ok(scene.check.includes(JSON.stringify(join('/sample/captures', file))))
  })
}

for (const [name, factory, count] of [
  ['can-i-use', 'runCanIUseVisual', 4],
  ['kaomoji', 'runKaomojiVisual', 9],
] as const) {
  test(`bundled ${name} consumes an owned signed session and declares all screenshots`, async () => {
    const path = `trusted-raycast-${name}-electron-proof.mts`
    assert.equal(/node:child_process|process\.kill|playwright-cli|mkdtemp|connectOverCDP|\.launch\(/.test(source(path)), false)
    const scene = await import(new URL(path, scripts).href)
    assert.equal(typeof scene[factory], 'function')
    assert.equal(new Set(scene.screenshots).size, count)
    assert.equal(scene.screenshots.length, count)
    for (const key of scene.screenshots) assert.match(key, /^[a-z-]+-(?:dark|light)\.png$/)
  })
}

test('installed scenes reject the wrong renderer, stale UI, unapproved theme or off-screen content', async () => {
  const { verifyBundledFrame } = await import(new URL('launcher-bundled-visual.mjs', scripts).href)
  const route = 'file:///tmp/Test.app/Contents/Resources/app.asar/dist/launcher.html'
  const state = {
    route, ready: true, visible: true, matches: true, isolated: true, skin: null, bodySkin: null,
    root: [381, 237, 750, 475], viewport: [1512, 949, 2], colorScheme: 'dark', overflow: 0,
  }
  verifyBundledFrame(state, route, 'dark')
  for (const change of [
    { route: route + '?other' }, { ready: false }, { visible: false }, { matches: false },
    { isolated: false }, { skin: 'saved' }, { bodySkin: 'saved' }, { overflow: 15 },
    { colorScheme: 'light' }, { viewport: [1512, 949, 1] }, { root: [0, 0, 750, 475] },
  ]) assert.throws(() => verifyBundledFrame({ ...state, ...change }, route, 'dark'))
  verifyBundledFrame({ ...state, colorScheme: 'light' }, route, 'light')
})

test('installed scenes accept only a complete ordered screenshot set from the selected command', async () => {
  const { bundledScene, verifyBundledImages } = await import(new URL('launcher-bundled-visual.mjs', scripts).href)
  for (const id of ['toString', '../kaomoji', '', 'all']) assert.throws(() => bundledScene(id))
  const names = [...bundledScene('can-i-use').screenshots]
  verifyBundledImages('can-i-use', names)
  for (const order of [names.slice(1), [...names].reverse(), [...names, 'other.png'], [names[0], ...names.slice(0, -1)]]) {
    assert.throws(() => verifyBundledImages('can-i-use', order))
  }
  assert.throws(() => verifyBundledImages('kaomoji', names))
})
