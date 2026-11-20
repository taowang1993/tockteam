import assert from 'node:assert/strict'
import fs from 'node:fs'
import {cp} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {dirname,join,relative,resolve} from 'node:path'
import {snapshotMacBundle,fingerprintMacBundle} from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'
import {hasOwnedChildRetired,spawnOwnedChild,watchTrackedChild} from '/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs'
const ROOT='/Users/taowang/projects/tockteam',WORK=import.meta.dirname
const SOURCE_RESULT=join(ROOT,'.cache/raycast-private-mac-package.noindex-q6ou9m/result.json')
const SOURCE_SHA='123a592eb64d2b501fcb83a174f6526235f94880d5ab50209bc0704358ed7815'
const EXPECTED_BUNDLE={schemaVersion:1,sha256:'23d99ac98073e9792e2a37fdc94624bc33c63ca190787c8fd6b4c6d2a7a0af96',files:233158,directories:41012,symlinks:18845,bytes:3102447300}
const sha=b=>createHash('sha256').update(b).digest('hex')
const identity=s=>({dev:s.dev,ino:s.ino,uid:s.uid,gid:s.gid,mode:s.mode})
const workIdentity=identity(fs.lstatSync(WORK)),deadline=Date.now()+20*60*1000
const actors=new Map(),children=[],groupRetirements=[],stops=new Map()
let output,outputIdentity,copy,copyIdentity,monitor,failure,securityEvent,sourceSnapshot,copySnapshot,signature
const sameWork=()=>{assert.equal(fs.realpathSync(WORK),WORK);assert.deepEqual(identity(fs.lstatSync(WORK)),workIdentity);assert.equal(workIdentity.mode&0o777,0o700)}
function save(name,value){sameWork();const path=join(WORK,name),bytes=Buffer.from(JSON.stringify(value,null,2)+'\n');fs.writeFileSync(path,bytes,{flag:'wx',mode:0o600,flush:true});return{path,bytes:bytes.length,sha256:sha(bytes)}}
function census(){const text=execFileSync('/bin/ps',['-ww','-axo','pid=,ppid=,pgid=,uid=,lstart=,command='],{encoding:'utf8',timeout:5000,maxBuffer:4*1024*1024,env:{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'}});return text.split('\n').flatMap(line=>{const m=line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u);return m?[{pid:+m[1],parent:+m[2],group:+m[3],uid:+m[4],birth:m[5].trim(),command:m[6]}]:[]})}
const id=r=>`${r.pid}:${r.birth}`,isSA=r=>/(?:^|\/|\()SecurityAgent(?:[ )]|$)/u.test(r.command)
const baseline=census().filter(isSA);assert.deepEqual(baseline,[],'Existing SecurityAgent requires examination')
function inspect(){const rows=census(),unexpected=rows.filter(isSA);if(unexpected.length&&!securityEvent){securityEvent={at:new Date().toISOString(),rows:unexpected};save('security-agent.json',securityEvent);failure??=Error('SecurityAgent observed; stopping owned copy verification')}
 const live=new Set(rows.filter(r=>actors.has(id(r))).map(r=>r.pid));for(const child of children){const r=rows.find(r=>r.pid===child.pid&&r.parent===process.pid&&r.group===child.pid);if(r){actors.set(id(r),r);live.add(r.pid)}}let changed=true;while(changed){changed=false;for(const r of rows)if(live.has(r.parent)&&!live.has(r.pid)){actors.set(id(r),r);live.add(r.pid);changed=true}}return rows}
function guard(){sameWork();assert.equal(process.env.HOME,'/Users/taowang');assert.ok(Date.now()<deadline,'Copy verification deadline exceeded');if(failure)throw failure;if(output){assert.equal(fs.realpathSync(output),output);assert.deepEqual(identity(fs.lstatSync(output)),outputIdentity)}}
async function verifySignature(app){guard();inspect();guard();const args=['--verify','--deep','--strict',app],child=spawnOwnedChild('/usr/bin/codesign',args,{cwd:ROOT,env:{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'},detached:true,shell:false,stdio:['ignore','pipe','pipe']});children.push(child);const stop=watchTrackedChild(child);stops.set(child,stop);let stdout='',stderr='',bytes=0;const consume=(which,b)=>{bytes+=b.length;if(bytes>1024*1024){failure??=Error('Signature verification output exceeded bound');void stop(500);return}if(which==='stdout')stdout+=b.toString();else stderr+=b.toString()};child.stdout.on('data',b=>consume('stdout',b));child.stderr.on('data',b=>consume('stderr',b));const terminal=new Promise((res,rej)=>{child.once('error',rej);child.once('close',(code,signal)=>res({code,signal}))});
 const timer=setInterval(()=>{try{inspect();guard()}catch(e){failure??=e;void stop(500)}},250);let close;try{inspect();close=await terminal}finally{clearInterval(timer);await stop(500);groupRetirements.push({pid:child.pid,retired:hasOwnedChildRetired(child,{group:true})})}guard();assert.deepEqual(close,{code:0,signal:null});return{executable:'/usr/bin/codesign',args,close,stdout,stderr,pid:child.pid,groupRetired:hasOwnedChildRetired(child,{group:true})}}
const signalHandlers=['SIGINT','SIGTERM','SIGHUP'].map(signal=>{const handler=()=>{failure??=Error('Copy verification interrupted: '+signal);for(const stop of stops.values())void stop(500)};process.on(signal,handler);return[signal,handler]})
const startedAt=new Date().toISOString()
try{
 guard();assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64');assert.equal(process.version,'v24.20.0');
 const sourceBytes=fs.readFileSync(SOURCE_RESULT);assert.equal(sha(sourceBytes),SOURCE_SHA);const source=JSON.parse(sourceBytes);assert.equal(source.built,true);assert.equal(source.launched,false);assert.equal(source.installed,false);assert.deepEqual(source.bundle,EXPECTED_BUNDLE);
 const sourceIdentity=identity(fs.lstatSync(source.privateApp));assert.equal(fs.realpathSync(source.privateApp),source.privateApp)
 save('plan.json',{schema:'owned-current-package-signature-copy-plan/v1',startedAt,head:'6f6d359f45be8876dc6f5ba6a8cb0dff32e1f8b5',sourceResult:{path:SOURCE_RESULT,sha256:SOURCE_SHA},sourceBundle:EXPECTED_BUNDLE,sourceIdentity,workIdentity,mode:'copy-signed-artifact-and-verify; no signing/build/install/app execution',homePreserved:true})
 monitor=setInterval(()=>{try{inspect();guard()}catch(e){failure??=e}},500)
 sourceSnapshot=snapshotMacBundle(source.privateApp);assert.deepEqual(sourceSnapshot.bundle,EXPECTED_BUNDLE);guard();inspect();guard();
 output=fs.realpathSync(fs.mkdtempSync(join(ROOT,'.cache/raycast-private-mac-package.noindex-')));fs.chmodSync(output,0o700);outputIdentity=identity(fs.lstatSync(output));copy=join(output,'TockTeam Desktop.app')
 save('output-custody.json',{output,outputIdentity,copy,source:source.privateApp,sourceIdentity})
 console.log(JSON.stringify({phase:'copying-already-signed-package',output,appLaunched:false}))
 await cp(source.privateApp,copy,{recursive:true,verbatimSymlinks:true,mode:fs.constants.COPYFILE_FICLONE,filter:()=>{guard();return true}})
 copyIdentity=identity(fs.lstatSync(copy));guard();inspect();guard();
 copySnapshot=snapshotMacBundle(copy);assert.deepEqual(copySnapshot.bundle,EXPECTED_BUNDLE);assert.equal(copySnapshot.entries.size,sourceSnapshot.entries.size)
 let separateFiles=0;for(const[path,row]of sourceSnapshot.entries){const target=copySnapshot.entries.get(path);assert.ok(target);assert.equal(target.kind,row.kind);if(row.kind==='file'){assert.notEqual(`${target.dev}:${target.ino}`,`${row.dev}:${row.ino}`,'Copy hard-linked its source');assert.equal(target.nlink,'1');separateFiles++}}
 console.log(JSON.stringify({phase:'verifying-preserved-signature',separateFiles,bundle:copySnapshot.bundle.sha256,appLaunched:false}))
 signature=await verifySignature(copy);assert.equal(signature.groupRetired,true)
 guard();assert.deepEqual(fingerprintMacBundle(copy),EXPECTED_BUNDLE);assert.deepEqual(fingerprintMacBundle(source.privateApp),EXPECTED_BUNDLE);assert.equal(sha(fs.readFileSync(SOURCE_RESULT)),SOURCE_SHA);assert.deepEqual(identity(fs.lstatSync(source.privateApp)),sourceIdentity)
 const relocate=value=>typeof value==='string'&&value.startsWith(source.privateApp+'/')?copy+value.slice(source.privateApp.length):Array.isArray(value)?value.map(relocate):value&&typeof value==='object'?Object.fromEntries(Object.entries(value).map(([k,v])=>[k,relocate(v)])):value
 const verification=save('signature-verification.json',{schema:'owned-current-signed-package-copy-verification/v1',head:'6f6d359f45be8876dc6f5ba6a8cb0dff32e1f8b5',startedAt,endedAt:new Date().toISOString(),sourceResult:{path:SOURCE_RESULT,sha256:SOURCE_SHA},sourceBundle:EXPECTED_BUNDLE,copyBundle:copySnapshot.bundle,signature,separateFiles,sourceUnchanged:true,copyOnly:true,newSigningPerformed:false,buildPerformed:false,appLaunched:false,installed:false})
 const result={...source,work:output,privateApp:copy,executable:join(copy,'Contents/MacOS/TockTeam Desktop'),inspection:relocate(source.inspection),signatureVerified:true,sourceBuildResult:{path:SOURCE_RESULT,sha256:SOURCE_SHA},signatureVerification:verification,copyOnly:true,newSigningPerformed:false,buildPerformed:false,sourceUnchanged:true}
 guard();const bytes=Buffer.from(JSON.stringify(result,null,2)+'\n'),path=join(output,'result.json');fs.writeFileSync(path,bytes,{flag:'wx',mode:0o600,flush:true});assert.deepEqual(fs.readFileSync(path),bytes);save('copy-result-reference.json',{path,bytes:bytes.length,sha256:sha(bytes),bundle:EXPECTED_BUNDLE,copyIdentity});console.log(JSON.stringify({phase:'signed-receipt-ready',path,sha256:sha(bytes),bundle:EXPECTED_BUNDLE.sha256,appLaunched:false}))
}catch(error){failure??=error}
finally{clearInterval(monitor);for(const stop of stops.values())await stop(500);for(const[signal,handler]of signalHandlers)process.off(signal,handler);for(const child of children)assert.equal(hasOwnedChildRetired(child,{group:true}),true);const rows=inspect(),remaining=rows.filter(r=>actors.has(id(r))),groups=new Set(children.map(c=>c.pid)),groupRemaining=rows.filter(r=>groups.has(r.group));if(remaining.length||groupRemaining.length)failure??=Error('Owned signature verifier group remains');const terminal=save('terminal.json',{schema:'owned-current-signed-package-copy-terminal/v1',startedAt,endedAt:new Date().toISOString(),success:!failure,output,outputIdentity,copy,copyIdentity,signature,groupRetirements,observedProcesses:[...actors.values()],finalCensusComplete:true,remaining,groupRemaining,securityEvent:securityEvent??null,failure:failure?{name:failure.name,message:String(failure.message).slice(0,3000)}:null,appLaunched:false,installed:false,homePreserved:true});console.log(JSON.stringify({phase:'signature-copy-terminal',receipt:terminal,success:!failure}));if(failure)process.exitCode=1}
