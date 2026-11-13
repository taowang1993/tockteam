import assert from 'node:assert/strict'
import { chmodSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { cp } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import test from 'node:test'

const repo=resolve(import.meta.dirname,'..')
// @ts-expect-error First-party runtime proof helper.
const { fingerprintMacBundle } = await import('../scripts/raycast-private-bundle.mjs')

function privateBundle(t:import('node:test').TestContext) {
  const root=mkdtempSync(join(repo,'.cache/raycast-bundle-fingerprint.noindex-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const app=join(root,'TockTeam Desktop.app')
  const executable=join(app,'Contents/MacOS/TockTeam Desktop')
  const resources=join(app,'Contents/Resources')
  const asar=join(resources,'app.asar')
  const alternate=join(resources,'alternate.bin')
  mkdirSync(resolve(executable,'..'),{recursive:true})
  mkdirSync(resources,{recursive:true})
  writeFileSync(executable,'inert executable payload')
  writeFileSync(asar,'inert ASAR payload')
  writeFileSync(alternate,'alternate inert payload')
  chmodSync(executable,0o755)
  symlinkSync('../MacOS/TockTeam Desktop',join(resources,'executable-link'))
  return {root,app,executable,asar,alternate,resources}
}

test('private bundle fingerprint gives a stable sorted inventory for an independent copy',async t=>{
  const f=privateBundle(t),fingerprint=fingerprintMacBundle
  const original=fingerprint(f.app)
  const clone=join(f.root,'Clone.app')
  await cp(f.app,clone,{recursive:true,dereference:false,verbatimSymlinks:true})
  assert.deepEqual(fingerprint(clone),original)
  assert.match(original.sha256,/^[a-f0-9]{64}$/u)
  assert.equal(original.files,3)
  assert.equal(original.directories,4)
  assert.equal(original.symlinks,1)
  assert.equal(original.bytes,Buffer.byteLength('inert executable payload')+Buffer.byteLength('inert ASAR payload')+Buffer.byteLength('alternate inert payload'))
})

test('private bundle digest covers executable bytes, modes, and symlink targets independently of ASAR',async t=>{
  const f=privateBundle(t),fingerprint=fingerprintMacBundle
  const baseline=fingerprint(f.app)
  writeFileSync(f.executable,'different executable payload')
  assert.equal(readFileSync(f.asar,'utf8'),'inert ASAR payload')
  const changedExecutable=fingerprint(f.app)
  assert.notEqual(changedExecutable.sha256,baseline.sha256)

  writeFileSync(f.executable,'inert executable payload')
  chmodSync(f.executable,0o700)
  const changedMode=fingerprint(f.app)
  assert.notEqual(changedMode.sha256,baseline.sha256)

  chmodSync(f.executable,0o755)
  rmSync(join(f.resources,'executable-link'))
  symlinkSync('app.asar',join(f.resources,'executable-link'))
  const changedLink=fingerprint(f.app)
  assert.notEqual(changedLink.sha256,baseline.sha256)
  assert.equal(changedLink.files,baseline.files)
  assert.equal(changedLink.symlinks,baseline.symlinks)
})

test('private bundle fingerprint rejects noncanonical roots, escaping links, and special files',async t=>{
  const f=privateBundle(t),fingerprint=fingerprintMacBundle
  assert.throws(()=>fingerprint(f.app.slice(repo.length+1)),/absolute|canonical|private|bundle/iu)
  const linkedRoot=join(f.root,'Linked.app')
  symlinkSync(f.app,linkedRoot,'dir')
  assert.throws(()=>fingerprint(linkedRoot),/owned|link|canonical|private|bundle/iu)

  const outside=join(f.root,'outside.txt')
  writeFileSync(outside,'must not be traversed')
  const escaping=join(f.resources,'outside-link')
  symlinkSync(outside,escaping)
  assert.throws(()=>fingerprint(f.app),/outside|escape|link|bundle/iu)
  rmSync(escaping)

  const fifo=join(f.resources,'special.pipe')
  const made=spawnSync('mkfifo',[fifo],{encoding:'utf8'})
  assert.equal(made.status,0,`The private fixture FIFO was created: ${made.stderr}`)
  assert.equal(lstatSync(fifo).isFIFO(),true)
  assert.throws(()=>fingerprint(f.app),/special|regular|file|bundle/iu)
})

test('private bundle fingerprint rejects a file changed while sealing and closes its descriptor',t=>{
  const f=privateBundle(t)
  const probe=spawnSync(process.execPath,['--input-type=module','-e',`
    import assert from 'node:assert/strict'
    import fs from 'node:fs'
    import { syncBuiltinESMExports } from 'node:module'
    const { fingerprintMacBundle } = await import(${JSON.stringify(new URL('../scripts/raycast-private-bundle.mjs',import.meta.url).href)})
    const target=${JSON.stringify(f.asar)},app=${JSON.stringify(f.app)},handles=new Set()
    const open=fs.openSync,read=fs.readSync,readFile=fs.readFileSync,close=fs.closeSync
    let changed=false
    const change=()=>{if(!changed){changed=true;fs.writeFileSync(target,'changed while the bundle was being sealed')}}
    fs.openSync=(path,...args)=>{const fd=open(path,...args);if(path===target)handles.add(fd);return fd}
    fs.readSync=(fd,...args)=>{const n=read(fd,...args);if(handles.has(fd)&&n>0)change();return n}
    fs.readFileSync=(path,...args)=>{const bytes=readFile(path,...args);if(path===target)change();return bytes}
    fs.closeSync=fd=>{try{return close(fd)}finally{handles.delete(fd)}}
    syncBuiltinESMExports()
    assert.throws(()=>fingerprintMacBundle(app),/changed|identity|grew/iu)
    assert.equal(changed,true,'The file changed at the actual read boundary')
    assert.equal(handles.size,0,'Failed sealing must close its file descriptor')
  `],{cwd:repo,env:process.env,encoding:'utf8',timeout:15000,maxBuffer:65536})
  assert.equal(probe.status,0,probe.stderr||probe.error?.message)
})

test('private bundle fingerprint rejects a directory changed while sealing',t=>{
  const f=privateBundle(t)
  const probe=spawnSync(process.execPath,['--input-type=module','-e',`
    import assert from 'node:assert/strict'
    import fs from 'node:fs'
    import { syncBuiltinESMExports } from 'node:module'
    const { fingerprintMacBundle } = await import(${JSON.stringify(new URL('../scripts/raycast-private-bundle.mjs',import.meta.url).href)})
    const target=${JSON.stringify(f.asar)},app=${JSON.stringify(f.app)},added=${JSON.stringify(join(f.resources,'added-during-seal.bin'))},handles=new Set()
    const open=fs.openSync,read=fs.readSync
    let changed=false
    fs.openSync=(path,...args)=>{const fd=open(path,...args);if(path===target)handles.add(fd);return fd}
    fs.readSync=(fd,...args)=>{const n=read(fd,...args);if(handles.has(fd)&&n>0&&!changed){changed=true;fs.writeFileSync(added,'added while sealing',{flag:'wx'})}return n}
    syncBuiltinESMExports()
    assert.throws(()=>fingerprintMacBundle(app),/changed|identity|namespace/iu)
    assert.equal(changed,true,'The directory changed at an actual file-read boundary')
  `],{cwd:repo,env:process.env,encoding:'utf8',timeout:15000,maxBuffer:65536})
  assert.equal(probe.status,0,probe.stderr||probe.error?.message)
})

test('private bundle fingerprint preserves its legacy format while bounding large-file reads',t=>{
  const f=privateBundle(t),chunk=Buffer.alloc(65536,0xa5),body=Buffer.concat([chunk,chunk,chunk,Buffer.from('tail')])
  writeFileSync(f.asar,body)
  const sha=(bytes:Buffer|string)=>createHash('sha256').update(bytes).digest('hex')
  const mode=(path:string)=>lstatSync(path).mode&0o777
  const entries=[
    ['', 'directory', mode(f.app)],
    ['Contents', 'directory', mode(join(f.app,'Contents'))],
    [join('Contents','MacOS'), 'directory', mode(resolve(f.executable,'..'))],
    [join('Contents','MacOS','TockTeam Desktop'), 'file', mode(f.executable), Buffer.byteLength('inert executable payload'), sha('inert executable payload')],
    [join('Contents','Resources'), 'directory', mode(f.resources)],
    [join('Contents','Resources','alternate.bin'), 'file', mode(f.alternate), Buffer.byteLength('alternate inert payload'), sha('alternate inert payload')],
    [join('Contents','Resources','app.asar'), 'file', mode(f.asar), body.length, sha(body)],
    [join('Contents','Resources','executable-link'), 'symlink', mode(join(f.resources,'executable-link')), '../MacOS/TockTeam Desktop'],
  ]
  const expected=sha(entries.map(entry=>JSON.stringify(entry)+'\n').join(''))
  const probe=spawnSync(process.execPath,['--input-type=module','-e',`
    import assert from 'node:assert/strict'
    import fs from 'node:fs'
    import { syncBuiltinESMExports } from 'node:module'
    const { fingerprintMacBundle, fingerprintMacBundleFile } = await import(${JSON.stringify(new URL('../scripts/raycast-private-bundle.mjs',import.meta.url).href)})
    const target=${JSON.stringify(f.asar)},app=${JSON.stringify(f.app)},handles=new Set()
    const open=fs.openSync,read=fs.readSync,readFile=fs.readFileSync,close=fs.closeSync
    let reads=0,largestRead=0
    fs.openSync=(path,...args)=>{const fd=open(path,...args);if(path===target)handles.add(fd);return fd}
    fs.readSync=(fd,buffer,offset,length,...args)=>{if(handles.has(fd)){reads++;largestRead=Math.max(largestRead,length);assert.ok(length<=65536)}return read(fd,buffer,offset,length,...args)}
    fs.readFileSync=(path,...args)=>{assert.notEqual(path,target,'Large bundle files must not use the whole-file reader');return readFile(path,...args)}
    fs.closeSync=fd=>{try{return close(fd)}finally{handles.delete(fd)}}
    syncBuiltinESMExports()
    assert.equal(fingerprintMacBundle(app).sha256,${JSON.stringify(expected)})
    assert.deepEqual(fingerprintMacBundleFile(target),{bytes:${body.length},sha256:${JSON.stringify(sha(body))}})
    assert.ok(reads>1&&largestRead<=65536)
    assert.equal(handles.size,0)
  `],{cwd:repo,env:process.env,encoding:'utf8',timeout:15000,maxBuffer:65536})
  assert.equal(probe.status,0,probe.stderr||probe.error?.message)
})

test('private bundle cache reuses unchanged bytes while retaining tree custody checks',t=>{
  const f=privateBundle(t)
  const probe=spawnSync(process.execPath,['--input-type=module','-e',`
    import assert from 'node:assert/strict'
    import fs from 'node:fs'
    import { syncBuiltinESMExports } from 'node:module'
    const { fingerprintMacBundle } = await import(${JSON.stringify(new URL('../scripts/raycast-private-bundle.mjs',import.meta.url).href)})
    const app=${JSON.stringify(f.app)},files=${JSON.stringify([f.executable,f.asar,f.alternate])},handles=new Set()
    const open=fs.openSync,read=fs.readSync,close=fs.closeSync,realpath=fs.realpathSync
    let reads=0,realpaths=[]
    fs.openSync=(path,...args)=>{const fd=open(path,...args);if(files.includes(path))handles.add(fd);return fd}
    fs.readSync=(fd,...args)=>{if(handles.has(fd))reads++;return read(fd,...args)}
    fs.closeSync=fd=>{try{return close(fd)}finally{handles.delete(fd)}}
    fs.realpathSync=(path,...args)=>{realpaths.push(path);return realpath(path,...args)}
    syncBuiltinESMExports()
    const first=fingerprintMacBundle(app)
    reads=0;realpaths=[]
    assert.deepEqual(fingerprintMacBundle(app),first)
    assert.equal(reads,0,'An unchanged tree must reuse its verified file hashes')
    for(const path of files)assert.equal(realpaths.includes(path),false,'The verified directory walk covers ordinary-file ancestors')
    assert.equal(handles.size,0)
    fs.writeFileSync(files[1],'changed after the cache was populated')
    assert.notEqual(fingerprintMacBundle(app).sha256,first.sha256)
    assert.ok(reads>0,'Changed identity must trigger fresh file reads')
  `],{cwd:repo,env:process.env,encoding:'utf8',timeout:15000,maxBuffer:65536})
  assert.equal(probe.status,0,probe.stderr||probe.error?.message)
})

test('private bundle snapshots retain full modes and metadata from the sealed walk',t=>{
  const f=privateBundle(t)
  const probe=spawnSync(process.execPath,['--input-type=module','-e',`
    import assert from 'node:assert/strict'
    import fs from 'node:fs'
    import { join } from 'node:path'
    const helper=await import(${JSON.stringify(new URL('../scripts/raycast-private-bundle.mjs',import.meta.url).href)})
    assert.equal(typeof helper.snapshotMacBundle,'function')
    const app=${JSON.stringify(f.app)},target=${JSON.stringify(f.asar)}
    fs.chmodSync(target,0o4600)
    const snapshot=helper.snapshotMacBundle(app)
    assert.deepEqual(snapshot.bundle,helper.fingerprintMacBundle(app))
    assert.equal(snapshot.entries.size,8)
    for(const[relative,row]of snapshot.entries){
      const path=relative?join(app,relative):app,stat=fs.lstatSync(path)
      assert.equal(row.rawMode,stat.mode)
      assert.equal(row.mode,stat.mode&0o777)
      assert.equal(row.uid,String(stat.uid));assert.equal(row.dev,String(stat.dev));assert.equal(row.ino,String(stat.ino));assert.equal(row.nlink,String(stat.nlink))
      assert.equal(row.kind,stat.isDirectory()?'directory':stat.isSymbolicLink()?'symlink':'file')
      if(row.kind==='symlink')assert.equal(row.linkText,fs.readlinkSync(path))
      if(row.kind==='file'){assert.equal(row.bytes,stat.size);assert.match(row.sha256,/^[a-f0-9]{64}$/u)}
    }
    assert.ok(snapshot.entries.get('Contents/Resources/app.asar').rawMode&0o4000)
  `],{cwd:repo,env:process.env,encoding:'utf8',timeout:15000,maxBuffer:65536})
  assert.equal(probe.status,0,probe.stderr||probe.error?.message)
})

test('a cached bundle still rejects an ancestor replaced during its metadata walk',t=>{
  const f=privateBundle(t)
  const probe=spawnSync(process.execPath,['--input-type=module','-e',`
    import assert from 'node:assert/strict'
    import fs from 'node:fs'
    import { syncBuiltinESMExports } from 'node:module'
    const { fingerprintMacBundle } = await import(${JSON.stringify(new URL('../scripts/raycast-private-bundle.mjs',import.meta.url).href)})
    const app=${JSON.stringify(f.app)},target=${JSON.stringify(f.asar)},parent=${JSON.stringify(f.resources)}
    fingerprintMacBundle(app)
    const lstat=fs.lstatSync;let replaced=false
    fs.lstatSync=(path,...args)=>{
      const stat=lstat(path,...args)
      if(path===target&&!replaced){replaced=true;fs.renameSync(parent,parent+'.saved');fs.symlinkSync('Resources.saved',parent)}
      return stat
    }
    syncBuiltinESMExports()
    assert.throws(()=>fingerprintMacBundle(app),/changed|directory|traverse|link|identity/iu)
    assert.equal(replaced,true)
  `],{cwd:repo,env:process.env,encoding:'utf8',timeout:15000,maxBuffer:65536})
  assert.equal(probe.status,0,probe.stderr||probe.error?.message)
})
