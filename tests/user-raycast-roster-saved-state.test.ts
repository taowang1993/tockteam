import assert from 'node:assert/strict'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { test, type TestContext } from 'node:test'

const helperUrl=new URL('../scripts/user-raycast-roster-saved-state.mjs',import.meta.url).href
const rosterFixtureHelper=await import(helperUrl) as unknown as {
  captureRosterFixture?: (root:string)=>unknown
  removeRosterFixture?: (root:string,snapshot:unknown)=>{removed:boolean,verifiedIdentity:boolean,files?:number,bytes?:number,directories?:number,symlinks?:number}
}

function fixture(t:TestContext) {
  const root=join(tmpdir(),`tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  mkdirSync(root,{mode:0o700});chmodSync(root,0o700)
  const ownedPaths=[root]
  t.after(()=>{for(const path of ownedPaths)rmSync(path,{recursive:true,force:true})})
  return {root,own:(path:string)=>ownedPaths.push(path)}
}

function api() {
  assert.equal(typeof rosterFixtureHelper.captureRosterFixture,'function','The public captureRosterFixture(root) API is exported')
  assert.equal(typeof rosterFixtureHelper.removeRosterFixture,'function','The public removeRosterFixture(root,snapshot) API is exported')
  return {capture:rosterFixtureHelper.captureRosterFixture!,remove:rosterFixtureHelper.removeRosterFixture!}
}

test('public saved-roster fixture API removes an unchanged owned fixture with verified counts',t=>{
  const {capture,remove}=api(),f=fixture(t),payload=join(f.root,'fixture.json')
  writeFileSync(payload,'Owned fixture payload')
  const snapshot=capture(f.root),result=remove(f.root,snapshot)
  assert.equal(result.removed,true)
  assert.equal(result.verifiedIdentity,true)
  assert.ok(typeof result.files==='number'&&result.files>=1)
  assert.ok(typeof result.bytes==='number'&&result.bytes>=Buffer.byteLength('Owned fixture payload'))
  assert.equal(existsSync(f.root),false)
})

test('saved-roster removal refuses an added regular file and preserves both payloads',t=>{
  const {capture,remove}=api(),f=fixture(t),original=join(f.root,'fixture.json'),foreign=join(f.root,'added.txt')
  writeFileSync(original,'Original owned payload')
  const snapshot=capture(f.root)
  writeFileSync(foreign,'Preserve unexpected payload')
  assert.throws(()=>remove(f.root,snapshot))
  assert.equal(readFileSync(original,'utf8'),'Original owned payload')
  assert.equal(readFileSync(foreign,'utf8'),'Preserve unexpected payload')
  assert.equal(existsSync(f.root),true)
})

test('saved-roster removal refuses a same-content replacement inode and preserves it',t=>{
  const {capture,remove}=api(),f=fixture(t),file=join(f.root,'fixture.json'),pending=join(f.root,'replacement.tmp')
  writeFileSync(file,'Same payload')
  const snapshot=capture(f.root),before=lstatSync(file)
  writeFileSync(pending,'Same payload')
  renameSync(pending,file)
  const after=lstatSync(file)
  assert.notEqual(after.ino,before.ino,'The replacement has a distinct file identity')
  assert.throws(()=>remove(f.root,snapshot))
  assert.equal(readFileSync(file,'utf8'),'Same payload')
  assert.equal(existsSync(f.root),true)
})

test('saved-roster removal refuses linked fixture entries without touching their target',t=>{
  const {capture,remove}=api(),f=fixture(t),file=join(f.root,'fixture.json'),outside=join(tmpdir(),`tockteam-roster-outside-${randomUUID()}.txt`)
  f.own(outside)
  writeFileSync(file,'Original payload');writeFileSync(outside,'Preserve outside payload')
  const snapshot=capture(f.root)
  symlinkSync(outside,join(f.root,'unexpected-link'))
  assert.throws(()=>remove(f.root,snapshot))
  assert.equal(readFileSync(file,'utf8'),'Original payload')
  assert.equal(readFileSync(outside,'utf8'),'Preserve outside payload')
  assert.equal(existsSync(join(f.root,'unexpected-link')),true)
})

test('saved-roster removal preserves the moved original and replacement root on identity change',t=>{
  const {capture,remove}=api(),f=fixture(t),owned=join(f.root,'fixture.json'),moved=join(tmpdir(),`tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  f.own(moved)
  writeFileSync(owned,'Original directory payload')
  const snapshot=capture(f.root)
  renameSync(f.root,moved)
  mkdirSync(f.root,{mode:0o700});chmodSync(f.root,0o700)
  writeFileSync(join(f.root,'replacement.json'),'Replacement directory payload')
  assert.throws(()=>remove(f.root,snapshot))
  assert.equal(readFileSync(join(moved,'fixture.json'),'utf8'),'Original directory payload')
  assert.equal(readFileSync(join(f.root,'replacement.json'),'utf8'),'Replacement directory payload')
})

test('saved-roster source directory rejects additions before restaging',t=>{
  const {capture,remove}=api(),f=fixture(t),source=join(f.root,'source-000')
  mkdirSync(source);writeFileSync(join(source,'run.js'),'Inert approved source bytes')
  const snapshot=capture(source)
  writeFileSync(join(source,'added.js'),'Do not restage changed source')
  assert.throws(()=>remove(source,snapshot))
  assert.equal(readFileSync(join(source,'run.js'),'utf8'),'Inert approved source bytes')
  assert.equal(readFileSync(join(source,'added.js'),'utf8'),'Do not restage changed source')
  assert.equal(existsSync(f.root),true)
})

test('saved-roster restaging removes only its unchanged source directory',t=>{
  const {capture,remove}=api(),f=fixture(t),source=join(f.root,'source-000'),sibling=join(f.root,'profile.json')
  mkdirSync(source);writeFileSync(join(source,'run.js'),'Inert source bytes');writeFileSync(sibling,'Preserve sibling bytes')
  const snapshot=capture(source)
  assert.equal(remove(source,snapshot).removed,true)
  assert.equal(existsSync(source),false)
  assert.equal(readFileSync(sibling,'utf8'),'Preserve sibling bytes')
  assert.equal(existsSync(f.root),true)
})

test('saved-roster capture refuses an arbitrary nonfixture root without changing it',t=>{
  const {capture}=api(),root=mkdtempSync(join(tmpdir(),`foreign-roster-${randomUUID()}-`)),file=join(root,'preserve.txt')
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  writeFileSync(file,'Preserve arbitrary root data')
  assert.throws(()=>capture(root))
  assert.equal(readFileSync(file,'utf8'),'Preserve arbitrary root data')
})

test('saved-roster removal rechecks inventory at the first destructive filesystem boundary',()=>{
  const program=`
    import assert from 'node:assert/strict'
    import fs from 'node:fs'
    import { syncBuiltinESMExports } from 'node:module'
    import { tmpdir } from 'node:os'
    import { join, resolve, sep } from 'node:path'
    import { randomUUID } from 'node:crypto'
    const helper=await import(${JSON.stringify(helperUrl)})
    assert.equal(typeof helper.captureRosterFixture,'function','captureRosterFixture is public')
    assert.equal(typeof helper.removeRosterFixture,'function','removeRosterFixture is public')
    const root=join(tmpdir(),'tockteam-user-raycast-roster-'+randomUUID()+'.noindex')
    const real={rmSync:fs.rmSync,unlinkSync:fs.unlinkSync,rmdirSync:fs.rmdirSync,writeFileSync:fs.writeFileSync,readFileSync:fs.readFileSync}
    let armed=false,injected=false
    const inside=target=>{const path=resolve(String(target));return path===root||path.startsWith(root+sep)}
    for(const name of ['rmSync','unlinkSync','rmdirSync']){
      fs[name]=(...args)=>{
        if(armed&&!injected&&inside(args[0])){
          injected=true
          real.writeFileSync(join(root,'late.txt'),'Preserve late boundary payload',{flag:'wx',mode:0o600})
        }
        return real[name](...args)
      }
    }
    syncBuiltinESMExports()
    try{
      fs.mkdirSync(root,{mode:0o700});fs.chmodSync(root,0o700)
      fs.writeFileSync(join(root,'fixture.json'),'Original captured payload',{flag:'wx',mode:0o600})
      const snapshot=helper.captureRosterFixture(root)
      armed=true
      assert.throws(()=>helper.removeRosterFixture(root,snapshot),'Late entry must invalidate the captured inventory')
      assert.equal(injected,true,'The file is injected synchronously at the first destructive operation')
      assert.equal(real.readFileSync(join(root,'late.txt'),'utf8'),'Preserve late boundary payload')
      console.log(JSON.stringify({injected,lateFilePreserved:true,rootPreserved:fs.existsSync(root)}))
    }finally{
      armed=false
      fs.rmSync=real.rmSync;fs.unlinkSync=real.unlinkSync;fs.rmdirSync=real.rmdirSync
      syncBuiltinESMExports()
      real.rmSync(root,{recursive:true,force:true})
    }
  `
  const result=spawnSync(process.execPath,['--input-type=module','-e',program],{encoding:'utf8',timeout:10_000})
  assert.equal(result.status,0,result.stderr||result.stdout)
  const report=JSON.parse(result.stdout.trim().split('\n').at(-1)!)
  assert.equal(report.injected,true)
  assert.equal(report.lateFilePreserved,true)
  assert.equal(report.rootPreserved,true)
})

test('saved-roster removal rejects a root recreated immediately after final rmdir',()=>{
  const program=`
    import assert from 'node:assert/strict'
    import fs from 'node:fs'
    import { syncBuiltinESMExports } from 'node:module'
    import { tmpdir } from 'node:os'
    import { join, resolve } from 'node:path'
    import { randomUUID } from 'node:crypto'
    const helper=await import(${JSON.stringify(helperUrl)})
    assert.equal(typeof helper.captureRosterFixture,'function','captureRosterFixture is public')
    assert.equal(typeof helper.removeRosterFixture,'function','removeRosterFixture is public')
    const root=join(tmpdir(),'tockteam-user-raycast-roster-'+randomUUID()+'.noindex')
    const real={rmdirSync:fs.rmdirSync,rmSync:fs.rmSync,writeFileSync:fs.writeFileSync,readFileSync:fs.readFileSync}
    let armed=false,recreated=false
    fs.rmdirSync=(target,...args)=>{
      const result=real.rmdirSync(target,...args)
      if(armed&&!recreated&&resolve(String(target))===root){
        recreated=true
        fs.mkdirSync(root,{mode:0o700});fs.chmodSync(root,0o700)
        real.writeFileSync(join(root,'replacement.txt'),'Preserve recreated root payload',{flag:'wx',mode:0o600})
      }
      return result
    }
    syncBuiltinESMExports()
    try{
      fs.mkdirSync(root,{mode:0o700});fs.chmodSync(root,0o700)
      fs.writeFileSync(join(root,'fixture.json'),'Captured fixture payload',{flag:'wx',mode:0o600})
      const snapshot=helper.captureRosterFixture(root)
      armed=true
      assert.throws(()=>helper.removeRosterFixture(root,snapshot),'A recreated root must not be reported as a successful removal')
      assert.equal(recreated,true,'The root was recreated synchronously after its rmdir')
      assert.equal(real.readFileSync(join(root,'replacement.txt'),'utf8'),'Preserve recreated root payload')
      console.log(JSON.stringify({recreated,payloadPreserved:true,rootExists:fs.existsSync(root)}))
    }finally{
      armed=false
      fs.rmdirSync=real.rmdirSync
      syncBuiltinESMExports()
      real.rmSync(root,{recursive:true,force:true})
    }
  `
  const result=spawnSync(process.execPath,['--input-type=module','-e',program],{encoding:'utf8',timeout:10_000})
  assert.equal(result.status,0,result.stderr||result.stdout)
  const report=JSON.parse(result.stdout.trim().split('\n').at(-1)!)
  assert.equal(report.recreated,true)
  assert.equal(report.payloadPreserved,true)
  assert.equal(report.rootExists,true)
})
