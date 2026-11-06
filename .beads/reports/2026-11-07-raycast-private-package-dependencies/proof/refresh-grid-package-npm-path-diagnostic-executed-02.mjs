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



const {readlinkSync}=await import('node:fs');const {createRequire}=await import('node:module');
function bound(p,retain=true){const f=checkedFile(p.path,Math.max(1,p.bytes,65536),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const scopeFile=checkedFile(join(work,'launcher-refresh-grid-package-scope-02.json'),65536);assert.equal(scopeFile.sha256,'b3b150a04a1e2ccfb817f204f46ae4812065d19ce2cfb30ac46d98208dbb6e6d');const scope=JSON.parse(scopeFile.content),clonePin=scope.productRefresh.clone,clone=JSON.parse(bound(clonePin).content);
const wrapper=checkedFile(join(work,'launcher-refresh-grid-package-launch-02.mjs'),65536);assert.equal(wrapper.sha256,'47699fd40236a7cf54afcf2ad53f7b9da3c517934a44909eef6d66639e8fbf74');const wt=wrapper.content.toString(),from=wt.indexOf('function verifyClone(){'),to=wt.indexOf('function repoGuard(){',from);assert.ok(from>0&&to>from);
const names=['assert','bound','clonePin','clone','directoryPin','createHash','join','lstatSync','full','readlinkSync','realpathSync','readdirSync','checkedFile'];const values=[assert,bound,clonePin,clone,directoryPin,createHash,join,lstatSync,full,readlinkSync,realpathSync,readdirSync,checkedFile];const verifyClone=Function(...names,wt.slice(from,to)+';return verifyClone')(...values);const cloneBefore=verifyClone();for(const p of [scope.node,scope.prerequisites.privateNode,...scope.workerInputPins])bound(p,false);
const npmRoot=join(dirname(dirname(scope.prerequisites.privateNode.path)),'lib/node_modules/npm'),req=createRequire(pathToFileURL(join(npmRoot,'package.json')));
const redactor=join(npmRoot,'node_modules/@npmcli/redact/lib/index.js'),matcher=join(npmRoot,'node_modules/@npmcli/redact/lib/matchers.js'),display=join(npmRoot,'lib/utils/display.js');const redactorPin={path:redactor,...checkedFile(redactor,65536)};assert.equal(redactorPin.sha256,'9ccb5d4a8da4f242d4890d49fe366e964aefd07ce48582cc930005c7287c864a');assert.equal(checkedFile(matcher,65536).sha256,'6816dd0f44a9f8027c42dd046df4bf4b80016eaa8580e8de3ea7917d030048b7');assert.equal(checkedFile(display,65536).sha256,'ec7af29eebcb43c362818ad2386518758a31692155f6363d8285182320972d8c');
const {redact}=req(join(npmRoot,'node_modules/@npmcli/redact'));const oldApp='/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-refresh-grid-application.noindex-ab599c2c-4b15-4f04-a1a7-01e992c26ff0/app';assert.ok(redact(oldApp).includes('.noindex-***'));assert.equal(redact(clone.destination),clone.destination);assert.equal(redact(scope.project),scope.project);
const processPin=scope.workerInputPins.find(p=>p.path===join(repo,'src/user-raycast-process.ts'));bound(processPin);const {spawnOwnedChild,stopOwnedChild,hasOwnedChildRetired}=await import(pathToFileURL(processPin.path).href);
const args=[join(npmRoot,'bin/npm-cli.js'),'list','-a','--include','prod','--include','optional','--omit','dev','--json','--long','--silent','--loglevel=error'];const env={...scope.workerEnvironment};let child,terminal,error,timer,securityTimer;const stdout=[],stderr=[];let outBytes=0,errBytes=0;
const security=()=>{const ps=execFileSync('/bin/ps',['-axo','comm='],{env:{PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'},maxBuffer:1048576,timeout:5000}).toString();assert.ok(!ps.split('\n').some(v=>v.trim().split('/').at(-1)==='SecurityAgent'),'SecurityAgent appeared')};security();
try{child=spawnOwnedChild(scope.prerequisites.privateNode.path,args,{cwd:clone.destination,env,detached:true,stdio:['ignore','pipe','pipe']});terminal=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',(code,signal)=>resolve({code,signal}));child.stdout.on('data',b=>{outBytes+=b.length;if(outBytes>4194304)reject(Error('npm stdout bound'));else stdout.push(b)});child.stderr.on('data',b=>{errBytes+=b.length;if(errBytes>49152)reject(Error('npm stderr bound'));else stderr.push(b)});timer=setTimeout(()=>reject(Error('npm diagnostic deadline')),30000);securityTimer=setInterval(()=>{try{security()}catch(e){reject(e)}},1000)})}catch(e){error=e}finally{clearTimeout(timer);clearInterval(securityTimer);if(child)await stopOwnedChild(child,250,true)}
assert.ok(child&&hasOwnedChildRetired(child,{group:true}));if(error)throw error;assert.equal(terminal.signal,null);assert.ok([0,1].includes(terminal.code));
const output=Buffer.concat(stdout),tree=JSON.parse(output),pkg=JSON.parse(checkedFile(join(clone.destination,'package.json'),65536).content);assert.equal(tree.path,clone.destination);const direct=Object.keys(pkg.dependencies).map(name=>{const d=tree.dependencies[name];assert.ok(d&&d.path);assert.equal(d.path,join(clone.destination,'node_modules',name));assert.ok(!d.path.includes('***'));const canonical=realpathSync(d.path);assert.ok(canonical.startsWith(clone.alias.resolvedTarget+'/'));return{name,version:d.version,path:d.path,canonical,exists:true}});assert.equal(direct.length,10);
const outputPath=join(work,'refresh-grid-package-npm-list-02.json');const fd=openSync(outputPath,'wx',0o600);try{writeFileSync(fd,output);fsyncSync(fd)}finally{closeSync(fd)}const outPin={path:outputPath,...checkedFile(outputPath,4194304,false)};const cloneAfter=verifyClone();assert.deepEqual(cloneAfter,cloneBefore);assert.deepEqual(full(lstatSync(scope.project,{bigint:true})),scope.projectIdentity);assert.equal(checkedFile(join(work,'launcher-refresh-grid-package-scope-02.json'),65536).sha256,scopeFile.sha256);
const saved=saveNew('refresh-grid-package-npm-list-diagnostic-02.json',JSON.stringify({schema:'private-npm-short-name-path-diagnostic/v1',terminal,args,cwd:clone.destination,output:outPin,stderr:Buffer.concat(stderr).toString(),rootPath:tree.path,direct,originalUuidPathRedacted:true,shortAlphanumericAppAndProjectPathsPreserved:true,cloneBefore,cloneAfter,clone239MetadataUnchanged:true,publicRetainedGroupRetired:true,installOrBuildRun:false,wholeGoalComplete:false},null,2)+'\n');console.log(JSON.stringify({saved,output:outPin,terminal,direct:direct.map(d=>({name:d.name,version:d.version,exists:d.exists})),clone239MetadataUnchanged:true,publicRetainedGroupRetired:true}));
