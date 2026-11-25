import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const here=import.meta.dirname
const source={"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/remaining-compatibility.noindex-MOmGTR/forms-compatibility.noindex-Xno1L6/launchservices-integration.noindex-20261122/run-command-links-sequence-isolated-warm.mjs","sha256":"4f4d1c62dff3738214386f120a40602778fecd48651abff1fcb7e7ca2680aacd"}
const config={"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/remaining-compatibility.noindex-MOmGTR/forms-compatibility.noindex-Xno1L6/launchservices-integration.noindex-20261122/command-links-sequence-isolated-warm.json","sha256":"1bd34b20714a0448d498ebc422ef802716901c5fe095a7643d81a8946a04af75"}

const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
function read(ref) {
  const text=readFileSync(ref.path,'utf8')
  assert.equal(sha(text),ref.sha256)
  return text
}
function change(body,before,after) {
  assert.equal(body.split(before).length,2,'Missing runner anchor '+before.slice(0,80))
  return body.replace(before,()=>after)
}

const input=JSON.parse(read(config))
assert.equal(input.schema,'tockteam-command-links-sequence/v1')
input.schema='tockteam-command-links-sequence/v2'
input.controls.phaseJournalSha256=sha(readFileSync(join(here,'command-link-phases.mjs')))
const planned=JSON.stringify(input,null,2)+'\n'
const configPath=join(here,'command-links-sequence.json')

let base=read(source)
const boundary=base.indexOf("assert.equal(realpathSync(process.execPath),realpathSync(node))")
assert.ok(boundary>0)
base=base.slice(0,boundary)
base=change(base,'const [mode,configDigest,approvalPath,approvalDigest]=process.argv.slice(2)',
  'const [mode,configDigest,...args]=process.argv.slice(2)')
base=change(base,'function inspectInputs(input) {','function inspectInputs(input, needColdCopy) {')
base=change(base,"assert.equal(input.schema,'tockteam-command-links-sequence/v1')","assert.equal(input.schema,'tockteam-command-links-sequence/v2')")
base=change(base,"  assert.ok(existsSync(cold.prepared.app))\n  assert.equal(existsSync(join(stage.root,'transition.noindex','prepared-installation.claimed')),false)\n  for(const name of ['delivery-result.json','delivery-failure.json','delivery-target.json']){\n    assert.equal(existsSync(join(dirname(input.cold.prepared.path),name)),false,'Cold stage has already been used')\n  }",
  "  if(needColdCopy) {\n    assert.ok(existsSync(cold.prepared.app))\n    assert.equal(existsSync(join(stage.root,'transition.noindex','prepared-installation.claimed')),false)\n    for(const name of ['delivery-result.json','delivery-failure.json','delivery-target.json']){\n      assert.equal(existsSync(join(dirname(input.cold.prepared.path),name)),false,'Cold stage has already been used')\n    }\n  }")
base=change(base,"  const out=openSync(stdout,'wx',0o600),err=openSync(stderr,'wx',0o600)\n  let child\n  try {",
  "  const out=openSync(stdout,'wx',0o600)\n  let child,err\n  try {\n    err=openSync(stderr,'wx',0o600)")
base=change(base,"  } finally {closeSync(out);closeSync(err)}","  } finally {closeSync(out);if(err!==undefined)closeSync(err)}")
base=change(base,"  const exit=await new Promise((resolve,reject)=>{\n    child.once('error',reject)\n    child.once('close',(code,signal)=>resolve({code,signal}))\n  })\n  await retire(5000)",
  "  let exit\n  try {\n    exit=await new Promise((resolve,reject)=>{\n      child.once('error',reject)\n      child.once('close',(code,signal)=>resolve({code,signal}))\n    })\n  } finally {\n    await retire(5000)\n  }")

const extension=String.raw`
function readOwnedReceipt(path, digest, limit=64*1024) {
  assert.equal(realpathSync(path),path)
  const stat=lstatSync(path)
  assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.nlink===1&&stat.uid===process.getuid()
    &&(stat.mode&0o777)===0o600&&stat.size>0&&stat.size<=limit)
  const bytes=readFileSync(path)
  if(digest!==undefined)assert.equal(sha(bytes),digest)
  return {receipt:JSON.parse(bytes),reference:{path,sha256:sha(bytes)}}
}

function assertColdDelivery(coldResultPath, digest, stage, input) {
  const {receipt,reference}=readOwnedReceipt(coldResultPath,digest,8*1024*1024)
  assert.equal(receipt.schema,'tockteam-cold-url-delivery-result/v1')
  assert.deepEqual(receipt.preparedReceipt,input.cold.prepared)
  assert.equal(receipt.sourceHead,stage.sourceHead)
  assert.equal(receipt.checkoutHead,input.checkout)
  assert.equal(receipt.marker,'exact-match')
  assert.equal(receipt.failure,null)
  assert.ok(receipt.acceptedByMain&&receipt.appRemoved&&receipt.rootRemoved&&!receipt.retainedForReview)
  assert.equal(receipt.normalQuit.targetProcessGone,true)
  assert.equal(receipt.normalQuit.groupRetired,true)
  assert.equal(receipt.normalQuit.preparedReceiptSha256,input.cold.prepared.sha256)
  assert.equal(receipt.processTreeRetirement.targetPid,receipt.target.pid)
  assert.equal(receipt.target.path,join(stage.root,'transition.noindex','Applications','TockTeam Desktop.app'))
  assert.equal(existsSync(stage.root),false)
  return reference
}

function verifyEarlierPair(path, digest, stage, input) {
  const dir=dirname(path)
  assert.equal(dirname(dir),here)
  assert.match(basename(dir),/^run-command-links-[A-Za-z0-9]+$/u)
  assert.equal(basename(path),'suite-result.json')
  assert.equal(realpathSync(dir),dir)
  const stat=lstatSync(dir)
  assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===process.getuid()&&(stat.mode&0o777)===0o700)
  const {receipt,reference}=readOwnedReceipt(path,digest)
  assert.equal(receipt.dir,dir)
  const coldPath=join(dirname(input.cold.prepared.path),'delivery-result.json')
  const resume=coldForWarmResume(receipt,{config:configDigest,coldPath})
  assertColdDelivery(coldPath,resume.cold.result.sha256,stage,input)
  assert.equal(existsSync(join(dir,'warm-resume.claimed')),false,'This earlier result already has a continuation')
  return {...resume,reference,dir}
}

assert.equal(realpathSync(process.execPath),realpathSync(node))
assert.equal(process.env.HOME,'/Users/taowang')
assert.ok(['--check-inputs','--check-warm-resume','--run-approved','--resume-warm-approved'].includes(mode))
const resumeMode=mode==='--check-warm-resume'||mode==='--resume-warm-approved'
const check=mode==='--check-inputs'||mode==='--check-warm-resume'
assert.equal(args.length,(resumeMode?2:0)+(check?0:2),'The selected mode requires the exact receipt arguments')
const input=JSON.parse(readPinned({path:join(here,'command-links-sequence.json'),sha256:configDigest}))
const stage=inspectInputs(input,!resumeMode)
const phasePath=join(here,'command-link-phases.mjs')
readPinned({path:phasePath,sha256:input.controls.phaseJournalSha256})
const {runLinkPhases,coldForWarmResume}=await import(phasePath)
const resume=resumeMode?verifyEarlierPair(args[0],args[1],stage,input):null
const observe=()=>observeHandlers(input.handlerObserver)
if(check){
  const observed=observe()
  if(resume)assert.deepEqual(observed,resume.baseline,'The current default handlers differ from the earlier baseline')
  console.log(JSON.stringify({phase:resume?'warm-resume-inputs-verified':'command-links-sequence-ready',
    checkout:input.checkout,signedProduct:stage.sourceHead,coldPrepared:!resume,coldCarriedFromEarlierRun:Boolean(resume),
    warm:true,hostHandlerCount:Object.values(observed).filter(o=>o.registered).length,appLaunched:false}))
} else {
  const [approvalPath,approvalDigest]=args.slice(resume?2:0)
  assert.ok(approvalPath?.startsWith(here+sep)&&realpathSync(approvalPath)===approvalPath)
  const {receipt:approval}=readOwnedReceipt(approvalPath,approvalDigest,4096)
  assert.equal(approval.schema,'tockteam-command-links-sequence-approval/v1')
  assert.equal(approval.config,configDigest)
  assert.equal(approval.userReply,input.controls.approvedResponse)
  assert.equal(approval.coldLaunch,true)
  assert.equal(approval.warmLaunch,true)
  assert.equal(approval.normalQuit,true)
  const age=Date.now()-Date.parse(approval.confirmedAt)
  assert.ok(Number.isFinite(age)&&age>=0&&age<120_000,'Start this sequence immediately after the user approves it')
  const dir=mkdtempSync(join(here,'run-command-links-'))
  console.log(JSON.stringify({phase:'command-links-sequence-started',dir,coldCarriedFromEarlierRun:Boolean(resume)}))
  const result={schema:'tockteam-command-links-sequence-result/v2',config:configDigest,approvalDigest,dir,success:false}
  if(resume)result.resumedFrom=resume.reference
  await runLinkPhases(result,{
    observe,resume,
    cold:async journal=>{
      const coldApproval=join(dir,'cold-approval.json')
      persist(coldApproval,{schema:'tockteam-cold-url-human-approval/v1',planSha256:input.cold.planSHA256,
        preparedReceiptSha256:input.cold.prepared.sha256,approvedDelivery:true,approvedNormalQuit:true,
        confirmedAt:approval.confirmedAt,userReply:approval.userReply})
      const cold=await runChild([input.cold.runner.path,'--run-approved','--prepared-receipt',input.cold.prepared.path,
        '--prepared-receipt-sha256',input.cold.prepared.sha256,'--approval-file',coldApproval,
        '--approval-file-sha256',sha(readFileSync(coldApproval))],dir,'cold')
      journal.cold=cold
      assert.deepEqual(cold.exit,{code:0,signal:null},'The cold runner failed. Its result stays in its original run directory.')
      const coldPath=join(dirname(input.cold.prepared.path),'delivery-result.json')
      cold.result=assertColdDelivery(coldPath,undefined,stage,input)
      console.log(JSON.stringify({phase:'cold-command-link-verified',result:cold.result}))
      return cold
    },
    warm:async (coldResult,journal)=>{
      if(resume)persist(join(resume.dir,'warm-resume.claimed'),{config:configDigest,from:resume.reference,approvalDigest})
      const warmApproval=join(dir,'warm-approval.json')
      persist(warmApproval,{kind:'tockteam-warm-command-link-human-approval/v1',config:input.warm.config.sha256,
        foreground:true,linkDelivery:true,normalQuit:true,coldResult,confirmedAt:approval.confirmedAt,userReply:approval.userReply})
      const warm=await runChild([input.warm.supervisor.path,input.warm.config.path,input.warm.config.sha256,
        '--run-approved',warmApproval,sha(readFileSync(warmApproval))],dir,'warm')
      journal.warm=warm
      const terminal=parseLastJSON(warm.stdout)
      warm.supervisorResult=terminal?.receipt??null
      assert.deepEqual(warm.exit,{code:0,signal:null},'The warm runner failed. Inspect its original supervisor receipt.')
      assert.equal(terminal?.phase,'warm-command-link')
      const {receipt:outer}=readOwnedReceipt(terminal.receipt,undefined,8*1024*1024)
      assert.ok(outer.ownedGroupRetired&&outer.privateTmpRemoved&&!outer.securityAtEnd&&!outer.cleanupError)
      assert.deepEqual(outer.remaining,[])
      const inner=parseLastJSON(outer.stdout)
      assert.ok(inner?.phase==='terminal'&&inner.checksPassed&&inner.cleanupPassed)
      const {receipt:report,reference}=readOwnedReceipt(inner.result,undefined,8*1024*1024)
      assert.equal(report.openUrlCommandLink.event.transport,'nsworkspace-explicit-app-url')
      assert.equal(report.openUrlCommandLink.event.observation.matchingEvents,1)
      assert.equal(report.privateInstallation.removal.temporaryInstallRemoved,true)
      assert.deepEqual(report.sessions[0].normalExit,{code:0,signal:null})
      warm.result=reference
      return warm
    },
  })
  const terminal=join(dir,'suite-result.json')
  persist(terminal,result)
  console.log(JSON.stringify({phase:'command-links-sequence-terminal',result:terminal,success:result.success,
    failureAt:result.failureAt??null,failure:result.failure??null,handlers:result.handlerAudit.final}))
  if(!result.success)process.exitCode=1
}
`
const runner=join(here,'run-command-links-sequence.mjs')
const bytes=base+extension
writeFileSync(configPath,planned,{flag:'wx',mode:0o600,flush:true})
writeFileSync(runner,bytes,{flag:'wx',mode:0o600,flush:true})
console.log(JSON.stringify({config:{path:configPath,sha256:sha(planned)},runner:{path:runner,sha256:sha(bytes)}}))
