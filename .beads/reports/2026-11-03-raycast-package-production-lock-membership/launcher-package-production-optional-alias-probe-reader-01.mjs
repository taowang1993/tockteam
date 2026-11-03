import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, posix } from 'node:path'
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


const {readlinkSync}=await import('node:fs');
const inputPin={"name":"launcher-package-production-optional-alias-probe-inputs-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-optional-alias-probe-inputs-01.json","bytes":18595,"sha256":"b080f2b279666f26b599b2e4c85f4db2d2f112c2286617ceaaaa2abb141a5240","identity":{"dev":"16777234","ino":"521901422","uid":"501","mode":"33152","size":"18595","mtimeNs":"1793685470031916484","ctimeNs":"1793685470031916484"}},codePins=[{"name":"launcher-package-declared-graph-node-ports-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-declared-graph-node-ports-01.mjs","bytes":7833,"sha256":"c3174f608d45bed15a63f862fbde07a7e106e597648c8789e25a643ae1a7b7d5","identity":{"dev":"16777234","ino":"521876086","uid":"501","mode":"33152","size":"7833","mtimeNs":"1793667336134171807","ctimeNs":"1793667336134171807"}},{"name":"launcher-package-captured-read-set-verifier-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-captured-read-set-verifier-01.mjs","bytes":3239,"sha256":"4a73c2bd86ba8d84ac6a8907cc88126670a2a73a50727c3cb9f8a01920ed7215","identity":{"dev":"16777234","ino":"521882463","uid":"501","mode":"33152","size":"3239","mtimeNs":"1793672801621381724","ctimeNs":"1793672801621381724"}},{"name":"launcher-package-captured-identity-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-captured-identity-01.mjs","bytes":419,"sha256":"f9bc2c32c5cbe16f0aec67b69fac49a4bb773cc94a9de77ea3850235a74a9c6d","identity":{"dev":"16777234","ino":"521879293","uid":"501","mode":"33152","size":"419","mtimeNs":"1793668634695328181","ctimeNs":"1793668634695328181"}}],nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},head='c86c34ee47b7e6ce8f6e80912684fd195292a915';
const limits={inputBytes:65536,metadataSourceBytes:4194304,manifestBytes:65536,aliasBytes:4096,nodeCount:2,baselineRows:9,totalRows:10,outputBytes:65536,wallMs:90000};
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f;}
const input=JSON.parse(check(inputPin).content),b=input.selectedBaselines,prefix='/Users/taowang/projects/tockteam/node_modules/.pnpm',parent=b.productionForestDebugNode51.row,target=b.builderSupportsColorNode.row;
assert.equal(input.schema,'launcher-package-production-optional-alias-probe-inputs/v1');assert.equal(input.actualPhysicalAliasProbe,false);assert.equal(input.productionClosureAdmitted,false);
assert.deepEqual(parent,b.builderDebugNode.row);assert.equal(parent.declarations.name,'debug');assert.equal(parent.declarations.version,'4.4.3');assert.equal(target.declarations.name,'supports-color');assert.equal(target.declarations.version,'7.2.0');
const baseline=[...b.savedWitnesses.directories,...b.savedWitnesses.manifests].map(r=>r.row);assert.equal(baseline.length,9);assert.equal(new Set(baseline.map(r=>r.path)).size,9);
const planned=input.expectedFutureRead,aliasPath=join(dirname(parent.path),'supports-color');assert.equal(planned.candidateOnly,true);assert.equal(planned.aliasPath,aliasPath);assert.equal(planned.rawLockReference,'7.2.0');assert.equal(planned.target.path,target.path);assert.deepEqual(planned.target.rootIdentity,target.rootIdentity);
const lockReference=b.reachabilityOptionalEdge;assert.equal(lockReference.parentSnapshotKey,'debug@4.4.3(supports-color@7.2.0)');assert.equal(lockReference.targetSnapshotKey,'supports-color@7.2.0');assert.deepEqual(lockReference.row,planned.reachabilityEdgeRow);assert.equal(lockReference.row[2],'optionalDependencies');assert.equal(lockReference.row[3],'supports-color');assert.equal(lockReference.row[4],'7.2.0');
assert.ok(baseline.every(r=>r.path===prefix||r.path.startsWith(prefix+'/')));assert.ok(!baseline.some(r=>r.path===aliasPath));
for(const p of codePins)check(p);
for(const p of input.sourcePins){assert.equal(p.name,basename(p.path));if(p.path===nodePin.path){assert.deepEqual({path:p.path,bytes:p.bytes,sha256:p.sha256,identity:p.identity},nodePin);check(nodePin,false);}else{assert.ok(p.bytes<=limits.metadataSourceBytes);check(p,p.bytes<=65536);}}
const {createDeclaredSiblingNodePorts}=await import(pathToFileURL(codePins[0].path).href),{createCapturedReadSetVerifier}=await import(pathToFileURL(codePins[1].path).href),verify=createCapturedReadSetVerifier({rootPrefix:prefix}),ports=createDeclaredSiblingNodePorts({rootPrefix:prefix});
const started=new Date().toISOString();
for(const row of baseline)verify(row);
const actualParent=ports.readNode(parent.path),actualTarget=ports.readNode(target.path);assert.deepEqual(actualParent,parent);assert.deepEqual(actualTarget,target);
function captureAlias(){
 let before;try{before=lstatSync(aliasPath,{bigint:true});}catch(error){if(error.code!=='ENOENT')throw error;return {kind:'absent-alias',path:aliasPath};}
 assert.ok(before.isSymbolicLink()&&before.uid===BigInt(process.getuid())&&before.size>0n&&before.size<=4096n,'Expected an owned bounded alias leaf');
 const bytes=readlinkSync(aliasPath,{encoding:'buffer'}),literalTarget=bytes.toString();assert.equal(bytes.length,Number(before.size));assert.ok(bytes.length<=4096&&Buffer.from(literalTarget).equals(bytes)&&literalTarget.length>0&&!literalTarget.includes('\0')&&!literalTarget.includes('\\')&&!posix.isAbsolute(literalTarget),'Invalid alias literal');
 let ordinary=false;for(const part of literalTarget.split('/')){assert.ok(part.length>0);if(part==='.'||part==='..')assert.equal(ordinary,false);else ordinary=true;}
 assert.deepEqual(full(lstatSync(aliasPath,{bigint:true})),full(before));assert.equal(posix.resolve(dirname(aliasPath),literalTarget),target.path,'Observed alias does not match the saved expected target');
 return {kind:'alias',path:aliasPath,identity:full(before),literalTarget};
}
const alias=captureAlias(),sealed=ports.finish();assert.equal(sealed.complete,true);assert.equal(sealed.witnesses.length,9);
const baselineMap=new Map(baseline.map(r=>[r.path,r]));for(const row of sealed.witnesses)assert.deepEqual(row,baselineMap.get(row.path));assert.equal(new Set(sealed.witnesses.map(r=>r.path)).size,9);
const records=[...sealed.witnesses,alias];assert.equal(records.length,10);assert.equal(new Set(records.map(r=>r.path)).size,10);
const recordSha256=hash(Buffer.from(JSON.stringify(records))),status=alias.kind==='alias'?'present':'missing';
let postReadPasses=0;
function guard(){
 check(inputPin);for(const p of codePins)check(p);for(const p of input.sourcePins){if(p.path===nodePin.path)assert.deepEqual(full(lstatSync(p.path,{bigint:true})),nodePin.identity);else check(p,p.bytes<=65536);}
 ports.finish();for(const row of records)verify(row);assert.deepEqual(captureAlias(),alias);assert.equal(hash(Buffer.from(JSON.stringify(records))),recordSha256);postReadPasses++;
}
guard();
const output=saveNew('launcher-package-production-optional-alias-probe-candidate-01.json',JSON.stringify({schema:'launcher-package-production-optional-alias-probe-candidate/v1',head,started,finishedBeforeSave:new Date().toISOString(),input:inputPin,codePins,nodePin,limits,scope:'Two previously captured package nodes/manifests, their original canonical directory chains, and one first-captured optional sibling alias leaf; no traversal of alias target.',lockReference,manifestNodes:[actualParent,actualTarget],originalBaselineRows:9,records,recordSha256,status,alias,expectedTarget:planned.target,sourceWitnessesMatchOriginal:true,actualManifestNodesMatchSaved:true,postReadPassesBeforeSave:postReadPasses,aliasIsFirstCapture:true,aliasTargetLexicallyMatchesSavedTarget:status==='present',aliasTargetWasFollowed:false,candidateOnly:true,actualDependencyResolution:false,productionClosureAdmitted:false,sourceProjectionAdmitted:false,sourcePayloadProvenanceAttested:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false},null,2)+'\n');
guard();console.log(JSON.stringify({output,status,nodeCount:2,recordCount:10,recordSha256,postReadPasses,allOriginalRowsAndNewAliasRecheckedAfterSave:true,aliasTargetWasFollowed:false,productionClosureAdmitted:false,packageExecutionAdmitted:false}));
