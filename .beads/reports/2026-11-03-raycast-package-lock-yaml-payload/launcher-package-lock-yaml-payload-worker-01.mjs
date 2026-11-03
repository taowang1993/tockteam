import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 1)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, ['--input-type=module'])
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const helperName = 'saved-menu-snapshot-custody-prepare.mjs'
const helperPath = join(work, helperName)
const helperSha = 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b'
const folderIdentity = () => {
  assert.equal(realpathSync(work), work)
  const stat = lstatSync(work, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
}
const bootstrapFolder = folderIdentity()
function bootstrapHelper() {
  assert.deepEqual(folderIdentity(), bootstrapFolder)
  assert.equal(realpathSync(helperPath), helperPath)
  const before = lstatSync(helperPath, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0)
  assert.equal(before.size, 12476n)
  const identity = full(before), fd = openSync(helperPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const errors = []
  try {
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(12477)
    let total = 0
    while (total < buffer.length) {
      const count = readSync(fd, buffer, total, buffer.length - total, null)
      if (count === 0) break
      total += count
    }
    assert.equal(total, 12476); assert.equal(hash(buffer.subarray(0, total)), helperSha)
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(full(lstatSync(helperPath, { bigint: true })), identity)
    assert.deepEqual(folderIdentity(), bootstrapFolder)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Helper preflight and close failed', { cause: errors[0] })
  return identity
}
const helperIdentity = bootstrapHelper()
const { checkedFile, directoryPin } = await import(pathToFileURL(helperPath).href)
assert.deepEqual(bootstrapHelper(), helperIdentity)


function saveNew(name, content) {
 assert.ok(typeof name==='string'&&!name.includes('/')&&!name.includes('\n'))
 const bytes=Buffer.from(content),path=join(work,name)
 assert.ok(bytes.length<=65536);assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const pin=directoryPin(work),fd=openSync(path,'wx',0o600),errors=[]
 let identity
 try {writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Create and close failed',{cause:errors[0]})
 const saved=checkedFile(path,65536);assert.ok(saved.content.equals(bytes));assert.deepEqual(saved.identity,identity)
 assert.deepEqual(directoryPin(work),pin);assert.equal(Number(saved.identity.mode)&0o777,0o600)
 return {name,path,bytes:saved.bytes,sha256:saved.sha256,identity:saved.identity}
}


const {fchmodSync}=await import('node:fs')
const head="c0660a494d2f4cf8b460824b7c4b2df7f65239cb",role='js-yaml',selectionPin={"name":"launcher-package-lock-yaml-parser-selection-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-lock-yaml-parser-selection-01.json","bytes":4235,"sha256":"0551e08e5af4ce99c718bbf6c35e4cda3930c10c0e6f2763cd240f0ed2243227","identity":{"dev":"16777234","ino":"521888376","uid":"501","mode":"33152","size":"4235","mtimeNs":"1793676105090362549","ctimeNs":"1793676105090362549"}},codePins=[{"name":"launcher-package-capture-tree-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-capture-tree-01.mjs","bytes":7180,"sha256":"ff65833d3970e2cef03147e05c0aefa493000da937e637c84f060100ed34ab0d","identity":{"dev":"16777234","ino":"521833727","uid":"501","mode":"33152","size":"7180","mtimeNs":"1793630183709529755","ctimeNs":"1793630183709529755"}},{"name":"launcher-package-tree-verifier-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tree-verifier-01.mjs","bytes":14360,"sha256":"8cf7c7982d63b2bb766073691fe100750282cd1c689d5ddb8b9f177b4e99b4c2","identity":{"dev":"16777234","ino":"521812408","uid":"501","mode":"33152","size":"14360","mtimeNs":"1793616418298784799","ctimeNs":"1793616418298784799"}},{"name":"launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-tree-node-ports-01.mjs"}],nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}}
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const selection=JSON.parse(check(selectionPin).content.toString())
assert.equal(selection.schema,'launcher-package-lock-yaml-parser-selection/v1');assert.equal(selection.head,head);assert.equal(selection.libraryExecutionAdmitted,false)
const root=selection.package.path,base=selection.base.path
assert.equal(basename(root),role);assert.equal(dirname(root),base);assert.equal(selection.package.declarations.version,'4.3.1')
for(const p of codePins)check(p);check(nodePin,false);check(selection.source,false)
const {captureTreeInventory}=await import(pathToFileURL(codePins[0].path).href),{createNodeInventoryPorts}=await import(pathToFileURL(codePins[2].path).href)
const ports=createNodeInventoryPorts(base),limits={maxEntries:512,maxEncodedRecordsBytes:262144,maxSingleFileBytes:1048576,maxTotalPayloadHashBytes:4194304,maxDatasetBytes:327680,wallMs:90000}
assert.deepEqual(selection.proposedCaptureBounds,limits)
function guardKnown(){
 check(selectionPin);check(selection.source,false)
 for(const row of [{path:root,identity:selection.package.rootIdentity},selection.base]){const s=lstatSync(row.path,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===501n&&(Number(s.mode)&0o022)===0);assert.equal(realpathSync(row.path),row.path);assert.deepEqual(full(s),row.identity)}
 for(const p of selection.knownFiles){assert.ok(p.path.startsWith(root+'/'));check(p)}
 for(const p of codePins)check(p)
 assert.deepEqual(bootstrapHelper(),helperIdentity)
}
guardKnown()
const datasetName='launcher-package-lock-yaml-payload-candidate-01.json',resultName='launcher-package-lock-yaml-payload-result-01.json'
for(const name of [datasetName,resultName])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
let payloadHashBytes=0,payloadHashCalls=0
const measuredPorts={...ports,hashFile(path,bytes,id){
 assert.ok(bytes<=limits.maxSingleFileBytes&&payloadHashBytes+bytes<=limits.maxTotalPayloadHashBytes,'Parser candidate hash byte bound exceeded')
 payloadHashBytes+=bytes;payloadHashCalls++;return ports.hashFile(path,bytes,id)
}}
process.stderr.write(JSON.stringify({phase:'capturing-fixed-lock-parser-payload-as-data',root,executionAdmitted:false})+'\n')
const captured=captureTreeInventory(measuredPorts,{root:role,uid:501,maxEntries:limits.maxEntries,maxEncodedBytes:limits.maxEncodedRecordsBytes})
assert.equal(captured.snapshotComplete,true);assert.equal(captured.toolExecutionAdmitted,false);assert.equal(payloadHashBytes,2*captured.counts.fileBytes);assert.equal(payloadHashCalls,2*captured.counts.files)
function guardCaptured(){guardKnown();for(const item of captured.records){assert.deepEqual(ports.stat(item.row.path),item.identity);if(Object.hasOwn(item.row,'symlink'))assert.equal(ports.readLink(item.row.path),item.row.symlink)}}
function streamNew(name,chunks,maximum){
 const path=join(work,name),folder=directoryPin(work);assert.throws(()=>lstatSync(path),{code:'ENOENT'});
 const fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW|constants.O_NONBLOCK,0o600),errors=[],digest=createHash('sha256');let total=0,identity;
 try{
  const s=fstatSync(fd,{bigint:true});assert.ok(s.isFile()&&s.uid===501n);assert.equal(s.nlink,1n);assert.equal(s.size,0n);fchmodSync(fd,0o600);identity=full(fstatSync(fd,{bigint:true}));
  for(const value of chunks){
   const bytes=Buffer.from(value);assert.ok(bytes.length<=65536&&total+bytes.length<=maximum);assert.deepEqual(directoryPin(work),folder);assert.deepEqual(full(fstatSync(fd,{bigint:true})),identity);assert.deepEqual(full(lstatSync(path,{bigint:true})),identity);assert.equal(lstatSync(path,{bigint:true}).nlink,1n);
   writeFileSync(fd,bytes);digest.update(bytes);total+=bytes.length;identity=full(fstatSync(fd,{bigint:true}));assert.equal(identity.size,String(total));assert.deepEqual(full(lstatSync(path,{bigint:true})),identity)
  }
  fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))
 }catch(e){errors.push(e)}
 try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length)throw new AggregateError(errors,'Candidate dataset write or close failed; preserve partial output');
 const sha256=digest.digest('hex'),readback=checkedFile(path,Math.max(1,total),false);assert.equal(readback.bytes,total);assert.equal(readback.sha256,sha256);assert.deepEqual(readback.identity,identity);assert.equal(lstatSync(path,{bigint:true}).nlink,1n);assert.deepEqual(directoryPin(work),folder);
 return{name,path,bytes:total,sha256,identity}
}

const control={schema:'launcher-package-lock-yaml-payload-control/v1',head,role,sourceRoot:{path:root,identity:selection.package.rootIdentity},base:selection.base,sourceSelection:selectionPin,codePins,nodePin,limits,counts:captured.counts,metadataSha256:captured.metadataSha256,retainedRecordsJsonBytes:captured.retainedRecordsJsonBytes,payloadHashBytes,payloadHashCalls,snapshotComplete:true,rawLiteralLinksOnly:true,libraryExecutionAdmitted:false,actualPackageOwnerGo:false,packageExecutionAdmitted:false,wholeGoalComplete:false}
assert.ok(Buffer.byteLength(JSON.stringify(control))<=65536)
function* chunks(){
 yield '{"schema":"launcher-package-lock-yaml-payload-candidate/v1","controls":['+JSON.stringify(control)+'],"records":['
 for(let i=0;i<captured.records.length;i++)yield(i?',':'')+JSON.stringify(captured.records[i])
 yield ']}\n'
}
guardCaptured();const dataset=streamNew(datasetName,chunks(),limits.maxDatasetBytes);guardCaptured()
assert.deepEqual(full(lstatSync(nodePin.path,{bigint:true})),nodePin.identity)
const result=saveNew(resultName,JSON.stringify({schema:'launcher-package-lock-yaml-payload-result/v1',head,dataset,sourceRoot:control.sourceRoot,base:selection.base,sourceSelection:selectionPin,codePins,nodePin,limits,counts:captured.counts,metadataSha256:captured.metadataSha256,retainedRecordsJsonBytes:captured.retainedRecordsJsonBytes,payloadHashBytes,payloadHashCalls,snapshotComplete:true,allKnownAndCapturedIdentitiesStableAfterWrite:true,libraryExecutionAdmitted:false,actualPackageOwnerGo:false,packageExecutionAdmitted:false,wholeGoalComplete:false},null,2)+'\n')
guardCaptured()
console.log(JSON.stringify({result,dataset,counts:captured.counts,metadataSha256:captured.metadataSha256,retainedRecordsJsonBytes:captured.retainedRecordsJsonBytes,payloadHashBytes,payloadHashCalls,snapshotComplete:true,allKnownAndCapturedIdentitiesStableAfterWrite:true,libraryExecutionAdmitted:false,packageExecutionAdmitted:false}))
