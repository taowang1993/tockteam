import assert from 'node:assert/strict'
import fs from 'node:fs'
import {hash} from 'node:crypto'
import {join,basename} from 'node:path'
import {pathToFileURL} from 'node:url'
import {compileFunction} from 'node:vm'
const [mode]=process.argv.slice(2)
assert.ok(['before','after'].includes(mode))
const dir=import.meta.dirname, kinds=['current','legacy','batch'], read=p=>fs.readFileSync(p),json=p=>JSON.parse(read(p)),sha=b=>hash('sha256',b)
const host="/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/trash-search-recovery.noindex-cnBJ6y/remaining-three.noindex-JZ2bkQ/batch-command-search.noindex-i3NYQutz/run-batch.mjs",fixture="/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/trash-search-recovery.noindex-cnBJ6y/remaining-three.noindex-JZ2bkQ/background-return.noindex-RHtHvZ/batch-method-candidate/continuation-generator/generated-bound/fixture",original="/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/trash-search-recovery.noindex-cnBJ6y/remaining-three.noindex-JZ2bkQ/original-inputs.json"
const inputs=json(original),manifest=json(join(inputs.support,inputs.pins[0].name))
const gate=await import(pathToFileURL(join(fixture,'background-recovery-gate.mjs')))
const support=await import(pathToFileURL(join(fixture,'trash-put-back-support.mjs')))
const state=support.verifyOwnedTrashPutBackState(inputs.support,manifest,{presentKinds:kinds,absentKinds:[]})
const summary=gate.validateBackgroundRecovery(gate.readAdmittedEvidence(),{
 supportPath:inputs.support,supportDirectory:inputs.root,manifestSha256:inputs.pins[0].sha256,originalReceiptSha256:inputs.originalReceiptSha256,
 approvalAnswer:gate.BACKGROUND_RECOVERY_BINDING.approvalAnswer,samples:manifest.items,
},{manifestSha256:inputs.pins[0].sha256,...state})
const recorded="/private/tmp/tockteam-owned-trash-put-back.noindex-OsrqWW/result.json";assert.equal(sha(read(recorded)),'cf0c4bdccc37e8abb9f57166eceac737316ef6a55eeeb84f44f4225393277002')
assert.deepEqual(summary,json(recorded).originalBackgroundRestoration)
assert.ok(Object.isFrozen(summary));const sealed=JSON.stringify(summary)
const getLine=file=>{
 const source=read(file).toString(),lines=source.split('\n')
 const index=lines.findIndex(l=>l.includes('batchDispatchClaimed')&&l.includes('existsSync(join(originSupportPath, BATCH_CLAIM))'))
 assert.ok(index>=0);assert.ok(lines[index+1].includes('outcome.checksPassed = true'))
 return lines[index].trim()
}
const oldLine=getLine(host)
assert.equal(oldLine,'outcome.originalBackgroundRestoration.batchDispatchClaimed = existsSync(join(originSupportPath, BATCH_CLAIM))')
const check=(line,visible)=>{
 const block=compileFunction('"use strict";\n'+line,['outcome','existsSync','join','originSupportPath','BATCH_CLAIM'])
 const outcome={originalBackgroundRestoration:summary},reads=[]
 block(outcome,path=>{reads.push(path);return visible},join,inputs.support,'.tockteam-trash-batch-continuation-claim-v1.json')
 assert.deepEqual(reads.map(basenameSafe),['.tockteam-trash-batch-continuation-claim-v1.json'])
 assert.notEqual(outcome.originalBackgroundRestoration,summary);assert.deepEqual(outcome.originalBackgroundRestoration,{...summary,batchDispatchClaimed:visible})
 assert.equal(JSON.stringify(summary),sealed);assert.ok(Object.isFrozen(summary))
 return {originalUnchanged:true,claimPresent:visible}
}
function basenameSafe(path){return basename(path)}
if(mode==='before')check(oldLine,true)
else{
 assert.throws(()=>check(oldLine,true),{message:json(recorded).failure})
 const synthetic=join(dir,'simulation','host/run-background-trash-batch-continuation.mjs')
 const fixedLine=getLine(join(dir,'run-batch.mjs'))
 assert.equal(getLine(synthetic),fixedLine)
 const cases=[check(fixedLine,true),check(fixedLine,false),check(getLine(synthetic),true),check(getLine(synthetic),false)]
 const result={observedOriginalError:json(recorded).failure,originalReceiptSha256:sha(read(recorded)),generator:sha(read(join(dir,'generate-background-batch.mjs'))),nativeHarness:sha(read(join(dir,'run-batch.mjs'))),generatedSyntheticHarness:sha(read(synthetic)),cases,actualAppLaunches:0,trashCalls:0}
 fs.writeFileSync(join(dir,'recorder-regression.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600})
 console.log(JSON.stringify(result))
}
