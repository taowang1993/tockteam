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


const head='e975ad6c2af617fd949c7dfbca3052c1765c5435',specPin={"name":"launcher-package-lock-metadata-spec-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-lock-metadata-spec-01.json","bytes":22926,"sha256":"fab1af0053e1c943c8f2329da5d0c2ecbae971e4894644433cd99ae9b9d7fc22","identity":{"dev":"16777234","ino":"521891222","uid":"501","mode":"33152","size":"22926","mtimeNs":"1793679480585705984","ctimeNs":"1793679480585705984"}};
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const spec=JSON.parse(check(specPin).content.toString());assert.equal(spec.schema,'launcher-package-lock-metadata-spec/v1');assert.equal(spec.head,head);assert.equal(spec.fixedDataParserExecutionAdmitted,false);assert.equal(spec.packageExecutionAdmitted,false);assert.equal(spec.modules.length,25);assert.equal(spec.modules.reduce((n,p)=>n+p.bytes,0),111448);
const preflightPath=join(work,'launcher-package-lock-metadata-preflight-01.json'),pf=checkedFile(preflightPath,65536),preflightPin={name:basename(preflightPath),path:preflightPath,bytes:pf.bytes,sha256:pf.sha256,identity:pf.identity},preflight=JSON.parse(pf.content.toString());
assert.equal(preflight.schema,'launcher-package-lock-metadata-preflight/v1');assert.equal(preflight.head,head);assert.deepEqual(preflight.spec,specPin);assert.deepEqual(preflight.nodePin,spec.nodePin);assert.deepEqual(preflight.outputNames,spec.outputNames);assert.equal(preflight.rootAndStrongAllThreeReferenceReviewPassed,true);assert.equal(preflight.fixedDataParserExecutionAdmitted,true);assert.equal(preflight.actualPackageOwnerGo,false);assert.equal(preflight.packageExecutionAdmitted,false);
function guardInputs(){
 check(specPin);check(preflightPin);
 for(const p of [spec.helper,spec.sourceInventory,spec.sourcePayload,spec.sourceSelection,...spec.modules,...spec.readerPins,...spec.parserPins,preflight.worker,preflight.caller])check(p);
 for(const p of spec.sourceDirectories){assert.equal(realpathSync(p.path),p.path);const s=lstatSync(p.path,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===501n&&(Number(s.mode)&0o022)===0);assert.deepEqual(full(s),p.identity);}
 assert.deepEqual(full(lstatSync(spec.nodePin.path,{bigint:true})),spec.nodePin.identity);assert.deepEqual(bootstrapHelper(),helperIdentity);
}
function cleanGit(){assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);}
function fixedLockBlob(){
 assert.equal(spec.lock.commit,'0745183c1715c27001ffdd3be860ca96c6557bb6');assert.equal(spec.lock.path,'pnpm-lock.yaml');assert.equal(spec.lock.bytes,579061);assert.equal(spec.lock.sha256,'57884c0efc5dd6cd89cdc6a473ba27d82137f6c16ba7868f2bc614db863ae457');
 // Explicit immutable, known metadata exception; checkedFile retains its 64 KiB cap.
 const bytes=git(['show',spec.lock.commit+':'+spec.lock.path],spec.lock.bytes+1);assert.equal(bytes.length,spec.lock.bytes);assert.equal(hash(bytes),spec.lock.sha256);
 const text=bytes.toString();assert.ok(Buffer.from(text).equals(bytes)&&!text.includes('\0'));return text;
}

const {fchmodSync}=await import('node:fs');
for(const name of spec.outputNames.slice(0,2))assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'});
guardInputs();cleanGit();check(spec.nodePin,false);
const lockText=fixedLockBlob(),modules=spec.modules.map(p=>{const f=check(p);return{id:p.id,content:f.content,bytes:p.bytes,sha256:p.sha256}});
guardInputs();const {createPinnedYamlParser}=await import(pathToFileURL(spec.helper.path).href);guardInputs();
process.stderr.write(JSON.stringify({phase:'fixed-reviewed-lock-metadata-parse',lock:spec.lock,packageExecutionAdmitted:false})+'\n');
const parser=createPinnedYamlParser({modules}),parsed=parser.parse(lockText);
assert.ok(parsed&&typeof parsed==='object'&&!Array.isArray(parsed));assert.deepEqual(Object.keys(parsed).sort(),[...spec.topKeys].sort());assert.equal(parsed.lockfileVersion,'9.0');
for(const section of spec.mapSections)assert.ok(parsed[section]&&typeof parsed[section]==='object'&&!Array.isArray(parsed[section]));
function* rows(){for(const key of spec.topKeys){if(spec.mapSections.includes(key)){for(const entry of Object.keys(parsed[key]).sort())yield{section:key,key:entry,value:parsed[key][entry]};}else yield{section:'root',key,value:parsed[key]};}}
const counts={root:0,importers:0,packages:0,snapshots:0},rowDigest=createHash('sha256');let rowCount=0,encodedRecordsBytes=2,maxObservedRowBytes=0;
rowDigest.update('[');
for(const row of rows()){
 const text=JSON.stringify(row),bytes=Buffer.byteLength(text);assert.ok(bytes>0&&bytes<=spec.limits.maxRowBytes);assert.ok(++rowCount<=spec.limits.maxRows);if(rowCount>1){encodedRecordsBytes++;rowDigest.update(',');}
 encodedRecordsBytes+=bytes;assert.ok(encodedRecordsBytes<=spec.limits.maxDatasetBytes);maxObservedRowBytes=Math.max(maxObservedRowBytes,bytes);rowDigest.update(text);counts[row.section]++;
}
rowDigest.update(']');const recordsSha256=rowDigest.digest('hex');assert.equal(counts.root,4);assert.equal(rowCount,Object.values(counts).reduce((a,b)=>a+b,0));
guardInputs();cleanGit();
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
const control={schema:'launcher-package-lock-metadata-control/v1',head,spec:specPin,preflight:preflightPin,lock:spec.lock,topKeys:spec.topKeys,counts,rowCount,encodedRecordsBytes,maxObservedRowBytes,recordsSha256,actualLibraryLoaded:true,fixedLockParsed:true,metadataCandidateOnly:true,productionClosureAdmitted:false,actualPackageOwnerGo:false,packageExecutionAdmitted:false,wholeGoalComplete:false};
assert.ok(Buffer.byteLength(JSON.stringify(control))+128<=65536);
function* chunks(){
 yield '{"schema":"launcher-package-lock-metadata-candidate/v1","controls":['+JSON.stringify(control)+'],"records":[';
 let i=0;for(const row of rows()){if(i++)yield ',';yield JSON.stringify(row);}yield ']}\n';
}
const dataset=streamNew(spec.outputNames[0],chunks(),spec.limits.maxDatasetBytes);guardInputs();cleanGit();
const result=saveNew(spec.outputNames[1],JSON.stringify({schema:'launcher-package-lock-metadata-result/v1',head,dataset,control,spec:specPin,preflight:preflightPin,sourceLock:spec.lock,allInputIdentitiesAndHashesStableAfterWrite:true,actualLibraryLoaded:true,fixedLockParsed:true,productionClosureAdmitted:false,actualPackageOwnerGo:false,packageExecutionAdmitted:false,wholeGoalComplete:false},null,2)+'\n');
guardInputs();cleanGit();console.log(JSON.stringify({dataset,result,counts,rowCount,encodedRecordsBytes,maxObservedRowBytes,recordsSha256,actualLibraryLoaded:true,fixedLockParsed:true,allPostchecksPassed:true,productionClosureAdmitted:false,packageExecutionAdmitted:false}));
