import test from 'node:test';
import assert from 'node:assert/strict';
import childProcess from 'node:child_process';
import { syncBuiltinESMExports } from 'node:module';
import { superviseNodeGroup } from './launcher-package-node-group-watchdog-01.mjs';

test('a delayed spawn notification beyond drain cannot outlive the owned-group stop',async()=>{
 const original=childProcess.spawn;
 let owned,exited=false,closed=false,closePromise;
 childProcess.spawn=(...args)=>{
  owned=original(...args);
  closePromise=new Promise(resolve=>owned.once('close',()=>{closed=true;resolve()}));
  owned.once('exit',()=>{exited=true});
  const emit=owned.emit;
  owned.emit=function(event,...values){
   if(event==='spawn'){setTimeout(()=>emit.call(this,event,...values),500);return true}
   return emit.call(this,event,...values);
  };
  return owned;
 };
 syncBuiltinESMExports();
 try{
  const r=await superviseNodeGroup({input:"setInterval(()=>{},1000);",timeoutMs:1,drainMs:200,maxOutputBytes:32768});
  assert.equal(r.reason,'deadline');
  assert.equal(r.terminalConfirmed,true);
  assert.equal(r.closed,true);
  assert.equal(r.signal,'SIGKILL');
  assert.equal(r.killAttempts.length,1);
  assert.equal(r.killAttempts[0].callerWasLive,true);
  await new Promise(resolve=>setTimeout(resolve,600));
  assert.equal(r.killAttempts.length,1,'A retired group must not be signalled by the late notification');
 }finally{
  // The RED implementation can return uncertain with a still-live fixture.
  // Keep its actual fresh ChildProcess handle, stop it, and observe close.
  if(owned&&!exited&&!closed)owned.kill('SIGKILL');
  if(closePromise)await closePromise;
  childProcess.spawn=original;syncBuiltinESMExports();
  assert.equal(closed,true,'The private fixture must close even when its assertion fails');
 }
});
