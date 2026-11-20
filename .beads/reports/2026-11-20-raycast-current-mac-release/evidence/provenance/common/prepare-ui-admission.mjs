import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
const work=import.meta.dirname
const root='/Users/taowang/projects/tockteam'
const build=join(dirname(work),'current-release-build-corrected.noindex-8G5a8P')
const packageWork=join(dirname(work),'current-package-preparation.noindex-cgWWyB')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const identity=stat=>({dev:stat.dev,ino:stat.ino,uid:stat.uid,gid:stat.gid,mode:stat.mode})
const workStat=fs.lstatSync(work), workIdentity=identity(workStat)
assert.equal(fs.realpathSync(work),work); assert.equal(workStat.mode&0o777,0o700)
assert.equal(workStat.uid,process.getuid()); assert.equal(workStat.gid,process.getgid())
const sameWork=()=>assert.deepEqual(identity(fs.lstatSync(work)),workIdentity)
function save(name,value){sameWork();const bytes=Buffer.from(JSON.stringify(value,null,2)+'\n');const fd=fs.openSync(join(work,name),'wx',0o600);try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}sameWork();assert.deepEqual(fs.readFileSync(join(work,name)),bytes);return {path:join(work,name),bytes:bytes.length,sha256:sha(bytes)}}
function pin(path,expected){const s=fs.lstatSync(path);assert.ok(s.isFile()&&!s.isSymbolicLink()&&s.nlink===1);assert.equal(fs.realpathSync(path),path);const actual=sha(fs.readFileSync(path));assert.equal(actual,expected);return {path,sha256:actual}}
const worker=pin(join(work,'ui-proof-worker.mjs'),'a25f02814ad9c4c98223efa959c1fae6d226fc5aabfd783058cea48740dc203b')
const supervisor=pin(join(work,'ui-proof-supervisor.mjs'),'a28423c99abe7ef79ed3685a780db6fbcd2a00823d31eb922a1973549321389c')
const owner={schema:'owned-current-packaged-ui-owner/v1',ready:true,root,head:'6f6d359f45be8876dc6f5ba6a8cb0dff32e1f8b5',workIdentity,workerSha256:worker.sha256,supervisorSha256:supervisor.sha256,
packageInputs:pin(join(packageWork,'package-input-manifest.json'),'05042b2284b6a89deb47d3e4c73e4da56906a03aa3cff78fde375cf22a71557e'),
buildInputs:pin(join(build,'input-manifest.json'),'5c881881aadf6709bfe8d3ef3b8bccd6cfe1a6ceca0cabd7e07eb6f6f32cb258'),
buildAfter:pin(join(build,'after.json'),'f0db62471a619cb48684c814dc635ae4f42e09549a3a8eef748e4a238b5a984f'),
packageProof:pin(join(root,'.cache/raycast-private-mac-package.noindex-q6ou9m/result.json'),'123a592eb64d2b501fcb83a174f6526235f94880d5ab50209bc0704358ed7815'),
playwrightBindings:[
{name:'playwright',version:'1.65.0-alpha-2026-10-30',...pin('/Users/taowang/Library/pnpm/store/v11/links/@/playwright/1.65.0-alpha-2026-10-30/d72ee6213a63470f46c4b5cf1e0abb5d4273cb09518e01a1947899b872644db3/node_modules/playwright/package.json','fe3c6792e66cbf7277d6da6d744afe78db8cfa12138129b6eaa3a83cc1d2da37')},
{name:'playwright-core',version:'1.65.0-alpha-2026-10-30',...pin('/Users/taowang/Library/pnpm/store/v11/links/@/playwright-core/1.65.0-alpha-2026-10-30/b247dbe3d0ec2f7b8bca774ffbbf3ebe0d504be8e4f4bd9639d3fc51c3b24263/node_modules/playwright-core/package.json','29b0cb546167aafa439b2a62e4af8caad9f61fce428d34a43b144ce07d69070f')}
],uiTools:pin(join(work,'ui-tools.json'),'75e1e14ba41656e347f3498652665a7479530f84071420134d151c01b5c0a971')}
const ownerPin=save('owner.json',owner),phases=['command-preferences','common-default']
const planPins=phases.map(phase=>save(`${phase}.plan.json`,{schema:'owned-current-packaged-ui-plan/v1',ready:true,root,head:owner.head,workIdentity,phase,ownerSha256:ownerPin.sha256,workerSha256:worker.sha256,supervisorSha256:supervisor.sha256}))
const forbidden=()=>{throw Error('Metadata admission must not start a process, app, or native proof')}
function actualDeclarations(sourcePin){
 const source=fs.readFileSync(sourcePin.path,'utf8');assert.equal(sha(Buffer.from(source)),sourcePin.sha256)
 const lines=source.split('\n');assert.equal(lines.filter(line=>line.startsWith('import ')).length,7)
 let declarations=lines.filter(line=>!line.startsWith('import ')).join('\n')
 const tail="main().catch(error => { console.error(error); process.exitCode = 1 })"
 assert.ok(declarations.endsWith(tail+'\n'));declarations=declarations.slice(0,-(tail.length+1))
 assert.equal((declarations.match(/import\.meta\.url/gu)||[]).length,sourcePin===worker?1:2)
 declarations=declarations.replaceAll('import.meta.url',JSON.stringify(pathToFileURL(sourcePin.path).href))
 const context=vm.createContext({assert,fs,execFileSync,spawn:forbidden,createHash,dirname,isAbsolute,join,relative,resolve,sep,fileURLToPath,process,Buffer,console,
 fingerprintMacBundle:forbidden,hasOwnedChildRetired:forbidden,spawnOwnedChild:forbidden,watchTrackedChild:forbidden,
 setTimeout:forbidden,setInterval:forbidden,clearTimeout:forbidden,clearInterval:forbidden})
 vm.runInContext(declarations,context,{timeout:10000,filename:sourcePin.path+'#declarations'})
 return {context,call:(expression,inputs={})=>{Object.assign(context,inputs);return vm.runInContext(expression,context,{timeout:30000})}}
}
const w=actualDeclarations(worker),s=actualDeclarations(supervisor)
// This is the actual raw fs.Stats entry path used by both mains. The reviewed predecessor
// fails on extra Stats fields; the normalized implementation must accept the same input.
const oldSource=fs.readFileSync(join(work,'ui-proof-worker.before-root-review.mjs'),'utf8')
const oldAssert=oldSource.slice(oldSource.indexOf('function assertWork('),oldSource.indexOf('function savePrivate('))
assert.ok(oldAssert.includes('workIdentity(stat), identity'))
assert.throws(()=>vm.runInNewContext(oldAssert+'\nassertWork(rawStat)',{assert,fs,WORK:work,workIdentity:identity,rawStat:workStat}),/Private work directory identity changed/u)
w.call('assertWork(rawStat)',{rawStat:workStat});s.call('assertWork(rawStat)',{rawStat:workStat})
const admitted=[]
for(const phase of phases){
 const workerResult=w.call('readOwnerAndPlan(phase,rawStat)',{phase,rawStat:workStat})
 const supervisorResult=s.call('readPlan(phase,rawStat)',{phase,rawStat:workStat})
 assert.equal(workerResult.ownerSha256,ownerPin.sha256);assert.equal(supervisorResult.ownerSha256,ownerPin.sha256)
 assert.equal(workerResult.planSha256,supervisorResult.planSha256)
 admitted.push({phase,ownerSha256:workerResult.ownerSha256,planSha256:workerResult.planSha256})
}
const uiTools=w.call('verifyUITools(owner)',{owner:JSON.parse(JSON.stringify(owner))})
const playwright=w.call('verifyPlaywright(owner)')
assert.equal(uiTools.entries,223)
const result={schema:'owned-current-packaged-ui-plan-admission/v1',at:new Date().toISOString(),head:owner.head,workIdentity,owner:ownerPin,plans:planPins,worker,supervisor,admitted,uiTools,playwright:JSON.parse(JSON.stringify(playwright)),originalRawStatBugReproduced:true,currentRawStatAdmitted:true,packageCodeImported:false,appOrNativeEffects:false}
const receipt=save('root-plan-admission.json',result)
console.log(JSON.stringify({receipt,admitted,uiTools,appOrNativeEffects:false}))
