import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import vm from 'node:vm'
const path=process.env.TOCKTEAM_GUARD_SOURCE_PATH,expectedSha=process.env.TOCKTEAM_GUARD_SOURCE_SHA
assert.ok(path.startsWith('/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-private-app-extra-copy-'))
const code=readFileSync(path,'utf8');assert.ok(Buffer.byteLength(code)<=65536);assert.equal(createHash('sha256').update(code).digest('hex'),expectedSha)
const functionCode=code.split('\n').find(line=>line.startsWith('function destGuard('));assert.ok(functionCode)
const keys=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'],full=s=>Object.fromEntries(keys.map(k=>[k,String(s[k])])),fixed=id=>Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,id[k]]))
function fixture(){
 const root='/owned',app='/owned/app',id=(ino,mode='16877')=>({dev:'1',ino:String(ino),uid:'501',mode,size:'128',mtimeNs:'100',ctimeNs:'100'})
 const rootId=id(1,'16832'),appId=id(2,'16832'),bin=id(3),assets=id(4),icons=id(5)
 const actual=new Map([[root,{...rootId}],[app,{...appId}],[app+'/bin',{...bin}],[app+'/assets',{...assets}],[app+'/assets/icons',{...icons}]])
 const context={assert,deadline:()=>{},realpathSync:p=>p,lstatSync:p=>{const data=actual.get(p);assert.ok(data,'Unexpected fixture query '+p);return{...Object.fromEntries(keys.map(k=>[k,BigInt(data[k])])),isDirectory:()=>true,isSymbolicLink:()=>false}},root,app,scope:{destination:{rootIdentity:rootId}},destIds:new Map([['bin',bin],['assets',assets],['assets/icons',icons]]),appId,full,fixed,join:(...parts)=>parts.join('/'),process:{getuid:()=>501}}
 const guard=vm.runInNewContext('('+functionCode+')',context)
 return{guard,actual,root,app}
}
test('accepts known child creation in the nested immediate parent',()=>{const f=fixture();f.actual.get(f.app+'/bin').mtimeNs='200';f.actual.get(f.app+'/bin').ctimeNs='200';f.guard('bin',true)})
test('keeps app identity strict for nested file creation',()=>{const f=fixture();f.actual.get(f.app).mtimeNs='200';assert.throws(()=>f.guard('bin',true))})
test('accepts known child creation in the immediate app parent',()=>{const f=fixture();f.actual.get(f.app).mtimeNs='200';f.guard('',true)})
test('rejects immediate parent inode replacement',()=>{const f=fixture();f.actual.get(f.app+'/bin').ino='999';assert.throws(()=>f.guard('bin',true))})
test('rejects higher nested ancestor metadata drift',()=>{const f=fixture();f.actual.get(f.app+'/assets').mtimeNs='200';assert.throws(()=>f.guard('assets/icons',true))})
test('rejects owner root metadata drift',()=>{const f=fixture();f.actual.get(f.root).mtimeNs='200';assert.throws(()=>f.guard('',true))})
test('keeps an ordinary nested parent fully pinned',()=>{const f=fixture();f.actual.get(f.app+'/bin').mtimeNs='200';assert.throws(()=>f.guard('bin',false))})
