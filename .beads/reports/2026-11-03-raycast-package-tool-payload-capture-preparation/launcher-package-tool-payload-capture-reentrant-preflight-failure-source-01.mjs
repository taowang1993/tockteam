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


const inputs=[{"name":"launcher-package-tool-payload-capture-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-capture-01.mjs","bytes":9449,"sha256":"592ae7b129e8fffab2e4567a239e26fdd3cda73c75c0769d1cd036fee4947346","identity":{"dev":"16777234","ino":"521928041","uid":"501","mode":"33152","size":"9449","mtimeNs":"1793717398637056605","ctimeNs":"1793717398637056605"}},{"name":"launcher-package-tool-payload-capture-contract-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-capture-contract-01.json","bytes":2135,"sha256":"6a593a89784c48b9850d539e3890bdcfd5301afdc263a6070e603e0a78f031dc","identity":{"dev":"16777234","ino":"521928040","uid":"501","mode":"33152","size":"2135","mtimeNs":"1793717250247662340","ctimeNs":"1793717250247662340"}},{"name":"launcher-package-tool-payload-capture-positive-01.test.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-capture-positive-01.test.mjs","bytes":2251,"sha256":"42b40914ad1746a2539713d2cbefbac2c6f312fbfd629b2777276bf038d8040d","identity":{"dev":"16777234","ino":"521927985","uid":"501","mode":"33152","size":"2251","mtimeNs":"1793717259832298916","ctimeNs":"1793717259832298916"}},{"name":"launcher-package-tool-payload-capture-fixture-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-capture-fixture-01.mjs","bytes":4961,"sha256":"e28a174ed340621a776c155a87f03c3533cc8872926e2fb758403f05901623cf","identity":{"dev":"16777234","ino":"521927984","uid":"501","mode":"33152","size":"4961","mtimeNs":"1793717259829778180","ctimeNs":"1793717259829778180"}},{"name":"launcher-package-capture-tree-01.mjs","bytes":7180,"sha256":"ff65833d3970e2cef03147e05c0aefa493000da937e637c84f060100ed34ab0d","identity":{"dev":"16777234","ino":"521833727","uid":"501","mode":"33152","size":"7180","mtimeNs":"1793630183709529755","ctimeNs":"1793630183709529755"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-capture-tree-01.mjs"},{"name":"launcher-package-tree-verifier-01.mjs","bytes":14360,"sha256":"8cf7c7982d63b2bb766073691fe100750282cd1c689d5ddb8b9f177b4e99b4c2","identity":{"dev":"16777234","ino":"521812408","uid":"501","mode":"33152","size":"14360","mtimeNs":"1793616418298784799","ctimeNs":"1793616418298784799"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tree-verifier-01.mjs"},{"name":"launcher-package-tool-payload-capture-reentrant-01.test.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-capture-reentrant-01.test.mjs","bytes":2077,"sha256":"f68ad33a0be94ae8be1a8aadb4dc876021ca98b3d8cd83ff5bdbefd24f3f1cba","identity":{"dev":"16777234","ino":"521928555","uid":"501","mode":"33152","size":"2077","mtimeNs":"1793717864356680466","ctimeNs":"1793717864356680466"}}],head='13fe87234d05dbf8c0ba11649402a72abf0c7ea6',nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}};
function pins(){for(const p of inputs){const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity)}assert.deepEqual(full(lstatSync(nodePin.path,{bigint:true})),nodePin.identity)}
function state(){assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)}
pins();state();
const args=['--test','--test-reporter=tap','--test-concurrency=4','--test-timeout=30000',join(work,'launcher-package-tool-payload-capture-reentrant-01.test.mjs')],env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'};
let status=null,signal=null,stdout='',stderr='',error=null;
try{const out=execFileSync(nodePin.path,args,{cwd:repo,env,maxBuffer:65536,timeout:90000});status=0;stdout=out.toString()}catch(e){status=Number.isInteger(e.status)?e.status:null;signal=e.signal??null;stdout=e.stdout?.toString()??'';stderr=e.stderr?.toString()??'';error={name:e.name,message:e.message,code:e.code??null}}
const raw=saveNew('launcher-package-tool-payload-capture-reentrant-red-raw-01.json',JSON.stringify({schema:'launcher-package-tool-payload-capture-reentrant-raw/v1',phase:'red',head,args,env,nodePin,inputs,status,signal,stdout,stderr,error,rawPreservedBeforeStatusAndPostchecks:true,noActualTargetPorts:true})+'\n');
pins();state();assert.equal(status,1);assert.equal(signal,null);assert.match(stdout,/# tests 3\b/);assert.match(stdout,/# fail 3\b/);assert.equal(stderr,'');
const result=saveNew('launcher-package-tool-payload-capture-reentrant-red-01.json',JSON.stringify({schema:'launcher-package-tool-payload-capture-reentrant-result/v1',phase:'red',raw,inputsUnchanged:true,headCleanUnchanged:true,status,tests:3,pass:0,fail:3,sameSyntheticTestRequired:true,noActualTargetPorts:true,wholeGoalComplete:false})+'\n');console.log(JSON.stringify({raw,result,stdout}));
