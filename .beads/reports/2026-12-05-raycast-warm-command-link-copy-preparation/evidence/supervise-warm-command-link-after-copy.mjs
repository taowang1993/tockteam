import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {hash} from 'node:crypto'
import {closeSync,existsSync,lstatSync,mkdirSync,mkdtempSync,openSync,readFileSync,realpathSync,rmSync,writeFileSync} from 'node:fs'
import {basename,dirname,join,resolve,sep} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import { assertWarmColdResult, coldPrerequisite as bindColdPrerequisite } from './command-link-admission-after-warm-copy.mjs'
import { assertWarmRunDirectory, readWarmRecord, writeWarmRecord } from './command-link-warm-copy-gate.mjs'
import {spawnOwnedChild,watchTrackedChild,stopOwnedChild,hasOwnedChildRetired} from '/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/trusted-raycast-process.mjs'
const here=import.meta.dirname,repo='/Users/taowang/projects/tockteam',node=repo+'/.stage/node-runtime/bin/node',sha=b=>hash('sha256',b)
const [configPath,configDigest]=process.argv.slice(2)
assert.equal(realpathSync(process.execPath),realpathSync(node))
assert.ok(configPath.startsWith(here+sep)&&realpathSync(configPath)===configPath)
const bytes=readFileSync(configPath);assert.equal(sha(bytes),configDigest)
const cfg=JSON.parse(bytes)
assert.match(cfg.phase,/^[a-z]+(?:-[a-z0-9]+)*$/)
assert.ok(cfg.worker.startsWith(here+sep)&&realpathSync(cfg.worker)===cfg.worker)
assert.equal(sha(readFileSync(cfg.worker)),cfg.workerSha256)
assert.ok(Array.isArray(cfg.args)&&cfg.args.length<=16&&cfg.args.every(v=>typeof v==='string'&&v.length<1024))
assert.ok(cfg.timeoutMs>=10000&&cfg.timeoutMs<=35*60*1000)
assert.equal(process.env.HOME,'/Users/taowang')
const cwd=cfg.cwd??here
assert.equal(realpathSync(cwd),cwd)
const persist=(path,obj)=>writeFileSync(path,JSON.stringify(obj,null,2)+'\n',{flag:'wx',mode:0o600})
assert.deepEqual(cfg,{"phase":"warm-command-link","worker":"/private/var/tmp/tockteam-command-links-warning.noindex-HcFrpd/warm-command-link-after-copy.mjs","workerSha256":"538c50b5536501752a6c85092a07c0c5b92996b7a7ee5a68cbb5917c99ee1d63","args":["--main-display-authorized","--disposable-installed","--single-install","--open-url-command-link-only","--package-proof","/private/var/tmp/tockteam-artwork-warning-package.noindex-cgyLdv/package/signed-package.json","--package-proof-sha256","9a2cfaff14ecad9443ab0638fcd3dd0e9a09413834841c1f134d2b5963dd3a97","--playwright-module","/Users/taowang/Library/pnpm/store/v11/links/@/playwright/1.65.0-alpha-2026-10-30/d72ee6213a63470f46c4b5cf1e0abb5d4273cb09518e01a1947899b872644db3/node_modules/playwright/package.json","--system-url-helper-proof","/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/remaining-compatibility.noindex-MOmGTR/forms-compatibility.noindex-Xno1L6/launchservices-integration.noindex-20261122/warm-isolated-fallback.noindex-HF5gJV/native-helper.noindex/helper-proof.json","--system-url-helper-proof-sha256","f4bac7176419e848df52d9d9296b501ef37b383b5124b899d8b0afe9ce2806fc","--system-url-delivery-approved"],"cwd":"/Users/taowang/projects/tockteam","timeoutMs":1500000,"installer":[{"path":"/Users/taowang/projects/tockteam/scripts/raycast-private-installation.mjs","sha256":"940f12ec4b019598fb09f12802b7569adf9b2c4c83d73b692ca639f8cfffd722"},{"path":"/Users/taowang/projects/tockteam/scripts/install-mac.mjs","sha256":"a178629e0da316fd2ecc3afcee223f8d20812dd876868326ee0bb6a3a09c29f3"},{"path":"/Users/taowang/projects/tockteam/scripts/install-lock.mjs","sha256":"fcaf977acd16a972b7d029f4f90cf9a953127d4292667784d718e1bb40d782ca"},{"path":"/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs","sha256":"b8a5f4e6e8f897061863cb53c0e0fb06eb891160b5029c551b487c117f2c5f3b"},{"path":"/Users/taowang/projects/tockteam/scripts/raycast-cold-command-link-proof-scene.mjs","sha256":"a444d12f5634ba10fcf8e04a810b614852ff051e3f187ae69a15e409eaa126c4"},{"path":"/Users/taowang/projects/tockteam/scripts/user-raycast-command-owner-proof.mjs","sha256":"436f757df6d143c068a67ebfab3be0687827ec1f453ea33324f81d900ea253d3"},{"path":"/Users/taowang/projects/tockteam/scripts/launcher-packaged-smoke.mjs","sha256":"0fcd26c054fad28635de23e82c48aef73e90ae9b0df43f3290d8567ad3128837"},{"path":"/Users/taowang/projects/tockteam/src/launcher-proof-mode.ts","sha256":"164d4d8783d9f2a222f81b9525d180eb5bb68c6dd05bfa2d6d28a64620e89802"},{"path":"/Users/taowang/projects/tockteam/src/user-raycast-install.ts","sha256":"31fef77bdfe6dd1dcf6a65fd0824007dd4db5cfbd43990531919ac258f5e2654"}]})
for (const member of cfg.installer) {
  assert.equal(realpathSync(member.path), member.path)
  assert.equal(sha(readFileSync(member.path)), member.sha256)
}
const normalizedWarmBindings=readFileSync("/Users/taowang/Documents/Codex/2026-10-31/read/work/current-macos-command-link-readiness.noindex-5xkQw1/warm-binding.json")
assert.equal(sha(normalizedWarmBindings),"4f2ae06dbff604d939f611e3c9987d86eaf29dbd1355d5b6f4f2ce2ff8b169b3")
for(const member of JSON.parse(normalizedWarmBindings).importBindings) assert.equal(sha(readFileSync(member.path)),member.sha256)
assert.equal(sha(readFileSync("/Users/taowang/Documents/Codex/2026-10-31/read/work/current-macos-command-link-readiness.noindex-5xkQw1/warm-delivery-host-current.mjs")),"8fae65c5e8fb95472b1b4f6e678af4c98d1c09afdc54c23c528bdd8e6aa4f4a8")
assert.equal(sha(readFileSync("/private/var/tmp/tockteam-artwork-warning-package.noindex-cgyLdv/package/signed-package.json")),"9a2cfaff14ecad9443ab0638fcd3dd0e9a09413834841c1f134d2b5963dd3a97")
const check=execFileSync('/usr/bin/git',['rev-parse','HEAD'],{cwd,encoding:'utf8'}).trim()
assert.equal(check,'e1d769e2272787424498f895c0530846eecdad81')
assert.equal(execFileSync('/usr/bin/git',['status','--porcelain'],{cwd,encoding:'utf8'}),'')
const runner=await import(cfg.worker)
const helperHost=await import("/Users/taowang/Documents/Codex/2026-10-31/read/work/current-macos-command-link-readiness.noindex-5xkQw1/warm-delivery-host-current.mjs")
const helper=helperHost.readSystemUrlDeliveryHelper("/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/remaining-compatibility.noindex-MOmGTR/forms-compatibility.noindex-Xno1L6/launchservices-integration.noindex-20261122/warm-isolated-fallback.noindex-HF5gJV/native-helper.noindex/helper-proof.json","f4bac7176419e848df52d9d9296b501ef37b383b5124b899d8b0afe9ce2806fc")
const mode = process.argv[4]
const [preparedPath, preparedSha256] = mode === '--prepare-warm' ? process.argv.slice(5, 7) : []
const coldPrerequisite = preparedPath ? bindColdPrerequisite({ path: preparedPath, sha256: preparedSha256 }, '1bcea8cfc95fda1a9a30e3235ca193bd7e4b4a07') : null
if (coldPrerequisite) {
  const parent = dirname(preparedPath)
  assert.equal(dirname(parent), join(here, 'cold-current/runs'))
  assert.equal(realpathSync(preparedPath), preparedPath)
  const stat = lstatSync(preparedPath)
  assert.ok(stat.isFile() && stat.uid === process.getuid() && stat.nlink === 1 && (stat.mode & 0o777) === 0o600 && stat.size <= 16384)
  const raw = readFileSync(preparedPath)
  assert.equal(sha(raw), preparedSha256)
  const prepared = JSON.parse(raw)
  assert.equal(prepared.sourceHead, coldPrerequisite.product)
  assert.equal(prepared.runDirectory, parent)
  assert.equal(prepared.appLaunched, false)
  assert.equal(prepared.urlDelivered, false)
}
if(mode==='--file-check'){
  assert.equal(process.argv.length, 5)
  const pkg=runner.readPrivateMacProof("/private/var/tmp/tockteam-artwork-warning-package.noindex-cgyLdv/package/signed-package.json","9a2cfaff14ecad9443ab0638fcd3dd0e9a09413834841c1f134d2b5963dd3a97",{requireSigned:true,requireBundleSeal:true})
  assert.equal(pkg.bundle.sha256,'8d2cf933ef3a01fdc9f3b91b183c35f4df9a004510987b0a2348b5a8807b2c98')
  assert.equal(cfg.args.includes('--main-display-authorized'),true)
  const fixtureRoot = realpathSync(mkdtempSync(join(here,'warm-fixture-file-check-')))
  const owner = lstatSync(fixtureRoot)
  let fixture
  try {
    const extension = join(fixtureRoot, 'extension'), userData = join(fixtureRoot, 'user-data')
    mkdirSync(extension, { mode: 0o700 })
    mkdirSync(userData, { mode: 0o700 })
    const prepared = runner.prepareOpenUrlCommandLinkProof(extension, userData)
    assert.equal(prepared.identity.primary, 'show')
    assert.equal(prepared.install.status().enabled, true)
    assert.deepEqual(prepared.startupArgs, ['--tockteam-launcher-open-url-command-link-proof'])
    fixture = prepared.identity
  } finally {
    const current = lstatSync(fixtureRoot)
    assert.deepEqual([current.dev,current.ino,current.uid],[owner.dev,owner.ino,owner.uid])
    assert.equal(realpathSync(fixtureRoot),fixtureRoot)
    rmSync(fixtureRoot,{recursive:true,force:false})
  }
  console.log(JSON.stringify({phase:'warm-command-link-file-verified',checkout:check,source:'1bcea8cfc95fda1a9a30e3235ca193bd7e4b4a07',bundle:pkg.bundle.sha256,
    helper:helper.proof.executable.sha256,worker:cfg.workerSha256,config:configDigest,coldPrerequisite,fixture,fixtureScratchRemoved:!existsSync(fixtureRoot),appLaunched:false,linkSent:false}))
  process.exit(0)
}
assert.ok(['--prepare-warm', '--rehearse-copy'].includes(mode))
const rehearsal = mode === '--rehearse-copy'
assert.equal(process.argv.length, rehearsal ? 6 : 9)
const runRoot = assertWarmRunDirectory(process.argv[rehearsal ? 5 : 8])
assert.equal(rehearsal, basename(runRoot).startsWith('warm-copy-rehearsal-'))
let coldResult = null, launchMarker
if (!rehearsal) {
  assert.ok(coldPrerequisite)
  const cold = readWarmRecord(coldPrerequisite.resultPath, process.argv[7], 8 * 1024 * 1024)
  assertWarmColdResult(coldPrerequisite, cold.value)
  assert.equal(cold.value.checkoutHead, check)
  assert.equal(existsSync(dirname(dirname(dirname(cold.value.target.path)))), false)
  launchMarker = join(dirname(coldPrerequisite.resultPath), 'warm-launch.started.json')
  assert.equal(existsSync(launchMarker), false, 'The earlier closed-app receipt already admitted a warm launch')
  coldResult = cold.reference
}
assert.equal(existsSync(join(runRoot, 'foreground-warm-approval.json')), false)
const control = writeWarmRecord(join(runRoot, 'warm-copy-control.json'), {
  schema: 'tockteam-command-link-warm-copy-control/v1', mode: rehearsal ? 'rehearsal' : 'live',
  product: '1bcea8cfc95fda1a9a30e3235ca193bd7e4b4a07', config: configDigest,
  package: { path: cfg.args[cfg.args.indexOf('--package-proof') + 1], sha256: cfg.args[cfg.args.indexOf('--package-proof-sha256') + 1] },
  coldPrepared: coldPrerequisite?.prepared ?? null, coldResult,
})
const folder=mkdtempSync(join(here,'run-'+cfg.phase+'-'))
const priv=mkdtempSync('/private/tmp/tt-command-link-');const t=lstatSync(priv)
assert.equal(realpathSync(priv),priv);assert.equal(t.mode & 0o777,0o700)
persist(join(folder,'owned-temp.json'),{path:priv,dev:t.dev,ino:t.ino,uid:t.uid})
const ps=()=>execFileSync('/bin/ps',['-A','-o','pid=,ppid=,pgid=,lstart=,comm='],{encoding:'utf8',timeout:3000,maxBuffer:8*1024*1024}).trimEnd().split('\n').map(line=>{
 const match=line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\d+\s+\d+:\d+:\d+\s+\d+)\s+(.+)$/u)
 assert.ok(match,'Unexpected process table row')
 return {pid:Number(match[1]),ppid:Number(match[2]),pgid:Number(match[3]),start:match[4],program:match[5]}
})
const hasSecurity=rows=>rows.some(r=>basename(r.program.trim())==='SecurityAgent')
const initial=ps();assert.equal(hasSecurity(initial),false,'A system authorization prompt is present')
const out=openSync(join(folder,'stdout.log'),'wx',0o600),err=openSync(join(folder,'stderr.log'),'wx',0o600)
const env={...process.env,TOCKTEAM_RAYCAST_WARM_GATE:control.path,TOCKTEAM_RAYCAST_WARM_GATE_SHA256:control.sha256,HOME:'/Users/taowang',TMPDIR:priv,DSH_DESKTOP_SIGN_IDENTITY:'-',CSC_IDENTITY_AUTO_DISCOVERY:'false',COPYFILE_DISABLE:'1',PNPM_CONFIG_IGNORE_SCRIPTS:'true',PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS:'false',PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN:'false',pnpm_config_verify_deps_before_run:'false',PNPM_CONFIG_IGNORE_PNPMFILE:'true',PNPM_CONFIG_UPDATE_NOTIFIER:'false'}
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
if(stopReason&&!terminal&&!launchError){
 try{child.kill('SIGTERM');const until=Date.now()+120000;while(!terminal&&!launchError&&Date.now()<until)await delay(250)}catch(e){cleanupError=String(e)}
}
try{await retire(5000)}catch(e){cleanupError=e.message;try{await stopOwnedChild(child,700,true)}catch(other){cleanupError+=' / '+other.message}}
let remaining=[],securityAtEnd
try{finalRows=ps();securityAtEnd=hasSecurity(finalRows);remaining=observe(finalRows)}catch(e){cleanupError=cleanupError??e.message}
const retired=hasOwnedChildRetired(child,{group:true})
let privateTmpRemoved=false
if(retired&&remaining.length===0&&!cleanupError&&terminal?.code===0&&!stopReason){
 try{const current=lstatSync(priv);assert.equal(current.ino,t.ino);assert.equal(current.dev,t.dev);assert.ok(current.isDirectory()&&!current.isSymbolicLink());assert.equal(realpathSync(priv),priv);rmSync(priv,{recursive:true,force:false});privateTmpRemoved=!existsSync(priv)}catch(e){cleanupError=e.message}
}
let proof, gateDisposition
if (terminal?.code === 0 && terminal.signal === null && retired && remaining.length === 0 && privateTmpRemoved) {
  try {
    const inner = JSON.parse(readFileSync(join(folder, 'stdout.log'), 'utf8').trimEnd().split('\n').at(-1))
    assert.ok(inner.phase === 'terminal' && inner.checksPassed && inner.cleanupPassed)
    const resultFile = readWarmRecord(inner.result, undefined, 8 * 1024 * 1024)
    proof = resultFile.reference
    const report = resultFile.value
    assert.deepEqual(report.remainingOwned, [])
    assert.deepEqual(report.unownedGroupMatches, [])
    assert.deepEqual(report.unownedMarkerMatches, [])
    assert.equal(report.privateInstallation.removal.temporaryInstallRemoved, true)
    assert.equal(report.sourceBundleMatches, true)
    gateDisposition = report.warmCopyGate
    if (gateDisposition.outcome !== 'approved') {
      assert.deepEqual(report.sessions, [])
      assert.equal(launchMarker && existsSync(launchMarker), rehearsal ? undefined : false)
      assert.ok(['rehearsed','refused'].includes(gateDisposition.outcome))
      assert.equal(gateDisposition.outcome === 'rehearsed', rehearsal)
    } else {
      assert.equal(rehearsal, false)
      assert.equal(existsSync(launchMarker), true)
    }
    assert.equal(existsSync(join(report.root, 'Applications/TockTeam Desktop.app')), false)
  } catch (error) {
    cleanupError = cleanupError ?? String(error.message).slice(0, 700)
  }
}
const result={phase:cfg.phase,configDigest,control,proof,gateDisposition,worker:cfg.worker,workerSha256:cfg.workerSha256,arguments:cfg.args,started:new Date(started).toISOString(),ended:new Date().toISOString(),folder,homePreserved:true,privateTmp:priv,privateTmpRemoved,terminal,launchError:launchError??null,stopReason,cleanupError,securityAtStart:false,securityAtEnd,ownedGroupRetired:retired,observedActors:actors.size,actors:[...actors.values()],remaining,stdout:join(folder,'stdout.log'),stderr:join(folder,'stderr.log')}
persist(join(folder,'session.json'),result)
const phase = gateDisposition?.outcome === 'rehearsed'
  ? 'warm-command-link-copy-rehearsed'
  : gateDisposition?.outcome === 'refused' ? 'warm-command-link-prelaunch-refused' : cfg.phase
console.log(JSON.stringify({ phase, receipt: join(folder, 'session.json'), terminal, launchError, stopReason, cleanupError,
  actors: actors.size, remaining: remaining.length, securityAtEnd, privateTmpRemoved,
  control, proof, gateDisposition,
  appLaunched: launchMarker ? existsSync(launchMarker) : false,
  linkSent: gateDisposition?.outcome === 'approved' && proof !== undefined,
}))

if(terminal?.code!==0||terminal?.signal!==null||stopReason||launchError||cleanupError||securityAtEnd||!retired||remaining.length||!privateTmpRemoved)process.exitCode=1
else if (phase === 'warm-command-link-prelaunch-refused') process.exitCode = 4
