import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  MAX_USER_RAYCAST_CLIPBOARD_WRITE_BYTES,
  requestUserRaycastClipboardWrite,
  snapshotUserRaycastClipboardWrite,
} from '../src/user-raycast-clipboard-write.ts'
import { writeUserRaycastMacClipboard } from '../src/user-raycast-mac-clipboard.ts'
import { createUserRaycastClipboardPreparer } from '../src/user-raycast-clipboard-preparer.ts'
import { clipboardPDF } from './fixtures/user-raycast-clipboard-pdf.ts'

const { buildUserRaycastMacClipboard } = await import(new URL('../scripts/user-raycast-clipboard-build.mjs', import.meta.url).href)
const { stopOwnedChild } = await import(new URL('../scripts/trusted-raycast-process.mjs', import.meta.url).href)

test('clipboard snapshots freeze clear, text and HTML requests in the private wire shape', () => {
  const clear = snapshotUserRaycastClipboardWrite({ kind: 'clear' })
  assert.deepEqual(clear, { kind: 'clear' })
  assert.equal(Object.isFrozen(clear), true)
  const copy = snapshotUserRaycastClipboardWrite({ kind: 'copy', content: { text: 'hello', html: '<b>hello</b>' }, concealed: true })
  assert.deepEqual(copy, { kind: 'copy', content: { text: 'hello', html: '<b>hello</b>' }, concealed: true })
  assert.equal(Object.isFrozen(copy), true)
  if (copy?.kind === 'copy') assert.equal(Object.isFrozen(copy.content), true)
})

test('clipboard snapshots reject extra, inherited and accessor fields without invoking getters', () => {
  let reads = 0
  const getter = Object.defineProperty({ kind: 'clear' }, 'extra', { enumerable: true, get() { reads += 1; return 'no' } })
  const inherited = Object.assign(Object.create({ concealed: false }), { kind: 'copy', content: { text: 'x' }, concealed: false })
  assert.equal(snapshotUserRaycastClipboardWrite(getter), undefined)
  assert.equal(snapshotUserRaycastClipboardWrite(inherited), undefined)
  assert.equal(snapshotUserRaycastClipboardWrite({ kind: 'copy', content: { html: '<b>x</b>', file: '/tmp/x' }, concealed: false }), undefined)
  assert.equal(reads, 0)
})

test('clipboard requests write once and report refusal while allowing a later accepted request', () => {
  const writes: string[] = []
  let accept = false
  const deps = { isCurrent: () => true, write: (wire: string) => { writes.push(wire); return accept } }
  assert.throws(() => requestUserRaycastClipboardWrite({ kind: 'copy', content: { text: 'private' }, concealed: true }, deps), /not accepted/i)
  assert.equal(writes.length, 1)
  accept = true
  requestUserRaycastClipboardWrite({ kind: 'copy', content: { text: 'private' }, concealed: true }, deps)
  assert.equal(writes.length, 2)
  assert.deepEqual(JSON.parse(writes[1]!), { kind: 'copy', content: { text: 'private' }, concealed: true })
})

test('clipboard requests check current ownership before and after the one write', () => {
  let current = false
  let writes = 0
  const deps = { isCurrent: () => current, write: (_wire: string) => { writes += 1; return true } }
  assert.throws(() => requestUserRaycastClipboardWrite({ kind: 'clear' }, deps), /no longer current/i)
  assert.equal(writes, 0)
  current = true
  deps.write = wire => { writes += 1; current = false; assert.equal(wire, '{"kind":"clear"}'); return true }
  assert.throws(() => requestUserRaycastClipboardWrite({ kind: 'clear' }, deps), /no longer current/i)
  assert.equal(writes, 1)
})

test('clipboard requests await asynchronous native preparation and pass the original ownership check', async () => {
  let called = 0
  let observedCurrent: (() => boolean) | undefined
  const isCurrent = () => true
  await assert.doesNotReject(async () => requestUserRaycastClipboardWrite({ kind: 'clear' }, {
    isCurrent,
    write: async (wire: string, current?: () => boolean) => {
      assert.equal(wire, '{"kind":"clear"}')
      observedCurrent = current
      await Promise.resolve(); called++
      return true
    },
  }))
  assert.equal(called, 1)
  assert.equal(observedCurrent, isCurrent)
})

test('clipboard wire limit counts cumulative UTF-8 bytes exactly', () => {
  const fixed = Buffer.byteLength(JSON.stringify({ kind: 'copy', content: { text: '', html: '' }, concealed: false }))
  const remaining = MAX_USER_RAYCAST_CLIPBOARD_WRITE_BYTES - fixed
  const exact = { kind: 'copy', content: { text: 'x', html: 'é'.repeat(Math.floor((remaining - 1) / 2)) }, concealed: false }
  if ((remaining - 1) % 2) exact.content.text += 'x'
  assert.equal(Buffer.byteLength(JSON.stringify(exact)), MAX_USER_RAYCAST_CLIPBOARD_WRITE_BYTES)
  assert.notEqual(snapshotUserRaycastClipboardWrite(exact), undefined)
  exact.content.text += 'x'
  assert.equal(snapshotUserRaycastClipboardWrite(exact), undefined)
})

test('the native clipboard loader refuses a plain Node caller before reading a module', () => {
  assert.throws(() => writeUserRaycastMacClipboard('/private/not-a-clipboard/clipboard-native.node', '{}', () => true, { prepareImage: async () => undefined, discardAfterCleanup: discard => discard(), runPreparation: work => work(() => true) }), /Desktop Main/)
})

test('clipboard compiler observer failure closes its process group and removes private output', { skip: process.platform !== 'darwin', timeout: 90_000 }, () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-observer.noindex-'))
  const builderUrl = new URL('../scripts/user-raycast-clipboard-build.mjs', import.meta.url).href
  const childSource = `
    import { readdirSync } from 'node:fs'
    const { buildUserRaycastMacClipboard } = await import(${JSON.stringify(builderUrl)})
    const output = ${JSON.stringify(root)}
    console.log('PRIVATE_OUTPUT=' + output)
    let compilerPid
    try {
      await buildUserRaycastMacClipboard(output, { onProcess(pid) { compilerPid = pid; console.log('COMPILER_PID=' + pid); throw Error('fixture observer failure') } })
      console.log('BUILD_RESOLVED')
    } catch (error) { console.log('BUILD_REJECTED=' + error.message) }
    console.log('OUTPUT_ENTRIES=' + JSON.stringify(readdirSync(output)))
    if (compilerPid) for (const target of [compilerPid, -compilerPid]) {
      try { process.kill(target, 0); console.log('PROCESS_ALIVE=' + target) }
      catch (error) { console.log('PROCESS_STOPPED=' + target + ':' + error.code) }
    }
  `
  try {
    const result = spawnSync(process.execPath, ['--input-type=module', '-e', childSource], { encoding: 'utf8', timeout: 80_000 })
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`
    assert.match(output, /BUILD_REJECTED=fixture observer failure/)
    assert.match(output, /COMPILER_PID=\d+/)
    assert.match(output, /OUTPUT_ENTRIES=\[\]/)
    assert.match(output, /PROCESS_STOPPED=-?\d+:ESRCH/)
    assert.equal(result.status, 0, `observer child exited ${result.status ?? result.signal}\n${output}`)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('the first-party universal clipboard bridge compiles privately and refuses plain Node writes', { skip: process.platform !== 'darwin', timeout: 90_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-build.noindex-'))
  const compilerRoots: number[] = []
  try {
    await assert.rejects(buildUserRaycastMacClipboard('relative'), /absolute/i)
    await buildUserRaycastMacClipboard(root, { onProcess: (pid: number) => compilerRoots.push(pid) })
    assert.equal(compilerRoots.length, 1)
    assert.deepEqual(readdirSync(root).sort(), ['clipboard-native.node', 'clipboard-preparer.mjs'])
    const path = join(root, 'clipboard-native.node'), binary = readFileSync(path)
    assert.equal(binary.readUInt32BE(0), 0xcafebabe)
    assert.equal(binary.readUInt32BE(4), 2)
    assert.deepEqual([binary.readUInt32BE(8), binary.readUInt32BE(28)].sort(), [0x1000007, 0x100000c])
    const bridge = createRequire(import.meta.url)(path) as { abiVersion: number; pasteAbiVersion: number; preparePasteTarget: (wire: string) => unknown; write: (value: unknown) => boolean; prepare: (wire: string) => Promise<unknown>; discard: (value: unknown) => void; prepareImage: (wire: string) => Promise<unknown>; takePreparedImage: (value: unknown) => Buffer | undefined; attachPreparedImage: (value: unknown, image: Buffer) => void }
    assert.equal(bridge.abiVersion, 3)
    assert.equal(bridge.pasteAbiVersion, 1)
    assert.throws(() => bridge.preparePasteTarget('{"pid":0}'), /existing Desktop application/i)
    assert.throws(() => bridge.write('{}'), /existing Desktop application/i)
    assert.equal(typeof bridge.prepare, 'function', 'native content preparation must be asynchronous and separately owned')
    assert.ok(bridge.prepare); assert.ok(bridge.discard)
    const prepared: unknown[] = []
    try {
      const pending = bridge.prepare('{"kind":"clear"}')
      assert.ok(pending instanceof Promise)
      prepared.push(await pending)
      prepared.push(await bridge.prepare('{"kind":"copy","content":{"text":"private fixture"},"concealed":true}'))
      assert.notEqual(prepared[0], prepared[1])
      assert.throws(() => bridge.prepare!('{"kind":"clear"}'), /busy/)
      assert.throws(() => bridge.write(prepared[0]), /existing Desktop application/i)
      bridge.discard(prepared[0]); bridge.discard(prepared[0])
      prepared.push(await bridge.prepare('{"kind":"clear"}'))
      for (const value of prepared) bridge.discard(value)
      await assert.rejects(bridge.prepare('{}'), /Invalid Clipboard/)
      prepared.push(await bridge.prepare('{"kind":"clear"}'))
      assert.throws(() => bridge.discard!({}), /Invalid prepared Clipboard/)
    } finally { for (const value of prepared) bridge.discard(value) }
    await t.test('fixed limited worker prepares an extensionless PDF while Main holds only a bounded reference receipt', async () => {
      const workerRoots: number[] = [], file = join(root, '文档 without extension'), wire = JSON.stringify({ kind: 'copy', content: { file }, concealed: true })
      writeFileSync(file, clipboardPDF({ pages: 2 }))
      const preparer = createUserRaycastClipboardPreparer({ nodePath: process.execPath, workerPath: join(root, 'clipboard-preparer.mjs'), onProcess: pid => workerRoots.push(pid) })
      let receipt: unknown
      try {
        assert.throws(() => bridge.prepareImage(wire), /limited Node process/)
        receipt = await bridge.prepare(wire)
        assert.equal(bridge.takePreparedImage(receipt), undefined, 'Main reference preparation never decodes the valid PDF')
        receipt = await bridge.prepare(wire)
        const image = await preparer.prepareImage(wire, () => true)
        assert.ok(Buffer.isBuffer(image)); assert.ok(image.length > 8)
        assert.throws(() => bridge.attachPreparedImage({}, image), /Invalid prepared Clipboard/)
        bridge.attachPreparedImage(receipt, image)
        assert.throws(() => bridge.attachPreparedImage(receipt, image), /Invalid prepared Clipboard image/)
        const original = Buffer.from(image); image.fill(0)
        assert.deepEqual(bridge.takePreparedImage(receipt), original, 'Main owns an immutable copy independent of the worker reply')
        assert.throws(() => bridge.attachPreparedImage(receipt, original), /Invalid prepared Clipboard image/)
        receipt = await bridge.prepare('{"kind":"clear"}')
        assert.throws(() => bridge.attachPreparedImage(receipt, original), /Invalid prepared Clipboard image/)
        bridge.discard(receipt)
        const raster = join(root,'raster with no extension')
        writeFileSync(raster,Buffer.concat([Buffer.from('GIF89a'),Buffer.from([1,0,1,0,128,0,0,0,0,0,255,255,255,44,0,0,0,0,1,0,1,0,0,2,2,68,1,0,59])]))
        const rasterImage = await preparer.prepareImage(JSON.stringify({kind:'copy',content:{file:raster},concealed:false}),()=>true)
        assert.ok(Buffer.isBuffer(rasterImage));assert.ok(rasterImage.length>8)
        for (const missing of ['missing.png', 'invalid.jpg']) {
          if (missing === 'invalid.jpg') writeFileSync(join(root, missing), 'Not an image')
          const began = performance.now()
          assert.equal(await preparer.prepareImage(JSON.stringify({ kind: 'copy', content: { file: join(root, missing) }, concealed: false }), () => true), undefined)
          t.diagnostic(`Private ${missing} file-only preparation including worker retirement: ${(performance.now()-began).toFixed(2)} ms`)
        }
      } finally {
        if (receipt) bridge.discard(receipt)
        await preparer.close()
        for (const pid of workerRoots) assert.throws(() => process.kill(-pid, 0), /ESRCH/)
        t.diagnostic('Stopped native image worker groups: '+workerRoots.join(','))
      }
    })
    await t.test('only the separate plain Node process can apply the CPU budget and excessive CPU terminates it', async () => {
      const child = spawn(process.execPath, ['--input-type=module','-e',`
        import {createRequire} from 'node:module'
        const bridge=createRequire(import.meta.url)(process.argv[1])
        process.type='browser'
        let refused=false;try{bridge.limitPreparationProcess()}catch{refused=true}
        if(!refused)throw Error('Main must not receive process limits')
        delete process.type;bridge.limitPreparationProcess()
        for(;;){}
      `,path],{detached:true,stdio:['ignore','pipe','pipe']})
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        const result = await new Promise<{code:number|null;signal:NodeJS.Signals|null}>((resolve,reject)=>{
          let size=0
          const read=(chunk:Buffer)=>{size+=chunk.length;if(size>65536)reject(Error('CPU probe exceeded its output bound'))}
          child.stdout.on('data',read);child.stderr.on('data',read);child.once('error',reject)
          child.once('close',(code,signal)=>resolve({code,signal}))
          timer=setTimeout(()=>reject(Error('Native CPU limit did not terminate its worker')),6000)
        })
        assert.equal(result.code,null);assert.ok(['SIGXCPU','SIGKILL'].includes(result.signal!))
        t.diagnostic('Native CPU probe termination: '+result.signal)
      } finally {
        clearTimeout(timer);await stopOwnedChild(child,250,true)
        assert.throws(()=>process.kill(-child.pid!,0),/ESRCH/)
        t.diagnostic('Stopped limited CPU probe group: '+child.pid)
      }
    })
    const probe = spawn(process.execPath, ['--expose-gc', '--input-type=module', '-e', `
      import { createRequire } from 'node:module'
      const bridge = createRequire(import.meta.url)(process.argv[1])
      async function abandon() { await Promise.all([bridge.prepare('{"kind":"clear"}'), bridge.prepare('{"kind":"clear"}')]) }
      await abandon()
      let recovered = false
      for (let attempt = 0; attempt < 30 && !recovered; attempt++) {
        global.gc(); await new Promise(resolve => setImmediate(resolve))
        const handles = []
        try {
          handles.push(await bridge.prepare('{"kind":"clear"}')); handles.push(await bridge.prepare('{"kind":"clear"}'))
          recovered = true
        }
        catch (error) { if (!/busy/.test(error.message)) throw error }
        finally { for (const handle of handles) bridge.discard(handle) }
      }
      if (!recovered) throw Error('Abandoned native receipts retained capacity')
      console.log(JSON.stringify({pid:process.pid,recovered}))
    `, path], { detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const output = await new Promise<string>((resolve, reject) => {
        let text = ''
        const read = (chunk: Buffer) => { text += chunk; if (Buffer.byteLength(text) > 65536) reject(Error('GC probe output exceeded bound')) }
        probe.stdout.on('data', read); probe.stderr.on('data', read)
        probe.once('error', reject); probe.once('close', code => code === 0 ? resolve(text) : reject(Error(`GC probe failed (${code}): ${text}`)))
        timer = setTimeout(() => reject(Error('GC probe timed out')), 5000)
      })
      const gc = JSON.parse(output) as { pid: number; recovered: boolean }
      assert.equal(gc.pid, probe.pid); assert.equal(gc.recovered, true)
    } finally {
      clearTimeout(timer); await stopOwnedChild(probe, 250, true)
      for (const target of [probe.pid!, -probe.pid!]) assert.throws(() => process.kill(target, 0), error => (error as NodeJS.ErrnoException).code === 'ESRCH')
      t.diagnostic(`private GC probe PID=${probe.pid}; process group=-${probe.pid}=ESRCH`)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
    for (const pid of compilerRoots) {
      assert.throws(() => process.kill(pid, 0), error => (error as NodeJS.ErrnoException).code === 'ESRCH')
      assert.throws(() => process.kill(-pid, 0), error => (error as NodeJS.ErrnoException).code === 'ESRCH')
    }
    if (compilerRoots.length) t.diagnostic(`private root=${root}; manifest=clipboard-native.node; compiler PID=${compilerRoots[0]}; process group=-${compilerRoots[0]}=ESRCH`)
  }
})
