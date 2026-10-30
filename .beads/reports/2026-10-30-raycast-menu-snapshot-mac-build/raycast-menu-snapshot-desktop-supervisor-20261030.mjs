import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { execFileSync, spawn } from 'node:child_process'
import { basename, dirname, join, resolve, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { collectMainDisplayProcesses, superviseMainDisplayCapture } from '/Users/taowang/projects/tockteam/scripts/tocktutor-main-display-proof.mjs'
import { stopChildProcess } from '/Users/taowang/projects/tockteam/scripts/process-cleanup.mjs'

const repo='/Users/taowang/projects/tockteam'
const work='/Users/taowang/Documents/Codex/2026-10-29/r/work'
const node=join(repo,'.stage/node-runtime/bin/node')
const desktopTool=join(repo,'scripts/raycast-packaged-desktop-proof.mjs')
process.chdir(repo)
const expectedNodeSha='9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const expectedPlaywrightManifest='/Users/taowang/Library/pnpm/global/v11/15e15-18dfc9f9b0953578-0/node_modules/.pnpm/@playwright+cli@0.1.22/node_modules/@playwright/cli/package.json'
const maxLogBytes=16*1024*1024
const deadlineMs=35*60*1000
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const readJson=path=>JSON.parse(fs.readFileSync(path,'utf8'))
const pinFile=path=>{const stat=fs.lstatSync(path);assert.ok(stat.isFile()&&!stat.isSymbolicLink(),`Require a regular file: ${path}`);const bytes=fs.readFileSync(path);return{path,bytes:bytes.length,sha256:sha(bytes),mode:stat.mode}}
const status=()=>execFileSync('git',['status','--porcelain','--untracked-files=all'],{cwd:repo,encoding:'utf8'}).trim()
const head=()=>execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim()
const entry=(path,gitEntry)=>{
  const stat=fs.lstatSync(path),gitBits=gitEntry?{gitMode:gitEntry.mode,gitObject:gitEntry.object,gitStage:gitEntry.stage}:{}
  if(stat.isSymbolicLink())return{path,kind:'symlink',link:fs.readlinkSync(path),mode:stat.mode,...gitBits}
  if(stat.isDirectory())return{path,kind:gitEntry?.mode==='160000'?'gitlink-directory':'directory',sha256:null,mode:stat.mode,...gitBits}
  assert.ok(stat.isFile(),`Unsupported filesystem entry: ${path}`)
  const bytes=fs.readFileSync(path)
  return{path,kind:'file',bytes:bytes.length,sha256:sha(bytes),mode:stat.mode,...gitBits}
}
const tree=path=>{
  const rows=[]
  const visit=current=>{
    const stat=fs.lstatSync(current)
    if(stat.isSymbolicLink())rows.push({path:current,kind:'symlink',link:fs.readlinkSync(current),mode:stat.mode})
    else if(stat.isFile()){const bytes=fs.readFileSync(current);rows.push({path:current,kind:'file',bytes:bytes.length,sha256:sha(bytes),mode:stat.mode})}
    else{assert.ok(stat.isDirectory(),`Unsupported filesystem entry: ${current}`);rows.push({path:current,kind:'directory',sha256:null,mode:stat.mode});for(const name of fs.readdirSync(current).sort())visit(join(current,name))}
  }
  visit(path)
  return rows
}
const gitEntries=()=>execFileSync('git',['ls-files','--stage','-z'],{cwd:repo,encoding:'utf8'}).split('\0').filter(Boolean).map(record=>{
  const separator=record.indexOf('\t'),[mode,object,stage]=record.slice(0,separator).split(' ')
  return{path:record.slice(separator+1),mode,object,stage}
})
const playwrightInputs=input=>{
  assert.equal(input,expectedPlaywrightManifest,'Use the existing reviewed Playwright CLI package manifest')
  const physical=fs.realpathSync(input),physicalStat=fs.lstatSync(physical)
  let directory=physicalStat.isDirectory()?physical:dirname(physical),manifestPath
  for(;;){try{manifestPath=join(directory,'package.json');fs.accessSync(manifestPath);break}catch(error){if(error.code!=='ENOENT')throw error;const parent=dirname(directory);assert.notEqual(parent,directory,'Playwright package manifest not found');directory=parent}}
  manifestPath=fs.realpathSync(manifestPath)
  const manifest=readJson(manifestPath)
  assert.equal(manifest.name,'@playwright/cli')
  const require=createRequire(manifestPath),moduleName='playwright',modulePath=fs.realpathSync(require.resolve(moduleName)),apiRequire=createRequire(modulePath)
  const packageManifests=[moduleName,'playwright-core'].map(name=>fs.realpathSync(apiRequire.resolve(`${name}/package.json`)))
  const packageRoots=[...new Set(packageManifests.map((path,index)=>{
    assert.equal(readJson(path).name,[moduleName,'playwright-core'][index])
    return dirname(path)
  }))]
  assert.equal(packageRoots.length,2,'Require both Playwright implementation packages')
  return{requested:input,physical,manifestPath,modulePath,packageManifests,packageRoots}
}
const captureInputs=(owner,playwright)=>{
  const rows=[]
  const add=(source,path,gitEntry)=>rows.push({source,...entry(path,gitEntry)})
  for(const gitEntry of gitEntries())add('tracked',gitEntry.path,gitEntry)
  const distRows=tree('dist')
  assert.equal(distRows.filter(row=>row.kind==='file').length,205,'Unexpected dist output file count')
  for(const row of distRows)rows.push({source:'dist',...row})
  add('staged-node','.stage/node-runtime/bin/node')
  add('supervisor',import.meta.filename)
  add('desktop-consumer',desktopTool)
  add('build-after',owner.buildAfterPath)
  add('producer-package',owner.producerPackagePath)
  add('package-result',owner.packageResultPath)
  add('owner-file',join(root,'owner.json'))
  add('playwright-request',owner.playwrightModule)
  add('playwright-manifest',playwright.manifestPath)
  add('playwright-module',playwright.modulePath)
  for(const path of playwright.packageManifests)add('playwright-binding-manifest',path)
  for(const packageRoot of playwright.packageRoots)for(const row of tree(packageRoot))rows.push({source:'playwright-implementation',...row})
  const tsLink='node_modules/typescript',tsRoot=fs.realpathSync(tsLink)
  add('typescript-package-link',tsLink)
  add('typescript-package',join(tsRoot,'package.json'))
  for(const row of tree(join(tsRoot,'lib')))rows.push({source:'typescript-lib',...row})
  return rows.sort((a,b)=>`${a.source}\0${a.path}`.localeCompare(`${b.source}\0${b.path}`))
}
const identity=row=>`${row.pid}:${row.birth}`
const census=()=>execFileSync('/bin/ps',['-axo','pid=,ppid=,pgid=,lstart=,command='],{encoding:'utf8',timeout:5000,env:{...process.env,LC_ALL:'C'}}).split('\n').flatMap(line=>{const match=line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u);return match?[{pid:+match[1],parent:+match[2],group:+match[3],birth:match[4],command:match[5]}]:[]})
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const requestedRoot=process.argv[2]
assert.ok(typeof requestedRoot==='string'&&resolve(requestedRoot)===requestedRoot,'Pass the canonical owned desktop proof root')
const root=requestedRoot,cache=join(repo,'.cache'),ownerPath=join(root,'owner.json')
assert.equal(dirname(root),cache);assert.match(basename(root),/^raycast-menu-snapshot-desktop\.noindex-[A-Za-z0-9]+$/u)
assert.equal(fs.realpathSync(root),root)
const rootStat=fs.lstatSync(root)
assert.ok(rootStat.isDirectory()&&!rootStat.isSymbolicLink()&&rootStat.uid===process.getuid()&&(rootStat.mode&0o777)===0o700)
assert.deepEqual(fs.readdirSync(root).sort(),['owner.json'],'Require a fresh owner root')
const ownerStat=fs.lstatSync(ownerPath)
assert.ok(ownerStat.isFile()&&!ownerStat.isSymbolicLink()&&ownerStat.uid===process.getuid()&&(ownerStat.mode&0o077)===0)
const owner=readJson(ownerPath)
for(const key of ['dev','ino','uid','head','packageResultPath','packageResultSha256','buildAfterPath','buildAfterSha256','producerPackagePath','producerPackageSha256','playwrightModule'])assert.ok(owner[key]!==undefined,`Missing owner.${key}`)
for(const key of ['dev','ino','uid'])assert.equal(rootStat[key],owner[key],`Owner identity changed: ${key}`)
assert.equal(owner.uid,process.getuid());assert.equal(owner.head,head())
assert.equal(fs.realpathSync(process.execPath),fs.realpathSync(node),'Run with the pinned staged Node runtime')
assert.equal(process.env.HOME,'/Users/taowang')
assert.equal(status(),'','Require clean source before packaged Desktop proof')
assert.equal(fs.realpathSync(owner.buildAfterPath),owner.buildAfterPath)
assert.equal(fs.realpathSync(owner.producerPackagePath),owner.producerPackagePath)
assert.equal(fs.realpathSync(owner.packageResultPath),owner.packageResultPath)
const inputPaths=[owner.buildAfterPath,owner.producerPackagePath,owner.packageResultPath]
for(const path of inputPaths)assert.ok(path.startsWith(cache+sep),'Evidence input must be in repository .cache')
assert.equal(pinFile(node).sha256,expectedNodeSha,'Unexpected staged Node runtime')
assert.equal(fs.realpathSync(owner.playwrightModule),owner.playwrightModule,'Playwright input must be canonical')
const playwright=playwrightInputs(owner.playwrightModule)
assert.ok(fs.existsSync(expectedPlaywrightManifest),'Reviewed Playwright package manifest is unavailable')
const beforeHead=head(),beforeStatus=status()
assert.equal(beforeHead,owner.head);assert.equal(beforeStatus,'')
const packageResult=pinFile(owner.packageResultPath),buildAfter=pinFile(owner.buildAfterPath),producerPackage=pinFile(owner.producerPackagePath)
assert.equal(packageResult.sha256,owner.packageResultSha256)
assert.equal(buildAfter.sha256,owner.buildAfterSha256)
assert.equal(producerPackage.sha256,owner.producerPackageSha256)
const buildReceipt=readJson(owner.buildAfterPath),producerReceipt=readJson(owner.producerPackagePath)
assert.equal(buildReceipt.head,owner.head)
assert.equal(producerReceipt.head,owner.head)
assert.equal(producerReceipt.admissionPassed,true,'Producer package receipt must pass exact dist admission')
assert.equal(producerReceipt.packageResult.path,owner.packageResultPath)
assert.equal(producerReceipt.packageResult.pin.sha256,owner.packageResultSha256)
assert.equal(producerReceipt.sourceReceipts.after.path,owner.buildAfterPath)
assert.equal(producerReceipt.sourceReceipts.after.sha256,owner.buildAfterSha256)
const permanentArgs=[desktopTool,'--main-display-authorized','--disposable-installed','--package-proof',owner.packageResultPath,'--package-proof-sha256',owner.packageResultSha256,'--playwright-module',owner.playwrightModule]
const resultPath=join(root,'desktop-supervisor-result.json'),beforePath=join(root,'desktop-inputs-before.json'),afterPath=join(root,'desktop-inputs-after.json'),logPath=join(root,'desktop.log')
for(const path of [resultPath,beforePath,afterPath,logPath])assert.equal(fs.existsSync(path),false,`Refuse existing output: ${path}`)
const startedAt=new Date().toISOString(),deadline=Date.now()+deadlineMs
let tmp,tmpIdentity,child,closed,childClosed=false,logFd,stopPromise,interrupted=false,spawnError,inputsBefore
const observed=new Map(),securityBefore=new Set(census().filter(row=>/\/SecurityAgent(?:\s|$)/u.test(row.command)).map(identity)),signalHandlers=[]
const receipt={phase:'desktop',startedAt,root,ownerPath,home:process.env.HOME,homePreserved:true,args:permanentArgs,inputs:{packageResult,buildAfter,producerPackage,playwright},tmp:null,tmpIdentity:null}
const saveResult=()=>fs.writeFileSync(resultPath,JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600})
const closeLogFd=()=>{if(logFd===undefined)return;const fd=logFd;logFd=undefined;fs.closeSync(fd)}
const cleanupTmp=processCleanupPassed=>{
  const cleanup={removed:false}
  if(!tmp||!tmpIdentity){cleanup.failure='Temporary root identity was not captured; preserve it';return cleanup}
  if(!processCleanupPassed){cleanup.failure='Process cleanup incomplete; preserve the temporary root';return cleanup}
  let identityVerified=false
  try{
    const stat=fs.lstatSync(tmp)
    identityVerified=stat.isDirectory()&&!stat.isSymbolicLink()&&stat.dev===tmpIdentity.dev&&stat.ino===tmpIdentity.ino&&stat.uid===tmpIdentity.uid&&stat.uid===process.getuid()&&fs.realpathSync(tmp)===tmpIdentity.path
    assert.ok(identityVerified,'Temporary root identity or ownership changed')
    assert.deepEqual(fs.readdirSync(tmp),[],'Temporary root must be empty before removal')
    fs.rmdirSync(tmp)
    assert.equal(fs.existsSync(tmp),false,'Temporary root must be absent after empty-directory removal')
    cleanup.removed=true
  }catch(error){cleanup.failure=String(error);if(identityVerified)try{cleanup.retainedEntries=fs.readdirSync(tmp).sort()}catch{}}
  return cleanup
}
const stop=()=>stopPromise??=(async()=>{
  if(!child)return
  let failure
  try{await stopChildProcess(child,1000,1000)}catch(error){failure=error}
  if(closed){const terminal=await Promise.race([closed,delay(5000).then(()=>undefined)]);if(terminal){childClosed=true;receipt.childTerminal=terminal}else failure??=new Error('Child close event timed out')}
  else failure??=new Error('Child close observer was not installed')
  try{for(let index=0;index<3;index++){const remaining=collectMainDisplayProcesses(census(),observed);if(!remaining.length)break;for(const row of remaining)try{process.kill(row.pid,index<2?'SIGTERM':'SIGKILL')}catch(error){if(error.code!=='ESRCH')throw error}await delay(index<2?500:250)}assert.equal(collectMainDisplayProcesses(census(),observed).length,0,'Observed child actors remain')}
  catch(error){failure??=error}
  if(failure)throw failure
})()
const inspect=()=>{
  assert.ok(Date.now()<deadline&&!interrupted,'Desktop proof exceeded its 35-minute deadline or was interrupted')
  const logStat=fs.lstatSync(logPath)
  assert.ok(logStat.isFile()&&!logStat.isSymbolicLink()&&logStat.uid===process.getuid())
  assert.ok(logStat.size<=maxLogBytes,`Desktop proof log exceeded ${maxLogBytes} bytes`)
  const rows=census();collectMainDisplayProcesses(rows,observed)
  assert.ok(!rows.some(row=>/\/SecurityAgent(?:\s|$)/u.test(row.command)&&!securityBefore.has(identity(row))),'SecurityAgent appeared during proof')
}
for(const signal of ['SIGINT','SIGTERM']){const handler=()=>{interrupted=true;if(child)try{child.kill('SIGTERM')}catch(error){if(error.code!=='ESRCH')receipt.signalFailure=String(error)}};signalHandlers.push([signal,handler]);process.once(signal,handler)}
try{
  const currentRoot=fs.lstatSync(root);for(const key of ['dev','ino','uid'])assert.equal(currentRoot[key],owner[key],`Owner root changed before launch: ${key}`)
  inputsBefore=captureInputs(owner,playwright)
  fs.writeFileSync(beforePath,JSON.stringify({head:beforeHead,status:beforeStatus,inputs:inputsBefore},null,2)+'\n',{flag:'wx',mode:0o600})
  tmp=fs.mkdtempSync(join(root,'tmp.noindex-'));fs.chmodSync(tmp,0o700);fs.chownSync(tmp,process.getuid(),process.getgid())
  const tmpStat=fs.lstatSync(tmp);tmpIdentity={path:fs.realpathSync(tmp),dev:tmpStat.dev,ino:tmpStat.ino,uid:tmpStat.uid}
  assert.equal(tmpIdentity.path,tmp);assert.ok(tmpStat.isDirectory()&&!tmpStat.isSymbolicLink()&&tmpStat.uid===process.getuid()&&(tmpStat.mode&0o777)===0o700)
  receipt.tmp=tmp;receipt.tmpIdentity=tmpIdentity
  logFd=fs.openSync(logPath,'wx',0o600)
  const childEnv={...process.env,HOME:process.env.HOME,TMPDIR:tmp,TEMP:tmp,TMP:tmp,NODE_DISABLE_COMPILE_CACHE:'1'}
  assert.equal(childEnv.HOME,'/Users/taowang')
  child=spawn(node,permanentArgs,{cwd:repo,env:childEnv,detached:true,shell:false,stdio:['ignore',logFd,logFd]})
  receipt.rootPid=child.pid
  let resolveClosed
  closed=new Promise(resolve=>{resolveClosed=resolve})
  child.once('error',error=>{spawnError=String(error)})
  child.once('close',(code,signal)=>{childClosed=true;resolveClosed({code,signal,...(spawnError?{spawnError}:{})})})
  closeLogFd()
  let first
  for(let attempt=0;attempt<40&&!first&&!childClosed;attempt++){first=census().find(row=>row.pid===child.pid&&row.parent===process.pid&&row.group===child.pid);if(!first)await delay(50)}
  assert.ok(first,'Require fresh child census identity');observed.set(identity(first),first)
  receipt.launched={node,args:permanentArgs,pid:child.pid,group:child.pid,sourceHead:beforeHead,tmp,tmpIdentity,homePreserved:process.env.HOME===receipt.home,startedAt:new Date().toISOString()}
  console.log(JSON.stringify({phase:'started',work:root,pid:child.pid,privatePackage:owner.packageResultPath}))
  receipt.terminal=await superviseMainDisplayCapture({inspect,stop,capture:()=>closed,intervalMs:1000})
  assert.ok(fs.lstatSync(logPath).size<=maxLogBytes,`Desktop proof log exceeded ${maxLogBytes} bytes`)
  const terminalLines=fs.readFileSync(logPath,'utf8').split(/\r?\n/u).flatMap(line=>{try{const value=JSON.parse(line);return value?.phase==='terminal'?[value]:[]}catch{return[]}})
  receipt.consumerTerminal=terminalLines.at(-1)
}catch(error){receipt.failure=error?.stack??String(error)}finally{
  for(const[signal,handler]of signalHandlers)process.removeListener(signal,handler)
  try{closeLogFd()}catch(error){receipt.logCloseFailure=String(error)}
  try{await stop()}catch(error){receipt.stopFailure=String(error)}
  receipt.childClosed=child?childClosed:true;receipt.observed=[...observed.values()]
  let finalCensusPassed=false
  try{const rows=census();receipt.remainingOwned=collectMainDisplayProcesses(rows,observed);receipt.unownedMarkerMatches=tmp?rows.filter(row=>!observed.has(identity(row))&&row.command.includes(tmp)):[];finalCensusPassed=true}
  catch(error){receipt.finalCensusFailure=String(error);receipt.remainingOwned=[];receipt.unownedMarkerMatches=[]}
  receipt.finalCensusPassed=finalCensusPassed
  receipt.processCleanupPassed=(!child||childClosed)&&!receipt.stopFailure&&!receipt.logCloseFailure&&finalCensusPassed&&!receipt.remainingOwned.length&&!receipt.unownedMarkerMatches.length
  receipt.tmpCleanup=cleanupTmp(receipt.processCleanupPassed);receipt.cleanupPassed=receipt.processCleanupPassed&&receipt.tmpCleanup.removed
  try{
    const afterHead=head(),afterStatus=status(),inputsAfter=captureInputs(owner,playwright)
    receipt.sourceAfter={head:afterHead,status:afterStatus,inputs:inputsAfter}
    assert.equal(afterHead,beforeHead,'Source HEAD changed during proof');assert.equal(afterStatus,beforeStatus,'Source worktree changed during proof');assert.deepEqual(inputsAfter,inputsBefore,'Sealed inputs changed during proof')
    fs.writeFileSync(afterPath,JSON.stringify(receipt.sourceAfter,null,2)+'\n',{flag:'wx',mode:0o600})
  }catch(error){receipt.inputSealFailure=error?.stack??String(error)}
  try{const current=fs.lstatSync(root);for(const key of ['dev','ino','uid'])assert.equal(current[key],owner[key],`Owner root changed during proof: ${key}`);assert.ok(current.isDirectory()&&!current.isSymbolicLink()&&(current.mode&0o777)===0o700)}catch(error){receipt.ownerRootFailure=String(error)}
  receipt.homePreserved=process.env.HOME===receipt.home;receipt.endedAt=new Date().toISOString()
  try{saveResult()}catch(error){receipt.resultSaveFailure=String(error);process.exitCode=1}
  console.log(JSON.stringify({phase:'terminal',work:root,terminal:receipt.terminal,failure:receipt.failure,cleanupPassed:receipt.cleanupPassed,inputSealFailure:receipt.inputSealFailure,tmpCleanup:receipt.tmpCleanup,result:resultPath}))
}
if(receipt.failure||receipt.resultSaveFailure||receipt.inputSealFailure||receipt.ownerRootFailure||!receipt.cleanupPassed||receipt.terminal?.code!==0||receipt.consumerTerminal?.checksPassed!==true||receipt.consumerTerminal?.cleanupPassed!==true)process.exitCode=1
