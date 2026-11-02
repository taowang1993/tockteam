import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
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


const {fchmodSync,readlinkSync}=await import('node:fs');
const role="electron-builder",head="33f6b93cee29563b2f03fb3b114d109cc6cc9eb9",metaPin={"name":"launcher-mac-package-local-tool-metadata-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-mac-package-local-tool-metadata-01.json","bytes":4866,"sha256":"19abffb6ef302033550cffbb450ef68a6d9600884a7568345954c8c3d7251012","identity":{"dev":"16777234","ino":"521811466","uid":"501","mode":"33152","size":"4866","mtimeNs":"1793614521825979707","ctimeNs":"1793614521825979707"}},layoutPin={"name":"launcher-package-tool-candidate-layout-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-candidate-layout-01.json","bytes":20478,"sha256":"d23005b1e8cc699dd5fa33e69f9887e3bce4a7f17f6dbf07d5acd50e707fe737","identity":{"dev":"16777234","ino":"521833535","uid":"501","mode":"33152","size":"20478","mtimeNs":"1793629660262287977","ctimeNs":"1793629660262287977"}},codePins=[{"name":"launcher-package-capture-tree-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-capture-tree-01.mjs","bytes":7180,"sha256":"ff65833d3970e2cef03147e05c0aefa493000da937e637c84f060100ed34ab0d","identity":{"dev":"16777234","ino":"521833727","uid":"501","mode":"33152","size":"7180","mtimeNs":"1793630183709529755","ctimeNs":"1793630183709529755"}},{"name":"launcher-package-tree-verifier-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tree-verifier-01.mjs","bytes":14360,"sha256":"8cf7c7982d63b2bb766073691fe100750282cd1c689d5ddb8b9f177b4e99b4c2","identity":{"dev":"16777234","ino":"521812408","uid":"501","mode":"33152","size":"14360","mtimeNs":"1793616418298784799","ctimeNs":"1793616418298784799"}},{"name":"launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-tree-node-ports-01.mjs"}],nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}};
const datasetName='launcher-package-tool-'+role+'-candidate-01.json',resultName='launcher-package-tool-'+role+'-candidate-result-01.json';
for(const name of [datasetName,resultName])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'});
for(const key of Object.keys(process.env))assert.ok(['HOME','PATH','LANG','LC_ALL','NODE_DISABLE_COMPILE_CACHE','__CF_USER_TEXT_ENCODING'].includes(key));
assert.equal(process.env.HOME,'/Users/taowang');assert.equal(process.env.NODE_DISABLE_COMPILE_CACHE,'1');
function check(p){const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const meta=JSON.parse(check(metaPin).content),layout=JSON.parse(check(layoutPin).content),tool=meta.observed.find(t=>t.name===role),selected=layout.layouts.find(t=>t.tool===role);assert.ok(tool&&selected);
assert.equal(selected.folder,dirname(tool.package.path));assert.equal(basename(selected.folder),role);assert.equal(selected.declaredVersion,tool.version);
for(const p of codePins)check(p);const n=checkedFile(nodePin.path,nodePin.bytes,false);assert.equal(n.bytes,nodePin.bytes);assert.equal(n.sha256,nodePin.sha256);assert.deepEqual(n.identity,nodePin.identity);
const {captureTreeInventory}=await import(pathToFileURL(codePins[0].path).href),{createNodeInventoryPorts}=await import(pathToFileURL(codePins[2].path).href);
const base=dirname(selected.folder),baseStat=lstatSync(base,{bigint:true}),baseIdentity=full(baseStat);
assert.equal(realpathSync(base),base);assert.ok(baseStat.isDirectory()&&!baseStat.isSymbolicLink()&&baseStat.uid===501n&&(Number(baseStat.mode)&0o022)===0);
const ports=createNodeInventoryPorts(base),known=[{path:role,identity:selected.identity},...selected.top.details.map(d=>({path:role+'/'+d.name,identity:d.identity,literal:d.literal})),...(selected.dist?.details??[]).map(d=>({path:role+'/dist/'+d.name,identity:d.identity,literal:d.literal}))];
function guardKnown(){
 assert.equal(realpathSync(base),base);assert.deepEqual(full(lstatSync(base,{bigint:true})),baseIdentity);
 const alias=lstatSync(tool.alias.path,{bigint:true});assert.ok(alias.isSymbolicLink());assert.deepEqual(full(alias),tool.alias.identity);assert.equal(readlinkSync(tool.alias.path),tool.alias.literalTarget);assert.equal(realpathSync(tool.alias.path),selected.folder);check(tool.package);
 for(const k of known){assert.deepEqual(ports.stat(k.path),k.identity,'Previously observed tool metadata changed');if(k.literal!==undefined)assert.equal(ports.readLink(k.path),k.literal)}
}
guardKnown();
const limits={selectedRecordsJsonBytes:4*1024*1024-262144,maxSingleFileBytes:512*1024*1024,maxTotalPayloadHashBytes:2*1024*1024*1024,externalWallMs:600000};
let payloadHashBytes=0,payloadHashCalls=0;
const measuredPorts={...ports,hashFile(path,bytes,id){
 assert.ok(bytes<=limits.maxSingleFileBytes,'Candidate file exceeds its byte admission');assert.ok(payloadHashBytes+bytes<=limits.maxTotalPayloadHashBytes,'Candidate payload hashing exceeds its byte admission');
 payloadHashBytes+=bytes;payloadHashCalls++;return ports.hashFile(path,bytes,id)
}};
process.stderr.write(JSON.stringify({phase:role,status:'capturing',readOnlyCandidate:true})+'\n');
const captured=captureTreeInventory(measuredPorts,{root:role,uid:501,maxEncodedBytes:limits.selectedRecordsJsonBytes});
assert.equal(captured.snapshotComplete,true);assert.equal(captured.toolExecutionAdmitted,false);assert.equal(payloadHashBytes,2*captured.counts.fileBytes);assert.equal(payloadHashCalls,2*captured.counts.files);guardKnown();
function guardCaptured(){guardKnown();for(const item of captured.records){assert.deepEqual(ports.stat(item.row.path),item.identity,'Captured input changed after verification');if(Object.hasOwn(item.row,'symlink'))assert.equal(ports.readLink(item.row.path),item.row.symlink)}}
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
const prefix={schema:'launcher-package-tool-candidate-tree/v1',state:'Provisional Until Observed Successful External Terminal',head,role,scope:'Exact package root only; not complete tool dependency graph',sourceRoot:{path:selected.folder,identity:selected.identity},base:{path:base,identity:baseIdentity},package:tool.package,sourceMetadata:metaPin,sourceLayout:layoutPin,codePins,nodePin,limits,counts:captured.counts,metadataSha256:captured.metadataSha256,retainedRecordsJsonBytes:captured.retainedRecordsJsonBytes,snapshotComplete:true,toolExecutionAdmitted:false,payloadHashBytes,payloadHashCalls};
function* chunks(){
 yield JSON.stringify(prefix).slice(0,-1)+',"records":[';
 for(let i=0;i<captured.records.length;i++)yield(i?',':'')+JSON.stringify(captured.records[i]);
 yield ']}\n'
}
guardCaptured();const dataset=streamNew(datasetName,chunks(),4*1024*1024);guardCaptured();
for(const p of [metaPin,layoutPin,...codePins])check(p);assert.deepEqual(full(lstatSync(nodePin.path,{bigint:true})),nodePin.identity);
const result=saveNew(resultName,JSON.stringify({schema:'launcher-package-tool-candidate-result/v1',state:'Provisional Until Observed Successful External Terminal',head,role,dataset,sourceRoot:prefix.sourceRoot,base:prefix.base,package:tool.package,sourceMetadata:metaPin,sourceLayout:layoutPin,codePins,nodePin,limits,counts:captured.counts,metadataSha256:captured.metadataSha256,retainedRecordsJsonBytes:captured.retainedRecordsJsonBytes,payloadHashBytes,payloadHashCalls,allKnownAndCapturedIdentitiesStableAfterWrite:true,snapshotComplete:true,toolExecutionAdmitted:false,noToolOrPackageOwnerGoAcquisitionBuilderSigningAppInstalledEffects:true,wholeGoalComplete:false},null,2)+'\n');
process.stderr.write(JSON.stringify({phase:role,status:'candidate-saved',counts:captured.counts,executionAdmitted:false})+'\n');
process.stdout.write(JSON.stringify({result,dataset,counts:captured.counts,executionAdmitted:false})+'\n');
