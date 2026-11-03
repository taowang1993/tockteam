import test from 'node:test';
import assert from 'node:assert/strict';
import { captureNamespaceSummary } from './launcher-package-namespace-summary-01.mjs';
import { createNamespaceSummaryFixture } from './launcher-package-namespace-summary-fixture-01.mjs';

const invoke=(f,overrides={})=>captureNamespaceSummary(f.ports,f.expectedOptions(overrides));
const noIO=f=>{assert.equal(f.events.length,0);};

 test('rejects invalid roots and option bounds before any port call',()=>{
  for(const root of ['', '.', '..', 'a/b', 'x'.repeat(1025), String.fromCharCode(0)]){
   const f=createNamespaceSummaryFixture();assert.throws(()=>invoke(f,{root}));noIO(f);
  }
  for(const uid of [-1,0x100000000,1.5,Number.MAX_SAFE_INTEGER+1]){
   const f=createNamespaceSummaryFixture();assert.throws(()=>invoke(f,{uid}));noIO(f);
  }
  for(const maxEntries of [0,-1,300001,1.5,Number.MAX_SAFE_INTEGER+1]){
   const f=createNamespaceSummaryFixture();assert.throws(()=>invoke(f,{maxEntries}));noIO(f);
  }
  for(const maxMetadataBytes of [0,-1,67108865,1.5,Number.MAX_SAFE_INTEGER+1]){
   const f=createNamespaceSummaryFixture();assert.throws(()=>invoke(f,{maxMetadataBytes}));noIO(f);
  }
 });

test('requires seven own string data fields and rejects identity accessors without reading them',()=>{
 for(const make of [
  id=>Object.defineProperty(id,'extra',{value:'1',enumerable:false}),
  id=>Object.defineProperty(id,Symbol('extra'),{value:'1'}),
  id=>delete id.ctimeNs,
  id=>{let reads=0;Object.defineProperty(id,'ino',{get(){reads++;return '1';}});return()=>assert.equal(reads,0);},
 ]){
  const f=createNamespaceSummaryFixture(),id={...f.identity};const check=make(id);
  assert.throws(()=>invoke(f,{expectedRootIdentity:id}));noIO(f);if(typeof check==='function')check();
 }
});

test('snapshots options, identity, and port references before the first I/O',()=>{
 const f=createNamespaceSummaryFixture(),options=f.expectedOptions();let redirected=0;
 const originalStat=f.ports.stat,originalNames=f.ports.names,originalReadLink=f.ports.readLink;
 f.ports.stat=(path)=>originalStat(path);
 f.hooks.stat=(path,count,value)=>{
  if(path===f.root&&count===1){
   options.root='elsewhere';options.uid=502;options.expectedRootIdentity.ino='999';options.expectedRootIdentity={...f.identity,ino:'999'};
   f.ports.names=()=>{redirected++;throw Error('redirected names');};
   f.ports.readLink=()=>{redirected++;throw Error('redirected link');};
  }
  return value;
 };
 const result=captureNamespaceSummary(f.ports,options);
 assert.equal(result.snapshotComplete,true);assert.equal(redirected,0);
 assert.equal(f.events.some(e=>e[0]==='names'&&e[1]==='elsewhere'),false);
 assert.equal(f.events.some(e=>e[0]==='readLink'&&e[1]==='package/link'),true);
 assert.equal(typeof originalNames,'function');assert.equal(typeof originalReadLink,'function');
});

test('rejects accessor and symbol fields returned by stat without invoking getters',()=>{
 for(const kind of ['accessor','symbol']){
  const f=createNamespaceSummaryFixture();let getterCalls=0;
  f.hooks.stat=(path,count,value)=>{
   if(path!==f.root+'/empty')return value;
   if(kind==='accessor')Object.defineProperty(value,'mode',{get(){getterCalls++;return String(0o100644);}});
   else value[Symbol('extra')]='1';
   return value;
  };
  assert.throws(()=>invoke(f));assert.equal(getterCalls,0);
 }
});

test('enforces path byte and depth limits while allowing the exact depth boundary',()=>{
 const deep=createNamespaceSummaryFixture();let parent=deep.root;
 for(let i=0;i<63;i++){const child=parent+'/d';deep.addDirectory(child,100+i);deep.setNames(parent,['d']);parent=child;}
 const accepted=invoke(deep);assert.equal(accepted.counts.directories,64);
 const tooDeep=createNamespaceSummaryFixture();parent=tooDeep.root;
 for(let i=0;i<64;i++){const child=parent+'/d';tooDeep.addDirectory(child,200+i);tooDeep.setNames(parent,['d']);parent=child;}
 assert.throws(()=>invoke(tooDeep));
 const tooLong=createNamespaceSummaryFixture();parent=tooLong.root;
 for(let i=0;i<4;i++){const child=parent+'/'+('x'.repeat(1022));tooLong.addDirectory(child,300+i);tooLong.setNames(parent,['x'.repeat(1022)]);parent=child;}
 assert.ok(Buffer.byteLength(parent)>4096);assert.throws(()=>invoke(tooLong));
});

test('rejects unsafe size integers and aggregate payload bytes above one tebibyte',()=>{
 const unsafe=createNamespaceSummaryFixture();unsafe.setIdentity(unsafe.root+'/empty',{size:'9007199254740992'});assert.throws(()=>invoke(unsafe));
 const aggregate=createNamespaceSummaryFixture();aggregate.setIdentity(aggregate.root+'/empty',{size:String(1n<<40n)});aggregate.setIdentity(aggregate.root+'/sub/blob.bin',{size:'1'});assert.throws(()=>invoke(aggregate));
});

test('rejects a returned rejecting promise, drains it, and never invokes arbitrary then',async()=>{
 const rejected=createNamespaceSummaryFixture();let calls=0;
 rejected.ports.stat=()=>{calls++;return Promise.reject(new Error('fixture rejection'));};
 assert.throws(()=>invoke(rejected),/synchronous/i);assert.equal(calls,1);
 await new Promise(resolve=>setImmediate(resolve));
 const thenable=createNamespaceSummaryFixture();let thenCalls=0;
 thenable.ports.names=()=>({names:[],complete:true,then(){thenCalls++;throw Error('must not run');}});
 assert.throws(()=>invoke(thenable),/synchronous/i);await Promise.resolve();assert.equal(thenCalls,0);
});

test('reports legacy capture row JSON width without reading or hashing file contents',()=>{
 const f=createNamespaceSummaryFixture(),result=invoke(f),records=[];
 const walk=path=>{
  const node=f.nodes.get(path);
  if(node.kind==='directory'){
   const children=node.names.slice().sort((a,b)=>Buffer.compare(Buffer.from(a),Buffer.from(b)));
   for(const name of children){const child=path+'/'+name,entry=f.nodes.get(child);
    if(entry.kind==='directory'){records.push({row:{path:child,directory:true,mode:Number(entry.identity.mode)},identity:{...entry.identity}});walk(child);}
    else if(entry.kind==='symlink')records.push({row:{path:child,symlink:entry.target,mode:Number(entry.identity.mode)},identity:{...entry.identity}});
    else records.push({row:{path:child,bytes:Number(entry.identity.size),sha256:'a'.repeat(64),mode:Number(entry.identity.mode)},identity:{...entry.identity}});
   }
  }
 };
 records.push({row:{path:f.root,directory:true,mode:Number(f.identity.mode)},identity:{...f.identity}});
 walk(f.root);
 const expected=Buffer.byteLength(JSON.stringify(records));
 assert.equal(records.length,6);assert.equal(result.legacyCaptureRecordsJsonBytes,expected);
 assert.equal(result.contentHashed,false);
});
