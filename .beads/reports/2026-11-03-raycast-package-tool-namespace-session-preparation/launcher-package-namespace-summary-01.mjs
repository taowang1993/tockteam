import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { types } from 'node:util';

const FIELDS=Object.freeze(['dev','ino','uid','mode','size','mtimeNs','ctimeNs']);
const ENTRY_CAP=300000, METADATA_CAP=64*1024*1024, NAME_CAP=16*1024*1024, FILE_BYTES_CAP=1024**4;
function integer(value,min,max,label) {
 assert.ok(Number.isSafeInteger(value)&&value>=min&&value<=max,'Invalid '+label);
 return value;
}
function string(value,max,label) {
 assert.ok(typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=max&&!value.includes('\0')&&Buffer.from(value).toString()===value,'Invalid '+label);
 return value;
}
function identity(value) {
 assert.ok(value!==null&&typeof value==='object'&&!Array.isArray(value),'Missing full7 identity');
 const descriptors=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(descriptors);
 assert.ok(keys.length===FIELDS.length&&keys.every(key=>typeof key==='string'&&FIELDS.includes(key)),'Identity must have exactly seven own fields');
 const copy={};
 for(const key of FIELDS) {
  const descriptor=descriptors[key];
  assert.ok(descriptor&&Object.hasOwn(descriptor,'value'),'Identity fields must be data properties');
  const v=descriptor.value;
  assert.ok(typeof v==='string'&&v.length<=64&&(key.endsWith('Ns')?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(v),'Invalid full7 identity field');
  copy[key]=v;
 }
 integer(Number(copy.uid),0,0xffffffff,'identity owner');
 integer(Number(copy.mode),0,0xffffffff,'identity mode');
 integer(Number(copy.size),0,Number.MAX_SAFE_INTEGER,'identity size');
 return Object.freeze(copy);
}
function synchronous(value) {
 if(types.isPromise(value)) {
  // Attach directly through the native primitive; never assimilate an arbitrary
  // thenable. The rejected return is drained before the synchronous refusal.
  Promise.prototype.then.call(value,undefined,()=>{});
  throw new Error('Namespace ports must be synchronous');
 }
 if(value!==null&&(typeof value==='object'||typeof value==='function'))
  assert.ok(!('then' in value),'Namespace ports must be synchronous');
 return value;
}
function ownedKind(id,uid) {
 const mode=Number(id.mode),kind=mode&0o170000;
 assert.equal(Number(id.uid),uid,'Source owner differs');
 assert.ok([0o040000,0o100000,0o120000].includes(kind)&&mode===(kind|(mode&0o777)),'Unsupported source mode or type');
 if(kind!==0o120000)assert.equal(mode&0o022,0,'Source is writable by another owner');
 return kind;
}

// Read-only metadata candidate, with no payload hashes and no symlink following.
// Trusted synchronous ports provide canonical owned parent/descriptor checks.
// Two agreeing traversals are not an atomic filesystem snapshot, containment,
// dependency-resolution proof, payload provenance, or execution admission.
export function captureNamespaceSummary(ports,options) {
 assert.ok(options!==null&&typeof options==='object','Missing namespace options');
 const root=string(options.root,1024,'root');
 assert.ok(!root.includes('/')&&root!=='.'&&root!=='..','Root must be one normalized component');
 const uid=integer(options.uid,0,0xffffffff,'owner');
 const maxEntries=integer(options.maxEntries??ENTRY_CAP,1,ENTRY_CAP,'entry cap');
 const maxMetadataBytes=integer(options.maxMetadataBytes??METADATA_CAP,1,METADATA_CAP,'metadata byte cap');
 const maxPortCalls=integer(options.maxPortCalls??1000000,1,1000000,'port call cap');
 const expectedRootIdentity=identity(options.expectedRootIdentity);
 assert.equal(ownedKind(expectedRootIdentity,uid),0o040000,'Pinned root must be a directory');
 const io={};
 for(const key of ['stat','names','readLink']) {
  const fn=ports?.[key];
  assert.equal(typeof fn,'function','Missing source port '+key);
  assert.ok(!types.isAsyncFunction(fn),'Namespace ports must be synchronous');
  io[key]=fn;
 }
 Object.freeze(io);
 let portCalls=0;
 function call(key,...args) {
  assert.ok(portCalls<maxPortCalls,'Namespace port calls exceed their cap');
  portCalls++;
  return synchronous(Reflect.apply(io[key],io,args));
 }
 const stat=path=>identity(call('stat',path));

 function pass() {
  const startedPortCalls=portCalls,digest=createHash('sha256'),stack=[];
  const counts={entries:0,files:0,directories:0,symlinks:0,fileBytes:0,maxFileBytes:0};
  let metadataBytes=0,named=0,activeNames=0,legacyCaptureRecordsJsonBytes=2;
  assert.deepEqual(stat(root),expectedRootIdentity,'Pinned source root changed before enumeration');

  function ancestors() {
   for(let i=0;i<stack.length;i++) {
    const ancestor=stack[i];
    assert.deepEqual(stat(ancestor.path),ancestor.identity,'Source ancestor changed');
   }
  }
  function record(kind,path,id,literalTarget) {
   const row=kind==='symlink'?{kind,path,identity:id,literalTarget}:{kind,path,identity:id};
   const encoded=Buffer.from(JSON.stringify(row)+'\n');
   assert.ok(encoded.length<=65536,'Metadata row exceeds its cap');
   assert.ok(metadataBytes+encoded.length<=maxMetadataBytes,'Metadata stream exceeds its cap');
   digest.update(encoded);metadataBytes+=encoded.length;
   const mode=Number(id.mode);
   let legacyRow,extra=0;
   if(kind==='directory')legacyRow={path,directory:true,mode};
   else if(kind==='file') {
    legacyRow={path,bytes:Number(id.size),mode};
    // Exact width of comma + "sha256": + quotes + 64 hex characters.
    // No fabricated payload digest is retained or returned.
    extra=76;
   } else legacyRow={path,symlink:literalTarget,mode};
   legacyCaptureRecordsJsonBytes+=Buffer.byteLength(JSON.stringify({row:legacyRow,identity:id}))+extra+(counts.entries?1:0);
   counts.entries++;
  }
  function names(path,countLimit,byteLimit) {
   const listing=call('names',path,countLimit,byteLimit);
   assert.ok(listing&&typeof listing==='object'&&listing.complete===true,'Directory listing lacks an EOF seal');
   const source=listing.names;
   assert.ok(Array.isArray(source),'Directory names must be an array');
   const length=source.length;
   integer(length,0,countLimit,'directory name count');
   const copy=new Array(length),seen=new Set();let bytes=0;
   // Snapshot the indexed length and values. Do not consult a caller iterator.
   for(let i=0;i<length;i++) {
    assert.ok(Object.hasOwn(source,i),'Sparse directory names');
    const name=string(source[i],1024,'directory name');
    assert.ok(name!=='.'&&name!=='..'&&!name.includes('/')&&!seen.has(name),'Invalid or duplicate directory name');
    seen.add(name);bytes+=Buffer.byteLength(name);
    assert.ok(bytes<=byteLimit,'Active directory names exceed their cap');
    copy[i]=name;
   }
   copy.sort();
   return {names:copy,bytes};
  }
  function visit(path,depth) {
   string(path,4096,'path');
   integer(depth,1,64,'namespace depth');
   assert.ok(counts.entries<maxEntries,'Namespace entry count exceeds its cap');
   ancestors();
   const id=stat(path),kind=ownedKind(id,uid);
   if(path===root)assert.deepEqual(id,expectedRootIdentity,'Pinned source root changed');
   if(kind===0o040000) {
    record('directory',path,id);
    const listing=names(path,maxEntries-1-named,NAME_CAP-activeNames);
    named+=listing.names.length;activeNames+=listing.bytes;
    assert.deepEqual(stat(path),id,'Source directory changed after names');
    ancestors();stack.push({path,identity:id});
    for(let i=0;i<listing.names.length;i++) {
     const name=listing.names[i];listing.names[i]=undefined;
     activeNames-=Buffer.byteLength(name);
     visit(path+'/'+name,depth+1);
    }
    ancestors();stack.pop();
    assert.deepEqual(stat(path),id,'Source directory changed after traversal');
    counts.directories++;
   } else if(kind===0o100000) {
    const bytes=Number(id.size);
    assert.ok(counts.fileBytes+bytes<=FILE_BYTES_CAP,'Namespace file bytes exceed their cap');
    assert.deepEqual(stat(path),id,'Source file changed');
    ancestors();record('file',path,id);
    counts.files++;counts.fileBytes+=bytes;counts.maxFileBytes=Math.max(counts.maxFileBytes,bytes);
   } else {
    const target=string(call('readLink',path),4096,'literal symlink');
    assert.equal(Buffer.byteLength(target),Number(id.size),'Literal link size differs');
    assert.deepEqual(stat(path),id,'Source link changed');
    ancestors();record('symlink',path,id,target);counts.symlinks++;
   }
  }
  visit(root,1);
  assert.equal(stack.length,0);assert.equal(activeNames,0);
  assert.equal(named,counts.entries-1);
  assert.equal(counts.entries,counts.files+counts.directories+counts.symlinks);
  assert.deepEqual(stat(root),expectedRootIdentity,'Pinned source root changed after traversal');
  return {counts,metadataSha256:digest.digest('hex'),metadataBytes,legacyCaptureRecordsJsonBytes,portCalls:portCalls-startedPortCalls};
 }
 const first=pass(),second=pass();
 assert.deepEqual(second,first,'Namespace metadata changed between complete passes');
 return Object.freeze({
  snapshotComplete:true,atomicSnapshot:false,contentHashed:false,toolExecutionAdmitted:false,
  rawLiteralLinksOnly:true,noTotalHeapBoundClaim:true,passes:2,
  portCalls,perPassPortCalls:first.portCalls,maxPortCalls,
  rootIdentity:expectedRootIdentity,metadataSha256:first.metadataSha256,
  metadataBytes:first.metadataBytes,legacyCaptureRecordsJsonBytes:first.legacyCaptureRecordsJsonBytes,
  counts:Object.freeze(first.counts),
 });
}
