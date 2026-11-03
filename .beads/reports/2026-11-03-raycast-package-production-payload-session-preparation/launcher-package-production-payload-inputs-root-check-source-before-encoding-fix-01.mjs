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


const candidatePin={"name":"launcher-package-production-payload-inputs-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-payload-inputs-candidate-01.json","bytes":21462,"sha256":"2f0a8052f82f86be882cb19cc91a1347ba440f9408d4ef4a21afac3e394edb5d","identity":{"dev":"16777234","ino":"521912130","uid":"501","mode":"33152","size":"21462","mtimeNs":"1793697240698495776","ctimeNs":"1793697240698495776"}};
function read(p){assert.ok(p.bytes>0&&p.bytes<=65536);const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return JSON.parse(f.content.toString())}
const candidate=read(candidatePin);assert.equal(candidate.schema,'launcher-package-production-payload-inputs-candidate/v1');
assert.equal(candidate.inputPins.length,7);const datasets=new Map(candidate.inputPins.map(p=>[p.name,read(p)])),pins=new Map(candidate.inputPins.map(p=>[p.name,p]));
assert.equal(datasets.size,7);
const rootsName='launcher-package-production-source-roots-candidate-01.json',mapName='launcher-package-production-namespace-inputs-candidate-01.json',namespaceName='launcher-package-production-namespace-candidate-01.json';
const roots=datasets.get(rootsName),mapping=datasets.get(mapName),namespace=datasets.get(namespaceName),terminal=datasets.get('launcher-package-production-namespace-terminal-binding-01.json');
assert.equal(pins.get(namespaceName).sha256,'bafa2976f968f65ec4ce51766d269aa97a3c03f7e49f0c8287aa61a1f351ee96');
assert.equal(pins.get(rootsName).sha256,'68b75709f853fc38717f781bd3dd25ac1b4c3ae8c1afa5331201916648c63d8e');
assert.equal(pins.get(mapName).sha256,'502a7f1a439570566bdbf327fa830b56185d038a02cd34d4ac4c56e5cb24e6e5');
assert.equal(pins.get('launcher-package-production-namespace-terminal-binding-01.json').sha256,'427045b6f11dd6843253b7af25d19bbfa1e25c628ccc963ca386c18234c45ae2');
assert.equal(pins.get('launcher-package-production-namespace-inputs-root-check-01.json').sha256,'01450ab1dc1f36277259b249f6481092725176223e05eb50e457dec6dad18ae5');
assert.equal(pins.get('launcher-package-production-namespace-yaml-reuse-candidate-01.json').sha256,'aef7a8c5de23ec9240e6640415fe572431fa13cbb3bd52614f3245a03768fe39');
assert.equal(pins.get('launcher-package-production-namespace-yaml-reuse-root-check-01.json').sha256,'d83e8861d842a27bd72382e60e34b6bbf41c0e5139ec362f099e239671be8d3f');
assert.deepEqual(candidate.sourceRootDatasetReference.pin,pins.get(rootsName));assert.deepEqual(candidate.namespaceInputsReference.pin,pins.get(mapName));
assert.equal(roots.sourcePrefix,join(repo,'node_modules/.pnpm'));assert.equal(mapping.sourcePrefix,roots.sourcePrefix);
const fields=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'];assert.deepEqual(roots.identityFields,fields);assert.deepEqual(mapping.identityFields,fields);assert.deepEqual(candidate.sourceRootDatasetReference.fullSevenFieldNames,fields);
assert.equal(roots.rows.length,85);assert.equal(mapping.roots.length,85);assert.equal(namespace.rows.length,85);assert.equal(mapping.directories.length,177);
const seal=rows=>{const digest=createHash('sha256');for(const row of rows)digest.update(JSON.stringify(row)+'\n');return digest.digest('hex')};
assert.equal(seal(namespace.rows),'bf13313de9dbfff44920c3b18f3d514f39642b14dfe38791acb18baa2b5d01e2');
assert.equal(seal(mapping.roots),candidate.namespaceInputsReference.rootRowSha256);assert.equal(seal(mapping.directories),candidate.namespaceInputsReference.directoryRowSha256);
function identityArray(a){assert.ok(Array.isArray(a)&&a.length===7);for(let i=0;i<7;i++){assert.equal(typeof a[i],'string');assert.match(a[i],i>=5?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/)}assert.equal(a[2],'501')}
const directoryMap=new Map(mapping.directories.map((row,index)=>{assert.ok(row.length===3);identityArray(row[1]);return[row[0],{index,identity:row[1]}]}));assert.equal(directoryMap.size,177);assert.ok(directoryMap.has('.'));
for(let index=0;index<85;index++){const row=roots.rows[index],m=mapping.roots[index];assert.ok(row.length===10);assert.equal(m[0],index);assert.equal(m.length,4);assert.equal(row[5],m[1]+'/'+m[2]);assert.ok(!m[2].includes('/')&&m[2]!=='.'&&m[2]!=='..');assert.equal(dirname(row[5]),m[1]);assert.equal(basename(row[5]),m[2]);assert.equal(mapping.directories[m[3]][0],m[1]);identityArray(row[6]);identityArray(row[9]);assert.equal(Number(row[9][4]),row[7]);assert.match(row[8],/^[a-f0-9]{64}$/);for(let parent=m[1];;parent=dirname(parent)){assert.ok(directoryMap.has(parent),'Original ancestor missing');if(parent==='.')break}assert.equal(namespace.rows[index][0],index)}
assert.equal(roots.rows[9][1],'js-yaml');assert.equal(roots.rows[9][2],'4.3.1');assert.equal(candidate.yamlReuseReference.excludedSourceRootIndex,9);assert.equal(candidate.yamlReuseReference.payloadRehashed,false);
assert.equal(candidate.selectedNamespaceRows.length,84);assert.equal(candidate.selectedNamespaceRowCount,84);
const indices=Array.from({length:85},(_,i)=>i).filter(i=>i!==9);assert.deepEqual(candidate.selectedNamespaceRows.map(v=>v.sourceRootIndex),indices);assert.deepEqual(candidate.sourceRootDatasetReference.rowIndices,Array.from({length:85},(_,i)=>i));
const totals={roots:84,entries:0,files:0,directories:0,symlinks:0,logicalFileBytes:0,legacyCaptureRecordsJsonBytesSum:0,maxFileBytes:0};
for(const value of candidate.selectedNamespaceRows){const index=value.sourceRootIndex,row=value.row;assert.equal(value.namespaceRowIndex,index);assert.deepEqual(row,namespace.rows[index]);assert.equal(row.length,11);assert.match(row[1],/^[a-f0-9]{64}$/);for(let i=2;i<11;i++)assert.ok(Number.isSafeInteger(row[i])&&row[i]>=0);assert.equal(row[4],row[5]+row[6]+row[7]);assert.equal(row[7],0);assert.ok(row[3]<=4194304&&row[9]<=row[8]);totals.entries+=row[4];totals.files+=row[5];totals.directories+=row[6];totals.symlinks+=row[7];totals.logicalFileBytes+=row[8];totals.legacyCaptureRecordsJsonBytesSum+=row[3];totals.maxFileBytes=Math.max(totals.maxFileBytes,row[9])}
const expected={roots:84,entries:4514,files:4126,directories:388,symlinks:0,logicalFileBytes:16092368,legacyCaptureRecordsJsonBytesSum:1431392,maxFileBytes:3099728};assert.deepEqual(totals,expected);assert.deepEqual(candidate.derivedTotals,expected);
for(const key of ['launchEligible','payloadCaptured','sourceProjectionAdmitted','productionClosureAdmitted','sourcePayloadProvenanceAttested','packageExecutionAdmitted','wholeGoalComplete'])assert.equal(candidate[key],false);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),'61fac21fc1c6a45f97b41f78410d9801eff11a77');
for(const p of candidate.inputPins)read(p);read(candidatePin);
const receipt=saveNew('launcher-package-production-payload-inputs-root-check-01.json',JSON.stringify({schema:'launcher-package-production-payload-inputs-root-check/v1',candidate:candidatePin,inputPins:candidate.inputPins,all84SelectionsAnd85SourceRowsAnd177ParentMappingsIndependentlyChecked:true,namespaceRowsSha256:seal(namespace.rows),selectedRowsSha256:seal(candidate.selectedNamespaceRows.map(v=>v.row)),totals,excludedSourceRootIndex:9,workerTwoPassHashBytes:totals.logicalFileBytes*2,callerTwoPassHashBytes:totals.logicalFileBytes*2,combinedHashBytes:totals.logicalFileBytes*4,combinedHashLimitProposed:67108864,newSourceOrPayloadRead:false,savedMetadataOnly:true,payloadCaptureGo:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n');console.log(JSON.stringify({receipt,totals,combinedHashBytes:totals.logicalFileBytes*4}));
