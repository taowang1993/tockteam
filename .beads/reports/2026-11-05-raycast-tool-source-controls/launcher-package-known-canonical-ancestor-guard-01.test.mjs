import assert from 'node:assert/strict'
import test from 'node:test'
import {mkdtempSync,mkdirSync,symlinkSync,writeFileSync,lstatSync,realpathSync} from 'node:fs'
import {join} from 'node:path'
import {guardKnownCanonicalAncestors} from './launcher-package-known-canonical-ancestor-guard-01.mjs'

const work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const fields=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full=s=>Object.fromEntries(fields.map(k=>[k,String(s[k])]))
function fixture(t,{symlink=false,ceiling=false}={}){
 assert.equal(realpathSync(work),work);const ws=lstatSync(work,{bigint:true});assert.ok(ws.isDirectory()&&ws.uid===BigInt(process.getuid())&&(ws.mode&0o022n)===0n)
 const root=mkdtempSync(join(work,'launcher-known-canonical-ancestor-fixture-'));assert.equal(Number(lstatSync(root,{bigint:true}).mode)&0o7777,0o700)
 const a=join(root,'a'),b=join(a,'b'),c=join(b,'c');mkdirSync(a,0o700);mkdirSync(b,0o700);mkdirSync(c,0o700)
 let chain=[root,a,b,c]
 if(symlink){const alias=join(root,'alias');symlinkSync(a,alias,'dir');chain=[root,alias,join(alias,'b')]}
 if(ceiling)chain=[root]
 const expected=new Map(chain.map(p=>[p,full(lstatSync(p,{bigint:true}))])),deepest=chain.at(-1),calls=[]
 const parentChain=path=>{assert.equal(path,deepest);return chain}
 const validateSourceStat=(path,stat)=>{assert.ok(stat.isDirectory()&&!stat.isSymbolicLink());assert.equal(stat.uid,BigInt(process.getuid()));assert.equal(stat.mode&0o022n,0n);assert.equal(stat.mode&0o7000n,0n);assert.deepEqual(full(stat),expected.get(path));return stat}
 const nativeCall=(kind,args)=>{calls.push({kind,path:args[0]});if(kind==='lstatSync')return lstatSync(...args);assert.equal(kind,'realpathSync');return realpathSync(...args)}
 const deadline=()=>{}
 const guard=()=>guardKnownCanonicalAncestors(deepest,parentChain,validateSourceStat,nativeCall,deadline)
 t.after(()=>{const current=full(lstatSync(root,{bigint:true}));t.diagnostic(JSON.stringify({fixtureRoot:root,fixtureRootIdentityAfter:current,preserved:true,originalPackagePathsQueried:0}))})
 return {root,a,chain,deepest,calls,guard}
}

test('Each guard checks every identity and canonicalizes only the deepest path',t=>{
 const f=fixture(t);f.guard()
 assert.deepEqual(f.calls,[...f.chain.map(path=>({kind:'lstatSync',path})),{kind:'realpathSync',path:f.deepest}])
 assert.equal(f.calls.length,f.chain.length+1)
})

test('The repository ceiling itself is checked and canonicalized',t=>{
 const f=fixture(t,{ceiling:true});f.guard()
 assert.deepEqual(f.calls,[{kind:'lstatSync',path:f.root},{kind:'realpathSync',path:f.root}])
})

test('A changed ancestor is detected on the next uncached guard before use',t=>{
 const f=fixture(t);f.guard();f.calls.length=0
 writeFileSync(join(f.a,'new-owned-child'),'owned fixture\n',{flag:'wx',mode:0o600})
 let uses=0;assert.throws(()=>{f.guard();uses++},{code:'ERR_ASSERTION'});assert.equal(uses,0)
 assert.equal(f.calls.some(c=>c.kind==='lstatSync'&&c.path===f.a),true)
 assert.equal(f.calls.some(c=>c.kind==='realpathSync'&&c.path===f.deepest),false)
})

test('A symlink at a recorded ancestor is rejected before use',t=>{
 const f=fixture(t,{symlink:true});let uses=0
 assert.throws(()=>{f.guard();uses++},{code:'ERR_ASSERTION'});assert.equal(uses,0)
 assert.equal(f.calls.some(c=>c.kind==='realpathSync'&&c.path===f.deepest),false)
})
