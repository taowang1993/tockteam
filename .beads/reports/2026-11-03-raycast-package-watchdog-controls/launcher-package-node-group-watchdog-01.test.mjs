import test from 'node:test';
import assert from 'node:assert/strict';
import { superviseNodeGroup } from './launcher-package-node-group-watchdog-01.mjs';
const invoke=(input,overrides={})=>superviseNodeGroup({input,timeoutMs:1500,drainMs:3000,maxOutputBytes:32768,...overrides});

test('collects complete bounded output only after the owned child closes',async()=>{
 const r=await invoke("process.stdout.write('bounded stdout');process.stderr.write('bounded stderr');");
 assert.equal(r.spawned,true);assert.ok(Number.isSafeInteger(r.actualPid)&&r.actualPid>0);
 assert.equal(r.terminalConfirmed,true);assert.equal(r.closed,true);assert.equal(r.code,0);assert.equal(r.signal,null);
 assert.equal(r.reason,null);assert.equal(r.rawComplete,true);assert.equal(r.killAttempts.length,0);
 assert.equal(r.stdout.toString(),'bounded stdout');assert.equal(r.stderr.toString(),'bounded stderr');
});
test('preserves a nonzero terminal status without signalling a retired child',async()=>{
 const r=await invoke("process.stdout.write('exit seven');process.exitCode=7;");
 assert.equal(r.terminalConfirmed,true);assert.equal(r.closed,true);assert.equal(r.code,7);
 assert.equal(r.reason,null);assert.equal(r.killAttempts.length,0);assert.equal(r.stdout.toString(),'exit seven');
});
test('hard deadline kills the fresh owned group and drains descendant-held pipes',async()=>{
 const input=String.raw`import {spawn} from 'node:child_process';
const child=spawn(process.execPath,['--input-type=module'],{stdio:['pipe','inherit','inherit']});
child.stdin.end("process.stdout.write('descendant-live\\n');setInterval(()=>{},1000);");
setInterval(()=>{},1000);`;
 const r=await invoke(input);
 assert.match(r.stdout.toString(),/descendant-live/);
 assert.equal(r.reason,'deadline');assert.equal(r.terminalConfirmed,true);assert.equal(r.closed,true);
 assert.equal(r.code,null);assert.equal(r.signal,'SIGKILL');assert.equal(r.rawComplete,true);
 assert.equal(r.killAttempts.length,1);assert.equal(r.killAttempts[0].groupId,r.actualPid);
 assert.equal(r.killAttempts[0].signal,'SIGKILL');assert.equal(r.killAttempts[0].callerWasLive,true);
});
test('stops a live owned group at the output cap and preserves a marked prefix',async()=>{
 const r=await invoke("process.stdout.write('x'.repeat(32769));setInterval(()=>{},1000);",{maxOutputBytes:256});
 assert.equal(r.reason,'output-limit');assert.equal(r.terminalConfirmed,true);assert.equal(r.closed,true);
 assert.equal(r.rawComplete,false);assert.equal(r.stdout.length,256);assert.equal(r.killAttempts.length,1);
});
