import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { dirname, join, relative } from 'node:path'
const root='/Users/taowang/projects/tockteam', work=join(root,'.cache/raycast-build-menu-snapshot-20261030.noindex')
process.chdir(root)
const read=path=>JSON.parse(fs.readFileSync(path,'utf8'))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const pin=path=>{const bytes=fs.readFileSync(path);return {path,bytes:bytes.length,sha256:sha(bytes)}}
const save=(name,value)=>fs.writeFileSync(join(work,name+'.json'),JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600})
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const owner=read(join(work,'owner.json')), identity=fs.lstatSync(work)
for(const key of ['dev','ino','uid'])assert.equal(identity[key],owner[key])
const inputs=()=>{
  const paths=new Set([...read('.beads/reports/2026-10-17-raycast-compatibility-ledger.json').sourcePins.map(x=>x.path),...execFileSync('git',['ls-files','-z','--','src','plugins','scripts','web','assets','bin','package.json','pnpm-lock.yaml','dsh-source.json','cordis.patch.yml','tsconfig.json','THIRD_PARTY_NOTICES.md','LICENSE'],{encoding:'utf8'}).split('\0').filter(Boolean),'plugins/tocktutor/build-manifest.json','tests/desktop-package-notices.test.ts','tests/stage-dsh.test.ts',"/Users/taowang/Documents/Codex/2026-10-29/r/work/raycast-build-menu-snapshot-20261030.mjs"])
  return [...paths].sort().map(path=>{const s=fs.lstatSync(path);if(s.isSymbolicLink())return {path,symlink:fs.readlinkSync(path),mode:s.mode};if(s.isDirectory())return {path,kind:'Directory',scope:'Submodule identities are supplied by Git/build manifests'};assert.ok(s.isFile(),path);return {...pin(path),mode:s.mode}})
}
const tree=path=>{
  const result=[]
  const visit=p=>{const s=fs.lstatSync(p);if(s.isSymbolicLink())result.push({path:p,symlink:fs.readlinkSync(p),mode:s.mode});else if(s.isFile())result.push({...pin(p),mode:s.mode});else {assert.ok(s.isDirectory(),p);result.push({path:p,directory:true,mode:s.mode});for(const name of fs.readdirSync(p).sort())visit(join(p,name))}}
  visit(path);return result
}
const checks=()=>{
  assert.equal(git('rev-parse','HEAD'),owner.head);assert.equal(git('status','--porcelain'),'');assert.equal(git('diff','--cached','--name-only'),'')
  assert.equal(process.platform,'darwin');assert.equal(process.version,'v24.20.0');assert.ok(!process.env.DSH_SOURCE)
  assert.equal(pin('.stage/node-runtime/bin/node').sha256,'9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
  const spec=read('dsh-source.json');assert.equal(spec.source,'npm');assert.equal(spec.version,'0.1.2-rc.1');assert.equal(spec.packageManager,'pnpm@11.20.0')
  assert.equal(fs.readFileSync('.stage/dsh-runtime/.tockteam-dsh-source','utf8'),`npm:${spec.version}:${spec.integrity}\n`);assert.equal(read('.stage/dsh-runtime/package.json').version,spec.version);assert.ok(fs.existsSync('.stage/dsh-runtime/lib/bin.js'))
  for(const path of ['dist','.stage']){const s=fs.lstatSync(path);assert.ok(s.isDirectory()&&!s.isSymbolicLink());assert.equal(s.uid,process.getuid())}
}
checks()
const mode=process.argv[2]
if(mode==='before'){
  const source=inputs();save('before',{head:owner.head,inputs:source,dist:tree('dist'),stage:tree('.stage'),node:pin('.stage/node-runtime/bin/node')});console.log(JSON.stringify({mode,inputCount:source.length}))
}else if(mode==='build1'||mode==='build2'){
  const before=read(join(work,'before.json'));assert.deepEqual(inputs(),before.inputs)
  await import(`${root}/scripts/build.mjs`)
  checks();assert.deepEqual(inputs(),before.inputs);assert.deepEqual(tree('.stage'),before.stage)
  const outputs=tree('dist');if(mode==='build2')assert.deepEqual(outputs,read(join(work,'build1.json')).dist)
  save(mode,{head:owner.head,inputs:before.inputs,dist:outputs,stageUnchanged:true,reproduced:mode==='build2'});console.log(JSON.stringify({mode,outputs:outputs.filter(x=>'sha256'in x).length,sourceInputsUnchanged:true,stageUnchanged:true,reproduced:mode==='build2'}))
}else if(mode==='stage'){
  assert.ok(process.argv.includes('--quick'))
  const before=read(join(work,'before.json')),built=read(join(work,'build1.json'))
  assert.deepEqual(inputs(),before.inputs);assert.deepEqual(tree('dist'),built.dist)
  assert.deepEqual(tree('.stage'),before.stage)
  await import(`${root}/scripts/stage-dsh.mjs`);throw Error('Quick branch must exit; full-stage fallback is forbidden')
}else if(mode==='after'){
  const before=read(join(work,'before.json')),built=read(join(work,'build1.json'));assert.deepEqual(inputs(),before.inputs);assert.deepEqual(tree('dist'),built.dist);assert.deepEqual(pin('.stage/node-runtime/bin/node'),before.node)
  const staged=tree('.stage'),stagedPaths=new Set(staged.map(x=>x.path)),old=new Map(before.stage.map(x=>[x.path,x])),changed=staged.filter(x=>JSON.stringify(x)!==JSON.stringify(old.get(x.path))),removed=before.stage.filter(x=>!stagedPaths.has(x.path))
  save('after',{head:owner.head,inputs:before.inputs,dist:built.dist,stage:staged,changedStage:changed,removedStage:removed,node:before.node});console.log(JSON.stringify({mode,inputCount:before.inputs.length,outputs:built.dist.filter(x=>'sha256'in x).length,changedStage:changed.length,removedStage:removed.length,nodeUnchanged:true}))
}else if(mode==='package'){
  const beforePath=join(work,'before.json'),buildPath=join(work,'build1.json'),afterPath=join(work,'after.json')
  const before=read(beforePath),built=read(buildPath),staged=read(afterPath)
  const sourceReceipts={before:pin(beforePath),build1:pin(buildPath),after:pin(afterPath)}
  checks()
  const currentInputs=inputs(),currentDist=tree('dist'),currentStage=tree('.stage'),currentNode=pin('.stage/node-runtime/bin/node')
  assert.deepEqual(currentInputs,before.inputs);assert.deepEqual(currentDist,built.dist);assert.deepEqual(currentDist,staged.dist)
  assert.deepEqual(currentStage,staged.stage);assert.deepEqual(currentNode,staged.node)
  const output=execFileSync(process.execPath,['scripts/raycast-private-mac-package.mjs'],{cwd:root,env:process.env,encoding:'utf8',maxBuffer:32*1024*1024})
  process.stdout.write(output)
  const events=output.split(/\r?\n/u).flatMap(line=>{try{const value=JSON.parse(line);return value&&typeof value==='object'?[value]:[]}catch{return[]}})
  const ready=events.find(value=>value.phase==='package-ready');assert.ok(ready&&typeof ready.work==='string'&&typeof ready.result==='string')
  const packageWork=fs.realpathSync(ready.work),packageStat=fs.lstatSync(packageWork)
  assert.equal(packageWork,ready.work);assert.equal(dirname(packageWork),join(root,'.cache'))
  assert.match(packageWork.split('/').at(-1),/^raycast-private-mac-package\.noindex-[A-Za-z0-9]+$/u)
  assert.ok(packageStat.isDirectory()&&!packageStat.isSymbolicLink());assert.equal(packageStat.uid,process.getuid())
  assert.equal(ready.result,join(packageWork,'result.json'))
  const packageResult=read(ready.result),privateApp=fs.realpathSync(packageResult.privateApp)
  assert.equal(packageResult.work,packageWork);assert.equal(packageResult.built,true);assert.equal(packageResult.launched,false);assert.equal(packageResult.installed,false)
  assert.equal(packageResult.homePreserved,true);assert.ok(privateApp.startsWith(packageWork+'/')&&privateApp.endsWith('.app'))
  assert.ok(packageResult.bundle&&typeof packageResult.bundle==='object')
  const rebase=(path,target)=>tree(path).map(entry=>({...entry,path:join(target,relative(path,entry.path))}))
  const privateTrees={stage:rebase(join(packageWork,'stage'),'.stage'),dist:rebase(join(packageWork,'app-input','dist'),'dist')}
  assert.deepEqual(privateTrees.stage,staged.stage);assert.deepEqual(privateTrees.dist,built.dist)
  const privateNode=pin(join(packageWork,'stage/node-runtime/bin/node'));privateNode.path='.stage/node-runtime/bin/node';assert.deepEqual(privateNode,staged.node)
  checks()
  const finalInputs=inputs(),finalDist=tree('dist'),finalStage=tree('.stage'),finalNode=pin('.stage/node-runtime/bin/node')
  assert.deepEqual(finalInputs,before.inputs);assert.deepEqual(finalDist,built.dist);assert.deepEqual(finalStage,staged.stage);assert.deepEqual(finalNode,staged.node)
  assert.deepEqual({before:pin(beforePath),build1:pin(buildPath),after:pin(afterPath)},sourceReceipts)
  const resultPin=pin(ready.result)
  save('package',{head:owner.head,sourceReceipts,currentBindings:{inputs:finalInputs,dist:finalDist,stage:finalStage,node:finalNode},privateInputTrees:privateTrees,
    packageWork,packageResult:{path:ready.result,pin:resultPin,built:packageResult.built,launched:packageResult.launched,installed:packageResult.installed,privateApp:packageResult.privateApp,bundleFingerprint:packageResult.bundle}})
  console.log(JSON.stringify({mode,inputCount:finalInputs.length,distFiles:finalDist.filter(x=>'sha256'in x).length,stageFiles:finalStage.filter(x=>'sha256'in x).length,privatePackage:true,launched:false,installed:false,packageFingerprint:packageResult.bundle}))
}else throw Error('Unknown phase')
