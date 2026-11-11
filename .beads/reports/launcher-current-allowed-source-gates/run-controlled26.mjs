
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { hasOwnedChildRetired, spawnOwnedChild, stopTrackedChild, watchTrackedChild } from '/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs'

const repo='/Users/taowang/projects/tockteam', stage=dirname(process.argv[1])
const [name,parent,checkFlag,...extra]=process.argv.slice(2)
assert.equal(extra.length,0)
assert.ok(checkFlag===undefined||checkFlag==='--check-only')
const checkOnly=checkFlag==='--check-only'
const inventoryName='inventory-'+name+'.json'
const pattern=undefined
assert.match(name,/^[a-z0-9-]+$/u)
assert.match(inventoryName,/^inventory(?:-[a-z0-9-]+)?\.json$/u)
assert.equal(parent,'/private/var/tmp')
assert.equal(fs.realpathSync(parent),parent.replace(/\/$/u,''))
assert.equal(process.execPath,join(repo,'.stage/node-runtime/bin/node'))
assert.equal(process.version,'v24.20.0')
assert.equal(process.cwd(),repo)
const inventory=JSON.parse(fs.readFileSync(join(stage,inventoryName)))
const currentPaths=execFileSync('/usr/bin/git',['ls-files','-z','--','tests'],{encoding:'utf8',timeout:5000,maxBuffer:8*1024**2})
 .split('\0').filter(path=>/^tests\/[^/]+\.test\.ts$/u.test(path)||path==='tests/raycast-owned-hud-observation.test.mjs').sort()
assert.deepEqual(inventory.tests.map(row=>row.path).sort(),currentPaths)
assert.deepEqual(inventory.prohibited,['tests/trusted-raycast-native-effects.test.ts','tests/user-raycast-menu-build.test.ts'])
assert.deepEqual(inventory.held,['tests/tocktutor-graph-validation-contrast.test.ts'])
const admitted=inventory.tests.filter(r=>r.category!=='prohibited'&&r.category!=='display-gated').map(r=>r.path)
assert.deepEqual(admitted.slice().sort(),currentPaths.filter(path=>!inventory.prohibited.includes(path)&&!inventory.held.includes(path)))
const paths=inventory.selection??admitted
const controlled26=["tests/user-raycast-appearance-runtime.test.ts","tests/user-raycast-launch.test.ts","tests/user-raycast-open-with-runtime.test.ts","tests/user-raycast-search-dropdown-runtime.test.ts"]
assert.deepEqual(paths,controlled26)
assert.deepEqual(inventory.selection,controlled26)
assert.ok(paths.every(path=>admitted.includes(path)))
assert.equal(paths.some(path=>inventory.prohibited.includes(path)||inventory.held.includes(path)),false)
const clean=()=>{
 assert.equal(execFileSync('/usr/bin/git',['rev-parse','HEAD'],{encoding:'utf8',timeout:5000}).trim(),inventory.head)
 assert.equal(execFileSync('/usr/bin/git',['--no-optional-locks','-c','core.fsmonitor=false','status','--porcelain','--untracked-files=all'],{encoding:'utf8',timeout:5000}),inventory.expectedStatus??'')
}
clean()
assert.ok(paths.length>0&&new Set(paths).size===paths.length)
const inputPins=paths.map(path=>{
 const entry=inventory.tests.find(r=>r.path===path)
 assert.ok(entry&&!inventory.prohibited.includes(path),path)
 return entry
})
const verifyInputs=()=>{
 for(const {path,bytes,sha256,mode} of inputPins){
  const stat=fs.lstatSync(path)
  assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&fs.realpathSync(path)===join(repo,path),path)
  const body=fs.readFileSync(path,{flag:fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW})
  assert.deepEqual([body.length,hash('sha256',body),stat.mode&0o777],[bytes,sha256,mode],path)
 }
}
verifyInputs()
const ownerModule='/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs'
assert.equal(hash('sha256',fs.readFileSync(ownerModule)),'0295854fbf849ee2a79c0014a8fe9bff96166137009277b0d9e1d0a0cb8540e5')
if(checkOnly){console.log(JSON.stringify({phase:'source-root-preflight',head:inventory.head,inventory:inventoryName,testFiles:paths.length,admitted:admitted.length,held:inventory.prohibited.length+inventory.held.length,started:false}));process.exit(0)}
const git = (...args) => execFileSync('/usr/bin/git',['--no-optional-locks','-c','core.fsmonitor=false',...args],
 {encoding:'utf8',timeout:20000,maxBuffer:16*1024*1024})
const pin = path => {
 const stat=fs.lstatSync(path)
 const body=stat.isSymbolicLink()?fs.readlinkSync(path):stat.isFile()?fs.readFileSync(path,{flag:fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW}):undefined
 return {path,mode:stat.mode,type:stat.isSymbolicLink()?'symlink':stat.isFile()?'file':'other',sha256:body===undefined?null:hash('sha256',body)}
}
const files = directory => fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
 const path=join(directory,entry.name)
 return entry.isDirectory()?files(path):[path]
})
const staged = [".stage/node-runtime/bin/node",".stage/dsh-runtime/node_modules/.pnpm/node-pty@1.2.0-beta.15/node_modules/node-pty/prebuilds/darwin-arm64/spawn-helper",".stage/dsh-runtime/node_modules/.pnpm/node-pty@1.2.0-beta.15/node_modules/node-pty/prebuilds/darwin-x64/spawn-helper",".stage/dsh-runtime/node_modules/@tockteam/better-sidebar-runtime/node_modules/.tockteam-store/node-pty_1.1.0/node_modules/node-pty/prebuilds/darwin-arm64/spawn-helper",".stage/dsh-runtime/node_modules/@tockteam/better-sidebar-runtime/node_modules/.tockteam-store/node-pty_1.1.0/node_modules/node-pty/prebuilds/darwin-x64/spawn-helper"]
const snapshot = () => ({
 tracked: git('ls-files','-z').split('\0').filter(Boolean).sort().map(pin),
 outputs: files('dist').sort().map(pin),
 staged: staged.map(pin),
 cacheNames: fs.readdirSync('.cache').sort(),
})
const before = snapshot()
const testRunName=name
const saveSnapshot=(name,value)=>fs.writeFileSync(join(stage,testRunName+'.'+name),JSON.stringify(value)+'\n',{flag:'wx',mode:0o600,flush:true})
saveSnapshot('root-integrity-before.json',before)
console.log(JSON.stringify({phase:'root-integrity-pinned',tracked:before.tracked.length,outputs:before.outputs.length,staged:before.staged.length,testFiles:paths.length}))
process.umask(0o022)
const temporary=fs.mkdtempSync(join(parent,'tt-root.noindex-'))
const originalTemporary=fs.lstatSync(temporary)
assert.ok(originalTemporary.isDirectory()&&originalTemporary.uid===process.getuid()&&(originalTemporary.mode&0o777)===0o700)
if(originalTemporary.gid!==process.getgid())fs.chownSync(temporary,originalTemporary.uid,process.getgid())
const stat=fs.lstatSync(temporary)
assert.deepEqual([stat.dev,stat.ino,stat.uid,stat.mode,stat.gid],[originalTemporary.dev,originalTemporary.ino,originalTemporary.uid,originalTemporary.mode,process.getgid()])
const dirIdentity=s=>[s.dev,s.ino,s.uid,s.mode]
const census=()=>execFileSync('/bin/ps',['-ww','-axo','pid=,ppid=,pgid=,lstart=,command='],{encoding:'utf8',timeout:5000,maxBuffer:4*1024*1024}).split('\n').flatMap(line=>{
 const m=line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
 return m?[{pid:+m[1],parent:+m[2],group:+m[3],birth:m[4],command:m[5]}]:[]
})
const id=r=>r.pid+':'+r.birth
const security=r=>/(?:^|\/|\()SecurityAgent(?:[ )]|$)/u.test(r.command)
const baseline=new Set(census().filter(security).map(id))
assert.equal(baseline.size,0,'Existing SecurityAgent requires examination before verification')
const args=['--test','--test-concurrency=4','--test-timeout=90000','--test-reporter=tap',...(pattern?[`--test-name-pattern=${pattern}`]:[]),...paths]
const env={TOCKTEAM_OWNED_CHECK_ROOT:temporary,HOME:'/Users/taowang',PATH:dirname(process.execPath)+':/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',TMPDIR:temporary,TMP:temporary,TEMP:temporary,PNPM_CONFIG_IGNORE_SCRIPTS:'true',PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS:'false',PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN:'false',pnpm_config_verify_deps_before_run:'false',PNPM_CONFIG_IGNORE_PNPMFILE:'true',PNPM_CONFIG_UPDATE_NOTIFIER:'false',PNPM_CONFIG_OFFLINE:'true'}
const log=join(stage,name+'.tap'), stderr=join(stage,name+'.stderr.log')
const fd=fs.openSync(log,'wx',0o600), err=fs.openSync(stderr,'wx',0o600)
const observed=new Map()
let child,close,watch,deadline,error,stopping,terminal,retireOwned
const cleanupRetries=[]
const remember=row=>{
 const {pid,parent,group,birth}=row
 observed.set(id(row),{pid,parent,group,birth})
}
const sample=()=>{
 const rows=census()
 if(!error&&rows.some(row=>security(row)&&!baseline.has(id(row))))throw Error('SecurityAgent appeared')
 const seen=new Set(rows.filter(row=>observed.has(id(row))).map(row=>row.pid))
 if(child?.pid&&!terminal){
  const root=rows.find(row=>row.pid===child.pid&&row.parent===process.pid&&row.group===child.pid)
  if(root){remember(root);seen.add(root.pid)}
 }
 let expanded=true
 while(expanded){
  expanded=false
  for(const row of rows)if(seen.has(row.parent)&&!seen.has(row.pid)){
   remember(row);seen.add(row.pid);expanded=true
  }
 }
 return rows
}
function stop(){
 if(!child)return Promise.resolve()
 if(!stopping)stopping=(async()=>{
  const cutoff=Date.now()+8000
  for(;;){
   try{
    if(retireOwned)await retireOwned(500);else await stopTrackedChild(child,500)
    assert.equal(hasOwnedChildRetired(child,{group:true}),true)
    return
   }catch(reason){
    const retryable=reason instanceof AggregateError&&reason.errors.length>0
     &&reason.errors.every(cause=>cause.message==='Trusted command descendants did not stop or their ownership is unknown')
    if(!retryable||Date.now()>=cutoff)throw reason
    cleanupRetries.push({at:new Date().toISOString(),reason:String(reason)})
    await new Promise(resolve=>setTimeout(resolve,200))
   }
  }
 })().catch(reason=>{error??=reason})
 return stopping
}
const startedAt=new Date().toISOString()
try{
 child=spawnOwnedChild(process.execPath,args,{cwd:repo,env,detached:true,stdio:['ignore',fd,err]})
 retireOwned=watchTrackedChild(child)
 close=new Promise((resolve,reject)=>{
  child.once('error',reject)
  child.once('close',(code,signal)=>{terminal={code,signal};resolve(terminal)})
 })
 close.catch(()=>{})
 sample()
 console.log(JSON.stringify({phase:'source-cohort-started',name,files:paths.length,rootPid:child.pid,temporary}))
 watch=setInterval(()=>{try{sample()}catch(reason){error??=reason;stop()}},500)
 deadline=setTimeout(()=>{error??=Error('Root source deadline exceeded');stop()},15*60_000)
 await close
}catch(reason){
 error??=reason;stop()
 await stopping
 if(close)await close.catch(()=>{})
}finally{
 clearInterval(watch);clearTimeout(deadline)
 await stop()
 fs.closeSync(fd);fs.closeSync(err)
}
const ownedChildRetired=!!child&&hasOwnedChildRetired(child,{group:true})
const rows=sample()
const remaining=rows.filter(row=>observed.has(id(row))).map(row=>observed.get(id(row)))
const unowned=rows.filter(row=>row.command.includes(temporary)&&!observed.has(id(row))).map(({pid,parent,group,birth})=>({pid,parent,group,birth}))
const out=fs.readFileSync(log)
const counts=Object.fromEntries([...out.toString().matchAll(/^# (tests|pass|fail|cancelled|skipped|todo) (\d+)$/gm)].map(m=>[m[1],Number(m[2])]))
const diagnostics=fs.readFileSync(stderr)
let residue=fs.readdirSync(temporary).sort()
assert.deepEqual(dirIdentity(fs.lstatSync(temporary)),dirIdentity(stat))
if(ownedChildRetired&&remaining.length===0&&unowned.length===0&&residue.includes('jiti')){
 const path=join(temporary,'jiti'), d=fs.lstatSync(path)
 if(d.isDirectory()&&!d.isSymbolicLink()&&d.uid===stat.uid&&fs.readdirSync(path).length===0)fs.rmdirSync(path)
 residue=fs.readdirSync(temporary).sort()
}
let retired=false
if(ownedChildRetired&&remaining.length===0&&unowned.length===0&&residue.length===0){
 fs.rmdirSync(temporary);retired=true
}
clean();verifyInputs()
const after=snapshot()
saveSnapshot('root-integrity-after.json',after)
const changes={}
for(const key of ['tracked','outputs','staged']){
 const prior=new Map(before[key].map(p=>[p.path,JSON.stringify(p)]))
 const next=new Map(after[key].map(p=>[p.path,JSON.stringify(p)]))
 changes[key]=[...new Set([...prior.keys(),...next.keys()])].filter(path=>prior.get(path)!==next.get(path))
}
const newCacheRoots=after.cacheNames.filter(name=>!before.cacheNames.includes(name))
const missingCacheRoots=before.cacheNames.filter(name=>!after.cacheNames.includes(name))
const integrity={tracked:after.tracked.length,outputs:after.outputs.length,staged:after.staged.length,changes,newCacheRoots,missingCacheRoots}
saveSnapshot('root-integrity.json',integrity)
const inventoryChanged=Object.values(changes).some(paths=>paths.length>0)||newCacheRoots.length>0||missingCacheRoots.length>0
if(inventoryChanged)error??=Error('The protected repository snapshot changed')
const pinLog=(path,body)=>({path,bytes:body.length,sha256:hash('sha256',body)})
const result={name,head:inventory.head,node:process.execPath,startedAt,endedAt:new Date().toISOString(),args,terminal,
 counts,files:inputPins,stdout:pinLog(log,out),stderr:pinLog(stderr,diagnostics),integrity,observed:[...observed.values()],
 remaining,unowned,temporary,temporaryIdentity:{dev:stat.dev,ino:stat.ino,uid:stat.uid,gid:stat.gid,mode:stat.mode},ownedChildRetired,cleanupRetries,retired,residue,error:error?String(error):null}
fs.writeFileSync(join(stage,name+'.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600,flush:true})
console.log(JSON.stringify({phase:'source-cohort-complete',name,terminal,counts,observed:observed.size,remaining:remaining.length,unowned:unowned.length,retired,residue,error:result.error}))
if(terminal?.code!==0||terminal?.signal!==null||error||!ownedChildRetired||!retired||remaining.length||unowned.length)process.exitCode=1

