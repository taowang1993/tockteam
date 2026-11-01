import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, opendirSync, readSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const full=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
function context(root, expectedFiles = 105, expectedDirs = 12) {
  assert.ok(isAbsolute(root) && resolve(root) === root && realpathSync(root) === root)
  function directory(path) {
    const stat = lstatSync(path, { bigint: true })
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
    assert.equal(realpathSync(path), path)
    return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
  }
  const pin = directory(root), guard = () => assert.deepEqual(directory(root), pin)
  function read(name) {
    assert.ok(typeof name === 'string' && name.split('/').every(part => /^[A-Za-z0-9_.-]+$/u.test(part) && part !== '.' && part !== '..'))
    guard()
    const path = join(root, name), parents = []
    for (let parent = dirname(path); ; parent = dirname(parent)) {
      parents.push([parent, directory(parent)])
      if (parent === root) break
      assert.ok(parent.startsWith(root + '/'))
    }
    const before = lstatSync(path, { bigint: true }), identity = full(before)
    assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0 && before.size <= 65536n)
    assert.equal(realpathSync(path), path)
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK), errors = []
    let bytes
    try {
      assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
      const buffer = Buffer.alloc(Number(before.size) + 1); let total = 0
      while (total < buffer.length) { const count = readSync(fd, buffer, total, buffer.length - total, null); if (!count) break; total += count }
      assert.equal(total, Number(before.size)); bytes = buffer.subarray(0, total)
      assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
      assert.deepEqual(full(lstatSync(path, { bigint: true })), identity)
    } catch (error) { errors.push(error) }
    try { closeSync(fd) } catch (error) { errors.push(error) }
    if (errors.length) throw new AggregateError(errors, 'Saved file verification failed')
    for (const [parent, original] of parents) assert.deepEqual(directory(parent), original)
    guard()
    return { name, bytes: bytes.length, sha256: hash(bytes), content: bytes }
  }
  function members(expected) {
    assert.ok(Array.isArray(expected) && expected.length === expectedFiles && new Set(expected).size === expectedFiles)
    const children = new Map([['', new Set()]]), files = new Set(expected)
    for (const name of expected) {
      assert.ok(name.length <= 200)
      const parts = name.split('/')
      assert.ok(parts.length <= 3 && parts.every(part => /^[A-Za-z0-9_.-]+$/u.test(part) && part !== '.' && part !== '..'))
      let prefix = ''
      for (let index = 0; index < parts.length; index++) {
        children.get(prefix).add(parts[index])
        if (index + 1 < parts.length) {
          prefix = prefix ? prefix + '/' + parts[index] : parts[index]
          if (!children.has(prefix)) children.set(prefix, new Set())
        }
      }
    }
    assert.equal(children.size, expectedDirs)
    const result = []
    let entries = 0
    function visit(relative) {
      const path = relative ? join(root, relative) : root, original = directory(path), expectedChildren = children.get(relative)
      assert.ok(expectedChildren)
      const handle = opendirSync(path, { bufferSize: 1 }), errors = [], seen = new Set()
      try {
        for (;;) {
          const entry = handle.readSync()
          if (entry === null) break
          entries++
          assert.ok(entries <= expectedFiles + expectedDirs - 1 && seen.size < expectedChildren.size && expectedChildren.has(entry.name))
          assert.equal(seen.has(entry.name), false); seen.add(entry.name)
          const name = relative ? relative + '/' + entry.name : entry.name, stat = lstatSync(join(root, name))
          assert.equal(stat.isSymbolicLink(), false)
          if (children.has(name)) { assert.ok(stat.isDirectory()); visit(name) }
          else { assert.ok(files.has(name) && stat.isFile()); result.push(name) }
        }
        assert.deepEqual([...seen].sort(), [...expectedChildren].sort())
        assert.deepEqual(directory(path), original)
      } catch (error) { errors.push(error) }
      try { handle.closeSync() } catch (error) { errors.push(error) }
      if (errors.length) throw new AggregateError(errors, 'Bounded archive traversal failed')
    }
    visit('')
    assert.equal(entries, expectedFiles + expectedDirs - 1); assert.equal(result.length, expectedFiles)
    guard(); return result
  }
  return { root, read, members, guard }
}

assert.equal(process.argv.length,3)
const fs=context(process.argv[2],37,4),metadata=fs.read('evidence.json'),evidence=JSON.parse(metadata.content)
assert.equal(evidence.schemaVersion,1);assert.equal(evidence.purpose,'full-setup-admission-denial-checkpoint')
assert.equal(evidence.sourceHead,'154a16676bdca6363e1913de7ef381c7e51a37c2')
assert.equal(evidence.task,'tockteam-qwzg.8.13.8.1.9.2.3.11');assert.equal(evidence.productSourceCommit,'e78fb59dd37f3c8fab007af59a57cff6dcfd633f');assert.equal(evidence.finiteAdmissionEvidenceAccepted,true)
const supplements=[{"name":"history.json","bytes":47341,"sha256":"a11f913b07624e49152002bdd46ab3fccc77c56051be400a6d218cc856f525ab"},{"name":"originals.json","bytes":2532,"sha256":"fa1bfb6054d52716c529c999f0ea0e9a79576f0331b24abecceb32c9b3dfbbfc"},{"name":"inventory.json","bytes":15879,"sha256":"545abe095a2c3459e1d78403d45d333a2c0617eab14e6f5bfe780d9da1e747dc"},{"name":"preexecution-review.json","bytes":10485,"sha256":"9a8c063843a56fc2d89b8056994b1e01aaf3f56d31debcec5989b427401e794d"},{"name":"result-review.json","bytes":7515,"sha256":"6da6c3deeeecbe72690f1cb3cfd45ca0d57a4e14a770506ffafbc431f4042f3a"},{"name":"execution-spec.json","bytes":20695,"sha256":"4235d863245bbb7166f365f23e498434ef26ff67bed179b25593b6f12277caf4"},{"name":"source-label-diff.json","bytes":1706,"sha256":"f89109891de11169b7b13b3f10ba93ec9bc67e320b9ce8745fe438660a4d78d1"},{"name":"reference/prior-owner.mjs.txt","bytes":15440,"sha256":"80c080ed91e407914886692182e0817fff93dfcc512ac4afe347cc3fb8e5221f"},{"name":"unexecuted/test-01.txt","bytes":7803,"sha256":"59ecb2a359e421b55e1e02724bd0581fc6b6ab2c95e6044712f5bac13a04dfee"},{"name":"unexecuted/test-02.txt","bytes":7778,"sha256":"4b3fbc99956a8f6be575c26bdfa4b23a8934b220072093d957eff61acd7ff18f"},{"name":"unexecuted/test-03.txt","bytes":8264,"sha256":"3e5ce8cb0eb7321a004ed10c76e5eba79955f22f6a7d0f2d8f8b7f635a8489da"},{"name":"unexecuted/freezer-01.txt","bytes":17746,"sha256":"8e8317515561ccf6e9890b671de901a3bc92eabe23ac104fcbaa06bf2126b83a"},{"name":"unexecuted/freezer-02.txt","bytes":17746,"sha256":"96fbba639ed72a5c5176b15d2f33292667e7fa4c5335368e4aaa6ac3b91d9152"},{"name":"unexecuted/execution-spec-01.json","bytes":17881,"sha256":"47f27855a71f22b731a8e283677be86f8d97beb71211d22b504cd34c293d821e"},{"name":"unexecuted/execution-spec-02.json","bytes":20057,"sha256":"b04c9516103026761781a6eb7e177355818718a971cc33971c6f64e1bedebda1"},{"name":"report.md","bytes":3758,"sha256":"a8d5b2bcdd3667ecd2eed1301fe2cf903cef1819217921085b201ddd345a0aef"}],rows=evidence.artifacts
assert.ok(Array.isArray(rows));assert.equal(rows.length,35)
const names=rows.map(p=>p.name);assert.equal(new Set(names).size,35)
assert.deepEqual(names.filter(n=>!n.startsWith('proof/')).sort(),supplements.map(p=>p.name).concat('verify-evidence.mjs').sort())
for(const n of names)if(n.startsWith('proof/'))assert.match(n,/^proof\/[A-Za-z0-9_.-]+$/u)
const files=new Map()
for(const p of rows){const f=fs.read(p.name);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);files.set(p.name,f)}
fs.members(names.concat('evidence.json','SHA256SUMS'))
assert.equal(fs.read('SHA256SUMS').content.toString(),[...rows,{name:'evidence.json',sha256:metadata.sha256}].map(p=>p.sha256+'  '+p.name).join('\n')+'\n')
for(const p of supplements){const f=files.get(p.name);assert.ok(f);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256)}
const json=name=>JSON.parse(files.get(name).content),history=json('history.json'),originals=json('originals.json'),inventory=json('inventory.json'),spec=json('execution-spec.json')
assert.equal(history.sourceHead,evidence.sourceHead);assert.equal(history.runs.length,1)
const run=history.runs[0];assert.equal(run.kind,'setup-admission-characterization');assert.deepEqual(run.expected,{tests:1,pass:1,fail:0,exit:0})
const terminal=v=>{assert.equal(v.exit_code,0);assert.equal(Object.hasOwn(v,'session_id'),false);assert.equal(typeof v.chunk_id,'string')}
for(const k of ['freeze','external','execution','postflight'])terminal(run[k])
assert.deepEqual(originals,{freeze:run.freeze,external:run.external,execution:run.execution})
assert.equal(Object.keys(history.supportingOriginalApiReturns).length,7)
for(const v of Object.values(history.supportingOriginalApiReturns))terminal(v)
const receipt=JSON.parse(run.freeze.output),post=JSON.parse(run.postflight.output),frozenFile=files.get('proof/frozen.json'),frozen=JSON.parse(frozenFile.content)
assert.equal(frozenFile.bytes,receipt.frozen.bytes);assert.equal(frozenFile.sha256,receipt.frozen.sha256)
assert.equal(frozenFile.bytes,13330);assert.equal(frozenFile.sha256,'3f55134afa55c08dc28fed8f2cf3e845277de9618f5466e52f7e3a3e73c40532')
assert.equal(frozen.kind,run.kind);assert.equal(frozen.root,receipt.root);assert.equal(frozen.sourceHead,evidence.sourceHead)
assert.deepEqual(frozen.expected,run.expected);assert.equal(frozen.files.length,15);assert.equal(receipt.files,15);assert.equal(receipt.leaves,18)
assert.equal(frozen.deniedSetupCallsPlanned,6);assert.equal(frozen.statusAsOfFreeze.setupInvoked,false);assert.equal(frozen.executionOccurred,false)
assert.deepEqual(inventory.proofRoot,frozen.proofRoot);assert.equal(inventory.root,frozen.root);assert.equal(inventory.sourceHead,evidence.sourceHead)
const expected=frozen.files.map(p=>p.name).concat('frozen.json','SHA256SUMS','EXTERNAL-SHA256SUMS').sort()
assert.deepEqual(names.filter(n=>n.startsWith('proof/')).map(n=>n.slice(6)).sort(),expected)
assert.equal(inventory.proofs.length,18);assert.equal(inventory.currentOriginals.length,15)
const pinMap=new Map(inventory.proofs.map(p=>[p.name,p])),current=new Map(inventory.currentOriginals.map(p=>[p.name,p]))
assert.equal(pinMap.size,18);assert.equal(current.size,15)
for(const name of expected){const f=files.get('proof/'+name),p=pinMap.get(name);assert.ok(p);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256)}
const inputMap=new Map(spec.inputs.concat(spec.freezer).map(p=>[p.name,p]));assert.equal(inputMap.size,15)
for(const p of frozen.files){
 const f=files.get('proof/'+p.name),copy=pinMap.get(p.name),original=current.get(p.name),input=inputMap.get(p.name)
 assert.ok(f&&copy&&original&&input);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(copy.identity,p.copyIdentity)
 assert.equal(original.path,p.originalPath);assert.equal(original.bytes,p.bytes);assert.equal(original.sha256,p.sha256);assert.deepEqual(original.identity,p.originalIdentity)
 assert.equal(input.path,p.originalPath);assert.equal(input.bytes,p.bytes);assert.equal(input.sha256,p.sha256);assert.deepEqual(input.identity,p.originalIdentity)
}
const local=frozen.files.map(p=>({name:p.name,sha256:p.sha256})).concat({name:'frozen.json',sha256:frozenFile.sha256}).sort((a,b)=>a.name<b.name?-1:1),external=[frozen.runtime,frozen.ledger,...frozen.externalInputs].sort((a,b)=>a.path<b.path?-1:1)
assert.equal(local.length,16);assert.equal(external.length,8);assert.equal(receipt.localChecksumEntries,16);assert.equal(receipt.externalChecksumEntries,8)
assert.equal(files.get('proof/SHA256SUMS').content.toString(),local.map(p=>p.sha256+'  '+p.name).join('\n')+'\n')
assert.equal(files.get('proof/EXTERNAL-SHA256SUMS').content.toString(),external.map(p=>p.sha256+'  '+p.path).join('\n')+'\n')
assert.equal(run.external.output,local.map(p=>p.name+': OK').concat(external.map(p=>p.path+': OK')).join('\n')+'\n')
assert.deepEqual(external,spec.externalInputs.slice().sort((a,b)=>a.path<b.path?-1:1))
assert.equal(frozen.runtime.sha256,'9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a');assert.equal(frozen.ledger.sha256,'09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257')
assert.equal(frozen.command,spec.testCommand);assert.equal(frozen.command,'/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 '+frozen.runtime.path+' --test --test-concurrency=4 '+frozen.root+'/'+spec.test.name)
assert.equal(spec.allowedCalls.setupCalls,6);assert.equal(spec.allowedCalls.firstEnsureCurrentDenials,6)
assert.equal(files.get('proof/'+spec.test.name).sha256,'9fa756bd61fd655dbe311801fd8e46f54af0dad29672e1d53506b4835322d158')
for(const [key,value]of Object.entries({tests:1,pass:1,fail:0,cancelled:0,skipped:0,todo:0}))assert.match(run.execution.output,new RegExp('^ℹ '+key+' '+value+'$','mu'))
assert.equal(/Warning:|unhandledRejection|asynchronous activity/iu.test(run.execution.output),false)
assert.equal(post.inventory.bytes,files.get('inventory.json').bytes);assert.equal(post.inventory.sha256,files.get('inventory.json').sha256)
assert.equal(post.originals.bytes,files.get('originals.json').bytes);assert.equal(post.originals.sha256,files.get('originals.json').sha256)
for(const [key,value]of Object.entries({proofLeaves:18,currentOriginals:15,originalApiReturns:3,tests:1,pass:1,noAsyncWarnings:true,setupInvoked:true,deniedSetupCalls:6,setupRejectedBeforeFixtureIO:true,successfulSetup:false,fixtureCreated:false,fullBuilderImported:false,nativeAddonLoaded:false,fixtureClockInvoked:false,performanceMeasured:false,fullGoalComplete:false}))assert.equal(post[key],value)
for(const [key,value]of Object.entries({setupInvoked:true,deniedSetupCalls:6,firstCurrentnessRejections:6,successfulSetup:false,setupRejectedBeforeFixtureIO:true,fixtureCreated:false,fullBuilderImported:false,nativeAddonLoaded:false,fixtureClockInvoked:false,businessClockPortCalls:0,digestCalls:0,measureCalls:0,coreDescriptorsRestored:true,coreNamespaceRefreshCalled:true,performanceMeasured:false,completeRuntimeClosureClaimed:false,fullGoalComplete:false}))assert.equal(inventory[key],value)
const go=json('preexecution-review.json'),review=json('result-review.json')
for(const r of [go,review]){assert.deepEqual(r.currentFindings,[]);assert.equal(r.referencesApplied.length,3);assert.equal(r.fullFixtureLaunchApproved,false)}
assert.equal(go.deniedSetupExecutionApproved,true);assert.equal(review.deniedSetupResultAccepted,true)
assert.equal(go.reviewedPins.selectedTest.sha256,spec.test.sha256);assert.equal(go.reviewedPins.metadataFreezer.sha256,spec.freezer.sha256);assert.equal(go.reviewedPins.executionSpec.sha256,files.get('execution-spec.json').sha256)
assert.equal(go.reviewAssessment.exactApprovedScope.testCommand,spec.testCommand);assert.equal(go.reviewAssessment.exactApprovedScope.attempts,1);assert.equal(go.reviewAssessment.exactApprovedScope.automaticRetry,false)
assert.equal(review.actualOriginalReturns.freezer.chunkId,run.freeze.chunk_id);assert.equal(review.actualOriginalReturns.externalChecksums.chunkId,run.external.chunk_id);assert.equal(review.actualOriginalReturns.selectedTest.chunkId,run.execution.chunk_id)
assert.equal(review.reviewedPins.inventory.sha256,files.get('inventory.json').sha256)
const delta=json('source-label-diff.json'),old=files.get('reference/prior-owner.mjs.txt'),owner=files.get('proof/saved-menu-comparison-full-fixture-owner.mjs')
assert.equal(old.bytes,15440);assert.equal(old.sha256,'80c080ed91e407914886692182e0817fff93dfcc512ac4afe347cc3fb8e5221f')
assert.equal(owner.bytes,15435);assert.equal(owner.sha256,'855da5c6cd3b55c37763c34df9541910aae405312c5e74fa1421e64bc5ce694e')
assert.equal(delta.from,'    sourcePreparationOnly: true,');assert.equal(delta.to,'    researchArtifact: true,');assert.equal(delta.replacements,1)
assert.equal(old.content.toString().split(delta.from).length,2);assert.equal(old.content.toString().replace(delta.from,delta.to),owner.content.toString())
assert.equal(delta.onlyStaticLabelChanged,true);assert.equal(delta.behaviorChange,false);assert.equal(delta.current.sha256,owner.sha256)
assert.equal(history.previousCheckpoint.ownerSha256,old.sha256);assert.equal(history.previousCheckpoint.latestHistoricalPurePass,26);assert.equal(history.previousCheckpoint.notRerun,true)
for(const [key,value]of Object.entries({proofLeaves:18,profileOriginalApiReturns:4,supportingOriginalApiReturns:7,tests:1,pass:1,deniedSetupCalls:6,researchArtifact:true,setupInvoked:true,successfulSetup:false,fixtureCreated:false,fullBuilderImported:false,nativeAddonLoaded:false,fixtureClockInvoked:false,performanceMeasured:false,completeRuntimeClosureClaimed:false,portableHashesConferOriginOrCleanupAuthority:false,fullGoalComplete:false}))assert.equal(evidence[key],value)
fs.guard()
console.log(JSON.stringify({files:37,artifacts:35,proofLeaves:18,profileOriginalApiReturns:4,supportingOriginalApiReturns:7,tests:1,pass:1,deniedSetupCalls:6,setupInvoked:true,successfulSetup:false,fixtureCreated:false,fullBuilderImported:false,nativeAddonLoaded:false,fixtureClockInvoked:false,performanceMeasured:false,savedDataOnly:true,producerRerun:false,sourceModulesEvaluated:false,originOrCleanupAuthorityEstablished:false,fullGoalComplete:false}))
