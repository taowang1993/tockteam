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



const {readlinkSync}=await import('node:fs');
const scopePin={"name":"launcher-refresh-grid-package-scope-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-refresh-grid-package-scope-02.json","bytes":21162,"sha256":"b3b150a04a1e2ccfb817f204f46ae4812065d19ce2cfb30ac46d98208dbb6e6d","identity":{"dev":"16777234","ino":"525292756","uid":"501","mode":"33152","size":"21162","mtimeNs":"1793983995156499132","ctimeNs":"1793983995156499132"}},codePin={"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-native-package-supervisor-02.mjs","bytes":7842,"sha256":"50353a43120b28b81b5ed38c45170376e3d5bfdf83e19d7ac03ac7975df757d2","identity":{"dev":"16777234","ino":"524647987","uid":"501","mode":"33152","size":"7842","mtimeNs":"1793955579665857812","ctimeNs":"1793955579665857812"}},recipePath=join(work,'launcher-refresh-grid-package-launch-02.mjs'),goPath=join(work,'launcher-refresh-grid-package-go-02.json');
function bound(pin,retain=true){const f=checkedFile(pin.path,pin.bytes>65536?pin.bytes:65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const scope=JSON.parse(bound(scopePin).content),goFile=checkedFile(goPath,65536),go=JSON.parse(goFile.content);assert.equal(go.schema,'private-mac-directory-package-go/v1');assert.equal(go.packageBuildGo,true);assert.equal(go.appLaunchGo,false);assert.equal(go.installedGo,false);assert.equal(go.singleUse,true);assert.deepEqual(go.scopePin,scopePin);assert.equal(go.wrapper.path,recipePath);bound(go.wrapper);const peer=JSON.parse(bound(go.reviewPin).content);assert.equal(peer.packageBuildGo,true);assert.deepEqual(peer.scopePin,scopePin);assert.deepEqual(peer.codePin,codePin);assert.equal(peer.materialFindings,0);
const clonePin=scope.productRefresh.clone,clone=JSON.parse(bound(clonePin).content);
function verifyClone(){
 bound(clonePin);assert.deepEqual(directoryPin(clone.destination),clone.destinationRootIdentity);assert.deepEqual(directoryPin(clone.alias.resolvedTarget),clone.alias.targetIdentity);
 const rows=[],expectedFiles=new Map(clone.rows.filter(r=>!r.directory).map(r=>[r.path,r]));for(const part of clone.metadataParts)rows.push(...JSON.parse(bound(part).content));assert.equal(rows.length,239);assert.equal(new Set(rows.map(r=>r.path)).size,239);
 const digest=createHash('sha256');for(const row of rows){assert.ok(row.path==='.'||!row.path.startsWith('/')&&!row.path.split('/').some(s=>['','..','.'].includes(s)));digest.update(JSON.stringify(row)+'\n');const path=join(clone.destination,row.path),s=lstatSync(path,{bigint:true});assert.deepEqual(full(s),row.identity);assert.equal(String(s.nlink),row.nlink);if(row.symlink){assert.equal(row.path,'node_modules');assert.ok(s.isSymbolicLink());assert.equal(readlinkSync(path),clone.alias.literal);assert.equal(realpathSync(path),clone.alias.resolvedTarget)}else{assert.equal(realpathSync(path),path);if(row.directory){assert.ok(s.isDirectory()&&!s.isSymbolicLink());assert.deepEqual(readdirSync(path).sort(),row.children)}else{const expected=expectedFiles.get(row.path);assert.ok(expected);const f=checkedFile(path,Math.max(1,expected.bytes),false);assert.equal(f.bytes,expected.bytes);assert.equal(f.sha256,expected.sha256);assert.deepEqual(f.identity,row.identity);assert.equal(s.nlink,1n)}}}
 assert.equal(digest.digest('hex'),clone.metadataSha256);for(const row of rows)assert.deepEqual(full(lstatSync(join(clone.destination,row.path),{bigint:true})),row.identity);return{files:216,directories:22,symlinks:1,fileBytes:clone.fileBytes,metadataRecords:239,metadataSha256:clone.metadataSha256,allBodiesAndFullF7Matched:true};
}
function repoGuard(){assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.expectedHead);assert.equal(git(['status','--porcelain=v1','--untracked-files=all'],1048576).length,0)}
repoGuard();for(const name of ['build-started.json','build-result.json','build-failure.json','builder-stdout.log','builder-stderr.log'])assert.throws(()=>lstatSync(join(scope.project,name)),{code:'ENOENT'});assert.deepEqual(full(lstatSync(scope.project,{bigint:true})),scope.projectIdentity);bound(codePin);for(const pin of[scope.node,scope.prerequisites.privateNode,...scope.workerInputPins])bound(pin,false);const cloneBefore=verifyClone();
const started=saveNew('launcher-refresh-grid-package-controller-started-02.json',JSON.stringify({scopePin,codePin,reviewPin:go.reviewPin,project:scope.project,cloneBefore,startedAt:new Date().toISOString(),packageBuildOnly:true,appLaunched:false,activeAtThisObservationOnly:true},null,2)+'\n');console.log(JSON.stringify({event:'refresh-grid-package-controller-started',started,project:scope.project}));
let result,cloneAfter,error;
try{const {runPrivatePackage}=await import(pathToFileURL(codePin.path).href);result=await runPrivatePackage({scopePin,codePin,reviewPin:go.reviewPin});assert.equal(result.builderSucceeded,true);assert.equal(result.ownedProcessTreeStopped,true);cloneAfter=verifyClone();repoGuard();bound(go.wrapper);bound(go.reviewPin);assert.equal(checkedFile(goPath,65536).sha256,goFile.sha256)}catch(e){error=e?.stack??String(e)}
const terminal=saveNew('launcher-refresh-grid-package-controller-terminal-02.json',JSON.stringify({scopePin,codePin,project:scope.project,result,cloneBefore,cloneAfter,complete:!error,error,finishedAt:new Date().toISOString(),externalToolExitZeroStillRequired:true,appLaunched:false,installed:false,wholeGoalComplete:false},null,2)+'\n');console.log(JSON.stringify({event:'refresh-grid-package-controller-terminal',complete:!error,terminal,error}));if(error)process.exitCode=1;
