import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as fs from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { refreshPinnedFiles } from './launcher-staged-file-refresh-01.mjs'

const work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const full=s=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(k=>[k,String(s[k])]))
const fixed=x=>Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,x[k]]))
const sha=b=>createHash('sha256').update(b).digest('hex')
const pin=p=>{const b=fs.readFileSync(p);return{bytes:b.length,sha256:sha(b),identity:full(fs.lstatSync(p,{bigint:true}))}}
const id=p=>full(fs.lstatSync(p,{bigint:true})), clone=x=>JSON.parse(JSON.stringify(x))
function reject(options,io,receipt=true){let e;try{refreshPinnedFiles(options,io)}catch(x){e=x}assert.ok(e,'expected refusal');if(receipt){assert.ok(e.receipt);assert.equal(e.receipt.status,'failed')}return e}

function fixture(t,values={}){
 const base=fs.mkdtempSync(join(work,'launcher-stage-refresh-fixture-')), ownerPath=join(base,'owner'), markerPath=join(ownerPath,'owner.json')
 fs.mkdirSync(ownerPath,{mode:0o700});fs.writeFileSync(markerPath,'{"fixture":true}\n',{flag:'wx',mode:0o600})
 if(values.collision)fs.writeFileSync(join(ownerPath,'backup-00.bin'),'preserve collision',{flag:'wx',mode:0o600})
 const old=values.old||['old desktop','old map','old skins','old runtime'].map(x=>Buffer.from(x))
 const next=values.next||['new desktop data','new map data','new skins data','new runtime data'].map(x=>Buffer.from(x))
 const targets=['stage/desktop/client.js','stage/desktop/client.js.map','stage/skins/client.js','stage/trusted/runtime.js'], dirs=new Set(['.','owner'])
 const files=targets.map((target,i)=>{const source='dist/file-'+i+'.js';for(const p of [source,target]){fs.mkdirSync(dirname(join(base,p)),{recursive:true,mode:0o755});for(let d=dirname(p);d!=='.';d=dirname(d))dirs.add(d)}fs.writeFileSync(join(base,source),next[i],{flag:'wx',mode:0o644});fs.writeFileSync(join(base,target),old[i],{flag:'wx',mode:0o644});return{source,target,sourcePin:pin(join(base,source)),targetPin:pin(join(base,target))}})
 const unrelated=join(base,'unrelated.txt');fs.writeFileSync(unrelated,'do not change',{flag:'wx',mode:0o600})
 const owner={path:ownerPath,identity:fixed(id(ownerPath)),marker:{path:markerPath,...pin(markerPath)}}
 const options={base,owner,files,directories:[...dirs].map(path=>({path,identity:id(join(base,path))}))}
 const baseFixed=fixed(id(base)), ownerFixed=fixed(id(ownerPath))
 t.after(()=>{assert.equal(fs.realpathSync(base),base);assert.deepEqual(fixed(id(base)),baseFixed);assert.equal(fs.realpathSync(ownerPath),ownerPath);assert.deepEqual(fixed(id(ownerPath)),ownerFixed);assert.equal(sha(fs.readFileSync(markerPath)),owner.marker.sha256);fs.rmSync(base,{recursive:true})})
 return{base,owner,options,old,next,targets,unrelated,dirs:[...dirs]}
}
function prepared(f,r){assert.equal(r.prepared.length,4);assert.equal(r.createdPaths.length,8);for(let i=0;i<4;i++)for(const[x,b]of[[r.prepared[i].backup,f.old[i]],[r.prepared[i].next,f.next[i]]]){assert.ok(fs.existsSync(x.path));const got=fs.readFileSync(x.path);assert.deepEqual(got,b);assert.equal(got.length,x.bytes);assert.equal(sha(got),x.sha256)}}

test('all four backups and next files verify before first rename; sources and unrelated full7 stay fixed',t=>{
 const f=fixture(t), stable=[...f.options.files.map(x=>join(f.base,x.source)),f.unrelated], before=stable.map(id), dirs=new Map(f.dirs.map(d=>[d,id(join(f.base,d))])), parents=new Set(['stage/desktop','stage/skins','stage/trusted']);let checked=false
 const result=refreshPinnedFiles({...f.options,onProgress(e){if(e.phase==='prepared')prepared(f,e.receipt);if(e.phase==='beforeRename'&&!checked){prepared(f,e.receipt);checked=true}}})
 assert.equal(checked,true);assert.equal(result.status,'complete');assert.equal(result.replacements.length,4);assert.deepEqual(stable.map(id),before)
 for(let i=0;i<4;i++){assert.deepEqual(fs.readFileSync(join(f.base,f.targets[i])),f.next[i]);assert.deepEqual(fs.readFileSync(result.replacements[i].backup.path),f.old[i])}
 for(const d of f.dirs){const a=id(join(f.base,d)),b=dirs.get(d);if(parents.has(d))for(const k of ['dev','ino','uid','mode','size'])assert.equal(a[k],b[k]);else if(d!=='owner')assert.deepEqual(a,b)}
})

test('initial source drift preserves all targets',t=>{const f=fixture(t);fs.writeFileSync(join(f.base,f.options.files[0].source),'changed');const e=reject(f.options);assert.equal(e.receipt.replacements.length,0);for(let i=0;i<4;i++)assert.deepEqual(fs.readFileSync(join(f.base,f.targets[i])),f.old[i])})
test('initial target drift is refused without overwriting the changed target',t=>{const f=fixture(t),b=Buffer.from('changed');fs.writeFileSync(join(f.base,f.targets[0]),b);const e=reject(f.options);assert.equal(e.receipt.replacements.length,0);assert.deepEqual(fs.readFileSync(join(f.base,f.targets[0])),b)})
test('initial owner identity drift stops before creating files',t=>{const f=fixture(t);fs.chmodSync(f.owner.path,0o750);try{const e=reject(f.options);assert.equal(e.receipt.createdPaths.length,0)}finally{fs.chmodSync(f.owner.path,0o700)}})
test('initial marker drift stops before creating files',t=>{const f=fixture(t);fs.writeFileSync(f.owner.marker.path,'changed');const e=reject(f.options);assert.equal(e.receipt.createdPaths.length,0);fs.writeFileSync(f.owner.marker.path,String.fromCharCode(123,34,102,105,120,116,117,114,101,34,58,116,114,117,101,125,10))})
test('initial base identity drift is refused',t=>{const f=fixture(t);fs.chmodSync(f.base,0o750);try{const e=reject(f.options);assert.equal(e.receipt.replacements.length,0)}finally{fs.chmodSync(f.base,0o700)}})

for(const phase of ['prepared','beforeRename'])for(const kind of ['source','target','temp','backup'])test(phase+' callback '+kind+' drift is detected without replacement',t=>{
 const f=fixture(t);let changed=false
 const e=reject({...f.options,onProgress(event){if(changed||event.phase!==phase)return;changed=true;const row=event.receipt.prepared[0],p=kind==='source'?join(f.base,row.source):kind==='target'?join(f.base,row.target):kind==='temp'?row.next.path:row.backup.path;fs.writeFileSync(p,'callback drift')}})
 assert.equal(changed,true);assert.equal(e.receipt.replacements.length,0)
 if(kind==='target')assert.equal(fs.readFileSync(join(f.base,f.targets[0]),'utf8'),'callback drift');else assert.deepEqual(fs.readFileSync(join(f.base,f.targets[0])),f.old[0])
})

test("next-copy mode drift is rejected before any rename",t=>{const f=fixture(t);let changed=false;const e=reject({...f.options,onProgress(event){if(event.phase==="prepared"&&!changed){changed=true;fs.chmodSync(event.receipt.prepared[0].next.path,0o600)}}});assert.equal(changed,true);assert.equal(e.receipt.replacements.length,0);for(let i=0;i<4;i++)assert.deepEqual(fs.readFileSync(join(f.base,f.targets[i])),f.old[i])})
test('symlink source is rejected without following it',t=>{const f=fixture(t),p=join(f.base,f.options.files[0].source);fs.unlinkSync(p);fs.symlinkSync(file-1.js,p);f.options.directories.find(x=>x.path==='dist').identity=id(join(f.base,'dist'));const e=reject(f.options);assert.equal(e.receipt.replacements.length,0)})
test('hard-linked source is rejected',t=>{const f=fixture(t);fs.linkSync(join(f.base,f.options.files[0].source),join(f.base,'dist/extra'));f.options.directories.find(x=>x.path==='dist').identity=id(join(f.base,'dist'));const e=reject(f.options);assert.equal(e.receipt.replacements.length,0)})
test('wrong expected device refuses before writing',t=>{const f=fixture(t);f.options.directories.find(x=>x.path==='.').identity.dev=String(BigInt(f.options.directories[0].identity.dev)+1n);const e=reject(f.options,undefined,false);assert.equal(e.receipt,undefined);assert.deepEqual(fs.readdirSync(f.owner.path),['owner.json'])})

test('wrong source SHA preserves target',t=>{const f=fixture(t),o=clone(f.options);o.files[0].sourcePin.sha256='0'.repeat(64);const e=reject(o);assert.equal(e.receipt.replacements.length,0);assert.deepEqual(fs.readFileSync(join(f.base,f.targets[0])),f.old[0])})
test('wrong old-target SHA preserves target',t=>{const f=fixture(t),o=clone(f.options);o.files[0].targetPin.sha256='0'.repeat(64);const e=reject(o);assert.equal(e.receipt.replacements.length,0);assert.deepEqual(fs.readFileSync(join(f.base,f.targets[0])),f.old[0])})
test('smaller forged source byte cap cannot authorize a partial copy',t=>{const f=fixture(t),o=clone(f.options);o.files[0].sourcePin.bytes--;o.files[0].sourcePin.identity.size=String(o.files[0].sourcePin.bytes);const e=reject(o);assert.equal(e.receipt.replacements.length,0);assert.deepEqual(fs.readFileSync(join(f.base,f.targets[0])),f.old[0])})
test("smaller forged old-target byte cap cannot authorize a partial copy",t=>{const f=fixture(t),o=clone(f.options);o.files[0].targetPin.bytes--;o.files[0].targetPin.identity.size=String(o.files[0].targetPin.bytes);const e=reject(o);assert.equal(e.receipt.replacements.length,0);assert.deepEqual(fs.readFileSync(join(f.base,f.targets[0])),f.old[0])})
test('zero-byte source and target files refresh successfully',t=>{const a=Array.from({length:4},()=>Buffer.alloc(0)),f=fixture(t,{old:a,next:a}),r=refreshPinnedFiles(f.options);assert.equal(r.status,'complete');assert.equal(r.replacements.length,4);for(let i=0;i<4;i++)assert.equal(fs.statSync(join(f.base,f.targets[i])).size,0)})
test('short reads and writes copy non-empty files',t=>{const f=fixture(t),io=Object.create(fs);io.readSync=(fd,b,o,n,p)=>fs.readSync(fd,b,o,Math.min(n,2),p);io.writeSync=(fd,b,o,n)=>fs.writeSync(fd,b,o,Math.min(n,3));const r=refreshPinnedFiles(f.options,io);assert.equal(r.status,'complete');assert.equal(r.replacements.length,4)})

for(let n=1;n<=8;n++)test('staging file fsync failure boundary '+n+' stops before rename',t=>{const f=fixture(t),io=Object.create(fs);let calls=0;io.fsyncSync=fd=>{calls++;if(calls===n)throw Error('injected');return fs.fsyncSync(fd)};const e=reject(f.options,io);assert.equal(calls,n);assert.equal(e.receipt.replacements.length,0);assert.equal(e.receipt.pendingRename,null);if(n===2){const backup=e.receipt.createdFiles.find(row=>row.path===join(f.owner.path,"backup-00.bin"));assert.ok(backup);assert.equal(backup.closedSuccessfully,true);assert.equal(backup.sealedPin.sha256,sha(f.old[0]));assert.equal(backup.sealedPin.bytes,f.old[0].length)}for(const p of e.receipt.createdPaths)assert.ok(fs.existsSync(p));for(let i=0;i<4;i++)assert.deepEqual(fs.readFileSync(join(f.base,f.targets[i])),f.old[i])})
for(let n=1;n<=4;n++)test('rename failure '+n+' retains earlier replacements, all backups, and pending name',t=>{const f=fixture(t),io=Object.create(fs);let calls=0;io.renameSync=(...a)=>{calls++;if(calls===n)throw Error('injected');return fs.renameSync(...a)};const e=reject(f.options,io);assert.equal(calls,n);assert.equal(e.receipt.replacements.length,n-1);assert.equal(e.receipt.pendingRename,f.targets[n-1]);assert.equal(e.receipt.prepared.length,4);for(const x of e.receipt.prepared)assert.ok(fs.existsSync(x.backup.path));for(let i=0;i<4;i++)assert.deepEqual(fs.readFileSync(join(f.base,f.targets[i])),i<n-1?f.next[i]:f.old[i])})
test('first parent-directory fsync failure records first swap and pending target',t=>{const f=fixture(t),io=Object.create(fs);let calls=0;io.fsyncSync=fd=>{calls++;if(calls===9)throw Error('injected');return fs.fsyncSync(fd)};const e=reject(f.options,io);assert.equal(e.receipt.replacements.length,1);assert.equal(e.receipt.pendingRename,f.targets[0]);assert.deepEqual(fs.readFileSync(join(f.base,f.targets[0])),f.next[0]);for(let i=1;i<4;i++)assert.deepEqual(fs.readFileSync(join(f.base,f.targets[i])),f.old[i]);for(const x of e.receipt.prepared)assert.ok(fs.existsSync(x.backup.path))})

test('async progress function rejects before file creation',t=>{const f=fixture(t),e=reject({...f.options,onProgress:async()=>{}},undefined,false);assert.equal(e.receipt,undefined);assert.deepEqual(fs.readdirSync(f.owner.path),['owner.json'])})
test('thenable progress result rejects before file creation',t=>{const f=fixture(t),e=reject({...f.options,onProgress:()=>Promise.resolve('later')});assert.equal(e.receipt.createdPaths.length,0);assert.deepEqual(fs.readdirSync(f.owner.path),['owner.json'])})
test('owner filename collision is preserved',t=>{const f=fixture(t,{collision:true}),p=join(f.owner.path,'backup-00.bin'),e=reject(f.options);assert.equal(e.receipt.replacements.length,0);assert.equal(fs.readFileSync(p,'utf8'),'preserve collision')})
test('duplicate source and escaping path reject before writes',t=>{const f=fixture(t),d=clone(f.options);d.files[1].source=d.files[0].source;assert.equal(reject(d,undefined,false).receipt,undefined);const x=clone(f.options);x.files[0].source='../outside';assert.equal(reject(x,undefined,false).receipt,undefined);assert.deepEqual(fs.readdirSync(f.owner.path),['owner.json'])})
test('changed published file stops before next rename without rollback',t=>{const f=fixture(t);let changed=false;const e=reject({...f.options,onProgress(event){if(event.phase==='renamed'&&!changed){changed=true;fs.writeFileSync(join(f.base,event.receipt.replacements[0].target),'published drift')}}});assert.equal(changed,true);assert.equal(e.receipt.replacements.length,1);assert.equal(e.receipt.pendingRename,f.targets[1]);assert.equal(fs.readFileSync(join(f.base,f.targets[0]),'utf8'),'published drift');for(let i=1;i<4;i++)assert.deepEqual(fs.readFileSync(join(f.base,f.targets[i])),f.old[i])})
