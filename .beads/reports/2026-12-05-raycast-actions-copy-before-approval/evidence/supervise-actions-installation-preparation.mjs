import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {hash} from 'node:crypto'
import {closeSync,existsSync,lstatSync,mkdirSync,mkdtempSync,openSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {basename,dirname,join,resolve,sep} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {spawnOwnedChild,watchTrackedChild,stopOwnedChild,hasOwnedChildRetired} from '/private/var/tmp/tockteam-release-dd11.noindex-ZsddTOX5/source/scripts/trusted-raycast-process.mjs'
const here=import.meta.dirname,repo='/Users/taowang/projects/tockteam',node="/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node",sha=b=>hash('sha256',b)
const [configPath,configDigest]=process.argv.slice(2)
assert.equal(realpathSync(process.execPath),realpathSync(node))
assert.ok(configPath.startsWith(here+sep)&&realpathSync(configPath)===configPath)
const bytes=readFileSync(configPath);assert.equal(sha(bytes),configDigest)
const cfg=JSON.parse(bytes)
assert.match(cfg.phase,/^[a-z]+(?:-[a-z0-9]+)*$/)
assert.ok(cfg.worker.startsWith(here+sep)&&realpathSync(cfg.worker)===cfg.worker)
assert.equal(sha(readFileSync(cfg.worker)),cfg.workerSha256)
assert.ok(Array.isArray(cfg.args)&&cfg.args.length<=16&&cfg.args.every(v=>typeof v==='string'&&v.length<1024))
assert.ok(cfg.timeoutMs>=10000&&cfg.timeoutMs<=15*60*1000)
assert.equal(process.env.HOME,'/Users/taowang')
const cwd=cfg.cwd??here
assert.equal(realpathSync(cwd),cwd)
const persist=(path,obj)=>writeFileSync(path,JSON.stringify(obj,null,2)+'\n',{flag:'wx',mode:0o600})
assert.equal(sha(readFileSync("/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/live-execution-state.json")),"1020d3c2980f6454eec6c7eaa6617c8146dfe9a0f5b11faeaeed204ba65eecd0")
assert.equal(JSON.parse(readFileSync("/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/live-execution-state.json")).guiLive,false)
const folder=mkdtempSync(join(here,'run-'+cfg.phase+'-'))
const priv=mkdtempSync('/private/var/tmp/tockteam-artwork-release-phase.noindex-')
assert.equal(realpathSync(priv),priv)
const t=lstatSync(priv)
assert.ok(t.isDirectory()&&!t.isSymbolicLink()&&t.uid===process.getuid()&&(t.mode&0o777)===0o700)
const ps=()=>execFileSync('/bin/ps',['-A','-o','pid=,ppid=,pgid=,lstart=,comm='],{encoding:'utf8',timeout:3000,maxBuffer:8*1024*1024}).trimEnd().split('\n').map(line=>{
 const match=line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\d+\s+\d+:\d+:\d+\s+\d+)\s+(.+)$/u)
 assert.ok(match,'Unexpected process table row')
 return {pid:Number(match[1]),ppid:Number(match[2]),pgid:Number(match[3]),start:match[4],program:match[5]}
})
const hasSecurity=rows=>rows.some(r=>basename(r.program.trim())==='SecurityAgent')
const initial=ps();assert.equal(hasSecurity(initial),false,'A system authorization prompt is present')
const out=openSync(join(folder,'stdout.log'),'wx',0o600),err=openSync(join(folder,'stderr.log'),'wx',0o600)
const env={HOME:'/Users/taowang',USER:'taowang',LOGNAME:'taowang',PATH:dirname(node)+':/usr/bin:/bin',TMPDIR:priv,TMP:priv,TEMP:priv,LC_ALL:'C',LANG:'C',NODE_DISABLE_COMPILE_CACHE:'1'}
const started=Date.now(),args=['--experimental-strip-types',cfg.worker,...cfg.args]
const child=spawnOwnedChild(node,args,{cwd,env,stdio:['ignore',out,err],detached:true})
closeSync(out);closeSync(err)
let terminal,launchError,stopReason=null,cleanupError=null,finalRows
child.once('close',(code,signal)=>{terminal={code,signal}})
child.once('error',e=>{launchError=e.message})
const retire=watchTrackedChild(child), actors=new Map(),id=row=>row.pid+'@'+row.start
const observe=rows=>{
 const selected=new Set(rows.filter(row=>row.pgid===child.pid||actors.has(id(row))).map(row=>row.pid))
 let count=-1
 while(count!==selected.size){count=selected.size;for(const r of rows)if(selected.has(r.ppid))selected.add(r.pid)}
 for(const r of rows)if(selected.has(r.pid))actors.set(id(r),r)
 return rows.filter(r=>selected.has(r.pid))
}
try{
 while(!terminal&&!launchError){
   const rows=ps();observe(rows)
   if(hasSecurity(rows)){stopReason='System authorization prompt appeared';break}
   if(Date.now()-started>=cfg.timeoutMs){stopReason='Phase deadline';break}
   await delay(200)
 }
}catch(e){stopReason=String(e.message)}
try{await retire(5000)}catch(e){cleanupError=e.message;try{await stopOwnedChild(child,700,true)}catch(other){cleanupError+=' / '+other.message}}
let remaining=[],securityAtEnd
try{finalRows=ps();securityAtEnd=hasSecurity(finalRows);remaining=observe(finalRows)}catch(e){cleanupError=cleanupError??e.message}
const retired=hasOwnedChildRetired(child,{group:true})
let privateTmpRemoved=false
if(retired&&remaining.length===0&&!cleanupError&&terminal?.code===0&&!stopReason){
 try{const current=lstatSync(priv);assert.equal(current.ino,t.ino);assert.equal(current.dev,t.dev);assert.ok(current.isDirectory()&&!current.isSymbolicLink());assert.equal(realpathSync(priv),priv);rmSync(priv,{recursive:true,force:false});privateTmpRemoved=!existsSync(priv)}catch(e){cleanupError=e.message}
}
const result={phase:cfg.phase,configDigest,worker:cfg.worker,workerSha256:cfg.workerSha256,arguments:cfg.args,started:new Date(started).toISOString(),ended:new Date().toISOString(),folder,homePreserved:true,privateTmp:priv,privateTmpRemoved,terminal,launchError:launchError??null,stopReason,cleanupError,securityAtStart:false,securityAtEnd,ownedGroupRetired:retired,observedActors:actors.size,actors:[...actors.values()],remaining,stdout:join(folder,'stdout.log'),stderr:join(folder,'stderr.log')}
persist(join(folder,'session.json'),result)
console.log(JSON.stringify({phase:cfg.phase,receipt:join(folder,'session.json'),terminal,launchError,stopReason,cleanupError,actors:actors.size,remaining:remaining.length,securityAtEnd,privateTmpRemoved}))
if(terminal?.code!==0||terminal?.signal!==null||stopReason||launchError||cleanupError||securityAtEnd||!retired||remaining.length||!privateTmpRemoved)process.exitCode=1
