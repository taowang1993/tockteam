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

const configPin={"name":"launcher-staged-refresh-config-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-staged-refresh-config-01.json","bytes":23026,"sha256":"b927e4ddfaaa5f06924572962cdee75fe3042b9ba693b0ef623dddd089cbc691","identity":{"dev":"16777234","ino":"521805792","uid":"501","mode":"33152","size":"23026","mtimeNs":"1793607493402226517","ctimeNs":"1793607493402226517"}},indexPin={"name":"launcher-package-link-index-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-link-index-01.mjs","bytes":3617,"sha256":"a297505896d5f9fb4dd3166391576c0614b67189e19b2f2f28e77d3f82c1a45a","identity":{"dev":"16777234","ino":"521817896","uid":"501","mode":"33152","size":"3617","mtimeNs":"1793621266891675769","ctimeNs":"1793621266891675769"}},resolverPin={"name":"launcher-package-link-resolver-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-link-resolver-01.mjs","bytes":3759,"sha256":"cf5372a035066c5ac641ac9692c4734ba088ae5f14d7dc6a1218f120afbc64eb","identity":{"dev":"16777234","ino":"521816555","uid":"501","mode":"33152","size":"3759","mtimeNs":"1793620127337359225","ctimeNs":"1793620127337359225"}},censusPin={"name":"launcher-mac-package-saved-link-census-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-mac-package-saved-link-census-01.json","bytes":5511,"sha256":"a042317eab8c01025cb6387a51a4177af817a5e8cd48db4c8a30e7c5f2303cb5","identity":{"dev":"16777234","ino":"521815729","uid":"501","mode":"33152","size":"5511","mtimeNs":"1793619611020104402","ctimeNs":"1793619611020104402"}};
const manifestPin={name:'launcher-staged-refresh-final-files-01.json',path:join(work,'launcher-staged-refresh-final-files-01.json'),bytes:59362,sha256:'9dd66b3a1694e8a47654355eaafb5f4710e76acf8a242b82ff9875d057fc9a1e',identity:{dev:'16777234',ino:'521810210',uid:'501',mode:'33152',size:'59362',mtimeNs:'1793612965599395824',ctimeNs:'1793612965599395824'}};
function check(p){const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
for(const p of [configPin,indexPin,resolverPin,censusPin,manifestPin])check(p);
const {createCompactLinkIndex}=await import(pathToFileURL("/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-link-index-01.mjs").href);
const {resolveLiteralLink}=await import(pathToFileURL("/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-link-resolver-01.mjs").href);

const cfg=JSON.parse(check(configPin).content),census=JSON.parse(check(censusPin).content),manifest=JSON.parse(check(manifestPin).content);
const outputPin=manifest.files.find(p=>p.relative==='actual/outputs.json');assert.ok(outputPin);const out=JSON.parse(check(outputPin).content);
const expectedHead='65a492039424eba8d106bc1396b94112ce8bad89';
assert.equal(git(['rev-parse','HEAD']).toString().trim(),expectedHead);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
assert.throws(()=>lstatSync(join(work,'launcher-mac-package-saved-link-graph-01.json')),{code:'ENOENT'});
const helpers=['sealedTree','parser','gzip','projector'].map(k=>cfg.code[k]);for(const p of helpers)check(p);
const {comparePinnedGzipTree}=await import(pathToFileURL(cfg.code.sealedTree.path).href),{loadPinnedJsonParser}=await import(pathToFileURL(cfg.code.parser.path).href),Parser=loadPinnedJsonParser();
assert.equal(census.sourceSeal.complete,true);assert.equal(census.sourceSeal.compressedSha256,cfg.stageArchive.sha256);assert.equal(census.sourceSeal.expandedSha256,cfg.expectedStageBefore.expandedSha256);assert.equal(out.stageAfter.metadataSha256,census.expectedCurrentPhysicalStageAuthority);assert.equal(out.stageAfter.metadataSha256,'e38d99dba81374aa2a5b7e14752ba232af9bfa7eb022de16d9adc5740606f9e6');assert.equal(census.counts.symlinks,18831);assert.equal(census.linkDescriptorRowsSha256,'9f8c042bf8acfce28a08e66a8a9d736817364f63ca8bee04b23c97fcbc0fd0fb');
assert.equal(census.logicalStageAfterRowsSha256,'e1fc50d903a27eebc86803533fa2e7033a1a65bd0f647b5ccc6927bb35e5a485');
const replacements=new Map(out.files.map(f=>[f.target,f]));assert.equal(replacements.size,4);
const index=createCompactLinkIndex({root:'.stage',expectedCount:18831,expectedRowsSha256:census.linkDescriptorRowsSha256});
let indexSeal;
async function readSavedStage(pass,onLink,onSealed) {
 let count=0,files=0,dirs=0,links=0,fileBytes=0,overrides=0,finished;
 const logical=createHash('sha256'),descriptors=createHash('sha256'),a=cfg.stageArchive;
 process.stderr.write(JSON.stringify({phase:pass,status:'started',savedMetadataOnly:true})+'\n');
 const result=await comparePinnedGzipTree({source:{path:a.path,bytes:a.bytes,sha256:a.sha256,identity:a.identity,headerHex:a.headerHex,decodedBytes:a.footerIsize,crc32:a.footerCrc32},Parser,arrayKey:'stage',expectedCount:292383,maxExpandedBytes:a.footerIsize,timeoutMs:300000,createTree(){return{
  consume(original){
   let row=original;const r=replacements.get(row.path);
   if(r){assert.equal(row.bytes,r.previous.bytes);assert.equal(row.sha256,r.previous.sha256);assert.equal(row.mode,33188);row={path:row.path,bytes:r.published.bytes,sha256:r.published.sha256,mode:row.mode};overrides++}
   count++;logical.update(JSON.stringify(row)+'\n');
   if(row.directory===true){dirs++;return}
   if(!Object.hasOwn(row,'symlink')){files++;fileBytes+=row.bytes;return}
   assert.equal(row.mode,0o120755);links++;
   const descriptor={path:row.path,target:row.symlink};descriptors.update(JSON.stringify(descriptor)+'\n');
   assert.equal(onLink(descriptor),undefined);
  },
  finish(){
   assert.equal(count,292383);assert.equal(files,232813);assert.equal(dirs,40739);assert.equal(links,18831);assert.equal(fileBytes,2626608809);assert.equal(overrides,4);
   const logicalRowsSha256=logical.digest('hex'),linkDescriptorRowsSha256=descriptors.digest('hex');
   assert.equal(logicalRowsSha256,census.logicalStageAfterRowsSha256);assert.equal(linkDescriptorRowsSha256,census.linkDescriptorRowsSha256);
   onSealed();
   finished=Object.freeze({savedMetadataOnly:true,counts:{rows:count,files,directories:dirs,symlinks:links,fileBytes,overrides},logicalRowsSha256,linkDescriptorRowsSha256});
   return finished;
  },
  verifyPostRead(){assert.ok(finished);return finished}
 }}});
 assert.equal(result.source.complete,true);assert.equal(result.source.expandedSha256,cfg.expectedStageBefore.expandedSha256);
 process.stderr.write(JSON.stringify({phase:pass,status:'sealed',rows:count,links})+'\n');
 return {phase:pass,source:result.source,...finished};
}
const pass1=await readSavedStage('compact-index',row=>{index.add(row)},()=>{indexSeal=index.seal()});
assert.ok(indexSeal.complete);assert.equal(indexSeal.count,18831);
assert.ok(indexSeal.retainedEncodedBytes+indexSeal.resolverReserveBytes<=indexSeal.capBytes);
let resolved=0,cycles=0,limited=0,pending=0,rejected=0,maxExpansions=0,maxResolvedPathBytes=0,sampleBytes=0,samplesOmitted=0;
const samples=[];
function sample(row,outcome) {
 const value={sourcePath:row.path,literalTarget:row.target,...outcome},cost=Buffer.byteLength(JSON.stringify(value));
 if(samples.length<20&&sampleBytes+cost<=8192&&indexSeal.retainedEncodedBytes+indexSeal.resolverReserveBytes+sampleBytes+cost<=indexSeal.capBytes){samples.push(value);sampleBytes+=cost}else samplesOmitted++;
}
const pass2=await readSavedStage('resolve-all-links',row=>{
 let result;
 try{result=resolveLiteralLink({root:'.stage',path:row.path,target:row.target,lookup:index.lookup})}
 catch(error){rejected++;sample(row,{status:'rejected',name:error?.name,message:String(error?.message??error).slice(0,2048)});return}
 maxExpansions=Math.max(maxExpansions,result.expansions);
 if(result.status==='resolved'){resolved++;maxResolvedPathBytes=Math.max(maxResolvedPathBytes,Buffer.byteLength(result.path))}
 else if(result.status==='cycle'){cycles++;sample(row,result)}
 else if(result.status==='limit'){limited++;sample(row,result)}
 else if(result.status==='needs-target'){pending++;sample(row,result)}
 else throw new Error('Unexpected resolver status');
},()=>{assert.equal(resolved+cycles+limited+pending+rejected,18831)});
for(const p of [configPin,indexPin,resolverPin,censusPin,manifestPin,outputPin,...helpers])check(p);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),expectedHead);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const allExpectedLinksResolved=resolved===18831&&cycles===0&&limited===0&&pending===0&&rejected===0;
const record={schema:'launcher-mac-package-saved-link-graph/v1',task:'tockteam-qwzg.10.5.12.11',head:expectedHead,sourceConfiguration:configPin,census:censusPin,indexCode:indexPin,resolverCode:resolverPin,helpers,stageArchive:cfg.stageArchive,stageOutputs:outputPin,expectedCurrentPhysicalStageAuthority:out.stageAfter.metadataSha256,passes:[pass1,pass2],index:indexSeal,graph:{allExpectedLinksResolved,resolved,cycles,limited,pending,rejected,maxExpansions,maxResolvedPathBytes,samples,samplesOmitted},selectedEncodedBudget:{indexPairs:indexSeal.retainedEncodedBytes,resolverReserve:indexSeal.resolverReserveBytes,failureSamples:sampleBytes,total:indexSeal.retainedEncodedBytes+indexSeal.resolverReserveBytes+sampleBytes,cap:indexSeal.capBytes},limits:{savedAuthenticatedMetadataOnly:true,noCurrentStageTreeEnumerationOrDshPayloadRead:true,pinnedToolRuntimeAndParserInputsUsed:true,noFilesystemLinkTraversal:true,noTargetExistenceOrUsabilityProof:true,noTotalHeapBudgetClaim:true,noCopyOrOwnerOrGoOrBuilderOrPackageActions:true,wholeGoalComplete:false}};
assert.ok(record.selectedEncodedBudget.total<=record.selectedEncodedBudget.cap);
const pin=saveNew('launcher-mac-package-saved-link-graph-01.json',JSON.stringify(record,null,2)+'\n');
process.stdout.write(JSON.stringify({pin})+'\n');
