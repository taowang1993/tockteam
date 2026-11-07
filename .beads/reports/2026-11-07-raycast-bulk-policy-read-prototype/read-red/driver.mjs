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



import {spawnSync} from 'node:child_process';
const scopePin={"name":"descriptor-cache-setup-reads-red-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-setup-reads-red-scope-01.json","bytes":9849,"sha256":"6746035e3decd8837f0913a20b62c66cb1fca3b4ebb865f365474bc0486e8c71","identity":{"dev":"16777234","ino":"525630721","uid":"501","mode":"33152","size":"9849","mtimeNs":"1794016098768705286","ctimeNs":"1794016098768705286"}};
const scoped=checkedFile(scopePin.path,65536);assert.equal(scoped.sha256,scopePin.sha256);assert.deepEqual(scoped.identity,scopePin.identity);const scope=JSON.parse(scoped.content);
assert.equal(scope.target,'prototype');assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'');assert.deepEqual(directoryPin(work),scope.work);
function inputsCurrent(){for(const row of scope.inputs){const f=checkedFile(row.path,65536);assert.equal(f.bytes,row.bytes);assert.equal(f.sha256,row.sha256);assert.deepEqual(f.identity,row.identity)}const n=checkedFile(scope.node.path,256*1024**2,false);assert.equal(n.bytes,scope.node.bytes);assert.equal(n.sha256,scope.node.sha256);assert.deepEqual(n.identity,scope.node.identity)}
inputsCurrent();
const result=spawnSync(scope.node.path,scope.argv,{cwd:work,env:scope.env,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:60000,killSignal:'SIGTERM',maxBuffer:65536});
const stdout=saveNew('descriptor-cache-setup-reads-red-01.stdout.log',result.stdout??''),stderr=saveNew('descriptor-cache-setup-reads-red-01.stderr.log',result.stderr??'');let postError=null;
try{inputsCurrent();assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'');assert.deepEqual(directoryPin(work),scope.work)}catch(error){postError={name:error.name,message:String(error.message).slice(0,2048)}}
const classification={behavioralRedAccepted:false,problems:[]};let cleanup=null,resources=null;
try{
 assert.equal(result.status,1);assert.equal(result.signal,null);assert.equal(result.error,undefined);assert.equal(postError,null);assert.equal(result.stderr,'');
 const tap=result.stdout;assert.ok(/^not ok 1 - Bulk Read Lifetimes Receive Policy Before First Read$/m.test(tap));assert.equal((tap.match(/^not ok /gm)||[]).length,1);assert.equal((tap.match(/^ok /gm)||[]).length,0);
 for(const line of ['# tests 1','# pass 0','# fail 1','# cancelled 0','# skipped 0','# todo 0'])assert.ok(tap.split(/\r?\n/u).includes(line),'Missing exact TAP total '+line);
 assert.ok(tap.includes(scope.acceptance.expectedFailure));assert.ok(/^\s+code: 'ERR_ASSERTION'$/m.test(tap));assert.ok(/^\s+name: 'AssertionError'$/m.test(tap));
 const diagnostics=tap.split(/\r?\n/u).flatMap(line=>{const match=/^\s*# (\{.*\})\s*$/u.exec(line);return match?[JSON.parse(match[1])]:[]});assert.equal(diagnostics.length,2);
 cleanup=diagnostics.find(row=>row.event==='bulk-policy-test-cleanup');resources=diagnostics.find(row=>row.event==='bulk-policy-test-resources');assert.ok(cleanup&&resources);
 assert.equal(cleanup.mode,'prototype');assert.equal(cleanup.removed,true);assert.equal(cleanup.drained,true);assert.equal(cleanup.restored,true);assert.equal(cleanup.primaryError,null);assert.equal(cleanup.writeReturnWasUndefined,true);assert.deepEqual(cleanup.cleanupErrors,[]);
 for(const key of scope.acceptance.requireLifecycleFlags)assert.equal(cleanup.lifecycle[key],true,'Incomplete lifecycle '+key);
 assert.ok(cleanup.root.startsWith(work+'/tockteam-user-raycast-roster-')&&cleanup.root.endsWith('.noindex'));assert.throws(()=>lstatSync(cleanup.root),{code:'ENOENT'});
 assert.deepEqual(resources.samples.map(row=>row.phase),scope.resources.samples);assert.ok(resources.samples.every(row=>row.pass===true));

 assert.equal(cleanup.historyOverflow,false);assert.equal(cleanup.activeDescriptorCount,0);assert.deepEqual(cleanup.untrackedReads,[]);
 assert.ok(Array.isArray(cleanup.readLifetimes)&&cleanup.readLifetimes.length<=128);assert.ok(Array.isArray(cleanup.policyCalls)&&cleanup.policyCalls.length<=128);
 const rows=cleanup.readLifetimes;assert.equal(new Set(rows.map(row=>row.generation)).size,rows.length);
 for(const row of rows){assert.equal(row.closed,true);assert.ok(Number.isSafeInteger(row.generation)&&row.generation>0);assert.ok(row.closeSequence>row.openSequence);assert.ok(row.path===cleanup.root||row.path.startsWith(cleanup.root+'/'))}
 for(const call of cleanup.policyCalls){assert.equal(call.matchesCurrent,true);assert.equal(call.regular,true);assert.equal(Number(call.mode)&0o7777,0o600);assert.equal(call.nlink,'1');assert.equal(call.uid,String(process.getuid()));const row=rows.find(row=>row.fd===call.fd&&row.generation===call.generation);assert.ok(row);assert.equal(row.path,call.path);assert.equal(row.flags,call.flags);assert.equal(row.dev,call.dev);assert.equal(row.ino,call.ino);assert.equal(row.uidAtOpen,call.uid);assert.equal(row.firstPolicySequence,call.sequence)}
 assert.equal(cleanup.policyCalls.length,1);assert.equal(cleanup.policyCalls[0].flags,'wx');assert.equal(cleanup.policyCalls[0].size,'0');assert.equal(cleanup.policyCalls[0].phase,'write');
 const bulk=rows.filter(row=>row.firstReadSequence!==null&&BigInt(row.firstReadSize)>=1048576n&&['write','capture'].includes(row.firstReadPhase));assert.ok(bulk.some(row=>row.firstReadPhase==='write'));assert.ok(bulk.some(row=>row.firstReadPhase==='capture'));
 for(const row of bulk){assert.equal(row.regularAtOpen,true);assert.equal(row.firstReadRegular,true);assert.equal(Number(row.firstReadMode)&0o7777,0o600);assert.equal(row.firstReadNlink,'1');assert.equal(row.uidAtOpen,String(process.getuid()));assert.equal(row.bytesRead,1048576)}
 assert.ok(bulk.some(row=>row.firstPolicySequence===null||row.firstPolicySequence>=row.firstReadSequence),'No missing-before-read counterexample');
 const snaps=cleanup.mutationSnapshots;assert.equal(snaps.length,3);assert.ok(snaps.every(s=>s&&Number.isSafeInteger(s.mutationEvents)&&/^[a-f0-9]{64}$/u.test(s.eventSha256)));assert.deepEqual(snaps[0],snaps[1]);assert.deepEqual(snaps[0],snaps[2]);
 assert.ok(rows.some(row=>row.firstReadPhase==='restored'&&row.firstPolicySequence===null&&row.bytesRead===1048576));
 classification.missingReadGenerations=bulk.filter(row=>row.firstPolicySequence===null||row.firstPolicySequence>=row.firstReadSequence).map(row=>row.generation);

 classification.behavioralRedAccepted=true;
}catch(error){classification.problems.push({name:error.name,message:String(error.message).slice(0,2048)})}
const record=saveNew('descriptor-cache-setup-reads-red-result-01.json',JSON.stringify({schema:'bulk-policy-test-run/v2',target:scope.target,scope:scopePin,child:{status:result.status,signal:result.signal,pid:result.pid,error:result.error?{name:result.error.name,code:result.error.code,message:result.error.message}:null},stdout,stderr,postError,classification,cleanup,resources,notActualToolTerminal:true,wholeGoalComplete:false},null,2)+'\n');
console.log(JSON.stringify({record,childStatus:result.status,childSignal:result.signal,classification,stdout,stderr,postError}));process.exitCode=classification.behavioralRedAccepted?1:2;
