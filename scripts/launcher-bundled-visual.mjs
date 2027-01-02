import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, mkdir, open, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolveLauncherBounds } from '../src/launcher-window-controller.ts'
import { readTrustedRaycastBuildIdentity } from '../src/trusted-raycast-artifact-admission.ts'
import { trustedRaycastDescriptors } from '../src/trusted-raycast-descriptors.ts'
import { trustedRaycastDataPaths } from '../src/trusted-raycast-paths.ts'
import { pngDimensions } from './capture-tocktutor.mjs'
import { observeOwnedChild } from './trusted-raycast-process.mjs'
import { publishTrustedRaycastProofExclusive } from './trusted-raycast-proof-publication.ts'
import * as kaomoji from './trusted-raycast-kaomoji-electron-proof.mts'
import * as canIUse from './trusted-raycast-can-i-use-electron-proof.mts'

const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const metrics = { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false }

// Pin the effect guards and reviewed child programs independently of the renderer being tested.
export const reviewedMainSha256 = '37369d692b82744ddd67c47db662800682958405d174e29ce8ea01eecc650d43'
const children = [
  ['google-translate', 'trusted-raycast', '16ff54d2149d8bf00e7c3d940f0f911c2f655fda0d2b96b497bc76469132fb40'],
  ['kaomoji-search', 'trusted-raycast-kaomoji', 'b99bf513f7d5fb6c93942efc874cc13016727c9a80a84d104a9a20590130963a'],
  ['can-i-use', 'trusted-raycast-can-i-use', 'c3056d494acf6de5a90715ac2de3c4866290b088792a9e2121b6dcd96981408a'],
]

export function verifyBundledPrograms(app) {
  for (const [id, directory, expected] of children) {
    const identity = readTrustedRaycastBuildIdentity(join(app, 'Contents/Resources/app.asar.unpacked/dist', directory), trustedRaycastDescriptors[id])
    assert.equal(identity.childSha256, expected, id)
  }
}

export function bundledScene(id) {
  if (id === 'kaomoji') return { run: kaomoji.runKaomojiVisual, screenshots: kaomoji.screenshots }
  if (id === 'can-i-use') return { run: canIUse.runCanIUseVisual, screenshots: canIUse.screenshots }
  throw new Error('Unknown installed visual scene')
}

export function verifyBundledImages(id, names) {
  assert.deepEqual(names, bundledScene(id).screenshots)
}

// Compare hashes only. Never copy the user's profile or follow links into other directories.
export async function protectedProfileDigest(applicationSupport = join(homedir(), 'Library/Application Support')) {
  const hash = createHash('sha256')
  async function inspect(path) {
    const entry = await lstat(path).catch(error => {
      if (error.code !== 'ENOENT') throw error
    })
    if (!entry) return hash.update('absent')
    if (entry.isSymbolicLink()) return hash.update(`link:${entry.dev}:${entry.ino}:${entry.ctimeMs};`)
    // lstat alone only checks the last component. An app or launcher directory
    // can itself be a link to an unrelated tree.
    assert.ok(await realpath(path) === path, 'Redirected profile path')
    if (entry.isDirectory()) {
      hash.update('[')
      for (const name of (await readdir(path)).sort()) {
        hash.update(JSON.stringify(name))
        await inspect(join(path, name))
      }
      return hash.update(']')
    }
    assert.ok(entry.isFile())
    const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    try {
      const actual = await file.stat()
      assert.ok(actual.isFile() && actual.dev === entry.dev && actual.ino === entry.ino, 'Profile file changed during inspection')
      const content = createHash('sha256')
      for await (const chunk of file.createReadStream({ autoClose: false })) content.update(chunk)
      hash.update(content.digest('hex'))
    } finally {
      await file.close()
    }
  }
  for (const name of ['TockTeam-Desktop-Dev', 'TockTeam-Desktop']) {
    const root = join(applicationSupport, name)
    const paths = new Set([join(root, 'dsh/profiles/desktop')])
    for (const [id] of children) {
      const { installRoot, preferencesFile, stateFile, trustFile } = trustedRaycastDataPaths(root, id)
      if (id === 'google-translate') paths.add(installRoot) // includes both other installations
      for (const file of [preferencesFile, stateFile, trustFile]) paths.add(file)
    }
    for (const path of paths) await inspect(path)
  }
  return hash.digest('hex')
}

export function verifyBundledFrame(state, route, theme) {
  assert.equal(state.route, route)
  for (const key of ['ready', 'visible', 'matches', 'isolated']) assert.equal(state[key], true, key)
  assert.ok(theme === 'dark' || theme === 'light')
  assert.equal(state.colorScheme, theme)
  assert.equal(state.skin, null)
  assert.equal(state.bodySkin, null)
  assert.deepEqual(state.viewport, [1512, 949, 2])
  assert.deepEqual(state.root, [381, 237, 750, 475])
  assert.ok(state.overflow <= 1)
}

async function frame(page, labels) {
  return await page.evaluate(async labels => {
    await document.fonts.ready
    await Promise.all([...document.images].filter(image => image.currentSrc && image.getClientRects().length).map(image => image.decode()))
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
    const root = document.querySelector('#launcher-root')
    const { x, y, width, height } = root.getBoundingClientRect()
    const html = document.documentElement
    const content = [root.innerText, ...[...root.querySelectorAll('input, [aria-label]')]
      .filter(node => node.getClientRects().length && getComputedStyle(node).visibility === 'visible')
      .flatMap(node => [node.getAttribute('aria-label'), node.value])].join('\n')
    return {
      route: location.href, ready: html.dataset.launcherReady === 'true', visible: document.visibilityState === 'visible',
      matches: labels.every(label => content.includes(label)), isolated: typeof window.require === 'undefined' && typeof window.process === 'undefined',
      colorScheme: html.style.colorScheme, skin: html.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null,
      root: [x, y, width, height], viewport: [innerWidth, innerHeight, devicePixelRatio], overflow: root.scrollWidth - root.clientWidth,
    }
  }, labels)
}

// Keep the form at its native height across both resizes. A taller scroll region
// resets scrollTop and separates an open menu from its trigger.
export async function withBundledFrame(page, cdp, capture) {
  const body = page.locator('body')
  await body.evaluate(element => {
    if (element.hasAttribute('style')) throw new Error('Unexpected launcher body style')
    Object.assign(element.style, { width: '750px', height: '475px', transform: 'translate(381px, 237px)' })
  })
  try {
    await cdp.send('Emulation.setDeviceMetricsOverride', metrics)
    return await capture()
  } finally {
    try {
      await cdp.send('Emulation.clearDeviceMetricsOverride')
    } finally {
      await body.evaluate(element => element.removeAttribute('style'))
    }
  }
}

export async function runBundledVisual({ id, userData, asar, launcher, workbench, cdp, launched }) {
  const scene = bundledScene(id)
  const route = pathToFileURL(join(asar, 'dist/launcher.html')).href
  const images = new Map()
  const checkpoints = []
  const owner = async () => {
    await observeOwnedChild(launched.child)
    launched.assertRendererCdp()
    assert.equal(launcher.url(), route)
  }
  const checkpoint = async label => {
    await owner()
    checkpoints.push(await launched.focus.checkpoint(label))
    await launched.focus.assertClean()
  }
  const checkWindow = async () => {
    const { area, bounds, viewport } = await launcher.evaluate(() => ({
      area: { x: screen.availLeft, y: screen.availTop, width: screen.availWidth, height: screen.availHeight },
      bounds: { x: screenX, y: screenY, width: outerWidth, height: outerHeight }, viewport: [innerWidth, innerHeight],
    }))
    assert.deepEqual(bounds, resolveLauncherBounds(area))
    assert.deepEqual(viewport, [750, 475])
    return bounds
  }
  await owner()
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true })
  await cdp.send('Emulation.clearDeviceMetricsOverride')
  const bounds = await checkWindow()
  // Exercise the real 750×475 window. Center it only for the canonical comparison frame.
  const capture = async (name, required) => {
    assert.equal(name, scene.screenshots[images.size])
    assert.match(name, /^[a-z-]+-(dark|light)\.png$/)
    const theme = name.endsWith('-dark.png') ? 'dark' : 'light'
    const labels = [required].flat()
    assert.ok(labels.length && labels.every(value => typeof value === 'string' && value.length))
    await checkpoint('before-' + name.slice(0, -4))
    assert.deepEqual(await checkWindow(), bounds)
    await withBundledFrame(launcher, cdp, async () => {
      const state = await frame(launcher, labels)
      verifyBundledFrame(state, route, theme)
      const bytes = await launcher.screenshot({ type: 'png', animations: 'disabled', scale: 'device' })
      await owner()
      assert.deepEqual(await frame(launcher, labels), state)
      const pixels = pngDimensions(bytes)
      assert.deepEqual(pixels, [3024, 1898])
      assert.ok(bytes.length < 8 * 1024 * 1024)
      images.set(name, { bytes, proof: { name, labels, pixels, sha256: digest(bytes), state } })
    })
  }
  const result = await scene.run({ launcher, workbench, userData, capture, checkpoint })
  assert.equal(result.verified, true)
  verifyBundledImages(id, [...images.keys()])
  await workbench.evaluate(() => window.dshDesktop.syncLauncherTheme({ mode: 'dark', skinId: null }))
  await launcher.waitForFunction(() => document.documentElement.style.colorScheme === 'dark')
  await cdp.send('Emulation.setDeviceMetricsOverride', metrics)
  await checkpoint('bundled-visual-complete')
  return { id, bounds, images, result, checkpoints }
}

export async function publishBundledVisual({ id, images, ...details }, destination, evidence) {
  verifyBundledImages(id, [...images.keys()])
  assert.deepEqual(evidence.residuePids, [])
  assert.deepEqual(evidence.browser.pageErrors, [])
  assert.deepEqual(evidence.browser.consoleErrors, [])
  const staging = destination + '.pending'
  await mkdir(staging, { mode: 0o700 })
  try {
    const captures = []
    for (const [name, { bytes, proof }] of images) {
      assert.equal(proof.name, name)
      assert.equal(digest(bytes), proof.sha256)
      await writeFile(join(staging, name), bytes, { flag: 'wx', mode: 0o600 })
      captures.push(proof)
    }
    await writeFile(join(staging, 'proof.json'), JSON.stringify({ id, ...details, ...evidence, captures }, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
    await publishTrustedRaycastProofExclusive(staging, destination)
  } finally {
    await rm(staging, { recursive: true, force: true })
  }
}
