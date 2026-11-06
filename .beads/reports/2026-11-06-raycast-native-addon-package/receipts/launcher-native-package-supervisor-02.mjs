import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {spawnOwnedChild,stopOwnedChild,hasOwnedChildRetired} from '/Users/taowang/projects/tockteam/src/user-raycast-process.ts'
import {join,dirname} from 'node:path'
const F=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'],full=s=>Object.fromEntries(F.map(k=>[k,String(s[k])])),fixed=id=>Object.fromEntries(F.slice(0,4).map(k=>[k,id[k]])),sha=b=>createHash('sha256').update(b).digest('hex')
function pinRead(p){assert.ok(p.bytes<=65536);assert.equal(fs.realpathSync(p.path),p.path);const s=fs.lstatSync(p.path,{bigint:true});assert.ok(s.isFile()&&!s.isSymbolicLink()&&s.uid===501n&&(Number(s.mode)&0o022)===0);assert.deepEqual(full(s),p.identity);const fd=fs.openSync(p.path,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK);let b;try{assert.deepEqual(full(fs.fstatSync(fd,{bigint:true})),p.identity);b=Buffer.alloc(p.bytes+1);let n=0;while(n<b.length){const c=fs.readSync(fd,b,n,b.length-n,null);if(!c)break;n+=c}assert.equal(n,p.bytes);b=b.subarray(0,n);assert.equal(sha(b),p.sha256);assert.deepEqual(full(fs.fstatSync(fd,{bigint:true})),p.identity)}finally{fs.closeSync(fd)}assert.deepEqual(full(fs.lstatSync(p.path,{bigint:true})),p.identity);return b}
function dir(p,id){assert.equal(fs.realpathSync(p),p);const s=fs.lstatSync(p,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===501n&&(Number(s.mode)&0o022)===0);if(id)assert.deepEqual(full(s),id);return full(s)}
export async function runPrivatePackage(cfg){
 assert.ok(cfg.scopePin&&cfg.codePin&&cfg.reviewPin)
 const scope=JSON.parse(pinRead(cfg.scopePin)),review=JSON.parse(pinRead(cfg.reviewPin))
 pinRead(cfg.codePin);assert.equal(scope.schema,'private-mac-directory-package-scope/v1')
 assert.equal(review.schema,'private-mac-directory-package-review/v1');assert.deepEqual(review.perspectives,['code simplification','security and hardening','performance optimization']);assert.deepEqual(review.scopePin,cfg.scopePin);assert.deepEqual(review.codePin,cfg.codePin);assert.equal(review.packageBuildGo,true);assert.equal(review.materialFindings,0)
 assert.equal(review.appLaunchGo,false);assert.equal(review.installedGo,false);assert.equal(review.wholeGoalComplete,false)
 assert.equal(process.execPath,scope.node.path);assert.deepEqual(full(fs.lstatSync(scope.node.path,{bigint:true})),scope.node.identity)
 assert.deepEqual(process.execArgv,['--input-type=module']);assert.equal(process.version,'v24.20.0');assert.equal(process.arch,'arm64')
 assert.deepEqual({...process.env},scope.controllerEnvironment)
 const privateNode=scope.prerequisites.privateNode;assert.equal(fs.realpathSync(privateNode.path),privateNode.path);const privateNodeStat=fs.lstatSync(privateNode.path,{bigint:true});assert.ok(privateNodeStat.isFile()&&!privateNodeStat.isSymbolicLink()&&privateNodeStat.uid===501n&&privateNodeStat.nlink===1n);assert.deepEqual(full(privateNodeStat),privateNode.identity)
 for(const p of [scope.worker,scope.cleanup])pinRead(p)
 for(const p of scope.workerInputPins)pinRead(p)
 const projectIdentity=dir(scope.project,scope.projectIdentity),work=dirname(scope.project),workId=dir(work)
 function guard(){assert.deepEqual(fixed(dir(work)),fixed(workId));assert.deepEqual(fixed(dir(scope.project)),fixed(projectIdentity))}
 function save(name,value){guard();const path=join(scope.project,name),b=Buffer.from(JSON.stringify(value)+'\n');assert.ok(b.length<=65536);const fd=fs.openSync(path,'wx',0o600);try{fs.writeFileSync(fd,b);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}guard();return{path,bytes:b.length,sha256:sha(b),identity:full(fs.lstatSync(path,{bigint:true}))}}
 const security=()=>{const out=execFileSync('/bin/ps',['-axo','comm='],{env:{PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'},maxBuffer:1048576,timeout:5000}).toString('utf8');assert.ok(!out.split('\n').some(s=>s.trim().split('/').at(-1)==='SecurityAgent'),'SecurityAgent appeared; stop the owned build tree')}
 security()
 let child,timer,securityTimer,primaryError,closed,closeResult,stopObserved=false,stdoutBytes=0,stderrBytes=0
 const stdoutPath=join(scope.project,'builder-stdout.log'),stderrPath=join(scope.project,'builder-stderr.log')
 const outFd=fs.openSync(stdoutPath,'wx',0o600),errFd=fs.openSync(stderrPath,'wx',0o600)
 const logs=[{fd:outFd,path:stdoutPath},{fd:errFd,path:stderrPath}]
 let rejectAbort;const aborted=new Promise((resolve,reject)=>{rejectAbort=reject});aborted.catch(()=>{})
 const fail=e=>{primaryError??=e;rejectAbort(e)}
 function sink(fd,chunk,kind){try{assert.ok(Buffer.isBuffer(chunk));const count=kind==='stdout'?(stdoutBytes+=chunk.length):(stderrBytes+=chunk.length);assert.ok(count<=65536,kind+' log exceeds bound');let at=0;while(at<chunk.length){const n=fs.writeSync(fd,chunk,at,chunk.length-at);assert.ok(n>0);at+=n}}catch(e){fail(e)}}
 const begun=save('build-started.json',{scope:cfg.scopePin,code:cfg.codePin,review:cfg.reviewPin,startedAt:new Date().toISOString(),packageBuildOnly:true,appLaunched:false,installed:false,wholeGoalComplete:false})
 try{
  guard();child=spawnOwnedChild(scope.node.path,[scope.worker.path],{cwd:scope.project,env:{...scope.workerEnvironment,TOCKTEAM_PRIVATE_PACKAGE_SCOPE:JSON.stringify(scope)},stdio:['ignore','pipe','pipe'],detached:true})
  closed=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',(code,signal)=>resolve({code,signal}))})
  child.stdout.on('data',b=>sink(outFd,b,'stdout'));child.stderr.on('data',b=>sink(errFd,b,'stderr'))
  console.log(JSON.stringify({phase:'private-package-build-started',pid:child.pid,project:scope.project,output:scope.output}))
  timer=setTimeout(()=>fail(new Error('Private package build exceeded thirty minutes')),1800000)
  securityTimer=setInterval(()=>{try{security()}catch(e){fail(e)}},1000)
  closeResult=await Promise.race([closed,aborted])
  if(primaryError)throw primaryError
  assert.equal(closeResult.signal,null);assert.equal(closeResult.code,0,'Actual package builder failed; inspect preserved logs')
 }catch(e){primaryError??=e}
 finally{
  clearTimeout(timer);clearInterval(securityTimer)
  if(child){try{await stopOwnedChild(child,250,true);stopObserved=hasOwnedChildRetired(child,{group:true});assert.equal(stopObserved,true)}catch(e){primaryError??=e}}
  for(const log of logs){try{fs.fsyncSync(log.fd)}catch(e){primaryError??=e}try{fs.closeSync(log.fd)}catch(e){primaryError??=e}}
 }
 guard()
 function logPin(path,observed){const st=fs.lstatSync(path,{bigint:true});assert.ok(st.isFile()&&!st.isSymbolicLink()&&st.uid===501n&&st.size<=65536n);const b=fs.readFileSync(path);assert.equal(b.length,Number(st.size));return{path,bytes:b.length,sha256:sha(b),identity:full(st),observedBytes:observed,truncated:observed>b.length}}
 const stdoutPin=logPin(stdoutPath,stdoutBytes),stderrPin=logPin(stderrPath,stderrBytes)
 for(const p of scope.workerInputPins){try{pinRead(p)}catch(e){primaryError??=e}}
 const result={schema:'private-mac-directory-package-result/v1',scope:cfg.scopePin,code:cfg.codePin,review:cfg.reviewPin,started:begun,project:scope.project,output:scope.output,childPid:child?.pid??null,closeResult,ownedProcessTreeStopped:stopObserved,stdout:stdoutPin,stderr:stderrPin,builderSucceeded:!primaryError,appLaunched:false,installed:false,wholeGoalComplete:false,error:primaryError?{name:String(primaryError.name),message:String(primaryError.message).slice(0,2000)}:null}
 const resultPin=save(primaryError?'build-failure.json':'build-result.json',result)
 if(primaryError)throw Object.assign(new Error('Private package build failed',{cause:primaryError}),{resultPin})
 console.log(JSON.stringify({phase:'private-package-build-finished',resultPin,builderSucceeded:true,ownedProcessTreeStopped:stopObserved}))
 return {...result,resultPin}
}
