import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { closeSync, lstatSync, mkdtempSync, openSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { spawnOwnedChild, watchTrackedChild, hasOwnedChildRetired } from '/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/trusted-raycast-process.mjs'
import { readWarmRecord } from './command-link-warm-copy-gate.mjs'

const here = import.meta.dirname
const repo = '/Users/taowang/projects/tockteam'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const pin = (path, digest) => {
  assert.equal(realpathSync(path), path)
  const bytes = readFileSync(path)
  assert.equal(sha(bytes), digest, basename(path))
  return bytes
}
const [state, stateDigest] = process.argv.slice(2)
assert.equal(JSON.parse(pin(state, stateDigest)).guiLive, false)
assert.equal(process.env.HOME, '/Users/taowang')
assert.equal(realpathSync(process.execPath), join(repo,'.stage/node-runtime/bin/node'))
for (const [name, digest] of [
  ['command-link-admission-after-warm-copy.mjs','fa6514c6e4ae76a0831b3d7548e34bb96fba29d8f4f2dc6023eab18cdd55f559'],
  ['command-link-warm-copy-gate.mjs','5214b941036a67c6c327f5b5805778e0c14bd7bc6de3d74658959a5fe4bcd105'],
  ['warm-command-link-after-copy.mjs','538c50b5536501752a6c85092a07c0c5b92996b7a7ee5a68cbb5917c99ee1d63'],
  ['supervise-warm-command-link-after-copy.mjs','2fe360f54c759508dbbfdc5a8b75eb3c9aaf175e576a79666bd5ae38e6fe17ff'],
  ['warm-config-after-copy.json','2f984cb711f8aeb24a559df15a239c812210fac2ae64e2119f42cbd1c36a5f78'],
]) pin(join(here,name), digest)
const original = JSON.parse(pin(join(here,'pair-inputs-resumable.json'),'f8993341da5532cb0839815cbab7a461d5faa2e0c709a2d2579f4c78395975c9'))
const listStages = () => readdirSync(join(repo, '.cache')).filter(name => name.startsWith('raycast-installed-proof.noindex-')).sort()
const observe = () => {
  pin(original.handlerObserver.path, original.handlerObserver.sha256)
  return JSON.parse(execFileSync(original.handlerObserver.path, [], { timeout: 10_000, maxBuffer: 4096 }))
}
const before = observe()
assert.deepEqual(Object.keys(before).sort(), ['tockteam', 'tocktutor'])
const oldStages = listStages()
const run = realpathSync(mkdtempSync(join(here,'warm-copy-rehearsal-')))
const outPath = join(run, 'supervisor.stdout')
const errPath = join(run, 'supervisor.stderr')
const out = openSync(outPath, 'wx', 0o600), err = openSync(errPath, 'wx', 0o600)
const started = Date.now()
const child = spawnOwnedChild(process.execPath, [
  '--experimental-strip-types', join(here, 'supervise-warm-command-link-after-copy.mjs'),
  join(here, 'warm-config-after-copy.json'), '2f984cb711f8aeb24a559df15a239c812210fac2ae64e2119f42cbd1c36a5f78',
  '--rehearse-copy', run,
], {cwd:repo, env:{...process.env, LANG:'C', LC_ALL:'C'}, stdio:['ignore',out,err],detached:true})
closeSync(out); closeSync(err)
console.log(JSON.stringify({phase:'warm-copy-rehearsal-started',run,originalChild:child.pid,appLaunchDisabled:true}))
const retire = watchTrackedChild(child)
let exit
try {
  exit = await new Promise((resolve,reject) => {
    child.once('error',reject)
    child.once('close',(code,signal)=>resolve({code,signal}))
  })
} finally {
  await retire(5000)
}
const retired = hasOwnedChildRetired(child,{group:true})
const after = observe()
const newStages = listStages().filter(name => !oldStages.includes(name))
const terminal = {
  phase:'warm-copy-rehearsal-terminal', originalChild:child.pid, exit, groupRetired:retired,
  outPath, errPath, run, handlersBefore:before, handlersAfter:after, newStages,
}
writeFileSync(join(run,'runner-terminal.json'),JSON.stringify(terminal,null,2)+'\n',{flag:'wx',mode:0o600})
assert.deepEqual(exit,{code:0,signal:null},'The preparation supervisor stopped. See its exact terminal and stderr.')
assert.equal(retired,true)
assert.deepEqual(after,before)
const summary = JSON.parse(readFileSync(outPath,'utf8').trimEnd().split('\n').at(-1))
assert.equal(summary.phase,'warm-command-link-copy-rehearsed')
assert.deepEqual([summary.appLaunched,summary.linkSent],[false,false])
assert.equal(summary.gateDisposition.outcome,'rehearsed')
const ready = readWarmRecord(summary.gateDisposition.ready.path,summary.gateDisposition.ready.sha256).value
assert.equal(ready.mode,'rehearsal')
assert.deepEqual([ready.coldResult,ready.coldPrepared,ready.appLaunched,ready.linkSent],[null,null,false,false])
const proof = readWarmRecord(summary.proof.path,summary.proof.sha256,8*1024*1024).value
assert.deepEqual(proof.sessions,[])
assert.equal(proof.privateInstallation.removal.temporaryInstallRemoved,true)
const result = { ...terminal, summary, ready: summary.gateDisposition.ready, elapsedMs: Date.now()-started,
  copyAndReadinessMs: ready.signedCopyValidatedAt-started, foregroundApprovalRequested:false,
  appLaunched:false, linkSent:false, normalQuitVerified:false, copyRemoved:true, handlersUnchanged:true,
  installRoot:{path:dirname(proof.root),device:lstatSync(dirname(proof.root)).dev,inode:lstatSync(dirname(proof.root)).ino},
}
const path = join(run,'rehearsal-result.json')
writeFileSync(path,JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600})
console.log(JSON.stringify({phase:'warm-copy-rehearsal-verified',path,elapsedMs:result.elapsedMs,
  copyAndReadinessMs: result.copyAndReadinessMs, appLaunched:false, linkSent:false,
  copyRemoved:true, handlersUnchanged:true, actorCount:summary.actors, pathCount: newStages.length}))
