import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import fs, { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
import { emitSetupCleanupVariant } from './saved-menu-setup-cleanup-variant.mjs'

const workBase=fileURLToPath(new URL('.',import.meta.url))
const adapterSHA='6a7b173e2c991b509da05a1ba46fdc15d2d3410e0cb974b8d01787cbe9d8a6a1'

async function fixture(tracked) {
  const root=join(workBase,`tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const owned={root};tracked.push(owned)
  mkdirSync(root,{mode:0o700});chmodSync(root,0o700)
  const stat=lstatSync(root),rootIdentity=Object.freeze({dev:stat.dev,ino:stat.ino}),rootRealPath=realpathSync(root)
  const directory=join(root,'adapter');mkdirSync(directory,{mode:0o700})
  const emitted=emitSetupCleanupVariant({directory})
  assert.equal(emitted.modulePin.sha256,adapterSHA)
  const {finalizeFixture}=await import(pathToFileURL(emitted.modulePath))
  const payloads=new Map([['payload-a.bin',Buffer.from('Creator-owned payload A')],['payload-b.bin',Buffer.from([0,255,128,1])]])
  for(const [name,bytes]of payloads)writeFileSync(join(root,name),bytes,{flag:'wx',mode:0o600})
  const candidate=captureRosterFixture(root)
  assert.deepEqual(candidate.entries.map(entry=>entry.path).sort(),['','adapter','adapter/fixture-cleanup.mjs','payload-a.bin','payload-b.bin'])
  assert.equal(candidate.entries.find(entry=>entry.path==='adapter/fixture-cleanup.mjs').sha256,adapterSHA)
  for(const [name,bytes]of payloads)assert.ok(readFileSync(join(root,name)).equals(bytes))
  assert.ok(candidate.totals.bytes<1024*1024)
  // Only the producer's fully checked, pre-operation inventory grants cleanup authority.
  owned.receipt=candidate
  return {root,rootIdentity,rootRealPath,finalizeFixture,owned,payloads}
}

function cleanupHarness(tracked) {
  for(const owned of tracked) {
    if(!existsSync(owned.root))continue
    if(!owned.receipt){console.error(`No pre-fault harness receipt; preserving ${owned.root}`);continue}
    assert.deepEqual(captureRosterFixture(owned.root),owned.receipt,'Unexpected changes must not become cleanup authority')
    assert.equal(removeRosterFixture(owned.root,owned.receipt).removed,true)
  }
}

function recordKnownUnlink(before,after,removedPath) {
  const removed=before.entries.find(entry=>entry.path===removedPath)
  assert.equal(removed?.kind,'file')
  assert.deepEqual(after.owner,before.owner);assert.equal(after.root,before.root);assert.equal(after.canonical,before.canonical)
  const expected=before.entries.filter(entry=>entry.path!==removedPath)
  assert.deepEqual(after.entries.map(entry=>entry.path),expected.map(entry=>entry.path))
  const ancestors=new Set([''])
  for(let parent=dirname(removedPath);parent!=='.';parent=dirname(parent))ancestors.add(parent)
  for(let index=0;index<expected.length;index++) {
    const prior=expected[index],current=after.entries[index]
    if(prior.kind==='directory'&&ancestors.has(prior.path))assert.deepEqual(current,{...prior,ctimeNs:current.ctimeNs})
    else assert.deepEqual(current,prior)
  }
  assert.deepEqual(after.totals,{...before.totals,files:before.totals.files-1,bytes:before.totals.bytes-removed.bytes})
}

test('a fully receipted fixture is removed once by the existing cleanup policy',async t=>{
  const tracked=[]
  try {
    const f=await fixture(tracked)
    const result=f.finalizeFixture({createdRoot:f.root,rootIdentity:f.rootIdentity,rootRealPath:f.rootRealPath,fixtureSnapshot:f.owned.receipt,report:{phase:'final-cleanup'}})
    assert.equal(result.exitCode,0);assert.equal(result.output.error,undefined)
    assert.equal(result.output.ownedRootReceipt.cleanup.removed,true)
    assert.equal(result.output.ownedRootReceipt.cleanup.verifiedIdentity,true)
    assert.equal(result.output.ownedRootReceipt.cleanup.verifiedContents,true)
    assert.equal(existsSync(f.root),false)
    t.diagnostic(JSON.stringify({event:'setup-cleanup-contract',phase:'completed-fixture',sutRemoved:true,harnessRemoved:false,bytes:f.owned.receipt.totals.bytes}))
  } finally {cleanupHarness(tracked)}
})

test('a failure after one owned unlink preserves the remainder and reports cleanup failure',async t=>{
  const tracked=[]
  let patched
  try {
    const f=await fixture(tracked),completeReceipt=f.owned.receipt,originalUnlink=fs.unlinkSync
    let unlinks=0,knownRemainder
    patched=t.mock.method(fs,'unlinkSync',path=>{
      const selected=relative(f.root,String(path))
      assert.ok(completeReceipt.entries.some(entry=>entry.path===selected&&entry.kind==='file'))
      originalUnlink(path)
      unlinks++
      // Capture only this recorded creator-owned mutation BEFORE throwing the fault.
      const candidate=captureRosterFixture(f.root)
      recordKnownUnlink(completeReceipt,candidate,selected)
      knownRemainder=candidate
      f.owned.receipt=knownRemainder
      throw Error('Injected failure after one owned unlink')
    })
    syncBuiltinESMExports()
    let result
    try {
      result=f.finalizeFixture({createdRoot:f.root,rootIdentity:f.rootIdentity,rootRealPath:f.rootRealPath,fixtureSnapshot:completeReceipt,report:{phase:'final-cleanup'}})
    } finally {patched.mock.restore();patched=undefined;syncBuiltinESMExports()}
    assert.equal(unlinks,1)
    assert.equal(result.exitCode,1)
    assert.equal(result.output.phase,'final-cleanup')
    assert.equal(result.output.error,'Injected failure after one owned unlink')
    assert.equal(result.output.ownedRootReceipt.cleanup.removed,false)
    assert.equal(result.output.ownedRootReceipt.cleanup.verifiedIdentity,false)
    assert.equal(result.output.ownedRootReceipt.cleanup.error,'Injected failure after one owned unlink')
    assert.deepEqual(captureRosterFixture(f.root),knownRemainder,'The controller may not continue deletion after the fault')
    for(const [name,bytes]of f.payloads)assert.ok(readFileSync(join(f.root,name)).equals(bytes))
    const remainingBytes=knownRemainder.totals.bytes
    cleanupHarness(tracked)
    assert.equal(existsSync(f.root),false)
    t.diagnostic(JSON.stringify({event:'setup-cleanup-contract',phase:'interrupted-cleanup',sutRemoved:false,preservedAtAssertion:true,knownUnlinks:unlinks,harnessRemoved:true,remainingBytes}))
  } finally {
    if(patched){patched.mock.restore();syncBuiltinESMExports()}
    cleanupHarness(tracked)
  }
})

test('a replaced root is preserved even when cleanup receives the earlier complete receipt',async t=>{
  const tracked=[]
  try {
    const f=await fixture(tracked),originalRoot=f.root,originalReceipt=f.owned.receipt
    assert.deepEqual(captureRosterFixture(originalRoot),originalReceipt)
    const displaced=join(workBase,`tockteam-user-raycast-roster-${randomUUID()}.noindex`)
    assert.equal(existsSync(displaced),false)
    renameSync(originalRoot,displaced)
    f.owned.root=displaced;f.owned.receipt=undefined
    const moved=captureRosterFixture(displaced)
    assert.deepEqual(moved.owner,{...originalReceipt.owner,path:displaced,canonical:displaced})
    assert.deepEqual(moved.totals,originalReceipt.totals)
    assert.equal(moved.entries.length,originalReceipt.entries.length)
    for(let index=0;index<moved.entries.length;index++) {
      const prior=originalReceipt.entries[index],now=moved.entries[index]
      assert.deepEqual(now,prior.path===''?{...prior,ctimeNs:now.ctimeNs}:prior)
    }
    f.owned.receipt=moved

    const replacement={root:originalRoot};tracked.push(replacement)
    mkdirSync(originalRoot,{mode:0o700});chmodSync(originalRoot,0o700)
    const marker=Buffer.from('Replacement owned only by the test harness')
    writeFileSync(join(originalRoot,'replacement-marker'),marker,{flag:'wx',mode:0o600})
    const candidate=captureRosterFixture(originalRoot)
    assert.deepEqual(candidate.entries.map(entry=>entry.path),['','replacement-marker'])
    assert.ok(readFileSync(join(originalRoot,'replacement-marker')).equals(marker))
    assert.notEqual(candidate.entries[0].ino,String(f.rootIdentity.ino))
    replacement.receipt=candidate
    // Both current trees are sealed by their actual creator before the fault is observed.
    const result=f.finalizeFixture({createdRoot:originalRoot,rootIdentity:f.rootIdentity,rootRealPath:f.rootRealPath,fixtureSnapshot:originalReceipt,report:{phase:'root-identity-change'}})
    assert.equal(result.exitCode,1)
    assert.equal(result.output.ownedRootReceipt.cleanup.removed,false)
    assert.equal(result.output.ownedRootReceipt.cleanup.error,'Fixture root identity changed; preserving it for inspection')
    assert.equal(result.output.error,result.output.ownedRootReceipt.cleanup.error)
    assert.deepEqual(captureRosterFixture(originalRoot),replacement.receipt)
    assert.deepEqual(captureRosterFixture(displaced),moved)
    cleanupHarness(tracked)
    assert.equal(existsSync(originalRoot),false);assert.equal(existsSync(displaced),false)
    t.diagnostic(JSON.stringify({event:'setup-cleanup-contract',phase:'root-identity-change',sutRemoved:false,preservedAtAssertion:true,harnessRemoved:true,affectedRoots:2}))
  } finally {cleanupHarness(tracked)}
})
