import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const NS=['metadataSha256','metadataBytesPerPass','legacyCaptureRecordsJsonBytes','entries','files','directories','symlinks','logicalFileBytes','maxFileBytes']
const STATS=['failed','elapsedMs','portCalls','capturePortCalls','hashCalls','hashBytes','completedRoots','originalGuardCalls','capturedIdentityPostcheckCalls','encodedRecordsBytes']
const TOTAL=4194304,SMALL=65536
function integer(v,min,max,label){assert.ok(Number.isSafeInteger(v)&&v>=min&&v<=max,'Invalid '+label);return v}
function keys(v,wanted,label){assert.ok(v&&typeof v==='object'&&!Array.isArray(v),'Invalid '+label);assert.deepEqual(Object.keys(v).sort(),wanted.slice().sort(),'Unexpected '+label+' keys')}
function encoded(v,max,label){const text=JSON.stringify(v);assert.ok(typeof text==='string'&&Buffer.byteLength(text)<=max,label+' exceeds its encoded bound');return text}
function identity(v){
 keys(v,FIELDS,'captured identity')
 for(const key of FIELDS)assert.ok(typeof v[key]==='string'&&v[key].length<=64&&(key.endsWith('Ns')?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(v[key]),'Invalid captured identity field')
 assert.equal(v.uid,'501');integer(Number(v.mode),0,0xffffffff,'captured mode');integer(Number(v.size),0,Number.MAX_SAFE_INTEGER,'captured size')
 return Object.fromEntries(FIELDS.map(key=>[key,v[key]]))
}
function pathValue(path,root){
 assert.ok(typeof path==='string'&&path.length>0&&Buffer.byteLength(path)<=4096&&!path.includes('\0')&&Buffer.from(path).toString()===path,'Invalid captured path')
 assert.ok(path.split('/').every(part=>part&&part!=='.'&&part!=='..'),'Invalid captured path segments')
 assert.ok(path===root||path.startsWith(root+'/'),'Captured path is outside its planned root')
}

// The caller authenticates saved file bytes and normalizes every complete parser
// row to bounded native JSON before calling. The plan is the already verified
// first-party plan. This pure function opens no paths and sanitizes no arbitrary
// object graph. Encoded caps are logical limits, not total-heap bounds.
export function verifyToolPayloadRows(input){
 assert.equal(arguments.length,1);keys(input,['plan','records','rootSummaries','statistics','postcheckPasses'],'payload row verification input')
 const {plan,records,rootSummaries,statistics,postcheckPasses}=input
 assert.ok(plan&&Array.isArray(plan.plans)&&plan.totals);integer(plan.plans.length,1,245,'planned roots')
 assert.ok(Array.isArray(records)&&Array.isArray(rootSummaries));integer(records.length,1,20000,'payload record count');assert.equal(rootSummaries.length,plan.plans.length)
 integer(postcheckPasses,0,2,'captured postcheck passes')
 const recordsDigest=createHash('sha256'),summariesDigest=createHash('sha256');recordsDigest.update('[');summariesDigest.update('[')
 let encodedRecordsBytes=2,encodedRootSummariesBytes=2,offset=0,capturePortCalls=0
 const totals={roots:plan.plans.length,entries:0,files:0,directories:0,symlinks:0,logicalFileBytes:0,maxFileBytes:0,metadataBytesPerPassSum:0,legacyCaptureRecordsJsonBytesSum:0,maxLegacyCaptureRecordsJsonBytes:0,hashCallsPerActor:0,hashBytesPerActor:0,hashBytesCombined:0,originalDirectories:plan.totals.originalDirectories,rootManifests:plan.plans.length}
 integer(totals.originalDirectories,1,20000,'original directory count')
 const sourceRootIndexes=[],seenIndexes=new Set()
 for(const [ordinal,p]of plan.plans.entries()){
  integer(p.sourceNodeIndex,0,261,'source root index');assert.ok(!seenIndexes.has(p.sourceNodeIndex),'Duplicate planned source index');seenIndexes.add(p.sourceNodeIndex);sourceRootIndexes.push(p.sourceNodeIndex)
  pathValue(p.root,p.root);const expected=p.request.namespace;keys(expected,NS,'planned namespace');assert.match(expected.metadataSha256,/^[a-f0-9]{64}$/)
  for(const key of NS.filter(key=>key!=='metadataSha256'))integer(expected[key],0,Number.MAX_SAFE_INTEGER,'planned namespace '+key)
  integer(expected.entries,1,20000,'root entries');assert.equal(expected.entries,expected.files+expected.directories);assert.equal(expected.symlinks,0)
  const summary=rootSummaries[ordinal];keys(summary,['sourceRootIndex','namespace','treeMetadataSha256','hashCalls','hashBytes','portCalls'],'root summary')
  encoded(summary,SMALL,'Complete root summary');assert.equal(summary.sourceRootIndex,p.sourceNodeIndex);assert.deepEqual(summary.namespace,expected);assert.match(summary.treeMetadataSha256,/^[a-f0-9]{64}$/)
  assert.equal(summary.hashCalls,2*expected.files);assert.equal(summary.hashBytes,2*expected.logicalFileBytes);integer(summary.portCalls,1,2000000,'root capture port calls');capturePortCalls+=summary.portCalls
  const summaryText=JSON.stringify(summary);encodedRootSummariesBytes+=Buffer.byteLength(summaryText)+(ordinal?1:0);assert.ok(encodedRootSummariesBytes<=TOTAL,'Root summaries exceed their encoded bound');if(ordinal)summariesDigest.update(',');summariesDigest.update(summaryText)
  const metadata=createHash('sha256'),seen=new Set();let metadataBytes=0,legacyBytes=2,files=0,directories=0,fileBytes=0,maxFileBytes=0,manifestCount=0
  for(let local=0;local<expected.entries;local++){
   assert.ok(offset<records.length,'Missing captured payload record')
   const record=records[offset];keys(record,['sourceRootIndex','row','identity'],'captured record');assert.equal(record.sourceRootIndex,p.sourceNodeIndex,'Captured record source index or order differs')
   const text=encoded(record,SMALL,'Complete captured record');encodedRecordsBytes+=Buffer.byteLength(text)+(offset?1:0);assert.ok(encodedRecordsBytes<=TOTAL,'Captured records exceed their encoded bound');if(offset)recordsDigest.update(',');recordsDigest.update(text);offset++
   const row=record.row,id=identity(record.identity);pathValue(row.path,p.root);assert.ok(!seen.has(row.path),'Duplicate captured payload path');seen.add(row.path)
   integer(row.mode,0,0xffffffff,'row mode');assert.equal(String(row.mode),id.mode);assert.equal(row.mode&0o022,0,'Captured entry is group or other writable')
   const directory=Object.hasOwn(row,'directory')
   if(directory){keys(row,['path','directory','mode'],'directory row');assert.equal(row.directory,true);assert.equal(row.mode&0o170000,0o040000);directories++}
   else{keys(row,['path','bytes','sha256','mode'],'file row');assert.equal(row.mode&0o170000,0o100000);integer(row.bytes,0,expected.maxFileBytes,'file bytes');assert.equal(id.size,String(row.bytes));assert.match(row.sha256,/^[a-f0-9]{64}$/);files++;fileBytes+=row.bytes;maxFileBytes=Math.max(maxFileBytes,row.bytes)}
   if(local===0){assert.equal(row.path,p.root);assert.equal(row.directory,true);assert.deepEqual(record.identity,p.identity)}
   // Captured labels are relative; the authenticated plan retains the original
   // absolute manifest path. Bind each within its own path domain.
   if(row.path===p.root+'/package.json'){manifestCount++;assert.equal(directory,false);assert.equal(p.manifest.path,p.sourcePackageRoot+'/package.json');assert.deepEqual(record.identity,p.manifest.identity);assert.equal(row.bytes,p.manifest.bytes);assert.equal(row.sha256,p.manifest.sha256)}
   const line=encoded({kind:directory?'directory':'file',path:row.path,identity:id},SMALL,'Complete metadata line')+'\n';metadata.update(line);metadataBytes+=Buffer.byteLength(line)
   legacyBytes+=Buffer.byteLength(encoded({row,identity:record.identity},SMALL,'Complete legacy record'))+(local?1:0)
  }
  assert.equal(manifestCount,1,'Root must contain its original manifest')
  assert.deepEqual({metadataSha256:metadata.digest('hex'),metadataBytesPerPass:metadataBytes,legacyCaptureRecordsJsonBytes:legacyBytes,entries:expected.entries,files,directories,symlinks:0,logicalFileBytes:fileBytes,maxFileBytes},expected,'Captured payload metadata differs from the saved namespace')
  totals.entries+=expected.entries;totals.files+=files;totals.directories+=directories;totals.logicalFileBytes+=fileBytes;totals.maxFileBytes=Math.max(totals.maxFileBytes,maxFileBytes);totals.metadataBytesPerPassSum+=metadataBytes;totals.legacyCaptureRecordsJsonBytesSum+=legacyBytes;totals.maxLegacyCaptureRecordsJsonBytes=Math.max(totals.maxLegacyCaptureRecordsJsonBytes,legacyBytes);totals.hashCallsPerActor+=2*files;totals.hashBytesPerActor+=2*fileBytes
 }
 assert.equal(offset,records.length,'Extra captured payload records');totals.hashBytesCombined=2*totals.hashBytesPerActor;assert.deepEqual(totals,plan.totals,'Captured totals differ from the authenticated plan')
 keys(statistics,STATS,'payload statistics');assert.equal(statistics.failed,false);assert.equal(statistics.completedRoots,plan.plans.length);assert.equal(statistics.hashCalls,totals.hashCallsPerActor);assert.equal(statistics.hashBytes,totals.hashBytesPerActor);integer(statistics.hashBytes,0,137954692,'actor hash bytes')
 const postchecks=postcheckPasses*records.length;assert.equal(statistics.capturedIdentityPostcheckCalls,postchecks);integer(postchecks,0,20000,'captured identity postchecks')
 assert.equal(statistics.capturePortCalls,capturePortCalls);assert.equal(statistics.portCalls,capturePortCalls+postchecks);integer(statistics.portCalls,1,2000000,'aggregate port calls');integer(statistics.originalGuardCalls,0,20000,'original guard calls');assert.equal(statistics.encodedRecordsBytes,encodedRecordsBytes);assert.ok(typeof statistics.elapsedMs==='number'&&Number.isFinite(statistics.elapsedMs)&&statistics.elapsedMs>=0&&statistics.elapsedMs<=60000,'Invalid payload elapsed time')
 recordsDigest.update(']');summariesDigest.update(']')
 return Object.freeze({recordsSha256:recordsDigest.digest('hex'),rootSummariesSha256:summariesDigest.digest('hex'),encodedRecordsBytes,encodedRootSummariesBytes,totals:Object.freeze(totals),sourceRootIndexes:Object.freeze(sourceRootIndexes),verified:true,actualTargetFilesystemQueried:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})
}
