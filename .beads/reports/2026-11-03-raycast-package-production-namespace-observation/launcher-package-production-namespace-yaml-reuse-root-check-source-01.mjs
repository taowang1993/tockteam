import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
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

const gitConfig={"path":"/Users/taowang/projects/tockteam/.git/config","bytes":1257,"sha256":"75738af72510098712bfa54c54e130401f02debccc91842f05ee0b0e08ca27ab","identity":{"dev":"16777234","ino":"330292769","uid":"501","mode":"33188","size":"1257","mtimeNs":"1790957222709405896","ctimeNs":"1790957222709473146"}};
const gitEnvironment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_SYSTEM:'/dev/null',GIT_ATTR_NOSYSTEM:'1',GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',GIT_OPTIONAL_LOCKS:'0'};
const gitBase=['--no-pager','--no-optional-locks','--literal-pathspecs','--git-dir='+join(repo,'.git'),'--work-tree='+repo,'-c','core.fsmonitor=false','-c','core.untrackedCache=false','-c','core.hooksPath=/dev/null','-c','core.attributesFile=/dev/null','-c','core.pager=cat','-c','color.ui=false'];
function checkGitConfig(){const f=checkedFile(gitConfig.path,65536);assert.equal(f.bytes,gitConfig.bytes);assert.equal(f.sha256,gitConfig.sha256);assert.deepEqual(f.identity,gitConfig.identity)}
function git(args,maxBuffer=65536,extraEnv={}){checkGitConfig();const result=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:{...gitEnvironment,...extraEnv},maxBuffer,timeout:30000});checkGitConfig();return result}


const pin={"name":"launcher-package-production-namespace-yaml-reuse-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-yaml-reuse-candidate-01.json","bytes":28955,"sha256":"aef7a8c5de23ec9240e6640415fe572431fa13cbb3bd52614f3245a03768fe39","identity":{"dev":"16777234","ino":"521910859","uid":"501","mode":"33152","size":"28955","mtimeNs":"1793695933938256687","ctimeNs":"1793695933938256687"}},FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'];
function check(p){const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const joinData=JSON.parse(check(pin).content);assert.equal(joinData.inputPins.length,5);const inputs=joinData.inputPins,ns=JSON.parse(check(inputs[0]).content),nsTerminal=JSON.parse(check(inputs[1]).content),old=JSON.parse(check(inputs[2]).content),oldTerminal=JSON.parse(check(inputs[3]).content),roots=JSON.parse(check(inputs[4]).content);
assert.deepEqual(nsTerminal.candidate,inputs[0]);assert.equal(nsTerminal.finiteNamespaceMetadataAccepted,true);assert.deepEqual(oldTerminal.dataset,inputs[2]);assert.equal(oldTerminal.actualCallerStatus,0);assert.equal(oldTerminal.actualWorkerStatus,0);assert.equal(oldTerminal.producerReplayed,false);assert.deepEqual(ns.config.roots,inputs[4]);
assert.equal(old.controls.length,1);assert.equal(old.records.length,45);const control=old.controls[0],r=roots.rows[9],n=ns.rows[9],rootIdentity=Object.fromEntries(FIELDS.map((f,i)=>[f,r[6][i]])),sourcePath=join(roots.sourcePrefix,r[5]);assert.equal(r[0],'js-yaml@4.3.1');assert.equal(r[1],'js-yaml');assert.equal(r[2],'4.3.1');assert.equal(control.sourceRoot.path,sourcePath);assert.deepEqual(control.sourceRoot.identity,rootIdentity);
const digest=createHash('sha256'),counts={entries:0,files:0,directories:0,symlinks:0,fileBytes:0},authority=[];let metadataBytes=0;
for(let i=0;i<old.records.length;i++){
 const {row,identity:id}=old.records[i];assert.deepEqual(Reflect.ownKeys(id).sort(),FIELDS.slice().sort());for(const f of FIELDS)assert.equal(typeof id[f],'string');
 const kind=row.directory===true?'directory':Object.hasOwn(row,'symlink')?'symlink':'file',item=kind==='symlink'?{kind,path:row.path,identity:id,literalTarget:row.symlink}:{kind,path:row.path,identity:id},encoded=Buffer.from(JSON.stringify(item)+'\n');digest.update(encoded);metadataBytes+=encoded.length;counts.entries++;
 if(kind==='directory')counts.directories++;else if(kind==='symlink')counts.symlinks++;else{counts.files++;counts.fileBytes+=row.bytes;assert.match(row.sha256,/^[a-f0-9]{64}$/);authority.push({recordIndex:i,path:row.path,bytes:row.bytes,sha256:row.sha256,mode:row.mode,identity:id})}
}
const metadataSha256=digest.digest('hex'),width=Buffer.byteLength(JSON.stringify(old.records));assert.equal(metadataSha256,n[1]);assert.equal(metadataBytes,n[2]);assert.equal(width,n[3]);assert.deepEqual(counts,control.counts);assert.deepEqual(counts,oldTerminal.counts);assert.equal(control.retainedRecordsJsonBytes,width);
assert.deepEqual(joinData.savedYamlInventory.records,old.records);assert.deepEqual(joinData.savedPayloadHashAuthority.rows,authority);assert.equal(authority.length,37);assert.equal(joinData.savedPayloadHashAuthority.files,37);
assert.deepEqual(joinData.currentNamespaceRoot,{sourceRootIndex:9,snapshotKey:r[0],declaredName:r[1],declaredVersion:r[2],sourcePath,identity:rootIdentity,metadataSha256:n[1],entries:n[4],files:n[5],directories:n[6],symlinks:n[7],logicalFileBytes:n[8],legacyCaptureRecordsJsonBytes:n[3]});
assert.equal(joinData.savedYamlInventory.canonicalNamespaceMetadataSha256,metadataSha256);assert.equal(joinData.savedYamlInventory.namespaceCandidateMetadataSha256,metadataSha256);assert.equal(joinData.savedYamlInventory.expectedNamespaceMetadataSha256,metadataSha256);assert.equal(joinData.savedYamlInventory.legacyRecordsJsonBytes,width);assert.deepEqual(joinData.savedYamlInventory.counts,counts);
const remaining={roots:0,entries:0,files:0,directories:0,symlinks:0,logicalFileBytes:0,legacyCaptureRecordsJsonBytesSum:0};
for(const row of ns.rows)if(row[0]!==9){remaining.roots++;remaining.entries+=row[4];remaining.files+=row[5];remaining.directories+=row[6];remaining.symlinks+=row[7];remaining.logicalFileBytes+=row[8];remaining.legacyCaptureRecordsJsonBytesSum+=row[3]}
const {derivedBy,matchesExpected,...claimedRemaining}=joinData.remainingNewPayloadScope;assert.deepEqual(claimedRemaining,remaining);assert.equal(matchesExpected,true);assert.deepEqual(remaining,{roots:84,entries:4514,files:4126,directories:388,symlinks:0,logicalFileBytes:16092368,legacyCaptureRecordsJsonBytesSum:1431392});
for(const [k,v] of Object.entries(joinData.matchChecks))assert.equal(v,true);
assert.equal(joinData.flags.savedYamlInventoryMatchedCurrentMetadata,true);for(const k of ['payloadRehashed','actualDependencyResolution','sourcePayloadProvenanceAttested','sourceProjectionAdmitted','productionClosureAdmitted','packageExecutionAdmitted','wholeGoalComplete','newPayloadCaptureGo','newNamespaceObservedThisTask'])assert.equal(joinData.flags[k],false);
assert.equal(joinData.savedPayloadHashAuthority.contentRehashed,false);assert.equal(joinData.savedPayloadHashAuthority.contentOriginAttested,false);
for(const p of [...inputs,pin])check(p);
const receipt=saveNew('launcher-package-production-namespace-yaml-reuse-root-check-01.json',JSON.stringify({schema:'launcher-package-production-namespace-yaml-reuse-root-check/v1',candidate:pin,inputPins:inputs,rootIndex:9,sourcePath,rootIdentity,canonicalMetadataSha256:metadataSha256,metadataBytes,legacyJsonBytes:width,counts,savedPayloadHashes:37,savedPayloadAuthorityRowsSha256:hash(Buffer.from(JSON.stringify(authority))),everyOriginalRecordAndSavedPayloadHashCompared:true,remainingNewPayloadScope:remaining,acceptedSavedMetadataJoin:true,payloadRehashed:false,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,productionClosureAdmitted:false,newPayloadCaptureGo:false,packageExecutionAdmitted:false,wholeGoalComplete:false},null,2)+'\n');console.log(JSON.stringify({receipt,counts,metadataSha256,width,remaining,savedPayloadOnly:true,noSourceOrProducerReplay:true}));
