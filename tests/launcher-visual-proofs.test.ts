import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const scripts = new URL('../scripts/', import.meta.url)
const source = (file: string) => readFileSync(new URL(file, scripts), 'utf8')

for (const [name, factory, files] of [
  ['first-use-browser', 'firstUseScene', [
    'built-in-dark.png', 'built-in-light.png', 'extensions-dark.png', 'extensions-light.png',
    'kaomoji-actions-dark.png', 'kaomoji-actions-light.png',
  ]],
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

test('profile comparisons detect changed bytes and refuse redirected parent directories', async t => {
  const { protectedProfileDigest } = await import(new URL('launcher-bundled-visual.mjs', scripts).href)
  const root = await realpath(await mkdtemp(join(tmpdir(), 'launcher-profile-proof-')))
  t.after(() => rm(root, { recursive: true, force: true }))
  const app = join(root, 'TockTeam-Desktop')
  const profile = join(app, 'dsh/profiles/desktop')
  await mkdir(profile, { recursive: true })
  const file = join(profile, 'settings.json')
  await writeFile(file, 'one')
  const before = await protectedProfileDigest(root)
  assert.equal(await protectedProfileDigest(root), before)
  await writeFile(file, 'two')
  assert.notEqual(await protectedProfileDigest(root), before)

  const outside = join(root, 'unrelated')
  await mkdir(outside)
  await writeFile(join(outside, 'trusted-raycast-state.json'), 'outside the profile')
  await symlink(outside, join(app, 'launcher'), 'junction')
  await assert.rejects(protectedProfileDigest(root), /redirected profile path/i)
})

test('framing a scrolled menu preserves its position through capture and failure', async () => {
  const { withBundledFrame } = await import(new URL('launcher-bundled-visual.mjs', scripts).href)
  const style: Record<string, string> = {}
  const body = {
    style,
    hasAttribute: () => Object.keys(style).length > 0,
    removeAttribute: () => { for (const key of Object.keys(style)) delete style[key] },
  }
  const page = { locator: (selector: string) => {
    assert.equal(selector, 'body')
    return { evaluate: (run: (element: typeof body) => void) => run(body) }
  } }
  let scrollTop = 47
  let framed = false
  const cdp = { send: async (method: string) => {
    // With a fluid body the viewport change makes the entire form fit, resetting scrollTop.
    if (style.height !== '475px' || style.width !== '750px') scrollTop = 0
    framed = method === 'Emulation.setDeviceMetricsOverride'
  } }
  const shoot = () => {
    assert.equal(framed, true)
    assert.equal(scrollTop, 47)
    assert.equal(style.transform, 'translate(381px, 237px)')
  }
  await withBundledFrame(page, cdp, shoot)
  await assert.rejects(withBundledFrame(page, cdp, () => { shoot(); throw new Error('capture failed') }), /capture failed/)
  assert.equal(framed, false)
  assert.equal(scrollTop, 47)
  assert.deepEqual(style, {})
  style.color = 'red'
  await assert.rejects(withBundledFrame(page, cdp, shoot), /Unexpected launcher body style/)
  assert.deepEqual(style, { color: 'red' })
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

test('Settings validates the same saved Translate view before publication as it captured', async () => {
  const { settingsCapturePixels } = await import(new URL('raycast-extension-settings-proof-scene.mjs', scripts).href)
  const frame = {
    route: '/settings/tocklauncher/extensions', extensionId: 'google-translate', title: 'Google Translate',
    visible: true, saved: true, advancedExpanded: true, viewport: [1512, 949, 2],
    colorScheme: 'dark', skin: null, bodySkin: null,
  }
  const header = Buffer.alloc(33)
  header.set(Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex'))
  header.writeUInt32BE(3024, 16)
  header.writeUInt32BE(1898, 20)
  assert.deepEqual(settingsCapturePixels(frame, header), [3024, 1898])
  for (const change of [
    { title: 'Can I Use' }, { route: '/settings' }, { saved: false }, { visible: false }, { skin: 'saved' },
    { advancedExpanded: false }, { extensionId: 'kaomoji-search' }, { viewport: [750, 475, 2] },
  ]) assert.throws(() => settingsCapturePixels({ ...frame, ...change }, header))
  header.writeUInt32BE(750, 16)
  assert.throws(() => settingsCapturePixels(frame, header))
})

test('Settings uses a guarded, owned Electron endpoint and checks its receipt before using it', async () => {
  const file = 'launcher-extension-settings-proof.mts'
  const driver = source(file)
  assert.doesNotMatch(driver, /node:child_process|process\.kill|playwright-cli|remote-debugging-port|app\.setPath|failure\.png/)
  assert.match(driver, /pi\.extended-display\.electron/)
  assert.match(driver, /registerWorkbenchLauncherIpcHandlers/)
  assert.match(driver, /publishTrustedRaycastProofExclusive/)
  const { assertSettingsOwner } = await import(new URL(file, scripts).href)
  const expected = { id: 'sample', pid: 63, displayId: 8, port: 43991, birth: 'mock-birth' }
  const observed = {
    id: expected.id, pid: expected.pid, ready: true, port: expected.port, display: { id: 8 },
    events: [{ visible: true, focused: false, displayId: 8 }],
    processSnapshot: { version: 1, rootPid: 63, rootBirth: 'mock-birth', processes: [{ pid: 63, group: 63, birth: 'mock-birth' }] },
  }
  assert.equal(assertSettingsOwner(expected, observed), 'http://127.0.0.1:43991')
  for (const change of [
    { id: 'another' }, { pid: 24 }, { ready: false }, { error: 'stopped' }, { port: 43992 },
    { display: { id: 11 } }, { events: [{ visible: true, focused: true, displayId: 8 }] },
    { events: [{ visible: true, focused: false, displayId: 11 }] },
    { processSnapshot: { ...observed.processSnapshot, rootBirth: 'replacement' } },
    { processSnapshot: { ...observed.processSnapshot, processes: [] } },
  ]) assert.throws(() => assertSettingsOwner(expected, { ...observed, ...change }))
})

test('obsolete standalone invocations cannot report a successful screenshot run', () => {
  for (const [script, owner] of [
    ['trusted-raycast-first-use-browser-proof.mts', '--first-use'],
    ['trusted-raycast-preference-keyboard-proof.mts', '--preference-keyboard'],
    ['trusted-raycast-kaomoji-electron-proof.mts', 'runInstalledBundledVisual'],
    ['trusted-raycast-can-i-use-electron-proof.mts', 'runInstalledBundledVisual'],
    ['launcher-extension-settings-proof.mts', 'prepareExtensionSettingsProof'],
  ] as const) {
    const file = fileURLToPath(new URL(script, scripts))
    // Deny child processes and filesystem writes even if a launcher is accidentally reintroduced.
    const run = spawnSync(process.execPath, ['--permission', '--allow-fs-read=*', file], { encoding: 'utf8', timeout: 10_000 })
    assert.ifError(run.error)
    assert.equal(run.status, 1, script)
    assert.ok(run.stderr.includes(owner), run.stderr)
  }
})

test('every retired launcher proof delegates teardown to an owner', () => {
  for (const file of [
    'launcher-extension-settings-proof.mts', 'trusted-raycast-first-use-browser-proof.mts',
    'trusted-raycast-preference-keyboard-proof.mts', 'trusted-raycast-kaomoji-electron-proof.mts',
    'trusted-raycast-can-i-use-electron-proof.mts', 'user-raycast-main-display-proof.mjs',
  ]) assert.doesNotMatch(source(file), /process\.kill\s*\(|\.kill\(\s*['"]SIG/u, file)
})
