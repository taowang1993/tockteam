import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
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

const gitConfig={"path":"/Users/taowang/projects/tockteam/.git/config","bytes":1257,"sha256":"75738af72510098712bfa54c54e130401f02debccc91842f05ee0b0e08ca27ab","identity":{"dev":"16777234","ino":"330292769","uid":"501","mode":"33188","size":"1257","mtimeNs":"1790957222709405896","ctimeNs":"1790957222709473146"}};
const gitEnvironment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_SYSTEM:'/dev/null',GIT_ATTR_NOSYSTEM:'1',GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',GIT_OPTIONAL_LOCKS:'0'};
const gitBase=['--no-pager','--no-optional-locks','--literal-pathspecs','--git-dir='+join(repo,'.git'),'--work-tree='+repo,'-c','core.fsmonitor=false','-c','core.untrackedCache=false','-c','core.hooksPath=/dev/null','-c','core.attributesFile=/dev/null','-c','core.pager=cat','-c','color.ui=false'];
function checkGitConfig(){const f=checkedFile(gitConfig.path,65536);assert.equal(f.bytes,gitConfig.bytes);assert.equal(f.sha256,gitConfig.sha256);assert.deepEqual(f.identity,gitConfig.identity)}
function git(args,maxBuffer=65536,extraEnv={}){checkGitConfig();const result=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:{...gitEnvironment,...extraEnv},maxBuffer,timeout:30000});checkGitConfig();return result}


const params={"head":"c551fcbf45e51cd8ad372554b8b3e5e89104edc6","module":{"name":"launcher-package-private-app-selectors-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-private-app-selectors-01.mjs","bytes":8473,"sha256":"0c003abe881bd2672cf144da3fd33933bbf750a1e6df963b56987096c3d12e2b","identity":{"dev":"16777234","ino":"521965456","uid":"501","mode":"33152","size":"8473","mtimeNs":"1793745785305224283","ctimeNs":"1793745785305224283"}},"input":{"name":"launcher-package-private-app-selector-saved-input-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-private-app-selector-saved-input-01.json","bytes":9123,"sha256":"09bd262bf4cadaba5150c29b066911e95db5af46d5daad074a9937facb1f171c","identity":{"dev":"16777234","ino":"521965405","uid":"501","mode":"33152","size":"9123","mtimeNs":"1793745607572982510","ctimeNs":"1793745607572982510"}},"scope":{"name":"launcher-package-private-app-selector-root-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-private-app-selector-root-scope-01.json","bytes":8047,"sha256":"30d342322c0778cc021e18cc6c300f24b15e1c67d3ac74449f43134ef426461f","identity":{"dev":"16777234","ino":"521965404","uid":"501","mode":"33152","size":"8047","mtimeNs":"1793745607568966778","ctimeNs":"1793745607568966778"}},"proposal":{"name":"launcher-package-private-app-manifest-selector-policy-proposal-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-private-app-manifest-selector-policy-proposal-01.json","bytes":42407,"sha256":"0cd4803ef20f96f380abb6b7c339943ec7c77e2ffdfc3905f4aa40697811dd4f","identity":{"dev":"16777234","ino":"521965029","uid":"501","mode":"33152","size":"42407","mtimeNs":"1793745157299660209","ctimeNs":"1793745157299660209"}}};
function check(p){const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
assert.equal(git(['rev-parse','HEAD']).toString().trim(),params.head);assert.equal(git(['status','--porcelain=v1','-z']).length,0);
for(const p of Object.values(params).filter(p=>p&&typeof p==='object'&&p.path))check(p);
const input=JSON.parse(check(params.input).content),scope=JSON.parse(check(params.scope).content),proposal=JSON.parse(check(params.proposal).content);
assert.equal(scope.allTenProposalRowsMatchedIndependentSavedManifestSeedNodeCoverageJoin,true);
assert.equal(scope.allAdmissionFlagsFalse,true);assert.deepEqual(input.dependencies,scope.dependencyPairs);
const {createPrivateAppSelectorPlan}=await import(pathToFileURL(params.module.path).href);
const plan=createPrivateAppSelectorPlan(input);
assert.equal(plan.selectors.length,10);assert.equal(plan.unresolvedDeclarations.length,1);
assert.deepEqual(plan.unresolvedDeclarations,input.unresolvedDeclarations);
for(const row of plan.selectors){
 const proposed=proposal.proposedTopLevelSelectorRows.filter(p=>p.name===row.dependency);assert.equal(proposed.length,1);const p=proposed[0];
 assert.equal(row.specifier,p.specifier);assert.equal(row.destination,p.proposedLinkPath);assert.equal(row.literalTarget,p.proposedLiteralTarget);
 assert.equal(row.targetDestination,'node_modules/.pnpm/'+p.relativeRoot);assert.equal(row.seed[0],p.seedIndex);assert.equal(row.seed[4],p.expectedSnapshotKey);
 assert.equal(row.root[0],p.unionIndex);assert.equal(row.root[4],p.productionRootIndex);assert.equal(row.root[1],p.relativeRoot);assert.deepEqual(row.root[8],p.rootIdentity);
 assert.equal(row.root[9],p.manifestBytes);assert.equal(row.root[10],p.manifestSha256);assert.deepEqual(row.root[11],p.manifestIdentity);
 assert.equal(row.observed,false);assert.equal(row.seedRootMapping[1],row.seed[4]);assert.equal(row.seedRootMapping[2],row.root[0]);assert.equal(row.seedRootMapping[3],row.root[4]);
 const expected=posix.relative(posix.dirname(row.destination),row.targetDestination);assert.equal(row.literalTarget,expected);assert.equal(posix.resolve('/'+posix.dirname(row.destination),row.literalTarget),'/'+row.targetDestination);
}
for(const value of Object.values(plan.flags))assert.equal(value,false);
assert.equal(plan.selectors.some(row=>row.dependency==='supports-color'||row.destination.startsWith('node_modules/.bin/')),false);
assert.equal(Object.hasOwn(plan,'manifest'),false);
for(const p of Object.values(params).filter(p=>p&&typeof p==='object'&&p.path))check(p);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),params.head);assert.equal(git(['status','--porcelain=v1','-z']).length,0);
const candidateData={schema:'private-app-selector-candidate/v1',sourceHead:params.head,inputs:params,plan,allTenRowsMatchedReviewedProposalAndSavedMappings:true,normalRetainedFileCap:65536,noAppManifestEmitted:true,noDependencyBinLinksEmitted:true,noOriginalSourceTreeQueried:true,noCompletedProducerOrTestsReplayed:true,candidateOnly:true,savedMetadataOnly:true,observationsAtDifferentTimes:true,candidatePendingActualCallerTerminal:true,...plan.flags};
const candidate=saveNew('launcher-package-private-app-selector-candidate-01.json',JSON.stringify(candidateData,null,2)+'\n');
const candidateRead=JSON.parse(check(candidate).content);assert.deepEqual(candidateRead,candidateData);
console.log(JSON.stringify({candidate,counts:plan.counts,allTenRowsMatchedReviewedProposalAndSavedMappings:true,allAdmissionFlagsFalse:true,actualPackageOwnerGo:false,wholeGoalComplete:false}));
