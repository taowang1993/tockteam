import { proofCliOptions } from './fixtures/raycast-proof-cli.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { launcherOriginalThemeTokens } from '../src/launcher-theme.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
// @ts-expect-error Reusable first-party packaged proof runner.
import { packagedProofScene } from '../scripts/raycast-packaged-desktop-proof.mjs'
// @ts-expect-error First-party direct Desktop scene.
import { prepareCollectionGridColorSvgProof, verifyCollectionGridColorSvgFixture, readGridColorSvgState, assertGridColorSvgPixels } from '../scripts/raycast-grid-color-svg-proof-scene.mjs'

test('Grid Color and SVG selects one exclusive packaged proof scene', () => {
  assert.equal(packagedProofScene({ collectionGridColorSvgOnly: true }), 'collection-grid-color-svg')
  for (const other of ['collectionGridArtworkOnly', 'collectionGridOnly', 'collectionChoicesOnly', 'submenuFormOnly', 'sdkEnvironmentOnly']) {
    assert.throws(() => packagedProofScene({ collectionGridColorSvgOnly: true, [other]: true }), /exclusive proof scene/u)
  }
})

test('Grid Color and SVG refuses disposable-install modes before reading a package', t => {
  for (const flags of [['--disposable-installed'], ['--disposable-installed', '--single-install']]) {
    const result = spawnSync(process.execPath, [
      resolve(import.meta.dirname, '../scripts/raycast-packaged-desktop-proof.mjs'),
      '--main-display-authorized', '--collection-grid-color-svg-only', '--package-proof=/absent/result.json', ...flags,
    ], proofCliOptions)
    t.diagnostic(JSON.stringify({ status: result.status, signal: result.signal, flags }))
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Grid Color and SVG requires the direct private signed app/u)
    assert.doesNotMatch(result.stderr, /ENOENT|Require a private package proof/u)
  }
})

test('the embedded color/SVG fixture is normally approved and rejects changed assets', t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-grid-color-svg-proof.noindex-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const fixture = join(root, 'fixture'), userData = join(root, 'user-data')
  mkdirSync(fixture, { mode: 0o700 }); mkdirSync(userData, { mode: 0o700 })
  const prepared = prepareCollectionGridColorSvgProof(fixture, userData)
  const state = new UserRaycastInstall(join(userData, 'launcher/user-raycast-install')).status()
  assert.deepEqual([state.installed, state.enabled, state.digest], [true, true, prepared.identity.digest])
  assert.deepEqual(readdirSync(fixture).sort(), ['assets', 'package.json', 'show.js'])
  assert.deepEqual(readdirSync(join(fixture, 'assets')), ['passive-header.svg'])
  const sha = (name: string) => createHash('sha256').update(readFileSync(join(fixture, name))).digest('hex')
  assert.equal(sha('package.json'), '7c9f42659ec7caf4eb22302590e90a331c454fedc7d80f96a3efa488f5fe118f')
  assert.equal(sha('show.js'), '2456a6563e3789f149589d959a81f87044cee83741857c19ec965391d8351b09')
  assert.equal(sha('assets/passive-header.svg'), 'cd453b0661c02535e152cd3c52fc0cc386accbf7d3bfbb5cb88192cdf13e5210')
  t.diagnostic(JSON.stringify({ digest: prepared.identity.digest, sourceSeal: prepared.identity.sourceSeal }))
  verifyCollectionGridColorSvgFixture(prepared)
  appendFileSync(join(fixture, 'assets/passive-header.svg'), '\n<!-- Changed fixture. -->\n')
  assert.throws(() => verifyCollectionGridColorSvgFixture(prepared), /Fixture file changed|Fixture digest changed/u)
})

test('the serialized paint reader inspects actual Grid DOM without module closures', async () => {
  const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { runScripts: 'outside-only' })
  const document = dom.window.document as Document
  document.documentElement.style.colorScheme = 'dark'
  for (const [name, value] of Object.entries(launcherOriginalThemeTokens('dark'))) document.documentElement.style.setProperty(name, value)
  const svg = 'data:image/svg+xml;base64,' + Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80"><rect width="120" height="80" fill="#258754"/></svg>').toString('base64')
  const root = { type: 'root', props: {}, children: [{ type: 'raycast-grid', props: { columns: 2 }, children: [
    { type: 'raycast-grid-item', props: { id: 'appearance-color', title: 'Appearance-Aware Color', contentColorLight: '#258754', contentColorDark: '#647ee5', contentColorAdjustContrast: false, contentTooltip: 'Appearance-Aware Color' }, children: [] },
    { type: 'raycast-grid-item', props: { id: 'normalizer-svg', title: 'Passive SVG Normalizer', contentLight: svg, contentDark: svg }, children: [] },
  ] }] }
  let listener: ((message: UserRaycastMessage) => void) | undefined
  const bridge = {
    userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => listener?.({ type: 'ready', extensionId: 'grid-color-svg-current-source-proof', sessionId: 'grid-proof-session', revision: 0, root }),
    userRaycastClose: async () => {}, userRaycastEvent: async () => {},
    onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  try {
    document.body.append(view.element)
    await new Promise(resolve => setImmediate(resolve))
    document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click()
    await new Promise(resolve => setImmediate(resolve))
    assert.ok(document.querySelector('[data-item-id="normalizer-svg"] img'), 'The actual renderer must create the SVG image before transport inspection')
    // page.evaluate serializes its function, so its DOM-realm evaluation cannot capture Node module variables.
    const evaluate = dom.window.Function('return (' + readGridColorSvgState.toString() + ')()')
    const state = evaluate()
    assert.equal(state.color.background, 'rgb(100, 126, 229)')
    assert.ok(state.svg)
  } finally { view.dispose(); dom.window.close() }
})

test('Grid Color and SVG sampled pixels allow consistent color-profile tolerance', () => {
  type Rgba = [number, number, number, number]
  type Sample = { name: string; rgba: Rgba }
  const samples = (mode: 'dark' | 'light', overrides: { swatch?: Rgba; green?: Rgba; blue?: Rgba } = {}): [Sample, Sample, Sample] => [
    { name: 'Appearance Color Center', rgba: overrides.swatch ?? (mode === 'dark' ? [100, 126, 229, 255] : [37, 135, 84, 255]) },
    { name: 'SVG Green Field', rgba: overrides.green ?? [37, 135, 84, 255] },
    { name: 'SVG Blue Circle', rgba: overrides.blue ?? [100, 126, 229, 255] },
  ]
  for (const mode of ['dark', 'light'] as const) {
    assert.doesNotThrow(() => assertGridColorSvgPixels(mode, samples(mode)))
    assert.doesNotThrow(() => assertGridColorSvgPixels(mode, samples(mode, { green: [36, 135, 84, 255] })), 'Accept the measured one-level SVG green difference in both appearances')
    const baseSwatch: Rgba = mode === 'dark' ? [100, 126, 229, 255] : [37, 135, 84, 255]
    for (const delta of [1, 2]) {
      const withinProfileTolerance: Rgba = [...baseSwatch]
      withinProfileTolerance[0] += delta
      assert.doesNotThrow(() => assertGridColorSvgPixels(mode, samples(mode, { swatch: withinProfileTolerance })))
    }
    const threeLevelSwatchDifference: Rgba = [...baseSwatch]
    threeLevelSwatchDifference[0] += 3
    assert.throws(() => assertGridColorSvgPixels(mode, samples(mode, { swatch: threeLevelSwatchDifference })))
  }
  assert.doesNotThrow(() => assertGridColorSvgPixels('dark', samples('dark', { green: [39, 135, 84, 255] })))
  assert.throws(() => assertGridColorSvgPixels('dark', samples('dark', { green: [40, 135, 84, 255] })))
  assert.doesNotThrow(() => assertGridColorSvgPixels('dark', samples('dark', { blue: [98, 126, 229, 255] })))
  assert.throws(() => assertGridColorSvgPixels('dark', samples('dark', { blue: [97, 126, 229, 255] })))
  assert.throws(() => assertGridColorSvgPixels('dark', samples('dark', { swatch: [100, 126, 229, 254] })))
  assert.throws(() => assertGridColorSvgPixels('dark', samples('dark', { green: [37, 135, 84, 254] })))
  const swappedNames = samples('dark')
  ;[swappedNames[0].name, swappedNames[1].name] = [swappedNames[1].name, swappedNames[0].name]
  assert.throws(() => assertGridColorSvgPixels('dark', swappedNames))
  const swappedColors = samples('dark')
  ;[swappedColors[1].rgba, swappedColors[2].rgba] = [swappedColors[2].rgba, swappedColors[1].rgba]
  assert.throws(() => assertGridColorSvgPixels('dark', swappedColors))
})
