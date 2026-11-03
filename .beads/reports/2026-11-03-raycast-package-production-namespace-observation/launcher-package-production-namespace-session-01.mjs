import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { constants, closeSync, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { pathToFileURL } from 'node:url';

const WORK='/Users/taowang/Documents/Codex/2026-10-31/read/work';
const PREFIX='/Users/taowang/projects/tockteam/node_modules/.pnpm';
const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'];
const full=s=>Object.fromEntries(FIELDS.map(k=>[k,String(s[k])]));
const digest=b=>createHash('sha256').update(b).digest('hex');
function checkPin(pin) {
 assert.equal(dirname(pin.path),WORK);
 assert.equal(basename(pin.path),pin.name);
 assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>0&&pin.bytes<=65536);
 assert.match(pin.sha256,/^[a-f0-9]{64}$/);
 assert.equal(realpathSync(pin.path),pin.path);
 const before=lstatSync(pin.path,{bigint:true});
 assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===501n&&(Number(before.mode)&0o022)===0);
 assert.deepEqual(full(before),pin.identity);
 const fd=openSync(pin.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),errors=[];
 let content;
 try {
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),pin.identity);
  const bytes=Buffer.alloc(pin.bytes+1);let total=0;
  while(total<bytes.length){const count=readSync(fd,bytes,total,bytes.length-total,null);if(count===0)break;total+=count}
  assert.equal(total,pin.bytes);content=bytes.subarray(0,total);assert.equal(digest(content),pin.sha256);
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),pin.identity);assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),pin.identity);
 }catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length)throw new AggregateError(errors,'Pinned namespace input read and close failed');
 return content;
}
function fromFields(values) {
 assert.ok(Array.isArray(values)&&values.length===7&&values.every(v=>typeof v==='string'));
 return Object.fromEntries(FIELDS.map((k,i)=>[k,values[i]]));
}
function sourceIdentity(path,identity,kind) {
 assert.ok(path===PREFIX||path.startsWith(PREFIX+'/'));
 assert.equal(realpathSync(path),path);
 const observed=lstatSync(path,{bigint:true});
 assert.ok(!observed.isSymbolicLink()&&observed.uid===501n&&(Number(observed.mode)&0o022)===0);
 assert.ok(kind==='directory'?observed.isDirectory():observed.isFile());
 assert.deepEqual(full(observed),identity,'Original source identity changed: '+path);
}

// Definitions/imports are inert. Invoking this function is an actual read-only
// metadata census and requires a separately frozen caller/preflight scope.
export async function runPinnedProductionNamespaceCensus(config) {
 assert.deepEqual(Object.keys(config).sort(),['deadlineMs','inputs','maxTotalPortCalls','namespace','ports','roots'].sort());
 const {inputs:inputPin,roots:rootPin,namespace:namespacePin,ports:portsPin,maxTotalPortCalls,deadlineMs}=config;
 assert.ok(Number.isSafeInteger(maxTotalPortCalls)&&maxTotalPortCalls>=1&&maxTotalPortCalls<=2000000);
 assert.ok(Number.isSafeInteger(deadlineMs)&&deadlineMs>=1&&deadlineMs<=60000);
 const pins=[inputPin,rootPin,namespacePin,portsPin],bodies=pins.map(checkPin);
 const input=JSON.parse(bodies[0]),roots=JSON.parse(bodies[1]);
 assert.equal(input.schema,'launcher-package-production-namespace-inputs-candidate/v1');
 assert.equal(roots.schema,'launcher-package-production-source-roots-candidate/v1');
 assert.equal(input.sourcePrefix,PREFIX);assert.equal(roots.sourcePrefix,PREFIX);
 assert.deepEqual(input.inputPins[0],rootPin);
 assert.deepEqual(input.identityFields,FIELDS);assert.deepEqual(roots.identityFields,FIELDS);
 assert.equal(input.roots.length,85);assert.equal(roots.rows.length,85);assert.equal(input.directories.length,177);
 assert.equal(input.candidateOnly,true);assert.equal(roots.candidateOnly,true);
 assert.equal(input.namespaceObserved,false);assert.equal(input.payloadHashed,false);
 for(const value of [input.sourceProjectionAdmitted,input.originalProvenanceAttested,input.packageExecutionAdmitted,input.wholeGoalComplete,roots.sourceProjectionAdmitted,roots.sourcePayloadProvenanceAttested,roots.productionClosureAdmitted,roots.packageExecutionAdmitted,roots.wholeGoalComplete])assert.equal(value,false);
 const directories=input.directories.map(row=>{
  assert.ok(Array.isArray(row)&&row.length===3);
  const relative=row[0];assert.ok(relative==='.'||typeof relative==='string'&&relative.split('/').every(p=>p&&p!=='.'&&p!=='..'&&!p.includes('\0')));
  return {path:relative==='.'?PREFIX:join(PREFIX,relative),identity:fromFields(row[1])};
 });
 assert.equal(new Set(directories.map(d=>d.path)).size,177);
 const plans=input.roots.map((row,i)=>{
  assert.ok(Array.isArray(row)&&row.length===4);assert.equal(row[0],i);
  const source=roots.rows[i],relative=source[5],root=row[2],base=join(PREFIX,row[1]),path=join(base,root);
  assert.equal(source.length,10);assert.equal(path,join(PREFIX,relative));
  assert.ok(typeof root==='string'&&root.length>0&&root!=='.'&&root!=='..'&&!root.includes('/')&&!root.includes('\0')&&Buffer.byteLength(root)<=1024&&Buffer.from(root).toString()===root);
  assert.equal(base,dirname(path));assert.equal(root,basename(path));
  assert.ok(Number.isSafeInteger(row[3])&&row[3]>=0&&row[3]<177);assert.equal(directories[row[3]].path,base);
  const chain=[];let current=base;
  while(current!==PREFIX){const witness=directories.find(d=>d.path===current);assert.ok(witness,'Missing original ancestor');chain.push(witness);const parent=dirname(current);assert.ok(parent===PREFIX||parent.startsWith(PREFIX+'/'));current=parent}
  const prefix=directories.find(d=>d.path===PREFIX);assert.ok(prefix);chain.push(prefix);
  return {index:i,key:source[0],path,base,root,identity:fromFields(source[6]),manifestIdentity:fromFields(source[9]),chain};
 });
 assert.equal(new Set(plans.map(p=>p.path)).size,85);
 let portCalls=0;const started=performance.now(),rows=[];
 function deadline(){assert.ok(performance.now()-started<=deadlineMs,'Namespace census deadline exceeded')}
 function guardPlan(plan){for(const d of plan.chain)sourceIdentity(d.path,d.identity,'directory');sourceIdentity(plan.path,plan.identity,'directory');sourceIdentity(join(plan.path,'package.json'),plan.manifestIdentity,'file');deadline()}
 function guardAll(){for(const d of directories)sourceIdentity(d.path,d.identity,'directory');for(const plan of plans){sourceIdentity(plan.path,plan.identity,'directory');sourceIdentity(join(plan.path,'package.json'),plan.manifestIdentity,'file')}for(const p of pins)checkPin(p);deadline()}
 guardAll();
 const {captureNamespaceSummary}=await import(pathToFileURL(namespacePin.path).href);
 const {createNodeInventoryPorts}=await import(pathToFileURL(portsPin.path).href);
 for(const p of pins)checkPin(p);
 for(const plan of plans) {
  guardPlan(plan);
  const original=createNodeInventoryPorts(plan.base),ports={};
  // Only these captured synchronous references cross into the summary helper.
  for(const name of ['stat','names','readLink']) {
   const fn=original[name];assert.equal(typeof fn,'function');
   ports[name]=(...args)=>{
    deadline();assert.ok(portCalls<maxTotalPortCalls,'Aggregate namespace port calls exceed their cap');portCalls++;
    const result=Reflect.apply(fn,original,args);deadline();return result;
   };
  }
  const observed=captureNamespaceSummary(ports,{root:plan.root,uid:501,expectedRootIdentity:plan.identity,maxEntries:300000,maxMetadataBytes:67108864,maxPortCalls:1000000});
  assert.equal(observed.snapshotComplete,true);assert.equal(observed.atomicSnapshot,false);
  assert.equal(observed.contentHashed,false);assert.equal(observed.toolExecutionAdmitted,false);assert.equal(observed.rawLiteralLinksOnly,true);assert.equal(observed.noTotalHeapBoundClaim,true);
  assert.equal(observed.passes,2);assert.deepEqual(observed.rootIdentity,plan.identity);
  assert.equal(observed.portCalls,observed.perPassPortCalls*2);
  const c=observed.counts;
  rows.push([plan.index,observed.metadataSha256,observed.metadataBytes,observed.legacyCaptureRecordsJsonBytes,c.entries,c.files,c.directories,c.symlinks,c.fileBytes,c.maxFileBytes,observed.portCalls]);
  guardPlan(plan);
 }
 guardAll();
 const total={roots:85,entries:0,files:0,directories:0,symlinks:0,logicalFileBytes:0,maxFileBytes:0,metadataBytesPerPassSum:0,legacyCaptureRecordsJsonBytesSum:0,maxLegacyCaptureRecordsJsonBytes:0,portCalls};
 for(const r of rows){total.entries+=r[4];total.files+=r[5];total.directories+=r[6];total.symlinks+=r[7];total.logicalFileBytes+=r[8];total.maxFileBytes=Math.max(total.maxFileBytes,r[9]);total.metadataBytesPerPassSum+=r[2];total.legacyCaptureRecordsJsonBytesSum+=r[3];total.maxLegacyCaptureRecordsJsonBytes=Math.max(total.maxLegacyCaptureRecordsJsonBytes,r[3])}
 assert.equal(total.entries,total.files+total.directories+total.symlinks);assert.equal(portCalls,rows.reduce((n,r)=>n+r[10],0));assert.ok(Number.isSafeInteger(total.logicalFileBytes));
 return {rows,totals:total,rowsSha256:digest(Buffer.from(JSON.stringify(rows))),observedElapsedMs:performance.now()-started,originalParentDirectoriesVerified:177,originalRootAndManifestIdentitiesVerified:85,manifestPayloadRehashed:false,perRootPasses:2,atomicSnapshot:false,contentHashed:false,rawLiteralLinksOnly:true,noTotalHeapBoundClaim:true,maxTotalPortCalls,deadlineMs,guardOriginals:guardAll};
}
