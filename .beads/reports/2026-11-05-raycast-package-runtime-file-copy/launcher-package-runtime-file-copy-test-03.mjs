import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import {copyPinnedRuntimeFile} from '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-runtime-file-copy-01.mjs'
const WORK='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const full=p=>{const stat=fs.lstatSync(p,{bigint:true});return Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(k=>[k,String(stat[k])]))}
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
let fixtureCount=0,sourceBytes=0
function fixture(data,mode=0o640){
 assert.ok(Buffer.isBuffer(data)&&data.length<=131073);assert.ok(++fixtureCount<=8);sourceBytes+=data.length;assert.ok(sourceBytes<=1048576)
 const root=fs.mkdtempSync(path.join(WORK,'runtime-file-copy-private-')),src=path.join(root,'source'),dst=path.join(root,'destination');assert.equal(fs.lstatSync(root).mode&0o777,0o700)
 fs.mkdirSync(src,{mode:0o700});fs.mkdirSync(dst,{mode:0o700});assert.equal(fs.lstatSync(src).mode&0o777,0o700);assert.equal(fs.lstatSync(dst).mode&0o777,0o700)
 const source=path.join(src,'source.bin'),destination=path.join(dst,'copy.bin'),fd=fs.openSync(source,'wx',0o600)
 try{for(let offset=0;offset<data.length;){const n=fs.writeSync(fd,data,offset,data.length-offset);assert.ok(n>0);offset+=n}fs.fchmodSync(fd,mode);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 return{root,source,destination,data,mode}
}
function options(f){return{source:{path:f.source,bytes:f.data.length,sha256:sha(f.data),identity:full(f.source)},destination:{path:f.destination,mode:Number(full(f.source).mode),parentIdentity:full(path.dirname(f.destination))},guardSource:()=>{},guardDestination:()=>{}}}
function tracked(extra={}){
 const opened=[],closed=[],io={...fs,openSync(...args){const fd=fs.openSync(...args);opened.push(fd);return fd},closeSync(fd){const result=fs.closeSync(fd);closed.push(fd);return result},...extra}
 return{io,opened,closed}
}
function closed(t){assert.ok(t.opened.length>0);assert.deepEqual([...t.opened].sort((a,b)=>a-b),[...t.closed].sort((a,b)=>a-b))}
function copied(o,io){const result=copyPinnedRuntimeFile(o,io);assert.ok(result!==null&&typeof result==='object','Copy returns a receipt object');assert.equal(result.provisional,true);assert.equal(result.receipt.status,'copied');assert.equal(result.receipt.created,true);assert.equal(result.receipt.sourceClosed,true);assert.equal(result.receipt.destinationClosed,true);assert.equal(result.receipt.destinationBytesVerified,false);assert.equal(Object.isFrozen(o),false);assert.equal(Object.isFrozen(o.source),false);return result}
function failed(o,io){let e;assert.throws(()=>copyPinnedRuntimeFile(o,io),x=>{e=x;return true});assert.ok(e.receipt,'Copy failure carries provisional metadata');assert.equal(e.receipt.status,'failed');return e}

test('Copies a Read-Only Shared Source and Preserves Identities and Mode',()=>{
 const data=Buffer.alloc(131073);for(let i=0;i<data.length;i++)data[i]=(i*37+11)&255
 const f=fixture(data,0o440),peer=path.join(path.dirname(f.source),'peer.bin');fs.linkSync(f.source,peer)
 const before=full(f.source),peerBefore=full(peer),o=options(f),t=tracked();assert.equal(fs.lstatSync(f.source,{bigint:true}).nlink,2n)
 let sourceOpens=0;const open=t.io.openSync;t.io.openSync=(p,flags,...rest)=>{if(p===f.source){sourceOpens++;assert.equal(flags&(fs.constants.O_WRONLY|fs.constants.O_RDWR),0);assert.ok(flags&fs.constants.O_NOFOLLOW);assert.ok(flags&fs.constants.O_NONBLOCK)}return open(p,flags,...rest)}
 const r=copied(o,t.io);assert.equal(sourceOpens,1);assert.equal(r.copied.bytes,data.length);assert.equal(r.copied.expectedSha256,sha(data));assert.equal(r.source.sha256,sha(data));assert.equal(r.source.nlinkObserved,'2');assert.equal(r.receipt.sourceLinkCountObserved,'2');assert.equal(r.receipt.writtenBytes,data.length)
 assert.equal(fs.lstatSync(f.destination).mode&0o777,f.mode);assert.equal(fs.lstatSync(f.destination,{bigint:true}).nlink,1n);assert.notEqual(full(f.destination).ino,before.ino)
 assert.deepEqual(fs.readFileSync(f.destination),data);assert.deepEqual(full(f.source),before);assert.deepEqual(full(peer),peerBefore);closed(t)
})
test('Copies an Empty Private Source',()=>{
 const f=fixture(Buffer.alloc(0),0o600),o=options(f),before=full(f.source),t=tracked(),r=copied(o,t.io)
 assert.equal(r.copied.bytes,0);assert.equal(r.source.sha256,'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');assert.equal(r.source.nlinkObserved,'1');assert.equal(r.receipt.writtenBytes,0);assert.deepEqual(fs.readFileSync(f.destination),Buffer.alloc(0));assert.deepEqual(full(f.source),before);closed(t)
})
test('Rejects a Wrong Digest and Preserves Provisional Output',()=>{
 const f=fixture(Buffer.from('private digest mismatch fixture '.repeat(128))),o=options(f),before=full(f.source),t=tracked();o.source.sha256='0'.repeat(64)
 const e=failed(o,t.io);assert.equal(e.receipt.created,true);assert.equal(e.receipt.sourceClosed,true);assert.equal(e.receipt.destinationClosed,true);assert.equal(fs.existsSync(f.destination),true);assert.ok(fs.statSync(f.destination).size>0);assert.deepEqual(full(f.source),before);assert.equal(sha(fs.readFileSync(f.source)),sha(f.data));closed(t)
})
test('Rejects a Destination Collision Without Changing Existing Bytes',()=>{
 const f=fixture(Buffer.from('source remains private')),keep=Buffer.from('keep this destination');fs.writeFileSync(f.destination,keep,{flag:'wx',mode:0o600})
 const existing=full(f.destination),before=full(f.source),o=options(f),t=tracked(),e=failed(o,t.io)
 assert.equal(e.cause.code,'EEXIST');assert.equal(e.receipt.created,false);assert.equal(e.receipt.sourceClosed,true);assert.deepEqual(fs.readFileSync(f.destination),keep);assert.deepEqual(full(f.destination),existing);assert.deepEqual(full(f.source),before);closed(t)
})
test('Rejects a Source Link Change During Reading',()=>{
 const f=fixture(Buffer.alloc(131073,0x5a)),peer=path.join(path.dirname(f.source),'late-peer.bin');let linked=false
 const t=tracked({readSync(fd,...args){const n=fs.readSync(fd,...args);if(!linked&&n>0){linked=true;fs.linkSync(f.source,peer)}return n}}),o=options(f),e=failed(o,t.io)
 assert.equal(linked,true);assert.equal(e.receipt.created,true);assert.equal(e.receipt.sourceClosed,true);assert.equal(e.receipt.destinationClosed,true);assert.equal(fs.lstatSync(f.source,{bigint:true}).nlink,2n);assert.equal(fs.existsSync(f.destination),true);assert.equal(sha(fs.readFileSync(f.source)),sha(f.data));closed(t)
})
test('Handles Positive Short Reads and Writes',()=>{
 const data=Buffer.alloc(1025);for(let i=0;i<data.length;i++)data[i]=(i*19+3)&255
 const f=fixture(data),o=options(f);let reads=0,writes=0
 const t=tracked({readSync(fd,b,offset,length,position){reads++;return fs.readSync(fd,b,offset,Math.min(length,17),position)},writeSync(fd,b,offset,length,position){writes++;return fs.writeSync(fd,b,offset,Math.min(length,7),position)}}),r=copied(o,t.io)
 assert.equal(r.copied.bytes,data.length);assert.equal(r.source.sha256,sha(data));assert.ok(reads>1&&writes>1);assert.deepEqual(fs.readFileSync(f.destination),data);closed(t)
})
test('Captures Options Before Trusted Callbacks',()=>{
 const f=fixture(Buffer.from('snapshot is captured before callbacks')),o=options(f),expected=o.source.sha256,mode=o.destination.mode,t=tracked()
 o.guardSource=()=>{o.source.sha256='f'.repeat(64);o.source.identity={...o.source.identity,size:'0'};o.destination.mode=0o777}
 const r=copied(o,t.io);assert.equal(r.copied.expectedSha256,expected);assert.equal(fs.statSync(f.destination).mode&0o777,mode&0o777);assert.equal(o.source.sha256,'f'.repeat(64));assert.equal(Object.isFrozen(o.source.identity),false);assert.deepEqual(fs.readFileSync(f.destination),f.data);closed(t)
})
test('Rejects Invalid Options Before Callbacks or I/O',()=>{
 const f=fixture(Buffer.from('validation only'));let getters=0,traps=0,guards=0,ioCalls=0
 const io=Object.fromEntries(Object.entries(fs).map(([k,v])=>[k,typeof v==='function'?(...args)=>{ioCalls++;return v.apply(fs,args)}:v]))
 const accessor=options(f);Object.defineProperty(accessor.source,'sha256',{enumerable:true,get(){getters++;return sha(f.data)}})
 const extra={...options(f),extra:true},proxy=new Proxy(options(f),{ownKeys(){traps++;throw Error('Unexpected proxy trap')},getOwnPropertyDescriptor(){traps++;throw Error('Unexpected proxy trap')},getPrototypeOf(){traps++;throw Error('Unexpected proxy trap')}}),asyncGuard=options(f);asyncGuard.guardSource=async()=>{guards++}
 for(const o of[accessor,extra,proxy,asyncGuard])assert.throws(()=>copyPinnedRuntimeFile(o,io))
 assert.equal(getters,0);assert.equal(traps,0);assert.equal(guards,0);assert.equal(ioCalls,0)
})
