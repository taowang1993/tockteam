import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {dirname,join} from 'node:path'
const scope=JSON.parse(process.env.TOCKTEAM_PRIVATE_PACKAGE_SCOPE)
delete process.env.TOCKTEAM_PRIVATE_PACKAGE_SCOPE
const sha=b=>createHash('sha256').update(b).digest('hex')
const full=s=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(k=>[k,String(s[k])]))
assert.equal(process.execPath,scope.node.path);assert.equal(process.version,'v24.20.0');assert.equal(process.arch,'arm64')
assert.equal(process.env.HOME,'/Users/taowang');assert.equal(process.env.CSC_IDENTITY_AUTO_DISCOVERY,'false')
assert.equal(fs.realpathSync(scope.project),scope.project)
for(const pin of scope.workerInputPins){const before=fs.lstatSync(pin.path,{bigint:true});assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===501n);assert.deepEqual(full(before),pin.identity);const b=fs.readFileSync(pin.path);assert.ok(b.length<=65536);assert.equal(b.length,pin.bytes);assert.equal(sha(b),pin.sha256);assert.deepEqual(full(fs.lstatSync(pin.path,{bigint:true})),pin.identity)}
const config=JSON.parse(fs.readFileSync(scope.config.path))
assert.equal(config.extends,null);assert.equal(config.npmRebuild,false);assert.equal(config.nodeGypRebuild,false)
assert.equal(config.forceCodeSigning,false);assert.equal(config.mac.identity,null);assert.equal(config.mac.notarize,false);assert.equal(config.publish,null)
for(const k of ['beforePack','afterPack','beforeBuild','afterSign','afterAllArtifactBuild','artifactBuildStarted','artifactBuildCompleted'])assert.equal(Object.hasOwn(config,k),false)
const req=createRequire(join(scope.project,'package.json'))
console.log(JSON.stringify({phase:'loading-private-builder',pid:process.pid,tool:scope.builderRoot}))
const {build,Platform,Arch}=req(scope.builderRoot)
console.log(JSON.stringify({phase:'private-directory-package-build',pid:process.pid}))
const artifacts=await build({projectDir:scope.project,targets:Platform.MAC.createTarget(['dir'],Arch.arm64),config:scope.config.path,publish:'never'})
console.log(JSON.stringify({phase:'private-package-build-complete',artifacts,launched:false,installed:false}))
