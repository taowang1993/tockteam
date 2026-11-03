import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { performance } from 'node:perf_hooks';
import { setTimeout, clearTimeout } from 'node:timers';

const NODE='/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node';
const CWD='/Users/taowang/projects/tockteam';
const ENV=Object.freeze({HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'});
function integer(v,min,max,label){assert.ok(Number.isSafeInteger(v)&&v>=min&&v<=max,'Invalid '+label);return v}

// Only for separately reviewed, pinned FIRST-PARTY stdin scripts. It is not a
// package-process sandbox, escaped-descendant census, or arbitrary-code cleanup
// proof. detached:true creates a fresh POSIX session/group; the reviewed caller,
// its synchronous reader and Git children inherit that group. Only that newly
// spawned live group's identifier may be signalled. Exit retires the leader;
// a later pipe-drain failure is reported as uncertainty, without signalling an
// already-exited leader/group. Raw prefixes are explicitly marked incomplete.
export async function superviseNodeGroup(options) {
 assert.equal(process.platform,'darwin');assert.equal(process.execPath,NODE);
 assert.equal(process.version,'v24.20.0');assert.equal(process.getuid(),501);
 assert.ok(options&&typeof options==='object');
 assert.deepEqual(Reflect.ownKeys(options).sort(),['drainMs','input','maxOutputBytes','timeoutMs']);
 const {input,timeoutMs,drainMs,maxOutputBytes}=options;
 assert.ok(typeof input==='string'&&input.length>0&&!input.includes('\0')&&Buffer.byteLength(input)<=65536&&Buffer.from(input).toString()===input,'Invalid pinned stdin source');
 integer(timeoutMs,1,180000,'hard deadline');integer(drainMs,1,5000,'drain deadline');integer(maxOutputBytes,1,32768,'retained output cap');
 const source=Buffer.from(input),started=performance.now();
 return await new Promise(resolve=>{
  const child=spawn(NODE,['--input-type=module'],{cwd:CWD,env:{...ENV},detached:true,stdio:['pipe','pipe','pipe']});
  // A successful POSIX spawn returns the actual owned PID before its event.
  // Establish custody immediately; timer safety must not await notification.
  const firstPid=Number.isSafeInteger(child.pid)&&child.pid>0?child.pid:null;
  let spawned=firstPid!==null,exited=false,closed=false,settled=false,reason=null,killRequested=false,rawComplete=true;
  let actualPid=firstPid,exitCode=null,exitSignal=null,drainTimer=null;
  const errors=[],killAttempts=[],stdout=[],stderr=[],retained={stdout:0,stderr:0},received={stdout:0,stderr:0};
  const hardTimer=setTimeout(()=>stop('deadline'),timeoutMs);
  function live(){return spawned&&!exited&&!closed&&child.exitCode===null&&child.signalCode===null}
  function finish() {
   if(settled)return;settled=true;clearTimeout(hardTimer);if(drainTimer)clearTimeout(drainTimer);
   resolve({spawned,actualPid,closed,terminalConfirmed:spawned&&closed,code:exitCode,signal:exitSignal,reason,
    rawComplete:rawComplete&&closed,stdout:Buffer.concat(stdout,retained.stdout),stderr:Buffer.concat(stderr,retained.stderr),
    receivedBytes:{...received},retainedBytes:{...retained},errors,killAttempts,
    elapsedMs:performance.now()-started,hardDeadlineMs:timeoutMs,drainDeadlineMs:drainMs,outputCapPerStream:maxOutputBytes});
  }
  function armDrain() {
   if(drainTimer||settled)return;
   drainTimer=setTimeout(()=>{
    if(settled)return;
    reason??='drain-timeout';rawComplete=false;
    // No new signal after an observed leader exit. Preserve the uncertainty.
    child.stdin.destroy();child.stdout.destroy();child.stderr.destroy();
    if(!exited)child.unref();
    finish();
   },drainMs);
  }
  function stop(cause) {
   if(settled)return;reason??=cause;
   if(!killRequested&&live()){
    killRequested=true;
    const attempt={groupId:actualPid,signal:'SIGKILL',callerWasLive:true,atMs:performance.now()-started,sent:false,error:null};
    assert.ok(Number.isSafeInteger(actualPid)&&actualPid>0&&actualPid===child.pid);
    // This ID came only from our fresh detached ChildProcess; never a saved ID.
    try{attempt.sent=process.kill(-actualPid,'SIGKILL')}catch(error){attempt.error=String(error);errors.push(attempt.error)}
    killAttempts.push(attempt);
   }
   armDrain();
  }
  function data(which,chunk) {
   if(settled)return;
   received[which]+=chunk.length;
   const available=maxOutputBytes-retained[which],take=Math.min(available,chunk.length);
   if(take>0){(which==='stdout'?stdout:stderr).push(Buffer.from(chunk.subarray(0,take)));retained[which]+=take}
   if(take<chunk.length){rawComplete=false;stop('output-limit')}
  }
  child.once('spawn',()=>{if(settled||exited||closed)return;spawned=true;actualPid=child.pid;if(reason!==null)stop(reason)});
  child.once('error',error=>{errors.push(String(error));reason??='spawn-error';armDrain()});
  child.once('exit',(code,signal)=>{exited=true;exitCode=code;exitSignal=signal;clearTimeout(hardTimer);armDrain()});
  child.once('close',(code,signal)=>{closed=true;exitCode=code;exitSignal=signal;finish()});
  child.stdout.on('data',chunk=>data('stdout',chunk));
  child.stderr.on('data',chunk=>data('stderr',chunk));
  for(const stream of [child.stdout,child.stderr])stream.on('error',error=>{errors.push(String(error));rawComplete=false;stop('output-error')});
  child.stdin.on('error',error=>{errors.push(String(error));stop('input-error')});
  child.stdin.end(source);
 });
}
