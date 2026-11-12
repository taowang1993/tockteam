import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as fs from 'node:fs'
import { tmpdir } from 'node:os'
import * as path from 'node:path'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
// @ts-expect-error First-party private Main verification scene.
const { verifyPackagedNativeSVGArtwork, runNativeSVGArtworkProof, readPrivateNativeSVGObserver } = await import('../scripts/raycast-native-svg-artwork-proof-scene.mjs')
// @ts-expect-error First-party fixed Host fixtures.
const { createNativeSVGArtworkPackets } = await import('../scripts/raycast-native-svg-artwork-fixtures.mjs')

const digest = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const fields = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'] as const
const identity = (file: string) => {
  const stat = fs.lstatSync(file, { bigint: true })
  return Object.fromEntries(fields.map(key => [key, String(stat[key])]))
}

test('native SVG scene refuses plain Node before reading or loading native files', async () => {
  await assert.rejects(verifyPackagedNativeSVGArtwork('/not/a/native', '0'.repeat(64), {}, []), /macOS Electron Main/u)
})

async function withVM(operation: (evaluate: (mode?: string) => Promise<any>, events: string[]) => Promise<void>) {
  const root = fs.realpathSync(fs.mkdtempSync(path.join(tmpdir(), 'tockteam-svg-scene-vm-')))
  const rootIdentity = identity(root), pins: Array<{ path: string; bytes: number; sha256: string; identity: Record<string, string> }> = []
  const write = (name: string) => {
    const file = path.join(root, name), bytes = Buffer.from('Inert text, never a native module.\n')
    fs.writeFileSync(file, bytes, { mode: 0o600, flag: 'wx' })
    const pin = { path: file, bytes: bytes.length, sha256: digest(bytes), identity: identity(file) }
    pins.push(pin); return pin
  }
  try {
    const native = write('menu-native.node'), observerProof = write('native-menu-observer.node')
    const packets = createNativeSVGArtworkPackets(), events: string[] = []
    const evaluate = async (mode = 'ok') => {
      let installed = false, current: any, removed = false, created = false
      const observer = {
        install: () => { events.push('install'); installed = true; return JSON.stringify({ installed: true }) },
        inspect: () => JSON.stringify({ records: !created ? [] : [{ title: 'Owned SVG Menu', removed, windowVisible: !removed }] }),
        sampleSVGArtwork: (appearance: string, target: string) => {
          events.push('sample:' + appearance + ':' + target)
          return JSON.stringify({ state: mode === 'no-image' ? 'no-image' : 'sampled', appearance, part: target,
            statusVisible: true, menuAttached: true, itemIdentity: { statusTitle: current.title, title: current.rows[0].title,
              eventId: 'action-0', rowIdentity: 'action:action-0', generation: current.generation },
            width: 32, height: 32, scale: 2, pointSize: [16, 16], colorSpace: 'sRGB', samplesPerPixel: 4,
            bitsPerSample: 8, channelOrder: 'RGBA', rowOrder: 'CGBitmapContext.data-forward', template: false,
            rgbaBase64: Buffer.alloc(4096).toString('base64') })
        },
        restore: () => { assert.ok(installed && removed); events.push('restore'); installed = false; return JSON.stringify({ restored: true, removed: 1 }) },
        key: () => { throw Error('No local or global input is permitted in this scene') },
      }
      const nativeExports = { abiVersion: 6, create: () => {
        assert.equal(installed, true); events.push('create')
        return {
          update: (wire: string) => {
            events.push('update'); const value = JSON.parse(wire)
            if (mode === 'update-failed' && value.generation === JSON.parse(packets[1].wire).generation) throw Error('Fixed update failure')
            current = value; created = true
          },
          close: () => { events.push('close'); if (mode === 'close-failed') throw Error('Fixed close failure'); removed = true },
        }
      } }
      const runtime = { platform: 'darwin', type: 'browser', execPath: process.execPath, pid: 91919,
        getuid: () => process.getuid!(), getBuiltinModule: (name: string) => {
          if (name === 'fs') return fs
          if (name === 'path') return path
          if (name === 'crypto') return { createHash }
          if (name === 'timers/promises') return { setImmediate: async () => {} }
          if (name === 'module') return { createRequire: () => (specifier: string) => {
            events.push('load:' + path.basename(specifier))
            if (specifier === native.path) return nativeExports
            if (specifier === observerProof.path) return observer
            throw Error('Unexpected VM module load')
          } }
          throw Error('Unexpected VM builtin: ' + name)
        } }
      const actualPackets = mode === 'bad-packets' ? packets.slice(1) : packets
      const nativeSha256 = mode === 'bad-digest' ? '0'.repeat(64) : native.sha256
      return await runInNewContext('(' + verifyPackagedNativeSVGArtwork.toString() + ')(nativePath,nativeSha256,observerProof,packets)',
        { process: runtime, Buffer, nativePath: native.path, nativeSha256, observerProof, packets: actualPackets }, { timeout: 2000 })
    }
    await operation(evaluate, events)
  } finally {
    assert.equal(fs.realpathSync(root), root)
    const current = identity(root)
    for (const key of ['dev', 'ino', 'uid', 'mode']) assert.equal(current[key], rootIdentity[key])
    assert.deepEqual(fs.readdirSync(root).sort(), pins.map(pin => path.basename(pin.path)).sort())
    for (const pin of pins) { assert.deepEqual(identity(pin.path), pin.identity); assert.equal(digest(fs.readFileSync(pin.path)), pin.sha256) }
    fs.rmSync(root, { recursive: true })
  }
}

test('serialized SVG scene samples both actual image owners and closes before restoring the observer', async () => {
  await withVM(async (evaluate, events) => {
    const result = await evaluate()
    assert.equal(result.succeeded, true); assert.equal(result.cleanupPassed, true)
    assert.equal(result.frames.length, 80); assert.deepEqual(Array.from(result.updateErrors), [])
    assert.equal(result.actionCallbacks, 0); assert.equal(result.trackingCallbacks, 0)
    assert.equal(result.frames.filter((frame: any) => frame.target === 'status').length, 40)
    assert.equal(result.frames.filter((frame: any) => frame.target === 'row').length, 40)
    assert.equal(events.filter(event => event === 'update').length, 20)
    assert.equal(events.filter(event => event.startsWith('sample:')).length, 80)
    assert.ok(events.indexOf('close') < events.indexOf('restore'))
  })
})

test('SVG scene keeps failed updates and absent images in raw evidence and still performs cleanup', async () => {
  await withVM(async evaluate => {
    const failed = await evaluate('update-failed')
    assert.equal(failed.frames.length, 80); assert.equal(failed.updateErrors.length, 1)
    assert.equal(failed.frames.filter((frame: any) => frame.state === 'update-failed').length, 4)
    assert.equal(failed.cleanupPassed, true)
    const absent = await evaluate('no-image')
    assert.equal(absent.frames.length, 80)
    assert.ok(absent.frames.every((frame: any) => frame.state === 'no-image'))
    assert.equal(absent.cleanupPassed, true)
  })
})

test('SVG scene rejects invalid packet count and file pins before loading either addon', async () => {
  for (const mode of ['bad-packets', 'bad-digest']) await withVM(async (evaluate, events) => {
    await assert.rejects(evaluate(mode), mode === 'bad-packets' ? /twenty fixed SVG/u : /digest changed/u)
    assert.deepEqual(events, [])
  })
})

test('SVG scene preserves failed cleanup instead of restoring over a live native status item', async () => {
  await withVM(async (evaluate, events) => {
    const result = await evaluate('close-failed')
    assert.equal(result.cleanupPassed, false)
    assert.match(result.cleanupFailure, /Fixed close failure/u)
    assert.equal(events.includes('restore'), false)
  })
})

test('private SVG observer reader rejects missing digest and foreign basename before filesystem access', () => {
  assert.throws(() => readPrivateNativeSVGObserver('/not/a/module', 'bad'), /observer SHA-256/u)
  assert.throws(() => readPrivateNativeSVGObserver('/not/a/module', '0'.repeat(64)), /observer path/u)
})

test('SVG wrapper preserves the actual raw readback before rejecting cleanup or image failures', async () => {
  for (const failure of ['cleanup', 'pixels']) {
    const root = fs.realpathSync(fs.mkdtempSync(path.join(tmpdir(), 'tockteam-svg-wrapper-'))), before = identity(root)
    const value = { succeeded: true, pid: 91919, sha256: 'a'.repeat(64), cleanupPassed: failure !== 'cleanup', filePinsUnchanged: true,
      updateErrors: [], actionCallbacks: 0, trackingCallbacks: 0, frames: [], generations: {}, fullNativeSVGMatrix: false }
    try {
      const phases: string[] = []
      await assert.rejects(runNativeSVGArtworkProof({ evaluateMain: async () => value, nativePath: '/inert/menu-native.node', nativeSha256: value.sha256,
        observerProof: {}, output: root, phase: (name: string) => phases.push(name) }), failure === 'cleanup' ? /cleanup/u : /80 fixed/u)
      assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, 'native-svg-raw.json'), 'utf8')), value)
      assert.ok(phases.includes('native-svg-artwork-readback'))
      const resultStat = fs.lstatSync(path.join(root, 'native-svg-raw.json'))
      assert.equal(resultStat.mode & 0o777, 0o600); assert.equal(resultStat.nlink, 1)
    } finally {
      const current = identity(root)
      for (const key of ['dev', 'ino', 'uid', 'mode']) assert.equal(current[key], before[key])
      assert.ok(fs.readdirSync(root).every(name => name === 'native-svg-raw.json'))
      fs.rmSync(root, { recursive: true })
    }
  }
})
