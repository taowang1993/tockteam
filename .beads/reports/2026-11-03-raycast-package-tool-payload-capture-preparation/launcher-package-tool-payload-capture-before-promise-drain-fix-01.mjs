import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { captureTreeInventory } from './launcher-package-capture-tree-01.mjs'

const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const NUMBERS=['metadataBytesPerPass','legacyCaptureRecordsJsonBytes','entries','files','directories','symlinks','logicalFileBytes','maxFileBytes']
function integer(value,min,max,label) { assert.ok(Number.isSafeInteger(value)&&value>=min&&value<=max,'Invalid '+label) }
function synchronous(value) {
  if(value&&typeof value.then==='function') { Promise.resolve(value).catch(()=>{}); throw new Error('Payload ports and clock must be synchronous') }
  return value
}
function identity(value) {
  assert.ok(value&&typeof value==='object'&&!Array.isArray(value),'Missing original identity')
  assert.deepEqual(Object.keys(value).sort(),[...FIELDS].sort(),'Original identity fields differ')
  const copy={}
  for(const key of FIELDS) {
    const v=value[key]
    assert.ok(typeof v==='string'&&v.length<=64&&(key.endsWith('Ns')?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(v),'Invalid original identity')
    copy[key]=v
  }
  integer(Number(copy.uid),0,0xffffffff,'identity owner')
  integer(Number(copy.mode),0,0xffffffff,'identity mode')
  integer(Number(copy.size),0,Number.MAX_SAFE_INTEGER,'identity size')
  return Object.freeze(copy)
}
function originalRequest(value,uid) {
  assert.ok(value&&typeof value==='object'&&!Array.isArray(value))
  const {sourceRootIndex,root,manifestBytes,manifestSha256}=value
  integer(sourceRootIndex,0,261,'source root index')
  assert.ok(typeof root==='string'&&root.length>0&&Buffer.byteLength(root)<=1024&&!root.includes('/')&&!root.includes('\0')&&root!=='.'&&root!=='..'&&Buffer.from(root).toString()===root,'Invalid payload root')
  const rootIdentity=identity(value.rootIdentity),manifestIdentity=identity(value.manifestIdentity)
  assert.equal(Number(rootIdentity.uid),uid);assert.equal(Number(manifestIdentity.uid),uid)
  assert.equal(Number(rootIdentity.mode)&0o170000,0o040000);assert.equal(Number(manifestIdentity.mode)&0o170000,0o100000)
  integer(manifestBytes,1,Number.MAX_SAFE_INTEGER,'manifest bytes');assert.equal(Number(manifestIdentity.size),manifestBytes)
  assert.match(manifestSha256,/^[a-f0-9]{64}$/)
  const supplied=value.namespace
  assert.ok(supplied&&typeof supplied==='object'&&!Array.isArray(supplied))
  assert.deepEqual(Object.keys(supplied).sort(),['metadataSha256',...NUMBERS].sort(),'Namespace fields differ')
  const namespace={metadataSha256:supplied.metadataSha256}
  assert.match(namespace.metadataSha256,/^[a-f0-9]{64}$/)
  for(const key of NUMBERS) { integer(supplied[key],0,Number.MAX_SAFE_INTEGER,key);namespace[key]=supplied[key] }
  assert.ok(namespace.entries>=1&&namespace.entries<=300000&&namespace.directories>=1)
  assert.equal(namespace.entries,namespace.files+namespace.directories+namespace.symlinks)
  assert.equal(namespace.symlinks,0,'Payload scope excludes internal symlinks')
  assert.ok(namespace.metadataBytesPerPass<=4194304&&namespace.legacyCaptureRecordsJsonBytes>=2&&namespace.legacyCaptureRecordsJsonBytes<=4194304)
  assert.ok(namespace.maxFileBytes<=namespace.logicalFileBytes&&manifestBytes<=namespace.maxFileBytes)
  return Object.freeze({sourceRootIndex,root,rootIdentity,manifestIdentity,manifestBytes,manifestSha256,namespace:Object.freeze(namespace)})
}
function projectedNamespace(captured) {
  const digest=createHash('sha256');let bytes=0,maxFileBytes=0
  for(const item of captured.records) {
    const row=item.row
    assert.ok(!Object.hasOwn(row,'symlink'),'Payload scope excludes internal symlinks')
    const line=JSON.stringify({kind:Object.hasOwn(row,'directory')?'directory':'file',path:row.path,identity:item.identity})+'\n'
    const width=Buffer.byteLength(line);assert.ok(width<=65536,'Metadata row exceeds its bound')
    digest.update(line);bytes+=width
    assert.ok(Buffer.byteLength(JSON.stringify(item))<=65536,'Payload record exceeds its bound')
    if(Object.hasOwn(row,'bytes')) maxFileBytes=Math.max(maxFileBytes,row.bytes)
  }
  return {metadataSha256:digest.digest('hex'),metadataBytesPerPass:bytes,legacyCaptureRecordsJsonBytes:captured.retainedRecordsJsonBytes,entries:captured.counts.entries,files:captured.counts.files,directories:captured.counts.directories,symlinks:captured.counts.symlinks,logicalFileBytes:captured.counts.fileBytes,maxFileBytes}
}

// A pure first-party primitive for the separate 245-tool-root preparation.
// The 137,954,692-byte maximum covers exactly two passes of the observed
// 68,977,346 logical file bytes. It does not alter the old 84-root helper.
// Callers must authenticate the complete index/root/identity/manifest/namespace
// tuple against the pinned saved rows and bind the original absolute port base
// and parents before capture. Saved metadata does not establish provenance.
// Ports and the clock
// are trusted tooling; cooperative checks are not a kernel or heap limit.
// The launcher must guard original absolute parents and use the hard watchdog.
export function createToolPayloadCaptureSession(options) {
  assert.ok(options&&typeof options==='object'&&!Array.isArray(options))
  const {uid,maxPortCalls,maxHashBytes,deadlineMs,now}=options
  integer(uid,0,0xffffffff,'owner');integer(maxPortCalls,1,4000000,'port call limit')
  integer(maxHashBytes,0,137954692,'payload hash byte limit');integer(deadlineMs,1,180000,'deadline')
  assert.equal(typeof now,'function');assert.ok(!types.isAsyncFunction(now))
  let portCalls=0,hashCalls=0,hashBytes=0,completedRoots=0,failed=false,failure,active=false
  function checkFailed(){if(failed)throw failure}
  const clock=()=>{checkFailed();const raw=now();checkFailed();const value=synchronous(raw);checkFailed();assert.ok(Number.isFinite(value),'Invalid payload clock');return value}
  const started=clock();let previous=started
  const seen=new Set()
  function deadline() {
    const current=clock();assert.ok(current>=previous,'Payload clock moved backwards');previous=current
    assert.ok(current-started<=deadlineMs,'Payload deadline exceeded')
  }
  function capture(request,ports) {
    checkFailed();let acquired=false
    try {
      assert.equal(active,false,'Payload capture is already active');active=true;acquired=true;deadline()
      const fixed=originalRequest(request,uid),expected=fixed.namespace
      assert.ok(!seen.has(fixed.sourceRootIndex),'Payload root was already captured')
      assert.ok(completedRoots<245,'Payload root count exceeds its bound')
      assert.ok(expected.logicalFileBytes<=Math.floor((maxHashBytes-hashBytes)/2),'Payload hash byte limit cannot cover both passes')
      const io=Object.fromEntries(['stat','names','readLink','hashFile'].map(key=>{
        const method=ports?.[key];assert.equal(typeof method,'function','Missing payload port '+key);assert.ok(!types.isAsyncFunction(method),'Payload ports must be synchronous')
        return [key,method]
      }))
      seen.add(fixed.sourceRootIndex)
      let rootHashBytes=0,rootHashCalls=0
      const wrapped=Object.fromEntries(Object.keys(io).map(key=>[key,(...args)=>{
        deadline()
        assert.ok(portCalls<maxPortCalls,'Payload port call limit exceeded')
        assert.notEqual(key,'readLink','Payload scope excludes internal symlinks')
        if(key==='hashFile') {
          const bytes=args[1];integer(bytes,0,expected.maxFileBytes,'file hash bytes')
          assert.ok(rootHashCalls<2*expected.files&&rootHashBytes+bytes<=2*expected.logicalFileBytes&&hashBytes+bytes<=maxHashBytes,'Payload hash byte or call limit exceeded')
          rootHashCalls++;hashCalls++;rootHashBytes+=bytes;hashBytes+=bytes
        }
        portCalls++
        const raw=io[key](...args);checkFailed();const value=synchronous(raw);checkFailed()
        if(key==='stat'&&args[0]===fixed.root) assert.deepEqual(identity(value),fixed.rootIdentity,'Original payload root identity changed')
        deadline();return value
      }]))
      const captured=captureTreeInventory(wrapped,{root:fixed.root,uid,maxEntries:expected.entries,maxEncodedBytes:expected.legacyCaptureRecordsJsonBytes})
      assert.equal(captured.snapshotComplete,true);assert.equal(captured.toolExecutionAdmitted,false)
      const namespace=projectedNamespace(captured)
      assert.deepEqual(namespace,expected,'Payload namespace differs from the saved census')
      assert.equal(rootHashBytes,2*expected.logicalFileBytes);assert.equal(rootHashCalls,2*expected.files)
      assert.deepEqual(captured.records[0].identity,fixed.rootIdentity)
      const manifest=captured.records.find(item=>item.row.path===fixed.root+'/package.json')
      assert.ok(manifest,'Original package manifest is missing')
      assert.deepEqual(manifest.identity,fixed.manifestIdentity,'Original manifest identity differs')
      assert.equal(manifest.row.bytes,fixed.manifestBytes);assert.equal(manifest.row.sha256,fixed.manifestSha256,'Original manifest hash differs')
      deadline();completedRoots++
      return Object.freeze({sourceRootIndex:fixed.sourceRootIndex,namespace:Object.freeze(namespace),records:captured.records,counts:captured.counts,treeMetadataSha256:captured.metadataSha256,captureComplete:true,atomicSnapshot:false,sourcePayloadProvenanceAttested:false,packageExecutionAdmitted:false,noTotalHeapBoundClaim:true})
    } catch(error) { if(!failed){failed=true;failure=error}throw failure }
    finally { if(acquired)active=false }
  }
  function summary() { return Object.freeze({completedRoots,portCalls,hashCalls,hashBytes,failed}) }
  return Object.freeze({capture,summary})
}

