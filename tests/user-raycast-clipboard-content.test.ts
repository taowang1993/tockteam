import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { copyFileSync, mkdtempSync, mkdirSync, readdirSync, rmSync, symlinkSync, truncateSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { deflateSync } from 'node:zlib'
import { clipboardPDF } from './fixtures/user-raycast-clipboard-pdf.ts'

const { userRaycastMacToolchain } = await import(new URL('../scripts/user-raycast-applications-build.mjs', import.meta.url).href)
const { stopOwnedChild } = await import(new URL('../scripts/trusted-raycast-process.mjs', import.meta.url).href)
type Prepared = { clear: boolean; types: Record<string, string>; images: Record<string, { width: number; height: number; rgba?: number[] }>; hasApplication: boolean }
type Fixture = {
  prepare: (wire: string) => string; fixtureJPEG: () => string
  prepareAsync: (wire: string) => Promise<unknown>; prepareGated: (wire: string) => Promise<unknown>
  openGate: () => void; workerState: () => string; consumePrepared: (prepared: unknown) => string; discard: (prepared: unknown) => void
}

// A first-party two-pixel PNG, with controllable dimensions for metadata-only limit probes.
function png(width = 2, height = 1) {
  const chunk = (type: string, data: Buffer) => {
    const name = Buffer.from(type), payload = Buffer.concat([name, data]), size = Buffer.alloc(4), crc = Buffer.alloc(4)
    size.writeUInt32BE(data.length)
    let sum = 0xffffffff
    for (const byte of payload) { sum ^= byte; for (let bit = 0; bit < 8; bit++) sum = (sum >>> 1) ^ ((sum & 1) ? 0xedb88320 : 0) }
    crc.writeUInt32BE((sum ^ 0xffffffff) >>> 0)
    return Buffer.concat([size, payload, crc])
  }
  const header = Buffer.alloc(13); header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(Buffer.from([0, 255, 0, 0, 255, 0, 255, 0, 255]))), chunk('IEND', Buffer.alloc(0))])
}

test('native Clipboard content prepares all representations without an application or pasteboard', { skip: process.platform !== 'darwin', timeout: 90_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-content.noindex-'))
  let compiler: ReturnType<typeof spawn> | undefined, timer: ReturnType<typeof setTimeout> | undefined
  try {
    const [clang, sdk] = userRaycastMacToolchain(), output = join(root, 'fixture.node')
    const headers = resolve(dirname(process.execPath), '../include/node')
    compiler = spawn(clang + '++', ['-mmacosx-version-min=12.0', '-isysroot', sdk, '-std=c++17', '-O2', '-fobjc-arc', '-Wall', '-Wextra', '-Werror',
      '-bundle', '-undefined', 'dynamic_lookup', '-I', headers, '-framework', 'Foundation', '-framework', 'AppKit', '-framework', 'ImageIO', '-framework', 'CoreGraphics',
      fileURLToPath(new URL('./fixtures/user-raycast-clipboard-content.mm', import.meta.url)), '-o', output], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: join(root, 'modules') },
    })
    const child = compiler
    try {
      await Promise.race([new Promise<void>((done, fail) => {
        let diagnostics = '', size = 0
        const read = (chunk: Buffer) => { size += chunk.length; if (size > 1024 * 1024) fail(Error('Compiler output exceeded bound')); else diagnostics += chunk }
        child.stdout!.on('data', read); child.stderr!.on('data', read); child.once('error', fail)
        child.once('close', code => code === 0 ? done() : fail(Error(`Compiler failed (${code}): ${diagnostics}`)))
      }), new Promise<never>((_, fail) => { timer = setTimeout(() => fail(Error('Compiler timed out')), 60_000) })])
    } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
    const fixture = createRequire(import.meta.url)(output) as Fixture
    const prepare = (content: unknown, concealed = false): Prepared => JSON.parse(fixture.prepare(JSON.stringify({ kind: 'copy', content, concealed })))
    const text = (prepared: Prepared, type: string) => Buffer.from(prepared.types[type]!, 'base64').toString('utf8')
    await t.test('clear, text, inert HTML and concealed marker stay in one prepared set', () => {
      assert.deepEqual(JSON.parse(fixture.prepare('{"kind":"clear"}')), { clear: true, types: {}, images: {}, hasApplication: false })
      const content = prepare({ text: '你好 🧭', html: '<img src="https://never-request.invalid/x">' }, true)
      assert.equal(content.hasApplication, false)
      assert.equal(content.clear, false)
      assert.deepEqual(Object.keys(content.types).sort(), ['org.nspasteboard.ConcealedType', 'public.html', 'public.utf8-plain-text'])
      assert.equal(text(content, 'public.utf8-plain-text'), '你好 🧭')
      assert.equal(text(content, 'public.html'), '<img src="https://never-request.invalid/x">')
      assert.equal(content.types['org.nspasteboard.ConcealedType'], '')
    })
    await t.test('file URL and string representation retain the full Unicode path', () => {
      const path = join(root, '文档', 'a #%.txt'), content = prepare({ file: path })
      assert.equal(text(content, 'public.file-url'), pathToFileURL(path).href)
      assert.equal(text(content, 'public.utf8-plain-text'), path)
      assert.deepEqual(Object.keys(content.types).sort(), ['public.file-url', 'public.utf8-plain-text'])
    })
    await t.test('PNG pixels and a JPEG with no image extension add a TIFF alternative', () => {
      const path = join(root, 'two pixels.png'); writeFileSync(path, png())
      const content = prepare({ file: path }, true)
      assert.equal(content.hasApplication, false)
      assert.equal(text(content, 'public.utf8-plain-text'), path)
      assert.deepEqual(content.images['public.tiff'], { width: 2, height: 1, rgba: [255, 0, 0, 255, 0, 255, 0, 255] })
      assert.equal(content.types['org.nspasteboard.ConcealedType'], '')
      const jpeg = join(root, 'image-without-extension'); writeFileSync(jpeg, Buffer.from(fixture.fixtureJPEG(), 'base64'))
      const jpegImage = prepare({ file: jpeg }).images['public.tiff']
      assert.equal(jpegImage?.width, 2); assert.equal(jpegImage?.height, 1)
    })
    await t.test('PDF file bytes add a first-page image while retaining the file and concealed marker', () => {
      const path = join(root, '文档 without extension'); writeFileSync(path, clipboardPDF({ pages: 2 }))
      const content = prepare({ file: path }, true)
      assert.equal(content.hasApplication, false)
      assert.equal(text(content, 'public.file-url'), pathToFileURL(path).href)
      assert.equal(text(content, 'public.utf8-plain-text'), path)
      assert.equal(content.types['org.nspasteboard.ConcealedType'], '')
      assert.deepEqual(content.images['public.tiff'], { width: 2, height: 1, rgba: [255, 0, 0, 255, 0, 255, 0, 255] })
    })
    await t.test('directories, symlinks, undecodable and oversized files remain file copies without decoding', () => {
      const folder = join(root, 'folder'), bad = join(root, 'bad.png'), huge = join(root, 'huge.png'), link = join(root, 'link.png'), largePixels = join(root, 'dimensions.png')
      mkdirSync(folder); writeFileSync(bad, 'not an image'); writeFileSync(huge, png()); truncateSync(huge, 8 * 1024 * 1024 + 1)
      writeFileSync(largePixels, png(8192, 8192)); symlinkSync(huge, link)
      for (const file of [folder, bad, huge, link, largePixels]) {
        const content = prepare({ file })
        assert.equal(content.hasApplication, false)
        assert.equal(text(content, 'public.utf8-plain-text'), file)
        assert.equal(content.types['public.tiff'], undefined)
      }
    })
    await t.test('native preparation refuses invalid wire shapes independently', () => {
      for (const wire of ['null', '[]', '{}', '{"kind":"clear","extra":0}', '{"kind":"copy","content":{},"concealed":false}',
        '{"kind":"copy","content":{"file":"relative"},"concealed":false}', '{"kind":"copy","content":{"text":"x"},"concealed":0}',
        JSON.stringify({ kind: 'copy', content: { text: 'é'.repeat(65536) }, concealed: false }),
        JSON.stringify({ kind: 'copy', content: { file: '/tmp/\0bad' }, concealed: false })]) assert.throws(() => fixture.prepare(wire), /Invalid/)
    })
    await t.test('native preparation leaves Main free while two worker jobs are gated, then receipts are consumed once', async () => {
      const wire = JSON.stringify({ kind: 'copy', content: { text: 'Worker 文', html: '<b>worker</b>' }, concealed: true })
      const first = fixture.prepareGated(wire), second = fixture.prepareGated('{"kind":"clear"}')
      const outcomes = Promise.allSettled([first, second])
      const handles: unknown[] = []
      try {
        let observations = 0
        while (JSON.parse(fixture.workerState()).started !== 2 && observations < 100) {
          await new Promise(resolve => setTimeout(resolve, 5)); observations++
        }
        assert.deepEqual(JSON.parse(fixture.workerState()), { started: 2, onMain: false, hasApplication: false })
        // This callback runs while both native jobs are still waiting for Main to open their gate.
        await new Promise<void>(resolve => setImmediate(resolve))
        assert.throws(() => fixture.prepareAsync('{"kind":"clear"}'), /busy/)
        fixture.openGate()
        for (const outcome of await outcomes) { assert.equal(outcome.status, 'fulfilled'); if (outcome.status === 'fulfilled') handles.push(outcome.value) }
        const content = JSON.parse(fixture.consumePrepared(handles[0]))
        assert.equal(content.hasApplication, false)
        assert.equal(Buffer.from(content.types['public.utf8-plain-text'], 'base64').toString(), 'Worker 文')
        assert.equal(Buffer.from(content.types['public.html'], 'base64').toString(), '<b>worker</b>')
        assert.equal(content.types['org.nspasteboard.ConcealedType'], '')
        assert.throws(() => fixture.consumePrepared(handles[0]), /already consumed/)
        assert.throws(() => fixture.consumePrepared({}), /Invalid prepared/)
        const clear = JSON.parse(fixture.consumePrepared(handles[1]))
        assert.deepEqual(clear, { clear: true, types: {}, hasApplication: false })
        handles.push(await fixture.prepareAsync('{"kind":"clear"}'))
        fixture.discard(handles[2]); fixture.discard(handles[2])
        assert.throws(() => fixture.consumePrepared(handles[2]), /already consumed/)
        await assert.rejects(fixture.prepareAsync('{}'), /Invalid Clipboard/)
        handles.push(await fixture.prepareAsync('{"kind":"clear"}'))
      } finally {
        fixture.openGate()
        for (const outcome of await outcomes) if (outcome.status === 'fulfilled') fixture.discard(outcome.value)
        for (const handle of handles) fixture.discard(handle)
      }
    })
    await t.test('a prepared receipt cannot be consumed or discarded by another native module instance', async () => {
      const secondPath = join(root, 'second-fixture.node'); copyFileSync(output, secondPath)
      const other = createRequire(import.meta.url)(secondPath) as Fixture
      const handle = await fixture.prepareAsync('{"kind":"clear"}')
      try {
        assert.throws(() => other.consumePrepared(handle), /Invalid prepared Clipboard owner/)
        assert.throws(() => other.discard(handle), /Invalid prepared Clipboard owner/)
        assert.deepEqual(JSON.parse(fixture.consumePrepared(handle)), { clear: true, types: {}, hasApplication: false })
      } finally { fixture.discard(handle) }
    })
    t.diagnostic(`private root=${root}; compiler PID=${compiler.pid}; process group=-${compiler.pid}=ESRCH; no NSApplication/pasteboard; entries=${readdirSync(root).join(',')}`)
  } finally {
    if (compiler) {
      await stopOwnedChild(compiler, 250, true)
      for (const target of [compiler.pid!, -compiler.pid!]) assert.throws(() => process.kill(target, 0), error => (error as NodeJS.ErrnoException).code === 'ESRCH')
    }
    rmSync(root, { recursive: true, force: true })
  }
})
