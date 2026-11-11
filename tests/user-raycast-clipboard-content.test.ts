import assert from 'node:assert/strict'
import { hasOwnedChildRetired, spawnOwnedChild as spawn, stopOwnedChild } from '../src/user-raycast-process.ts'
import { chmodSync, copyFileSync, existsSync, lstatSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, truncateSync, unlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { deflateSync } from 'node:zlib'
import { clipboardPDF } from './fixtures/user-raycast-clipboard-pdf.ts'
import { menuGIF, menuRasterDimensions, menuWebP } from './fixtures/user-raycast-menu-rasters.ts'

const { userRaycastMacToolchain } = await import(new URL('../scripts/user-raycast-applications-build.mjs', import.meta.url).href)
type Prepared = { clear: boolean; types: Record<string, string>; images: Record<string, { width: number; height: number; rgba?: number[] }>; hasApplication: boolean }
type Fixture = {
  prepare: (wire: string) => string; fixtureJPEG: () => string; fixtureEncryptedPDF: () => string; fixtureImageTypes: () => string
  prepareMutatingFile: (wire: string, replacement: Buffer) => string
  prepareAsync: (wire: string) => Promise<unknown>; prepareGated: (wire: string) => Promise<unknown>
  prepareReference: (wire: string) => Promise<unknown>; attachPreparedImage: (receipt: unknown, image: Buffer) => void
  openGate: () => void; workerState: () => string; consumePrepared: (prepared: unknown) => string; discard: (prepared: unknown) => void
}

type ChildResult = { code: number | null; signal: NodeJS.Signals | null; stdout: string; stderr: string }
type MutatingPrepared = {
  prepared: { clear: boolean; types: Record<string, string>; hasApplication: boolean }
  mutation: {
    targetMatched: boolean; mutationCompleted: boolean; sameSizeAndInode: boolean; changedMtime: boolean
    bytesRead: number; replacementBytesMatched: boolean; writerClosed: boolean; error: number | null
  }
}

async function runBoundedOwnedChild(file: string, args: string[]): Promise<ChildResult> {
  const child = spawn(file, args, { detached: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'] })
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const result = await new Promise<ChildResult>((resolve, reject) => {
      let stdout = '', stderr = '', bytes = 0, settled = false
      const finish = (error?: Error, value?: ChildResult) => {
        if (settled) return
        settled = true
        if (error) reject(error)
        else resolve(value!)
      }
      const collect = (target: 'stdout' | 'stderr') => (chunk: Buffer | string) => {
        const bytesInChunk = Buffer.byteLength(chunk)
        bytes += bytesInChunk
        if (bytes > 65_536) { finish(Error('Owned fixture child output exceeded 65536 bytes')); return }
        if (target === 'stdout') stdout += chunk.toString()
        else stderr += chunk.toString()
      }
      child.stdout?.on('data', collect('stdout'))
      child.stderr?.on('data', collect('stderr'))
      child.once('error', error => finish(error))
      child.once('close', (code, signal) => finish(undefined, { code, signal, stdout, stderr }))
      timer = setTimeout(() => finish(Error('Owned fixture child timed out after 3000ms')), 3000)
    })
    return result
  } finally {
    clearTimeout(timer)
    await stopOwnedChild(child, 250, true)
    assert.equal(hasOwnedChildRetired(child, { group: true }), true, 'original fixture child group must be retired before teardown')
  }
}

async function prepareFileInChild(fixturePath: string, filePath: string): Promise<ChildResult> {
  const worker = `
    import { createRequire } from 'node:module';
    const fixturePath = process.argv[1], filePath = process.argv[2];
    const fixture = createRequire(fixturePath)(fixturePath);
    const prepared = JSON.parse(fixture.prepare(JSON.stringify({ kind: 'copy', content: { file: filePath }, concealed: true })));
    process.stdout.write(JSON.stringify(prepared));
  `
  return runBoundedOwnedChild(process.execPath, ['--input-type=module', '-e', worker, fixturePath, filePath])
}

async function prepareMutatingFileInChild(fixturePath: string, targetPath: string, replacementPath: string): Promise<ChildResult> {
  const worker = `
    import { createRequire } from 'node:module';
    import { readFileSync } from 'node:fs';
    const fixturePath = process.argv[1], targetPath = process.argv[2], replacementPath = process.argv[3];
    const fixture = createRequire(fixturePath)(fixturePath), replacement = readFileSync(replacementPath);
    const wire = JSON.stringify({ kind: 'copy', content: { file: targetPath }, concealed: true });
    process.stdout.write(fixture.prepareMutatingFile(wire, replacement));
  `
  return runBoundedOwnedChild(process.execPath, ['--input-type=module', '-e', worker, fixturePath, targetPath, replacementPath])
}

function assertNonregularFileCopy(result: ChildResult, filePath: string) {
  assert.equal(result.code, 0, `fixture worker exit status: ${result.code}; stderr=${result.stderr}`)
  assert.equal(result.signal, null)
  const prepared = JSON.parse(result.stdout) as Prepared
  assert.equal(prepared.hasApplication, false)
  assert.equal(Buffer.from(prepared.types['public.file-url']!, 'base64').toString(), pathToFileURL(filePath).href)
  assert.equal(Buffer.from(prepared.types['public.utf8-plain-text']!, 'base64').toString(), filePath)
  assert.equal(prepared.types['org.nspasteboard.ConcealedType'], '')
  assert.equal(prepared.types['public.tiff'], undefined)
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
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-clipboard-content.noindex-')))
  const identity = lstatSync(root)
  let compiler: ReturnType<typeof spawn> | undefined, timer: ReturnType<typeof setTimeout> | undefined, proofPassed = false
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
    } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true); assert.equal(hasOwnedChildRetired(child, { group: true }), true) }
    const fixture = createRequire(import.meta.url)(output) as Fixture
    const prepare = (content: unknown, concealed = false): Prepared => JSON.parse(fixture.prepare(JSON.stringify({ kind: 'copy', content, concealed })))
    const text = (prepared: Prepared, type: string) => Buffer.from(prepared.types[type]!, 'base64').toString('utf8')
    let fixtureFailed = false
    const subtest = async (name: string, work: () => void | Promise<void>): Promise<void> => {
      let succeeded = false
      await t.test(name, async () => { await work(); succeeded = true })
      if (!succeeded) fixtureFailed = true
    }
    await subtest('reference preparation and image attachment preserve the original file, full path and privacy marker together', async () => {
      const file = join(root,'原始 图像'), wire = JSON.stringify({kind:'copy',content:{file},concealed:true})
      writeFileSync(file,png())
      const complete = prepare({file},true), image = Buffer.from(complete.types['public.tiff']!,'base64')
      const receipt = await fixture.prepareReference(wire)
      try {
        fixture.attachPreparedImage(receipt,image)
        const attached = JSON.parse(fixture.consumePrepared(receipt))
        assert.deepEqual(attached.types,complete.types)
        assert.equal(attached.hasApplication,false)
      } finally { fixture.discard(receipt) }
      const reference = await fixture.prepareReference(wire)
      try {
        const content = JSON.parse(fixture.consumePrepared(reference))
        assert.equal(content.types['public.tiff'],undefined)
        assert.equal(Buffer.from(content.types['public.file-url'],'base64').toString(),pathToFileURL(file).href)
        assert.equal(Buffer.from(content.types['public.utf8-plain-text'],'base64').toString(),file)
        assert.equal(content.types['org.nspasteboard.ConcealedType'],'')
      } finally { fixture.discard(reference) }
    })
    await subtest('clear, text, inert HTML and concealed marker stay in one prepared set', () => {
      assert.deepEqual(JSON.parse(fixture.prepare('{"kind":"clear"}')), { clear: true, types: {}, images: {}, hasApplication: false })
      const content = prepare({ text: '你好 🧭', html: '<img src="https://never-request.invalid/x">' }, true)
      assert.equal(content.hasApplication, false)
      assert.equal(content.clear, false)
      assert.deepEqual(Object.keys(content.types).sort(), ['org.nspasteboard.ConcealedType', 'public.html', 'public.utf8-plain-text'])
      assert.equal(text(content, 'public.utf8-plain-text'), '你好 🧭')
      assert.equal(text(content, 'public.html'), '<img src="https://never-request.invalid/x">')
      assert.equal(content.types['org.nspasteboard.ConcealedType'], '')
    })
    await subtest('file URL and string representation retain the full Unicode path', () => {
      const path = join(root, '文档', 'a #%.txt'), content = prepare({ file: path })
      assert.equal(text(content, 'public.file-url'), pathToFileURL(path).href)
      assert.equal(text(content, 'public.utf8-plain-text'), path)
      assert.deepEqual(Object.keys(content.types).sort(), ['public.file-url', 'public.utf8-plain-text'])
    })
    await subtest('PNG pixels and a JPEG with no image extension add a TIFF alternative', () => {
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
    await subtest('ImageIO-advertised GIF and WebP extensionless inputs preserve references and report TIFF conversion', async () => {
      const advertised = new Set(JSON.parse(fixture.fixtureImageTypes()) as string[])
      assert.ok(advertised.has('public.png'), 'ImageIO capability query must advertise the baseline PNG decoder')
      assert.ok(advertised.has('public.tiff'), 'ImageIO capability query must advertise the baseline TIFF decoder')
      for (const [format, dataURI, identifier] of [
        ['gif', menuGIF, 'com.compuserve.gif'], ['webp', menuWebP, 'org.webmproject.webp'],
      ] as const) {
        const file = join(root, `imageio-${format}-without-extension`), comma = dataURI.indexOf(',')
        assert.ok(comma >= 0)
        writeFileSync(file, Buffer.from(dataURI.slice(comma + 1), 'base64'))
        const result = await prepareFileInChild(output, file)
        assert.equal(result.code, 0, `${format} worker exit status: ${result.code}; stderr=${result.stderr}`)
        assert.equal(result.signal, null)
        const prepared = JSON.parse(result.stdout) as Prepared
        assert.equal(prepared.clear, false)
        assert.equal(prepared.hasApplication, false)
        assert.equal(Buffer.from(prepared.types['public.file-url']!, 'base64').toString(), pathToFileURL(file).href)
        assert.equal(Buffer.from(prepared.types['public.utf8-plain-text']!, 'base64').toString(), file)
        assert.equal(prepared.types['org.nspasteboard.ConcealedType'], '')
        const tiffBase64 = prepared.types['public.tiff']
        let dimensions: { width: number; height: number } | undefined
        if (tiffBase64 !== undefined) {
          const tiffBytes = Buffer.from(tiffBase64, 'base64'), image = prepared.images['public.tiff']
          assert.ok(tiffBytes.length > 0 && tiffBytes.length <= 32 * 1024 * 1024, `${format} TIFF bytes must be nonempty and bounded`)
          assert.ok(image, `${format} TIFF must have readable dimensions`)
          dimensions = { width: image.width, height: image.height }
          assert.deepEqual(dimensions, menuRasterDimensions)
        }
        if (advertised.has(identifier)) {
          assert.ok(tiffBase64, `${format} decoder is advertised, so preparation must provide TIFF`)
          assert.deepEqual(dimensions, menuRasterDimensions)
        }
        t.diagnostic(JSON.stringify({ format, advertised: advertised.has(identifier), converted: tiffBase64 !== undefined, dimensions: dimensions ?? null }))
      }
    })
    await subtest('a self-generated TIFF round trip retains its extensionless file representations', async () => {
      const advertised = new Set(JSON.parse(fixture.fixtureImageTypes()) as string[])
      assert.ok(advertised.has('public.tiff'), 'ImageIO capability query must advertise the TIFF decoder')
      const source = join(root, 'roundtrip-source.png'), file = join(root, 'self-generated-tiff-without-extension')
      writeFileSync(source, png())
      const generated = prepare({ file: source }).types['public.tiff']
      assert.ok(generated, 'the existing PNG preparation must generate the TIFF round-trip input')
      const inputBytes = Buffer.from(generated, 'base64')
      assert.ok(inputBytes.length > 0 && inputBytes.length <= 32 * 1024 * 1024)
      writeFileSync(file, inputBytes)
      const result = await prepareFileInChild(output, file)
      assert.equal(result.code, 0, `TIFF worker exit status: ${result.code}; stderr=${result.stderr}`)
      assert.equal(result.signal, null)
      const prepared = JSON.parse(result.stdout) as Prepared
      assert.equal(prepared.clear, false)
      assert.equal(prepared.hasApplication, false)
      assert.equal(Buffer.from(prepared.types['public.file-url']!, 'base64').toString(), pathToFileURL(file).href)
      assert.equal(Buffer.from(prepared.types['public.utf8-plain-text']!, 'base64').toString(), file)
      assert.equal(prepared.types['org.nspasteboard.ConcealedType'], '')
      const outputBase64 = prepared.types['public.tiff']
      assert.ok(outputBase64, 'TIFF decoder must preserve the image as TIFF')
      const outputBytes = Buffer.from(outputBase64, 'base64'), image = prepared.images['public.tiff']
      assert.ok(outputBytes.length > 0 && outputBytes.length <= 32 * 1024 * 1024)
      assert.ok(image)
      assert.equal(image.width, 2); assert.equal(image.height, 1)
      t.diagnostic(JSON.stringify({ format: 'tiff-self-generated-round-trip', advertised: true, converted: true, dimensions: { width: image.width, height: image.height } }))
    })
    await subtest('PDF file bytes add a first-page image while retaining the file and concealed marker', () => {
      const path = join(root, '文档 without extension')
      writeFileSync(path, clipboardPDF({ pages: 2, content: ['1 0 0 rg 0 0 1 1 re f\n0 1 0 rg 1 0 1 1 re f', '0 0 1 rg 0 0 2 1 re f'] }))
      const content = prepare({ file: path }, true)
      assert.equal(content.hasApplication, false)
      assert.equal(text(content, 'public.file-url'), pathToFileURL(path).href)
      assert.equal(text(content, 'public.utf8-plain-text'), path)
      assert.equal(content.types['org.nspasteboard.ConcealedType'], '')
      assert.deepEqual(content.images['public.tiff'], { width: 2, height: 1, rgba: [255, 0, 0, 255, 0, 255, 0, 255] })
    })
    await subtest('a read-time same-size PDF replacement stays a file copy and preserves target identity', async () => {
      const targetPath = join(root, 'owned-mutation-original.pdf'), replacementPath = join(root, 'owned-mutation-replacement.pdf')
      const originalBytes = clipboardPDF({ content: '1 0 0 rg 0 0 1 1 re f\n0 1 0 rg 1 0 1 1 re f' })
      const replacementBytes = clipboardPDF({ content: '0 0 1 rg 0 0 1 1 re f\n1 0 1 rg 1 0 1 1 re f' })
      assert.equal(originalBytes.length, replacementBytes.length)
      assert.notDeepEqual(originalBytes, replacementBytes)
      const rootStat = lstatSync(root)
      assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink())
      assert.equal(rootStat.mode & 0o777, 0o700)
      assert.equal(realpathSync(root), root, 'fixture root must be the canonical temporary directory')
      writeFileSync(targetPath, originalBytes, { mode: 0o600 }); chmodSync(targetPath, 0o600)
      writeFileSync(replacementPath, replacementBytes, { mode: 0o600 }); chmodSync(replacementPath, 0o600)
      const originalStat = lstatSync(targetPath), replacementStat = lstatSync(replacementPath)
      assert.ok(originalStat.isFile() && !originalStat.isSymbolicLink())
      assert.ok(replacementStat.isFile() && !replacementStat.isSymbolicLink())
      assert.equal(originalStat.mode & 0o777, 0o600); assert.equal(replacementStat.mode & 0o777, 0o600)

      const assertPDFBaseline = async (path: string) => {
        const result = await prepareFileInChild(output, path)
        assert.equal(result.code, 0, `baseline PDF worker exit status: ${result.code}; stderr=${result.stderr}`)
        assert.equal(result.signal, null)
        const prepared = JSON.parse(result.stdout) as Prepared
        assert.equal(prepared.clear, false)
        assert.equal(prepared.hasApplication, false)
        assert.equal(Buffer.from(prepared.types['public.file-url']!, 'base64').toString(), pathToFileURL(path).href)
        assert.equal(Buffer.from(prepared.types['public.utf8-plain-text']!, 'base64').toString(), path)
        assert.equal(prepared.types['org.nspasteboard.ConcealedType'], '')
        const imageBytes = Buffer.from(prepared.types['public.tiff']!, 'base64')
        assert.ok(imageBytes.length > 0 && imageBytes.length <= 32 * 1024 * 1024)
        assert.equal(prepared.images['public.tiff']?.width, 2)
        assert.equal(prepared.images['public.tiff']?.height, 1)
      }
      await assertPDFBaseline(targetPath)
      await assertPDFBaseline(replacementPath)

      const result = await prepareMutatingFileInChild(output, targetPath, replacementPath)
      assert.equal(result.code, 0, `mutating PDF worker exit status: ${result.code}; stderr=${result.stderr}`)
      assert.equal(result.signal, null)
      const { prepared, mutation } = JSON.parse(result.stdout) as MutatingPrepared
      assert.equal(prepared.clear, false)
      assert.equal(prepared.hasApplication, false)
      assert.equal(Buffer.from(prepared.types['public.file-url']!, 'base64').toString(), pathToFileURL(targetPath).href)
      assert.equal(Buffer.from(prepared.types['public.utf8-plain-text']!, 'base64').toString(), targetPath)
      assert.equal(prepared.types['org.nspasteboard.ConcealedType'], '')
      assert.equal(prepared.types['public.tiff'], undefined)
      assert.deepEqual(mutation, {
        targetMatched: true, mutationCompleted: true, sameSizeAndInode: true, changedMtime: true,
        bytesRead: originalBytes.length, replacementBytesMatched: true, writerClosed: true, error: null,
      })

      const after = lstatSync(targetPath)
      assert.equal(after.dev, originalStat.dev); assert.equal(after.ino, originalStat.ino); assert.equal(after.size, originalStat.size)
      assert.ok(after.isFile() && !after.isSymbolicLink())
      assert.equal(after.mode & 0o777, 0o600)
      assert.deepEqual(readFileSync(targetPath), replacementBytes)
      t.diagnostic(JSON.stringify({ mutation: 'read-time-same-size-pdf-replacement', targetMatched: mutation.targetMatched,
        mutationCompleted: mutation.mutationCompleted, sameSizeAndInode: mutation.sameSizeAndInode, changedMtime: mutation.changedMtime,
        bytesRead: mutation.bytesRead, replacementBytesMatched: mutation.replacementBytesMatched, writerClosed: mutation.writerClosed, error: mutation.error }))
    })
    await subtest('PDF crops, offset origins and page rotations map the visible page into the image', () => {
      const path = join(root, 'geometry.pdf')
      const image = (options: Parameters<typeof clipboardPDF>[0]) => {
        writeFileSync(path, clipboardPDF(options)); return prepare({ file: path }).images['public.tiff']
      }
      const redGreen = { width: 2, height: 1, rgba: [255, 0, 0, 255, 0, 255, 0, 255] }
      assert.deepEqual(image({ mediaBox: [10, 20, 12, 21], content: '1 0 0 rg 10 20 1 1 re f\n0 1 0 rg 11 20 1 1 re f' }), redGreen)
      assert.deepEqual(image({ mediaBox: [0, 0, 4, 3], cropBox: [1, 1, 3, 2], content: '0 0 1 rg 0 0 4 3 re f\n1 0 0 rg 1 1 1 1 re f\n0 1 0 rg 2 1 1 1 re f' }), redGreen)
      // The public PDF transform uses the crop/media intersection even when the declared crop extends outside the page.
      assert.deepEqual(image({ cropBox: [-1, -1, 3, 2] }), redGreen)
      assert.deepEqual(image({ rotation: 180 }), { width: 2, height: 1, rgba: [0, 255, 0, 255, 255, 0, 0, 255] })
      assert.deepEqual(image({ rotation: 360 }), redGreen)
      for (const rotation of [90, 270, -90]) {
        const rotated = image({ rotation })
        assert.equal(rotated?.width, 1); assert.equal(rotated?.height, 2)
        assert.deepEqual([rotated!.rgba!.slice(0, 4), rotated!.rgba!.slice(4)].sort(), [[0, 255, 0, 255], [255, 0, 0, 255]])
      }
      const clockwise = image({ rotation: 90 })!.rgba!, opposite = image({ rotation: 270 })!.rgba!
      assert.deepEqual(clockwise, [...opposite.slice(4), ...opposite.slice(0, 4)])
      assert.deepEqual(image({ rotation: -90 }), image({ rotation: 270 }))
      const fractional = image({ mediaBox: [0, 0, 1.5, 0.75] })!
      assert.equal(fractional.width, 2); assert.equal(fractional.height, 1)
    })
    await subtest('invalid, empty and over-limit PDF files keep their file representations', () => {
      const cases: [string, Buffer][] = [
        ['invalid', Buffer.from('%PDF-1.7\nnot a document')], ['empty', clipboardPDF({ pages: 0 })],
        ['too-many-pages', clipboardPDF({ pages: 129 })], ['empty-page', clipboardPDF({ mediaBox: [0, 0, 0, 1] })],
        ['outside-crop', clipboardPDF({ cropBox: [10, 10, 12, 11] })],
        ['wide', clipboardPDF({ mediaBox: [0, 0, 8193, 1] })], ['tall', clipboardPDF({ mediaBox: [0, 0, 1, 8193] })],
        ['large-area', clipboardPDF({ mediaBox: [0, 0, 2049, 2048] })], ['unsupported-rotation', clipboardPDF({ rotation: 45 })],
        ['encrypted', Buffer.from(fixture.fixtureEncryptedPDF(), 'base64')],
      ]
      for (const [name, bytes] of cases) {
        const path = join(root, name + '.pdf'); writeFileSync(path, bytes)
        const content = prepare({ file: path }, true)
        assert.equal(content.hasApplication, false)
        assert.equal(text(content, 'public.file-url'), pathToFileURL(path).href)
        assert.equal(text(content, 'public.utf8-plain-text'), path)
        assert.equal(content.types['org.nspasteboard.ConcealedType'], '')
        assert.equal(content.types['public.tiff'], undefined, name)
      }
      const path = join(root, 'maximum-pages.pdf'); writeFileSync(path, clipboardPDF({ pages: 128 }))
      assert.equal(prepare({ file: path }).images['public.tiff']?.width, 2)
    })
    await subtest('PDF edge and area limits admit their exact boundaries before rejecting larger canvases', () => {
      const path = join(root, 'boundary.pdf')
      for (const [width, height] of [[8192, 1], [2048, 2048]] as const) {
        writeFileSync(path, clipboardPDF({ mediaBox: [0, 0, width, height] }))
        const content = prepare({ file: path })
        assert.deepEqual(content.images['public.tiff'], { width, height })
        assert.ok(Buffer.from(content.types['public.tiff']!, 'base64').length <= 32 * 1024 * 1024)
      }
    })
    await subtest('PDF image preparation also runs through the asynchronous native receipt path', async () => {
      const path = join(root, 'asynchronous.pdf'); writeFileSync(path, clipboardPDF())
      const handle = await fixture.prepareAsync(JSON.stringify({ kind: 'copy', content: { file: path }, concealed: true }))
      try {
        const prepared = JSON.parse(fixture.consumePrepared(handle))
        assert.equal(prepared.hasApplication, false)
        assert.ok(Buffer.from(prepared.types['public.tiff'], 'base64').length > 0)
        assert.equal(Buffer.from(prepared.types['public.file-url'], 'base64').toString(), pathToFileURL(path).href)
        assert.equal(Buffer.from(prepared.types['public.utf8-plain-text'], 'base64').toString(), path)
        assert.equal(prepared.types['org.nspasteboard.ConcealedType'], '')
      } finally { fixture.discard(handle) }
    })
    await subtest('directories, symlinks, undecodable and oversized files remain file copies without decoding', () => {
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
    await subtest('a FIFO with no writer remains a bounded file copy without image decoding', async () => {
      const fifo = join(root, 'unconnected.fifo')
      const made = await runBoundedOwnedChild('/usr/bin/mkfifo', ['-m', '600', fifo])
      assert.equal(made.code, 0, `mkfifo exit status: ${made.code}; stderr=${made.stderr}`)
      assert.equal(made.signal, null)
      assert.ok(lstatSync(fifo).isFIFO())
      assertNonregularFileCopy(await prepareFileInChild(output, fifo), fifo)
    })
    await subtest('a bound unconnected AF_UNIX socket remains a bounded file copy without image decoding', async () => {
      const root = mkdtempSync('/private/tmp/tockteam-clipio.noindex-')
      chmodSync(root, 0o700)
      const canonicalRoot = realpathSync(root), rootIdentity = lstatSync(root), socketPath = join(root, 's')
      let server: ReturnType<typeof createServer> | undefined, socketIdentity: ReturnType<typeof lstatSync> | undefined, proofPassed = false
      try {
        assert.equal(canonicalRoot, root)
        assert.ok(rootIdentity.isDirectory() && !rootIdentity.isSymbolicLink())
        assert.equal(rootIdentity.mode & 0o777, 0o700)
        assert.equal(rootIdentity.uid, process.getuid?.())
        assert.ok(Buffer.byteLength(socketPath) < 100, 'socket path must fit Darwin AF_UNIX sun_path')
        server = createServer()
        await new Promise<void>((resolve, reject) => {
          server!.once('error', reject)
          server!.listen(socketPath, resolve)
        })
        socketIdentity = lstatSync(socketPath)
        assert.ok(socketIdentity.isSocket())
        const result = await prepareFileInChild(output, socketPath)
        assertNonregularFileCopy(result, socketPath)
        proofPassed = true
      } finally {
        if (server?.listening) await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve()))
        const after = lstatSync(root)
        assert.equal(after.dev, rootIdentity.dev); assert.equal(after.ino, rootIdentity.ino)
        assert.equal(after.uid, rootIdentity.uid); assert.equal(after.mode, rootIdentity.mode)
        assert.ok(after.isDirectory() && !after.isSymbolicLink())
        let entry: ReturnType<typeof lstatSync> | undefined
        try { entry = lstatSync(socketPath) } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error }
        if (entry) {
          assert.ok(socketIdentity && entry.isSocket(), 'only the originally owned socket fixture may be unlinked')
          assert.equal(entry.dev, socketIdentity.dev); assert.equal(entry.ino, socketIdentity.ino)
          assert.equal(entry.uid, socketIdentity.uid); assert.equal(entry.mode, socketIdentity.mode)
          unlinkSync(socketPath)
        }
        if (proofPassed) rmSync(root, { recursive: true, force: false })
        else t.diagnostic(`Preserved private AF_UNIX fixture root after incomplete proof: ${canonicalRoot}`)
      }
    })
    await subtest('native preparation refuses invalid wire shapes independently', () => {
      for (const wire of ['null', '[]', '{}', '{"kind":"clear","extra":0}', '{"kind":"copy","content":{},"concealed":false}',
        '{"kind":"copy","content":{"file":"relative"},"concealed":false}', '{"kind":"copy","content":{"text":"x"},"concealed":0}',
        JSON.stringify({ kind: 'copy', content: { text: 'é'.repeat(65536) }, concealed: false }),
        JSON.stringify({ kind: 'copy', content: { file: '/tmp/\0bad' }, concealed: false })]) assert.throws(() => fixture.prepare(wire), /Invalid/)
    })
    await subtest('native preparation leaves Main free while two worker jobs are gated, then receipts are consumed once', async () => {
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
    await subtest('a prepared receipt cannot be consumed or discarded by another native module instance', async () => {
      const secondPath = join(root, 'second-fixture.node'); copyFileSync(output, secondPath)
      const other = createRequire(import.meta.url)(secondPath) as Fixture
      const handle = await fixture.prepareAsync('{"kind":"clear"}')
      try {
        assert.throws(() => other.consumePrepared(handle), /Invalid prepared Clipboard owner/)
        assert.throws(() => other.discard(handle), /Invalid prepared Clipboard owner/)
        assert.deepEqual(JSON.parse(fixture.consumePrepared(handle)), { clear: true, types: {}, hasApplication: false })
      } finally { fixture.discard(handle) }
    })
    proofPassed = !fixtureFailed
    t.diagnostic(`private root=${root}; compiler handle PID=${compiler.pid} publicly retired; no NSApplication/pasteboard; entries=${readdirSync(root).join(',')}`)
  } finally {
    if (compiler) {
      await stopOwnedChild(compiler, 250, true)
      assert.equal(hasOwnedChildRetired(compiler, { group: true }), true)
    }
    if (proofPassed) {
      const after = lstatSync(root); assert.equal(after.dev, identity.dev); assert.equal(after.ino, identity.ino); assert.ok(after.isDirectory() && !after.isSymbolicLink())
      rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false)
      t.diagnostic(`Removed Clipboard content root=${root} after owned compiler retirement`)
    } else t.diagnostic(`Preserved Clipboard content root=${root} after incomplete fixture proof`)
  }
})
