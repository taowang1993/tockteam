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

const {posix}=await import('node:path');
const configPin={"name":"launcher-staged-refresh-config-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-staged-refresh-config-01.json","bytes":23026,"sha256":"b927e4ddfaaa5f06924572962cdee75fe3042b9ba693b0ef623dddd089cbc691","identity":{"dev":"16777234","ino":"521805792","uid":"501","mode":"33152","size":"23026","mtimeNs":"1793607493402226517","ctimeNs":"1793607493402226517"}};
const manifestPin={name:'launcher-staged-refresh-final-files-01.json',path:join(work,'launcher-staged-refresh-final-files-01.json'),bytes:59362,sha256:'9dd66b3a1694e8a47654355eaafb5f4710e76acf8a242b82ff9875d057fc9a1e',identity:{dev:'16777234',ino:'521810210',uid:'501',mode:'33152',size:'59362',mtimeNs:'1793612965599395824',ctimeNs:'1793612965599395824'}};
function check(p){const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const expectedHead='b2e61c0e7356cbb991263f2df3abde012a7cb5d5';
assert.equal(git(['rev-parse','HEAD']).toString().trim(),expectedHead);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const cfg=JSON.parse(check(configPin).content),manifest=JSON.parse(check(manifestPin).content),outputPin=manifest.files.find(p=>p.relative==='actual/outputs.json');
assert.ok(outputPin);const out=JSON.parse(check(outputPin).content);
const helpers=['sealedTree','parser','gzip','projector'].map(k=>cfg.code[k]);for(const p of helpers)check(p);
const {comparePinnedGzipTree}=await import(pathToFileURL(cfg.code.sealedTree.path).href),{loadPinnedJsonParser}=await import(pathToFileURL(cfg.code.parser.path).href),Parser=loadPinnedJsonParser();
const replacements=new Map(out.files.map(f=>[f.target,f]));assert.equal(replacements.size,4);
let count=0,files=0,dirs=0,links=0,fileBytes=0,overrides=0,selectedJsonArrayBytes=2,maxTargetBytes=0,maxPathBytes=0,absoluteTargets=0,outsideTargets=0,parentAfterNameTargets=0,emptyTargets=0,unsupportedTargets=0,badSampleBytes=0,samplesOmitted=0;
const modes=new Map(),logical=createHash('sha256'),linkRows=createHash('sha256'),samples=[];
const a=cfg.stageArchive;
const result=await comparePinnedGzipTree({source:{path:a.path,bytes:a.bytes,sha256:a.sha256,identity:a.identity,headerHex:a.headerHex,decodedBytes:a.footerIsize,crc32:a.footerCrc32},Parser,arrayKey:'stage',expectedCount:292383,maxExpandedBytes:a.footerIsize,timeoutMs:300000,createTree(){return{
consume(original){
 let row=original;const r=replacements.get(row.path);
 if(r){assert.equal(row.bytes,r.previous.bytes);assert.equal(row.sha256,r.previous.sha256);assert.equal(row.mode,33188);row={path:row.path,bytes:r.published.bytes,sha256:r.published.sha256,mode:row.mode};overrides++}
 count++;logical.update(JSON.stringify(row)+'\n');
 if(row.directory===true){dirs++;return}
 if(!Object.hasOwn(row,'symlink')){files++;fileBytes+=row.bytes;return}
 links++;assert.ok(row.path.startsWith('.stage/'));assert.equal(typeof row.symlink,'string');
 assert.ok(Buffer.from(row.path).toString()===row.path&&Buffer.from(row.symlink).toString()===row.symlink&&!row.path.includes('\0')&&!row.symlink.includes('\0'));
 assert.ok(Number.isSafeInteger(row.mode)&&(row.mode&0o170000)===0o120000);
 const target=row.symlink,descriptor={path:row.path,target},encoded=JSON.stringify(descriptor);
 selectedJsonArrayBytes+=Buffer.byteLength(encoded)+(links===1?0:1);
 linkRows.update(encoded+'\n');maxTargetBytes=Math.max(maxTargetBytes,Buffer.byteLength(target));maxPathBytes=Math.max(maxPathBytes,Buffer.byteLength(row.path));
 if(!modes.has(row.mode))assert.ok(modes.size<16,'Unexpected symlink mode diversity');modes.set(row.mode,(modes.get(row.mode)??0)+1);
 const absolute=posix.isAbsolute(target),resolved=posix.resolve('/'+posix.dirname(row.path),target),outside=!(resolved==='/.stage'||resolved.startsWith('/.stage/'));
 let named=false,parentAfterName=false;
 for(const part of target.split('/')){if(part==='..'){if(named)parentAfterName=true}else if(part!==''&&part!=='.')named=true}
 const empty=target.length===0;
 if(absolute)absoluteTargets++;if(outside)outsideTargets++;if(parentAfterName)parentAfterNameTargets++;if(empty)emptyTargets++;
 if(absolute||outside||parentAfterName||empty){
  unsupportedTargets++;const sample={...descriptor,absolute,outside,parentAfterName,empty},size=Buffer.byteLength(JSON.stringify(sample));
  if(samples.length<20&&badSampleBytes+size<=8192){samples.push(sample);badSampleBytes+=size}else samplesOmitted++;
 }
},
finish(){assert.equal(count,292383);assert.equal(files,232813);assert.equal(dirs,40739);assert.equal(links,18831);assert.equal(fileBytes,2626608809);assert.equal(overrides,4);return{sealedSavedDataOnly:true}},
verifyPostRead(){return{sealedSavedDataOnly:true,noLiveTreeRead:true}}}}});
assert.equal(result.source.complete,true);assert.equal(result.source.expandedSha256,cfg.expectedStageBefore.expandedSha256);
const logicalSha=logical.digest('hex');assert.equal(logicalSha,out.logicalRowsSha256);assert.equal(logicalSha,'e1fc50d903a27eebc86803533fa2e7033a1a65bd0f647b5ccc6927bb35e5a485');
assert.equal(out.stageAfter.metadataSha256,'e38d99dba81374aa2a5b7e14752ba232af9bfa7eb022de16d9adc5740606f9e6');
for(const p of helpers)check(p);check(configPin);check(manifestPin);check(outputPin);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),expectedHead);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const record={schema:'launcher-mac-package-saved-link-census/v1',task:'tockteam-qwzg.10.5.12.11',head:expectedHead,sourceConfiguration:configPin,stageOutputs:outputPin,stageArchive:a,helpers,sourceSeal:result.source,logicalStageAfterRowsSha256:logicalSha,expectedCurrentPhysicalStageAuthority:out.stageAfter.metadataSha256,counts:{rows:count,files,directories:dirs,symlinks:links,fileBytes,overrides},linkDescriptorRowsSha256:linkRows.digest('hex'),selectedDescriptorJsonArrayBytes:selectedJsonArrayBytes,selectedDescriptorCapBytes:4*1024*1024,wouldFitSelectedMetadataCap:selectedJsonArrayBytes<=4*1024*1024,maxTargetBytes,maxPathBytes,modeCounts:[...modes].map(([mode,count])=>({mode,count})),shape:{absoluteTargets,outsideTargets,parentAfterNameTargets,emptyTargets,unsupportedTargets,samples,samplesOmitted},limits:{savedAuthenticatedMetadataOnly:true,noCurrentStagePayloadRead:true,noSymlinkTargetTraversal:true,noAllLinkRowsRetained:true,noCycleOrActualResolutionProofYet:true,noCopyOrOwnerOrGoOrBuilderOrPackageActions:true,wholeGoalComplete:false}};
const pin=saveNew('launcher-mac-package-saved-link-census-01.json',JSON.stringify(record,null,2)+'\n');
process.stdout.write(JSON.stringify({pin,counts:record.counts,selectedDescriptorJsonArrayBytes,wouldFitSelectedMetadataCap:record.wouldFitSelectedMetadataCap,maxTargetBytes,maxPathBytes,modeCounts:record.modeCounts,shape:record.shape,noLiveStageRead:true,noCycleProofYet:true})+'\n');
