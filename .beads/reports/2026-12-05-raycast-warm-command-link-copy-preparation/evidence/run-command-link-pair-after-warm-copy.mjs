import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { closeSync, existsSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, realpathSync, renameSync, rmdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import {
  assertPairApproval, assertWarmColdResult, assertWarmOnlyApproval, coldPrerequisite,
  monitorPairInterruption, pairedApprovalAnswer, readMacScreenLocked, warmOnlyApprovalAnswer, warmStartRefusal,
} from './command-link-admission-after-warm-copy.mjs'
import { readWarmRecord, writeWarmRecord } from './command-link-warm-copy-gate.mjs'

const here = import.meta.dirname
const repo = '/Users/taowang/projects/tockteam'
const node = join(repo, '.stage/node-runtime/bin/node')
const product = '1bcea8cfc95fda1a9a30e3235ca193bd7e4b4a07'
const processHelper = '/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/trusted-raycast-process.mjs'
const sha = bytes => hash('sha256', bytes)
const present = path => lstatSync(path, {throwIfNoEntry:false}) !== undefined
const json = value => Buffer.from(JSON.stringify(value, null, 2) + '\n')

function readFile(path, digest, max = 256 * 1024, mode) {
  assert.equal(realpathSync(path), path)
  const stat = lstatSync(path, {bigint:true})
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1n && stat.uid === BigInt(process.getuid()))
  assert.ok(stat.size > 0n && stat.size <= BigInt(max))
  assert.equal(stat.mode & 0o022n, 0n)
  if (mode !== undefined) assert.equal(stat.mode & 0o7777n, BigInt(mode))
  const bytes = readFileSync(path)
  const after = lstatSync(path, {bigint:true})
  for (const key of ['dev','ino','size','mtimeNs','ctimeNs','uid','mode','nlink']) assert.equal(after[key], stat[key])
  const checksum = sha(bytes)
  if (digest !== undefined) assert.equal(checksum, digest, 'Input changed: ' + basename(path))
  return {bytes, reference:{path, sha256:checksum}}
}
function readJson(path, digest, max, mode) {
  const {bytes, reference} = readFile(path,digest,max,mode)
  return {value:JSON.parse(bytes),reference}
}
function persist(path,value) {
  const pending = path + '.pending'
  assert.equal(present(path),false)
  const bytes = json(value)
  writeFileSync(pending,bytes,{mode:0o600,flag:'wx',flush:true})
  assert.equal(present(path),false)
  renameSync(pending,path)
  return {path,sha256:sha(bytes)}
}
function ownerDir(path) {
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
  assert.equal(realpathSync(path),path)
  return {dev:stat.dev,ino:stat.ino,uid:stat.uid,mode:stat.mode}
}
async function main() {
  assert.equal(process.platform, 'darwin')
  const [mode, suppliedDigest, ...extra] = process.argv.slice(2)
  assert.ok(['--file-check','--stage-and-wait','--resume-warm'].includes(mode),'Choose file verification, the pair or the running-app check')
  assert.equal(extra.length,mode==='--resume-warm'?2:0)
  assert.match(suppliedDigest ?? '', /^[a-f0-9]{64}$/u)
  assert.equal(realpathSync(process.execPath), node)
  assert.equal(process.env.HOME, '/Users/taowang')
  ownerDir(here)
  const inputs = readJson(join(here,'pair-inputs-after-warm-copy.json'),suppliedDigest,16384,0o600)
  const cfg = inputs.value
  assert.equal(cfg.schema,'tockteam-current-command-link-file-inputs/v2')
  assert.equal(cfg.product,product)
  const git = (...args) => execFileSync('/usr/bin/git',['--no-optional-locks','-C',repo,...args],{timeout:10_000,encoding:'utf8'}).trim()
  assert.equal(git('rev-parse','HEAD'),cfg.checkout)
  assert.equal(git('status','--porcelain=v1','--untracked-files=all'),'')
  for (const ref of [cfg.cold.runner,cfg.cold.plan,cfg.warm.supervisor,cfg.warm.runner,cfg.warm.config,cfg.warm.gate,cfg.handlerObserver,cfg.journal,cfg.admission]) {
    readFile(ref.path,ref.sha256,4*1024*1024)
  }
  assert.equal(cfg.admission.path,join(here,'command-link-admission-after-warm-copy.mjs'))
  assert.equal(cfg.warm.gate.path,join(here,'command-link-warm-copy-gate.mjs'))
  const plan = readJson(cfg.cold.plan.path,cfg.cold.plan.sha256).value
  assert.equal(plan.sourceHead,product)
  assert.equal(plan.approval.required,true)
  assert.equal(plan.approval.mustBeFreshAtDelivery,true)
  const {coldForWarmResume,runLinkPhases} = await import(pathToFileURL(cfg.journal.path).href)
  readFile(processHelper,'96813c5d315009672419c256fda83fb2f7079c3be1673368a19e482b295d14cd')
  const {spawnOwnedChild,watchTrackedChild,hasOwnedChildRetired} = await import(pathToFileURL(processHelper).href)

  const observe = () => {
    readFile(cfg.handlerObserver.path,cfg.handlerObserver.sha256,4*1024*1024)
    const observed=JSON.parse(execFileSync(cfg.handlerObserver.path,[],{cwd:repo,encoding:'utf8',timeout:10_000,maxBuffer:4096}))
    assert.deepEqual(Object.keys(observed).sort(),['tockteam','tocktutor'])
    for(const item of Object.values(observed)) {
      assert.equal(typeof item.registered,'boolean')
      if(item.registered) assert.match(item.identityDigest,/^[a-f0-9]{64}$/u)
      else assert.equal(item.identityDigest,undefined)
    }
    return observed
  }
  let resultRoot
  function createResultRoot(prefix) {
    const path=realpathSync(mkdtempSync(join(here,prefix)))
    ownerDir(path)
    return path
  }
  async function runChild(label,file,args) {
    const stdout=join(resultRoot,label+'.stdout'),stderr=join(resultRoot,label+'.stderr')
    const out=openSync(stdout,'wx',0o600)
    let err,child
    try {
      err=openSync(stderr,'wx',0o600)
      child=spawnOwnedChild(node,['--experimental-strip-types',file,...args],{
        cwd:repo,detached:true,stdio:['ignore',out,err],env:{...process.env,LANG:'C',LC_ALL:'C'},
      })
    } finally {closeSync(out);if(err!==undefined) closeSync(err)}
    const retire=watchTrackedChild(child)
    let exit
    try {
      exit=await new Promise((resolve,reject) => {
        child.once('error',reject)
        child.once('close',(code,signal)=>resolve({code,signal}))
      })
    } finally {await retire(5000)}
    assert.equal(hasOwnedChildRetired(child,{group:true}),true)
    return {exit,stdout,stderr,groupRetired:true}
  }
  const warmOptions = [cfg.warm.config.path,cfg.warm.config.sha256]
  const lastJson = path => {
    for (const line of readFileSync(path,'utf8').trim().split('\n').reverse()) {
      try { return JSON.parse(line) } catch {}
    }
    throw Error('No terminal result in ' + basename(path))
  }
  const finished = (child,text) => {
    assert.deepEqual(child.exit,{code:0,signal:null},text + '. See ' + child.stderr)
    assert.equal(child.groupRetired,true)
  }
  function readPreparedStage(ref) {
    ownerDir(dirname(ref.path))
    const prepared=readJson(ref.path,ref.sha256,16384,0o600).value
    assert.equal(prepared.runDirectory,dirname(ref.path))
    assert.equal(dirname(prepared.runDirectory),join(here,'cold-current/runs'))
    assert.equal(prepared.sourceHead,product)
    assert.equal(prepared.consentRequiredBeforeDelivery,true)
    assert.deepEqual([prepared.appLaunched,prepared.urlDelivered],[false,false])
    return prepared
  }
  function verifyColdDelivery(binding,stage,digest) {
    const receipt=readJson(binding.resultPath,digest,8*1024*1024,0o600)
    assertWarmColdResult(binding,receipt.value)
    assert.equal(receipt.value.checkoutHead,cfg.checkout)
    assert.equal(receipt.value.target.path,join(stage.root,'transition.noindex/Applications/TockTeam Desktop.app'))
    assert.equal(receipt.value.processTreeRetirement.targetPid,receipt.value.target.pid)
    assert.equal(present(stage.root),false)
    return receipt.reference
  }
  const launchMarker=binding=>join(dirname(binding.resultPath),'warm-launch.started.json')
  function verifyUnopenedWarm(child, coldResult) {
    assert.deepEqual(child.exit, { code: 4, signal: null })
    assert.equal(child.groupRetired, true)
    const summary = lastJson(child.stdout)
    assert.equal(summary.phase, 'warm-command-link-prelaunch-refused')
    assert.deepEqual([summary.appLaunched, summary.linkSent, summary.privateTmpRemoved], [false, false, true])
    assert.equal(summary.gateDisposition.outcome, 'refused')
    assert.ok(!summary.cleanupError && !summary.securityAtEnd && summary.remaining === 0)
    const control = readWarmRecord(summary.control.path, summary.control.sha256).value
    assert.deepEqual(control.coldResult, coldResult)
    assert.equal(control.config, cfg.warm.config.sha256)
    const proof = readWarmRecord(summary.proof.path, summary.proof.sha256, 8 * 1024 * 1024).value
    assert.deepEqual(proof.sessions, [])
    assert.equal(proof.privateInstallation.removal.temporaryInstallRemoved, true)
    assert.deepEqual(proof.warmCopyGate, summary.gateDisposition)
    return { supervisor: child, control: summary.control, ready: proof.warmCopyGate.ready,
      reason: proof.warmCopyGate.reason, proof: summary.proof }
  }


  if (mode === '--file-check') {
    resultRoot=createResultRoot('file-check-')
    const listStages = () => readdirSync(join(repo,'.cache')).filter(name=>name.startsWith('raycast-installed-proof.noindex-')).sort()
    const before = listStages(), handlersBefore = observe()
    const coldChild=await runChild('cold',cfg.cold.runner.path,['--preflight-only'])
    finished(coldChild,'Closed-app file check failed')
    const cold=readJson(coldChild.stdout,undefined,256*1024,0o600).value
    const warmChild=await runChild('warm',cfg.warm.supervisor.path,[...warmOptions,'--file-check'])
    finished(warmChild,'Running-app file check failed')
    const warm=readJson(warmChild.stdout,undefined,256*1024,0o600).value
    assert.equal(cold.prepared,undefined)
    assert.equal(cold.source.head,product)
    assert.equal(cold.source.checkoutHead,cfg.checkout)
    assert.equal(cold.package.resultPath,cfg.packageReceipt.path)
    assert.equal(cold.package.resultSha256,cfg.packageReceipt.sha256)
    assert.equal(cold.plan.sha256,cfg.cold.plan.sha256)
    assert.equal(warm.coldPrerequisite,null)
    assert.equal(warm.source,product)
    assert.equal(warm.worker,cfg.warm.runner.sha256)
    assert.equal(warm.config,cfg.warm.config.sha256)
    assert.equal(warm.bundle,cold.package.bundleSha256)
    assert.equal(warm.fixtureScratchRemoved,true)
    assert.equal(warm.fixture.primary,'show')
    assert.match(warm.fixture.digest,/^[a-f0-9]{64}$/u)
    assert.deepEqual([warm.appLaunched,warm.linkSent],[false,false])
    assert.ok(Object.values(cold.sideEffects).every(flag=>flag===false))
    assert.deepEqual(listStages(),before)
    assert.deepEqual(observe(),handlersBefore)
    const result=persist(join(resultRoot,'file-readiness.json'),{
      schema:'tockteam-d7d9-command-link-pair-readiness/v1',product,checkedInput:inputs.reference,packageReceipt:cfg.packageReceipt,
      cold:{result:readFile(coldChild.stdout).reference,groupRetired:true,staged:false},
      warm:{result:readFile(warmChild.stdout).reference,groupRetired:true,bindsFutureColdReceipt:true},
      handlers:handlersBefore,handlerRecordsRead:2,handlersComparedEqual:true,
      appLaunched:false,linkDelivered:false,approvalConsumed:false,currentCopyCreated:false,
    })
    console.log(JSON.stringify({phase:'command-link-pair-file-verified',result,product,staged:false,appLaunched:false,urlDelivered:false}))
    return
  }

  let prior
  if(mode==='--resume-warm'){
    const [path,digest]=extra
    assert.match(digest,/^[a-f0-9]{64}$/u)
    assert.equal(basename(path),'suite-result.json')
    assert.equal(dirname(dirname(path)),here)
    assert.match(basename(dirname(path)),/^paired-session-[A-Za-z0-9]+$/u)
    ownerDir(dirname(path))
    const saved=readJson(path,digest,8*1024*1024,0o600)
    assert.equal(saved.value.dir,dirname(path))
    assert.deepEqual(saved.value.inputs,inputs.reference)
    assert.equal(saved.value.signedProduct,product)
    assert.deepEqual([saved.value.privateColdRootRetired,saved.value.leaseHeld,saved.value.warmLaunchAttempted,saved.value.cleanupError],
      [true,false,false,undefined])
    const binding=coldPrerequisite(saved.value.coldPrerequisite.prepared,product)
    assert.deepEqual(saved.value.coldPrerequisite,binding)
    const stage=readPreparedStage(binding.prepared)
    const resume=coldForWarmResume(saved.value,{config:inputs.reference.sha256,coldPath:binding.resultPath})
    assert.deepEqual(verifyColdDelivery(binding,stage,resume.cold.result.sha256),resume.cold.result)
    assert.equal(present(launchMarker(binding)),false,'The running-app launch was already admitted for this cold result')
    const refused = saved.value.warmRefusal
    if (refused) {
      assert.equal(refused.supervisor.stdout, join(saved.value.dir, 'deliver-warm.stdout'))
      assert.deepEqual(verifyUnopenedWarm(refused.supervisor, resume.cold.result), refused)
    } else {
      for (const name of ['foreground-warm-approval.json','warm-launch-approval.json','deliver-warm.stdout','deliver-warm.stderr']) {
        assert.equal(present(join(saved.value.dir,name)), false, 'The earlier running-app state is uncertain')
      }
    }
    prior={stage,binding,resume,reference:saved.reference}
  }
  const lease=join(here,'paired-session.active')
  resultRoot=createResultRoot('paired-session-')
  mkdirSync(lease,{mode:0o700})
  const leaseIdentity=ownerDir(lease)
  const terminal={schema:'tockteam-command-links-sequence-result/v2',dir:resultRoot,signedProduct:product,inputs:inputs.reference,
    config:inputs.reference.sha256,resumedFrom:prior?.reference,
    approvalDigest:null,success:false,startedColdPreparation:false,warmLaunchAttempted:false}
  const interruption=monitorPairInterruption(terminal)
  let stage, binding, coldWait, warmWait, warmReady, warmApproval
  let coldSettled = false, coldApprovalForwarded = false, warmSettled = false, warmForwarded = false
  let preparedArgs
  let observedBeforeApproval
  const waitForFile = async (path,maxMs,settled = () => coldSettled) => {
    const deadline=performance.now()+maxMs
    while(performance.now()<deadline) {
      interruption.signal.throwIfAborted()
      if(present(path)) return readJson(path,undefined,16384,0o600)
      assert.equal(settled(), false, 'The original process ended before the requested receipt appeared')
      await delay(200,undefined,{signal:interruption.signal})
    }
    throw Error('The command-link receipt did not arrive before the deadline')
  }
  try {
    if(prior){
      stage=prior.stage
      binding=prior.binding
    }else{
      terminal.startedColdPreparation=true
      const preparation=await runChild('prepare-cold',cfg.cold.runner.path,['--prepare-only'])
      terminal.preparation=preparation
      finished(preparation,'Closed-app preparation failed')
      const prepared=readJson(preparation.stdout).value
      const stageRef={path:prepared.receipt.path,sha256:prepared.receipt.sha256}
      stage=readPreparedStage(stageRef)
      preparedArgs=['--prepared-receipt',stageRef.path,'--prepared-receipt-sha256',stageRef.sha256]
      assert.equal(stage.root,prepared.root)
      binding=coldPrerequisite(stageRef,product)
    }
    terminal.coldPrerequisite=binding
    interruption.signal.throwIfAborted()

    await runLinkPhases(terminal,{
      observe,resume:prior?.resume,
      cold:async journal => {
        interruption.signal.throwIfAborted()
        const coldApprovalPath=join(stage.runDirectory,'pair-cold-approval.json')
        coldWait=runChild('deliver-cold',cfg.cold.runner.path,['--wait-for-pair-approval',...preparedArgs,'--approval-file',coldApprovalPath])
        coldWait.then(()=>{coldSettled=true},()=>{coldSettled=true})
        const coldReady=await waitForFile(join(stage.runDirectory,'cold-ready-for-approval.json'),10*60_000)
        assert.equal(coldReady.value.schema,'tockteam-cold-pair-ready/v1')
        assert.equal(coldReady.value.sourceHead,product)
        assert.equal(coldReady.value.preparedReceiptSha256,binding.prepared.sha256)
        assert.deepEqual([coldReady.value.appLaunched,coldReady.value.urlDelivered],[false,false])
        observedBeforeApproval=observe()
        assert.deepEqual(observedBeforeApproval,journal.before)
        const approvalPath=join(resultRoot,'foreground-approval.json')
        assert.equal(present(approvalPath),false)
        const readyAt=Date.now()
        assert.ok(Number.isSafeInteger(coldReady.value.readyAt) && coldReady.value.readyAt<=readyAt)
        const ready=persist(join(resultRoot,'ready-for-approval.json'),{
          schema:'tockteam-d7d9-paired-command-link-ready/v1', product, readyAt, coldPrepared:binding.prepared,
          coldReady:coldReady.reference, inputs:inputs.reference, warmConfig:cfg.warm.config, handlerBaseline:observedBeforeApproval,
          approvalPath, answer:pairedApprovalAnswer, coldLaunch:true, warmLaunch:true, normalQuit:true,
          warmRequiresNewApproval:true,
        })
        journal.readyReceipt=ready
        console.log(JSON.stringify({phase:'ready-for-paired-approval',receipt:ready,approvalPath}))
        const approval=await waitForFile(approvalPath,240_000)
        assert.deepEqual(observe(),observedBeforeApproval)
        interruption.signal.throwIfAborted()
        assertPairApproval(approval.value,ready.sha256,readyAt)
        journal.approvalDigest=approval.reference.sha256
        persist(coldApprovalPath,{
          schema:'tockteam-cold-url-human-approval/v1',planSha256:cfg.cold.plan.sha256,
          preparedReceiptSha256:binding.prepared.sha256,approvedDelivery:true,approvedNormalQuit:true,
          confirmedAt:approval.value.confirmedAt,userReply:approval.value.userReply,
        })
        coldApprovalForwarded=true
        const cold=await coldWait
        journal.cold=cold
        finished(cold,'The closed-app delivery did not finish')
        cold.result=verifyColdDelivery(binding,stage)
        return cold
      },
      beforeWarm: async (coldResult, journal) => {
        interruption.signal.throwIfAborted()
        assert.deepEqual(observe(), journal.before)
        assert.equal(readMacScreenLocked(), false, 'The Mac locked before the running-app preparation')
        warmWait = runChild('deliver-warm', cfg.warm.supervisor.path, [...warmOptions, '--prepare-warm',
          binding.prepared.path, binding.prepared.sha256, coldResult.sha256, resultRoot])
        warmWait.then(() => { warmSettled = true }, () => { warmSettled = true })
        warmReady = await waitForFile(join(resultRoot, 'ready-for-warm-approval.json'), 13*60_000, () => warmSettled)
        assert.equal(warmSettled, false, 'The original running-app process ended at readiness')
        const ready = warmReady.value
        assert.equal(ready.control.path, join(resultRoot, 'warm-copy-control.json'))
        const control = readWarmRecord(ready.control.path, ready.control.sha256).value
        assert.equal(ready.schema, 'tockteam-command-link-warm-copy-ready/v1')
        assert.equal(ready.product, product)
        assert.equal(ready.mode, 'live')
        assert.equal(ready.answer, warmOnlyApprovalAnswer)
        assert.deepEqual(ready.coldPrepared, binding.prepared)
        assert.deepEqual(ready.coldResult, coldResult)
        assert.deepEqual(control.coldResult, coldResult)
        assert.equal(control.config, cfg.warm.config.sha256)
        assert.equal(ready.signedCopyValidated, true)
        assert.equal(ready.signedCopyValidatedAt, ready.readyAt)
        assert.ok(ready.readyAt <= Date.now())
        assert.deepEqual([ready.appLaunched, ready.linkSent], [false, false])
        assert.equal(ready.installation.package.path, cfg.packageReceipt.path)
        assert.equal(ready.installation.package.sha256, cfg.packageReceipt.sha256)
        assert.equal(ready.approvalPath, join(resultRoot, 'foreground-warm-approval.json'))
        assert.equal(present(ready.approvalPath), false, 'Warm approval must follow readiness')
        assert.deepEqual(observe(), journal.before)
        assert.equal(readMacScreenLocked(), false, 'The Mac locked while the running-app copy was prepared')
        journal.readyReceipt = warmReady.reference
        journal.warmCopyPrepared = true
        console.log(JSON.stringify({ phase: 'ready-for-warm-only-approval', receipt: warmReady.reference,
          approvalPath: ready.approvalPath, answer: ready.answer, coldResult, readyAt: ready.readyAt }))
        warmApproval = await waitForFile(ready.approvalPath, 240_000, () => warmSettled)
        assertWarmOnlyApproval(warmApproval.value, warmReady.reference.sha256, coldResult, ready.readyAt, Date.now(), ready)
        assert.deepEqual(observe(), journal.before,'The default link handlers changed before running-app approval')
      },
      warm: async (coldResult, journal) => {
        interruption.signal.throwIfAborted()
        const ready = warmReady.value
        assertWarmOnlyApproval(warmApproval.value, warmReady.reference.sha256, coldResult, ready.readyAt, Date.now(), ready)
        assert.equal(warmStartRefusal({...warmApproval.value, readyAt:ready.readyAt},readMacScreenLocked()),null)
        assert.deepEqual(observe(), journal.before,'The default link handlers changed before running-app delivery')
        journal.warmApprovalDigest = warmApproval.reference.sha256
        writeWarmRecord(join(resultRoot, 'warm-launch-approval.json'), {
          schema: 'tockteam-command-link-warm-launch-release/v1', ready: warmReady.reference, approval: warmApproval.reference,
        })
        warmForwarded = true
        terminal.warmLaunchAttempted = true
        const warm = await warmWait
        const summary = lastJson(warm.stdout)
        if (summary.phase === 'warm-command-link-prelaunch-refused') {
          assert.equal(present(launchMarker(binding)),false)
          journal.warmRefusal = verifyUnopenedWarm(warm, coldResult)
          terminal.warmLaunchAttempted = false
          journal.warmAttempted = false
          throw Error(journal.warmRefusal.reason)
        }
        journal.warm=warm
        warm.supervisorResult=summary.receipt
        finished(warm,'The running-app delivery did not finish')
        assert.equal(summary.phase,'warm-command-link')
        const outer=readJson(summary.receipt,undefined,8*1024*1024,0o600).value
        assert.ok(outer.ownedGroupRetired&&outer.privateTmpRemoved&&!outer.securityAtEnd&&!outer.cleanupError)
        assert.deepEqual(outer.remaining,[])
        const inner=lastJson(outer.stdout)
        assert.ok(inner.phase==='terminal'&&inner.checksPassed&&inner.cleanupPassed)
        const {value,reference}=readJson(inner.result,undefined,8*1024*1024,0o600)
        assert.equal(value.openUrlCommandLink.event.transport,'nsworkspace-explicit-app-url')
        assert.equal(value.openUrlCommandLink.event.observation.matchingEvents,1)
        assert.equal(value.privateInstallation.removal.temporaryInstallRemoved,true)
        assert.deepEqual(value.sessions[0].normalExit,{code:0,signal:null})
        warm.result=reference
        return warm
      },
    })
  } catch (error) {
    terminal.failure=String(error?.message??error).slice(0,650)
  } finally {
    try {
      if(stage&&coldWait&&!coldSettled&&!coldApprovalForwarded) {
        persist(join(stage.runDirectory,'pair-cold-cancel.json'),{
          schema:'tockteam-pair-prelaunch-cancellation/v1',preparedReceiptSha256:binding.prepared.sha256,
        })
      }
      if(coldWait) terminal.coldTerminal=await coldWait
      if (warmWait && !warmForwarded) {
        const controlPath = join(resultRoot, 'warm-copy-control.json')
        if (!warmSettled && present(controlPath)) {
          const control = readWarmRecord(controlPath)
          writeWarmRecord(join(resultRoot, 'warm-copy-cancel.json'), {
            schema: 'tockteam-command-link-warm-copy-cancel/v1', controlSha256: control.reference.sha256,
          })
        }
        const stopped = await warmWait
        terminal.warmPreparationTerminal = stopped
        if (present(controlPath) && stopped.exit?.code === 4) {
          terminal.warmRefusal = verifyUnopenedWarm(stopped, terminal.cold.result)
          terminal.warmAttempted = false
          assert.equal(present(launchMarker(binding)),false)
          assert.deepEqual(observe(), terminal.before)
        } else {
          throw Error('The stopped running-app preparation has no clean unopened-copy receipt')
        }
      }
      if(stage&&present(stage.root)&&!coldApprovalForwarded&&!present(join(stage.root,'transition.noindex','prepared-installation.claimed'))) {
        const retired=await runChild('retire-unopened',cfg.cold.runner.path,['--retire-unopened',...preparedArgs])
        terminal.cancelledStageRetirement=retired
        finished(retired,'The unopened copy was retained')
      }
      const cleaned=Boolean(stage&&!present(stage.root))
      const coldFinishedBeforeWarm=terminal.coldVerified&&terminal.cold?.groupRetired===true
        &&!terminal.warmLaunchAttempted&&terminal.warmAttempted===false&&terminal.handlerAudit.final==='unchanged'
      if(cleaned&&(terminal.success||(!coldApprovalForwarded&&!terminal.warmLaunchAttempted)||coldFinishedBeforeWarm)) {
        assert.deepEqual(ownerDir(lease),leaseIdentity)
        rmdirSync(lease)
      }
      terminal.privateColdRootRetired=cleaned
      terminal.leaseHeld=present(lease)
    } catch(error) {
      terminal.cleanupError=String(error?.message??error).slice(0,650)
      terminal.success=false
    }
    interruption.dispose()
    const result=persist(join(resultRoot,'suite-result.json'),terminal)
    console.log(JSON.stringify({phase:'command-link-pair-terminal',result,success:terminal.success,
      coldVerified:terminal.coldVerified??false,warmVerified:terminal.warmVerified??false,
      leaseHeld:terminal.leaseHeld??true,failure:terminal.failure??null}))
  }
  if(!terminal.success) process.exitCode=1
}
await main().catch(error=>{
  process.stderr.write(String(error?.stack??error).slice(0,2400)+'\n')
  process.exitCode=1
})
