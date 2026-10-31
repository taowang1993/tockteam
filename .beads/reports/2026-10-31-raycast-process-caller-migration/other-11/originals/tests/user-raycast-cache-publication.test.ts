import assert from 'node:assert/strict'
import fs, { lstatSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { syncBuiltinESMExports } from 'node:module'
// @ts-expect-error Shared first-party process-group cleanup owns descendants.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'
import { nativeFixture } from './fixtures/user-raycast-cache.ts'

const phases = ['Root', 'Database', 'Journal', 'Allocation', 'Owner Receipt', 'Namespace', 'Custom Parent', 'Initialization Before Commit', 'Initialization After Commit'] as const
for (const phase of phases) {
  test(`an actual Cache creation interruption at ${phase} preserves owned and unknown state without adopting files`, async t => {
    const f = nativeFixture(t), cache = f.open()(), events: unknown[] = []
    writeFileSync(f.rawPath, '{"legacy":"Protected Legacy"}', { mode: 0o640 })
    const directoryWindow = phase === 'Namespace' || phase === 'Custom Parent'
    if (directoryWindow) cache.set('kept', 'Before')
    const namespace = phase === 'Namespace' ? 'new-namespace' : '', options = phase === 'Custom Parent' ? { directory: join(f.locators.root, 'custom') } : {}
    const worker = join(f.root, 'creation-interruption.mjs')
    writeFileSync(worker, `
      import fs from 'node:fs';import {syncBuiltinESMExports} from 'node:module';import {DatabaseSync} from 'node:sqlite';
      import {createUserRaycastCache} from ${JSON.stringify(pathToFileURL(resolve('src/user-raycast-cache.ts')).href)};
      import {createUserRaycastStorage} from ${JSON.stringify(pathToFileURL(resolve('src/user-raycast-storage.ts')).href)};
      const phase=${JSON.stringify(phase)},locators=${JSON.stringify(f.locators)},root=locators.root;
      const cache=createUserRaycastCache(locators,createUserRaycastStorage(${JSON.stringify(f.rawPath)}).legacyCache)(${JSON.stringify(namespace)},${JSON.stringify(options)});
      let stopped=false;const pause=path=>{if(stopped)return;stopped=true;process.send({paused:process.pid,phase,path});process.kill(process.pid,'SIGSTOP')};
      const mkdir=fs.mkdirSync,open=fs.openSync,write=fs.writeSync;
      fs.mkdirSync=(...args)=>{const result=Reflect.apply(mkdir,fs,args),path=String(args[0]);
        if(phase==='Root'&&path===root||phase==='Namespace'&&path===cache.storageDirectory||phase==='Custom Parent'&&path===root+'/custom')pause(path);return result};
      fs.openSync=(...args)=>{const fd=Reflect.apply(open,fs,args),path=String(args[0]);
        if(Number(args[1])&fs.constants.O_EXCL){if(phase==='Database'&&path===root+'/index.v1.sqlite'||phase==='Journal'&&path===root+'/index.v1.sqlite-journal')pause(path)}return fd};
      fs.writeSync=(...args)=>{const result=Reflect.apply(write,fs,args),bytes=args[1];
        if(Buffer.isBuffer(bytes)&&phase==='Allocation'&&bytes.length===65536)pause(root+'/allocation.v1.json');
        if(Buffer.isBuffer(bytes)&&phase==='Owner Receipt'&&bytes.toString().startsWith('{"version":1,"extensionId":'))pause(locators.ownershipReceipt);return result};
      syncBuiltinESMExports();const exec=DatabaseSync.prototype.exec;
      DatabaseSync.prototype.exec=function(sql){if(sql==='COMMIT'&&phase==='Initialization Before Commit')pause(root+'/index.v1.sqlite');const result=exec.call(this,sql);if(sql==='COMMIT'&&phase==='Initialization After Commit')pause(root+'/index.v1.sqlite');return result};
      cache.subscribe((key,value)=>process.send({unexpectedCallback:[key,value]}));
      try{cache.set('kept','After');process.send({unexpectedSuccess:true})}catch(error){process.send({unexpectedError:error.message})}
    `)
    const child = spawn(process.execPath, [worker], { detached: true, env: { HOME: f.root, PATH: '/usr/bin:/bin', TMPDIR: tmpdir(), SQLITE_TMPDIR: tmpdir() }, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] })
    let stderr = ''
    child.stderr!.on('data', bytes => { stderr += bytes })
    const stop = cache.subscribe((key, value) => events.push([key, value]))
    try {
      const paused = await new Promise<{ paused: number; phase: string; path: string }>((yes, no) => {
        const timer = setTimeout(() => no(Error(`Owned creation interruption timed out: ${stderr}`)), 5000)
        child.once('message', message => { clearTimeout(timer); yes(message as { paused: number; phase: string; path: string }) })
        child.once('error', error => { clearTimeout(timer); no(error) }); child.once('exit', () => { clearTimeout(timer); no(Error(`Owned creation worker exited early: ${stderr}`)) })
      })
      assert.equal(paused.paused, child.pid); assert.equal(paused.phase, phase); assert.ok(paused.path.startsWith(f.locators.root) || paused.path === f.locators.ownershipReceipt)
      process.kill(-child.pid!, 'SIGKILL'); await stopOwnedChild(child, 250, true); assert.throws(() => process.kill(-child.pid!, 0), /ESRCH/)
      const path = paused.path, stat = lstatSync(path), bytes = stat.isFile() ? readFileSync(path) : null, contents = stat.isDirectory() ? readdirSync(path) : null
      const legacy = readFileSync(f.rawPath)
      const knownRoot = phase === 'Owner Receipt' || phase.startsWith('Initialization')
      if (!knownRoot) {
        assert.throws(() => cache.has('kept'), /Cache Needs Owner/); assert.throws(() => f.open()('', options).set('kept', 'Must not adopt'), /Cache Needs Owner/)
        const after = lstatSync(path)
        assert.deepEqual([after.dev, after.ino, after.mode, after.size, after.mtimeMs, after.ctimeMs], [stat.dev, stat.ino, stat.mode, stat.size, stat.mtimeMs, stat.ctimeMs])
        if (bytes) assert.equal(readFileSync(path).compare(bytes), 0)
        if (contents) assert.deepEqual(readdirSync(path), contents)
      } else if (phase === 'Owner Receipt') {
        assert.throws(() => cache.has('kept'), /Cache Needs Initialization/)
        assert.equal(readFileSync(path).compare(bytes!), 0)
        cache.set('kept', 'Next'); assert.equal(f.open()().get('kept'), 'Next'); assert.deepEqual(events, [['kept', 'Next']])
      } else {
        const committed = phase === 'Initialization After Commit'
        if (committed) { assert.equal(cache.get('kept'), 'After'); assert.deepEqual(events, []) }
        else {
          assert.throws(() => cache.has('kept'), /Cache Needs Initialization/)
          const allocation = readFileSync(join(f.locators.root, 'allocation.v1.json')), journal = join(f.locators.root, 'index.v1.sqlite-journal')
          assert.equal(fs.existsSync(journal), true)
          // This exact native first-initialization restart removes its known journal before TRUNCATE can be configured.
          // The approved owner-attribution stop is mandatory, even though an optimistic retry would be convenient.
          assert.throws(() => cache.set('kept', 'Must not recreate journal'), /Cache Needs Owner/)
          assert.equal(fs.existsSync(journal), false); assert.equal(readFileSync(path).compare(bytes!), 0)
          assert.equal(readFileSync(join(f.locators.root, 'allocation.v1.json')).compare(allocation), 0)
          assert.throws(() => cache.set('kept', 'Must not repair'), /Cache Needs Owner/); assert.deepEqual(events, [])
        }
        if (committed) { cache.set('kept', 'Next'); assert.equal(f.open()().get('kept'), 'Next'); assert.deepEqual(events, [['kept', 'Next']], 'No dead initializer event is replayed') }
      }
      assert.equal(readFileSync(f.rawPath).compare(legacy), 0)
      assert.equal(readdirSync(f.locators.root).some(name => /-wal$|-shm$|\.tmp$/.test(name)), false)
      assert.ok(!fs.existsSync(join(f.locators.root, 'index.v1.sqlite')) || lstatSync(join(f.locators.root, 'index.v1.sqlite')).size <= 2 * 1024 * 1024)
    } finally { stop(); await stopOwnedChild(child, 250, true); assert.throws(() => process.kill(-child.pid!, 0), /ESRCH/); t.diagnostic(`Stopped owned process group: ${child.pid}`) }
  })
}

for (const phase of ['Intent', 'Payload'] as const) {
  test(`a real concurrent ${phase} publication returns bounded contention instead of a stale inventory result`, async t => {
    const f = nativeFixture(t), cache = f.open()(), events: unknown[] = [], marker = join(f.root, 'publication-ready.json')
    cache.set('kept', 'Before')
    const worker = join(f.root, 'concurrent-publication.mjs')
    writeFileSync(worker, `
      import fs from 'node:fs';import {syncBuiltinESMExports} from 'node:module';
      import {createUserRaycastCache} from ${JSON.stringify(pathToFileURL(resolve('src/user-raycast-cache.ts')).href)};
      import {createUserRaycastStorage} from ${JSON.stringify(pathToFileURL(resolve('src/user-raycast-storage.ts')).href)};
      const cache=createUserRaycastCache(${JSON.stringify(f.locators)},createUserRaycastStorage(${JSON.stringify(f.rawPath)}).legacyCache)(),phase=${JSON.stringify(phase)},marker=${JSON.stringify(marker)};
      const write=fs.writeSync;let stopped=false;
      fs.writeSync=(...args)=>{const result=Reflect.apply(write,fs,args),bytes=args[1];
        if(!stopped&&Buffer.isBuffer(bytes)&&(phase==='Intent'&&bytes.length===32764&&JSON.parse(bytes.toString()).body.operation?.phase==='intent'||phase==='Payload'&&bytes.toString()==='"After"')){
          stopped=true;fs.writeFileSync(marker,JSON.stringify({pid:process.pid,phase}),{flag:'wx',mode:0o600});process.kill(process.pid,'SIGSTOP')
        }return result};syncBuiltinESMExports();
      process.send({ready:process.pid});process.once('message',()=>{try{cache.set('kept','After');process.send({unexpectedSuccess:true})}catch(error){process.send({unexpectedError:error.message})}});
    `)
    const child = spawn(process.execPath, [worker], { detached: true, env: { HOME: f.root, PATH: '/usr/bin:/bin', TMPDIR: tmpdir(), SQLITE_TMPDIR: tmpdir() }, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] })
    let stderr = ''
    child.stderr!.on('data', bytes => { stderr += bytes })
    const opendir = fs.opendirSync, stop = cache.subscribe((key, value) => events.push([key, value]))
    let reached = false
    try {
      const ready = await new Promise<unknown>((yes, no) => {
        const timer = setTimeout(() => no(Error(`Owned publication readiness timed out: ${stderr}`)), 5000)
        child.once('message', message => { clearTimeout(timer); yes(message) }); child.once('error', error => { clearTimeout(timer); no(error) })
        child.once('exit', () => { clearTimeout(timer); no(Error(`Owned publication worker exited early: ${stderr}`)) })
      })
      assert.deepEqual(ready, { ready: child.pid })
      fs.opendirSync = ((...args: any[]) => {
        if (!reached && args[0] === f.locators.root) {
          reached = true; child.send!('write')
          const deadline = performance.now() + 2000, pause = new Int32Array(new SharedArrayBuffer(4))
          while (!fs.existsSync(marker) && performance.now() < deadline) Atomics.wait(pause, 0, 0, 5)
          assert.equal(fs.existsSync(marker), true, 'One bounded actual writer must publish during the held SQLite read transaction')
          assert.deepEqual(JSON.parse(readFileSync(marker, 'utf8')), { pid: child.pid, phase })
        }
        return Reflect.apply(opendir, fs, args)
      }) as typeof fs.opendirSync
      syncBuiltinESMExports()
      assert.throws(() => cache.has('kept'), /Cache Busy: allocation publication changed/)
      fs.opendirSync = opendir; syncBuiltinESMExports()
      assert.equal(reached, true); process.kill(-child.pid!, 'SIGKILL'); await stopOwnedChild(child, 250, true)
      assert.equal(cache.get('kept'), 'Before'); assert.deepEqual(events, [])
      assert.throws(() => cache.set('kept', 'Next'), /cleanup completed; retry/)
      assert.equal(cache.get('kept'), 'Before'); assert.deepEqual(events, [])
      cache.set('kept', 'Next'); assert.equal(f.open()().get('kept'), 'Next'); assert.deepEqual(events, [['kept', 'Next']])
    } finally {
      fs.opendirSync = opendir; syncBuiltinESMExports(); stop(); await stopOwnedChild(child, 250, true)
      assert.throws(() => process.kill(-child.pid!, 0), /ESRCH/); t.diagnostic(`Stopped owned process group: ${child.pid}`)
    }
  })
}

for (const phase of ['Payload Sync', 'Cleanup Directory Sync', 'Finalization Sync'] as const) {
  test(`Cache ${phase} failure retains its receipt and reports only a known data commit`, t => {
    const f = nativeFixture(t), cache = f.open()(), events: unknown[] = []
    for (const value of ['A', 'B', 'C']) cache.set('kept', value)
    const databasePath = join(f.locators.root, 'index.v1.sqlite'), allocationPath = join(f.locators.root, 'allocation.v1.json')
    const directoryIno = lstatSync(cache.storageDirectory).ino, allocationIno = lstatSync(allocationPath).ino
    const oldInodes = new Set([databasePath, databasePath + '-journal', allocationPath, ...readdirSync(cache.storageDirectory).map(name => join(cache.storageDirectory, name))].map(path => lstatSync(path).ino))
    const before = readFileSync(databasePath), fsync = fs.fsyncSync, stop = cache.subscribe((key, value) => events.push([key, value]))
    let injected = false
    fs.fsyncSync = fd => {
      const stat = fs.fstatSync(fd)
      const copies = stat.ino === allocationIno ? JSON.parse(readFileSync(allocationPath, 'utf8')).toSorted((a: { sequence: number }, b: { sequence: number }) => b.sequence - a.sequence) : []
      if (!injected && (phase === 'Payload Sync' && stat.isFile() && stat.size > 0 && !oldInodes.has(stat.ino)
        || phase === 'Cleanup Directory Sync' && stat.ino === directoryIno
        || phase === 'Finalization Sync' && stat.ino === allocationIno && copies[0].body.operation === null)) {
        injected = true; throw Object.assign(Error(`Injected ${phase}`), { code: 'EIO' })
      }
      return fsync(fd)
    }
    syncBuiltinESMExports()
    try { assert.throws(() => cache.set('kept', 'After'), error => error instanceof Error && (phase === 'Finalization Sync' ? 'committed' in error && error.committed === true : !('committed' in error))) }
    finally { fs.fsyncSync = fsync; syncBuiltinESMExports(); stop() }
    assert.equal(injected, true)
    const committed = phase === 'Finalization Sync'
    assert.deepEqual(events, committed ? [['kept', 'After']] : [])
    if (!committed) assert.equal(readFileSync(databasePath).compare(before), 0)
    assert.equal(cache.get('kept'), committed ? 'After' : 'C')
    if (!committed) assert.throws(() => cache.set('kept', 'Next'), /cleanup completed; retry/, 'Durable filesystem facts need a separate metadata pruning commit before retry')
    assert.equal(cache.get('kept'), committed ? 'After' : 'C')
    cache.set('kept', 'Next'); assert.equal(f.open()().get('kept'), 'Next')
    assert.deepEqual(events, committed ? [['kept', 'After']] : [], 'Unsubscribed/dead writer callbacks are not replayed by reconciliation')
    assert.ok(lstatSync(databasePath).size <= 2 * 1024 * 1024); assert.ok(lstatSync(databasePath + '-journal').size <= 3 * 1024 * 1024)
  })
}
