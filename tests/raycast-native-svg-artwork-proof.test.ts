import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { hasOwnedChildRetired, spawnOwnedChild, stopOwnedChild } from '../src/user-raycast-process.ts'
// @ts-expect-error Reusable first-party private app proof helper.
const { packagedProofScene } = await import('../scripts/raycast-packaged-desktop-proof.mjs')

async function runRefusedCLI(args: string[]): Promise<{ code: number | null; signal: string | null; stderr: string }> {
  const child = spawnOwnedChild(process.execPath, [fileURLToPath(new URL('../scripts/raycast-packaged-desktop-proof.mjs', import.meta.url)), ...args], {
    detached: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'],
    env: { PATH: '/usr/bin:/bin', ...(process.env.HOME ? { HOME: process.env.HOME } : {}), NODE_DISABLE_COMPILE_CACHE: '1' },
  })
  let stderr = '', bytes = 0, timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(Error('Refused proof CLI exceeded its deadline')), 15_000)
      for (const [stream, capture] of [[child.stdout, false], [child.stderr, true]] as const) stream?.on('data', chunk => {
        bytes += chunk.length
        if (bytes > 65_536) { reject(Error('Refused proof CLI exceeded its output bound')); return }
        if (capture) stderr += chunk
      })
      child.once('error', reject)
      child.once('close', (code, signal) => resolve({ code, signal, stderr }))
    })
  } finally {
    clearTimeout(timer)
    await stopOwnedChild(child, 250, true)
    assert.equal(hasOwnedChildRetired(child, { group: true }), true, 'the refused CLI process group retired')
  }
}

test('native SVG artwork proof selects one exclusive scene', () => {
  assert.equal(packagedProofScene({ nativeSVGArtworkOnly: true }), 'native-svg-artwork')
  for (const other of ['storageOnly', 'imageOnly', 'nativeOnly', 'artworkOnly', 'nativeOwnerOnly', 'nativeQuitOnly', 'ownedFinderArtworkOnly', 'submenuFormOnly', 'systemUrlPermissionOnly']) {
    assert.throws(() => packagedProofScene({ nativeSVGArtworkOnly: true, [other]: true }), /exclusive proof scene/u)
  }
})

test('native SVG artwork CLI refuses installation before reading a package or launching an app', async () => {
  const result = await runRefusedCLI(['--native-svg-artwork-only', '--disposable-installed', '--main-display-authorized'])
  assert.equal(result.code, 1)
  assert.equal(result.signal, null)
  assert.match(result.stderr, /Native-only scenes require the direct private signed app/u)
})

test('native SVG artwork direct scene requires its pinned observer before reading a package', async () => {
  const result = await runRefusedCLI(['--native-svg-artwork-only', '--main-display-authorized'])
  assert.equal(result.code, 1)
  assert.equal(result.signal, null)
  assert.match(result.stderr, /A private SVG observer proof is required/u)
  assert.doesNotMatch(result.stderr, /ENOENT/u)
})

test('native SVG observer options cannot be used by another proof scene', async () => {
  const result = await runRefusedCLI(['--native-only', '--native-svg-observer', '/inert/native-menu-observer.node', '--native-svg-observer-sha256', 'a'.repeat(64), '--main-display-authorized'])
  assert.equal(result.code, 1); assert.equal(result.signal, null)
  assert.match(result.stderr, /Native SVG observer options require --native-svg-artwork-only/u)
  assert.doesNotMatch(result.stderr, /ENOENT/u)
})
