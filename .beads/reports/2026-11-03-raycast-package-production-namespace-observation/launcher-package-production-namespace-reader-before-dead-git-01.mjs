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


function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const config={"inputs":{"name":"launcher-package-production-namespace-inputs-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-inputs-candidate-01.json","bytes":34934,"sha256":"502a7f1a439570566bdbf327fa830b56185d038a02cd34d4ac4c56e5cb24e6e5","identity":{"dev":"16777234","ino":"521906075","uid":"501","mode":"33152","size":"34934","mtimeNs":"1793690031215883026","ctimeNs":"1793690031215883026"}},"roots":{"name":"launcher-package-production-source-roots-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-source-roots-candidate-01.json","bytes":39861,"sha256":"68b75709f853fc38717f781bd3dd25ac1b4c3ae8c1afa5331201916648c63d8e","identity":{"dev":"16777234","ino":"521901820","uid":"501","mode":"33152","size":"39861","mtimeNs":"1793686059040193061","ctimeNs":"1793686059040193061"}},"namespace":{"name":"launcher-package-namespace-summary-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-summary-01.mjs","bytes":9268,"sha256":"2e1ea1f53f45c1ae37ed0eea73fb3ca84d86b05680998c429e875a83740e6964","identity":{"dev":"16777234","ino":"521905142","uid":"501","mode":"33152","size":"9268","mtimeNs":"1793690313048862394","ctimeNs":"1793690313048862394"}},"ports":{"name":"launcher-build-tree-node-ports-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"}},"maxTotalPortCalls":2000000,"deadlineMs":60000},codePins=[{"name":"launcher-package-production-namespace-session-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-session-01.mjs","bytes":9482,"sha256":"c77c25dd335a1c609d93b032b736ee142b218ab5aef95b83b79c9e801f2ffaed","identity":{"dev":"16777234","ino":"521906341","uid":"501","mode":"33152","size":"9482","mtimeNs":"1793690547122515876","ctimeNs":"1793690547122515876"}},{"name":"launcher-package-namespace-summary-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-summary-01.mjs","bytes":9268,"sha256":"2e1ea1f53f45c1ae37ed0eea73fb3ca84d86b05680998c429e875a83740e6964","identity":{"dev":"16777234","ino":"521905142","uid":"501","mode":"33152","size":"9268","mtimeNs":"1793690313048862394","ctimeNs":"1793690313048862394"}},{"name":"launcher-build-tree-node-ports-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"}}],nodePin={"name":"node","path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}};
for(const p of [...codePins,config.inputs,config.roots])check(p);check(nodePin,false);
const outputName='launcher-package-production-namespace-candidate-01.json';
assert.throws(()=>lstatSync(join(work,outputName)),{code:'ENOENT'});
const {runPinnedProductionNamespaceCensus}=await import(pathToFileURL(codePins[0].path).href);
const observed=await runPinnedProductionNamespaceCensus(config);
const rowFields=['sourceRootIndex','metadataSha256','metadataBytesPerPass','legacyCaptureRecordsJsonBytes','entries','files','directories','symlinks','logicalFileBytes','maxFileBytes','portCallsForTwoPasses'];
const data={schema:'launcher-package-production-namespace-candidate/v1',config,codePins,nodePin,rowFields,rows:observed.rows,totals:observed.totals,rowsSha256:observed.rowsSha256,observedElapsedMs:observed.observedElapsedMs,originalParentDirectoriesVerified:177,originalRootAndManifestIdentitiesVerified:85,perRootPasses:2,candidateOnly:true,namespaceObserved:true,atomicSnapshot:false,contentHashed:false,manifestPayloadRehashed:false,rawLiteralLinksOnly:true,noTotalHeapBoundClaim:true,perRootMaxPortCalls:1000000,maxTotalPortCalls:config.maxTotalPortCalls,cooperativeDeadlineMs:config.deadlineMs,sourceProjectionAdmitted:false,symlinkContainmentAdmitted:false,actualDependencyResolution:false,sourcePayloadProvenanceAttested:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,wholeGoalComplete:false};
const output=saveNew(outputName,JSON.stringify(data)+'\n');observed.guardOriginals();
for(const p of [...codePins,config.inputs,config.roots])check(p);assert.deepEqual(full(lstatSync(nodePin.path,{bigint:true})),nodePin.identity);
console.log(JSON.stringify({output,roots:85,rowsSha256:observed.rowsSha256,totals:observed.totals,perRootPasses:2,allOriginalRootParentManifestIdentitiesRecheckedAfterSave:true,contentHashed:false,actualPackageExecution:false,spentDoNotReplay:true}));
