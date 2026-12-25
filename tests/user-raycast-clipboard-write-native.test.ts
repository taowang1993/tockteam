import assert from 'node:assert/strict'
import { type ChildProcess, execFileSync } from 'node:child_process'
import { existsSync, lstatSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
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
import { hasOwnedChildRetired, spawnOwnedChild, stopOwnedChild } from '../src/user-raycast-process.ts'
import { clipboardPDF } from './fixtures/user-raycast-clipboard-pdf.ts'

const { buildUserRaycastMacClipboard } = await import(new URL('../scripts/user-raycast-clipboard-build.mjs', import.meta.url).href)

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

test('clipboard compiler observer failure closes its process group and removes private output', { skip: process.platform !== 'darwin', timeout: 90_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-observer.noindex-'))
  const identity = lstatSync(root)
  const builderUrl = new URL('../scripts/user-raycast-clipboard-build.mjs', import.meta.url).href
  const processFacadeUrl = new URL('../src/user-raycast-process.ts', import.meta.url).href
  const children: ChildProcess[] = []
  let proofPassed = false
  const childSource = `
    import { readdirSync } from 'node:fs'
    import { hasOwnedChildRetired } from ${JSON.stringify(processFacadeUrl)}
    const { buildUserRaycastMacClipboard } = await import(${JSON.stringify(builderUrl)})
    const output = ${JSON.stringify(root)}
    console.log('PRIVATE_OUTPUT=' + output)
    let compilerChild
    try {
      await buildUserRaycastMacClipboard(output, { onProcess(pid, child) { compilerChild = child; console.log('COMPILER_PID=' + pid); throw Error('fixture observer failure') } })
      console.log('BUILD_RESOLVED')
    } catch (error) { console.log('BUILD_REJECTED=' + error.message) }
    console.log('OUTPUT_ENTRIES=' + JSON.stringify(readdirSync(output)))
    console.log('COMPILER_CHILD_RECORDED=' + Boolean(compilerChild))
    console.log('COMPILER_EXIT=' + compilerChild?.exitCode)
    console.log('COMPILER_RETIRED=' + Boolean(compilerChild && hasOwnedChildRetired(compilerChild, { group: true })))
  `
  const outer = spawnOwnedChild(process.execPath, ['--input-type=module', '-e', childSource], { detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
  children.push(outer)
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const result = await Promise.race([new Promise<{ code: number | null; signal: NodeJS.Signals | null; output: string }>((resolve, reject) => {
      let output = '', size = 0, settled = false
      const read = (chunk: Buffer) => { size += chunk.length; if (size > 65536) { if (!settled) { settled = true; reject(Error('Observer child output exceeded 64 KiB')) } } else output += chunk.toString('utf8') }
      outer.stdout?.on('data', read); outer.stderr?.on('data', read)
      outer.once('error', error => { if (!settled) { settled = true; reject(error) } })
      outer.once('close', (code, signal) => { if (!settled) { settled = true; resolve({ code, signal, output }) } })
    }), new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error('Observer child timed out')), 80_000) })])
    const output = result.output
    assert.match(output, /BUILD_REJECTED=fixture observer failure/)
    assert.match(output, /COMPILER_PID=\d+/)
    assert.match(output, /OUTPUT_ENTRIES=\[\]/)
    assert.match(output, /COMPILER_CHILD_RECORDED=true/)
    assert.match(output, /COMPILER_EXIT=0\n/, 'the driver must finish reaping its workers before the observer failure is returned')
    assert.match(output, /COMPILER_RETIRED=true/)
    assert.equal(result.code, 0, `observer child exited ${result.code ?? result.signal}\n${output}`)
    proofPassed = true
  } finally {
    clearTimeout(timer)
    const cleanupErrors: string[] = []
    for (const child of children) {
      try { if (!hasOwnedChildRetired(child, { group: true })) await stopOwnedChild(child, 250, true) } catch (error) { cleanupErrors.push(String(error)) }
      if (!hasOwnedChildRetired(child, { group: true })) cleanupErrors.push(`child ${child.pid ?? 'unknown'} is not publicly retired`)
    }
    const cleanupComplete = children.length === 1 && cleanupErrors.length === 0
    if (proofPassed && cleanupComplete) {
      const current = lstatSync(root); assert.equal(current.dev, identity.dev); assert.equal(current.ino, identity.ino); assert.equal(current.uid, identity.uid); assert.equal(current.mode, identity.mode); assert.ok(current.isDirectory() && !current.isSymbolicLink())
      rmSync(root, { recursive: true, force: true })
      assert.equal(existsSync(root), false, 'the proven observer fixture root must be removed')
    } else {
      t.diagnostic(`Preserved clipboard observer root=${root}; proofPassed=${proofPassed}; childCount=${children.length}; cleanupErrors=${cleanupErrors.join('; ') || 'none'}`)
      if (proofPassed) assert.fail(`observer cleanup was incomplete: ${cleanupErrors.join('; ') || `recorded ${children.length} children`}`)
    }
  }
})

test('the first-party universal clipboard bridge compiles privately and refuses plain Node writes', { skip: process.platform !== 'darwin', timeout: 90_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-build.noindex-'))
  const identity = lstatSync(root)
  const children: ChildProcess[] = []
  const compilerChildren: ChildProcess[] = [], workerChildren: ChildProcess[] = []
  let proofPassed = false, fixtureFailed = false
  const subtest = async (name: string, work: () => void | Promise<void>): Promise<void> => {
    let succeeded = false
    await t.test(name, async () => { await work(); succeeded = true })
    if (!succeeded) fixtureFailed = true
  }
  try {
    await assert.rejects(buildUserRaycastMacClipboard('relative'), /absolute/i)
    await buildUserRaycastMacClipboard(root, { onProcess: (pid: number, child: ChildProcess) => { compilerChildren.push(child); children.push(child); assert.equal(child.pid, pid) } })
    assert.equal(compilerChildren.length, 1)
    assert.deepEqual(readdirSync(root).sort(), ['clipboard-native.node', 'clipboard-preparer.mjs'])
    const path = join(root, 'clipboard-native.node'), binary = readFileSync(path)
    assert.equal(binary.readUInt32BE(0), 0xcafebabe)
    assert.equal(binary.readUInt32BE(4), 2)
    assert.deepEqual([binary.readUInt32BE(8), binary.readUInt32BE(28)].sort(), [0x1000007, 0x100000c])
    execFileSync('/usr/bin/codesign', ['--verify', '--strict', '--all-architectures', path])
    const bridge = createRequire(import.meta.url)(path) as { abiVersion: number; pasteAbiVersion: number; hasPasteAccess(): boolean; preparePasteTarget: (wire: string) => unknown; write: (value: unknown) => boolean; prepare: (wire: string) => Promise<unknown>; discard: (value: unknown) => void; prepareImage: (wire: string) => Promise<unknown>; takePreparedImage: (value: unknown) => Buffer | undefined; attachPreparedImage: (value: unknown, image: Buffer) => void }
    assert.equal(bridge.abiVersion, 3)
    assert.equal(bridge.pasteAbiVersion, 1)
    assert.throws(() => bridge.hasPasteAccess(), /existing Desktop application/i)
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
    await subtest('fixed limited worker prepares an extensionless PDF while Main holds only a bounded reference receipt', async () => {
      const file = join(root, '文档 without extension'), wire = JSON.stringify({ kind: 'copy', content: { file }, concealed: true })
      writeFileSync(file, clipboardPDF({ pages: 2 }))
      const preparer = createUserRaycastClipboardPreparer({ nodePath: process.execPath, workerPath: join(root, 'clipboard-preparer.mjs'), onProcess: (_pid, child) => { workerChildren.push(child); children.push(child) } })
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
        for (const child of workerChildren) assert.equal(hasOwnedChildRetired(child, { group: true }), true)
        t.diagnostic('Stopped native image worker groups: '+workerChildren.map(child => child.pid).join(','))
      }
    })
    await subtest('only the separate plain Node process can apply the CPU budget and excessive CPU terminates it', async () => {
      const child = spawnOwnedChild(process.execPath, ['--input-type=module','-e',`
        import {createRequire} from 'node:module'
        const bridge=createRequire(import.meta.url)(process.argv[1])
        process.type='browser'
        let refused=false;try{bridge.limitPreparationProcess()}catch{refused=true}
        if(!refused)throw Error('Main must not receive process limits')
        delete process.type;bridge.limitPreparationProcess()
        for(;;){}
      `,path],{detached:true,stdio:['ignore','pipe','pipe']})
      children.push(child)
      let timer: ReturnType<typeof setTimeout> | undefined
      try {
        const result = await new Promise<{code:number|null;signal:NodeJS.Signals|null}>((resolve,reject)=>{
          let size=0
          const read=(chunk:Buffer)=>{size+=chunk.length;if(size>65536)reject(Error('CPU probe exceeded its output bound'))}
          child.stdout.on('data',read);child.stderr.on('data',read);child.once('error',reject)
          child.once('close',(code,signal)=>resolve({code,signal}))
          // The native limit measures CPU time. Allow for time descheduled on a shared runner.
          timer=setTimeout(()=>reject(Error('Native CPU limit did not terminate its worker')),15_000)
        })
        assert.equal(result.code,null);assert.ok(['SIGXCPU','SIGKILL'].includes(result.signal!))
        t.diagnostic('Native CPU probe termination: '+result.signal)
      } finally {
        clearTimeout(timer);await stopOwnedChild(child,250,true)
        assert.equal(hasOwnedChildRetired(child, { group: true }), true)
        t.diagnostic('Stopped limited CPU probe group: '+child.pid)
      }
    })
    const probe = spawnOwnedChild(process.execPath, ['--expose-gc', '--input-type=module', '-e', `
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
    children.push(probe)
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
      assert.equal(hasOwnedChildRetired(probe, { group: true }), true)
      t.diagnostic(`private GC probe PID=${probe.pid}; process group is publicly retired`)
    }
    assert.equal(workerChildren.length, 4)
    assert.equal(children.length, 7)
    assert.equal(fixtureFailed, false, 'all nested Clipboard probes must pass before private output is removed')
    proofPassed = true
  } finally {
    const cleanupErrors: string[] = []
    for (const child of children) {
      try { if (!hasOwnedChildRetired(child, { group: true })) await stopOwnedChild(child, 250, true) } catch (error) { cleanupErrors.push(String(error)) }
      if (!hasOwnedChildRetired(child, { group: true })) cleanupErrors.push(`child ${child.pid ?? 'unknown'} is not publicly retired`)
    }
    const cleanupComplete = compilerChildren.length === 1 && workerChildren.length === 4 && children.length === 7 && cleanupErrors.length === 0
    if (proofPassed && cleanupComplete) {
      const current = lstatSync(root); assert.equal(current.dev, identity.dev); assert.equal(current.ino, identity.ino); assert.equal(current.uid, identity.uid); assert.equal(current.mode, identity.mode); assert.ok(current.isDirectory() && !current.isSymbolicLink())
      rmSync(root, { recursive: true, force: true })
      assert.equal(existsSync(root), false, 'the proven Clipboard build root must be removed')
    } else {
      t.diagnostic(`Preserved clipboard root=${root}; proofPassed=${proofPassed}; compilerChildren=${compilerChildren.length}; workerChildren=${workerChildren.length}; totalChildren=${children.length}; cleanupErrors=${cleanupErrors.join('; ') || 'none'}`)
      if (proofPassed) assert.fail(`Clipboard cleanup was incomplete: ${cleanupErrors.join('; ') || `compiler=${compilerChildren.length}, worker=${workerChildren.length}, total=${children.length}`}`)
    }
  }
})
