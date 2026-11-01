import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, opendirSync, readSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'

assert.equal(process.argv.length,3)
const root=process.argv[2],hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const full=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
function context(root) {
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
    assert.ok(Array.isArray(expected) && expected.length === 105 && new Set(expected).size === 105)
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
    assert.equal(children.size, 12)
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
          assert.ok(entries <= 116 && seen.size < expectedChildren.size && expectedChildren.has(entry.name))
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
    assert.equal(entries, 116); assert.equal(result.length, 105)
    guard(); return result
  }
  return { root, read, members, guard }
}

const fs=context(root),metadata=fs.read('evidence.json'),evidence=JSON.parse(metadata.content)
assert.equal(evidence.schemaVersion,1);assert.equal(evidence.purpose,'full-comparison-pure-ports-checkpoint')
assert.equal(evidence.sourceHead,'e4182bb502ec833aee688a29b04f96f7ce2d81c0')
const rows=evidence.artifacts;assert.ok(Array.isArray(rows));assert.equal(rows.length,103)
const names=rows.map(row=>row.name);assert.equal(new Set(names).size,103)
const supplements=['pure-history.json','joint-audit-program.txt','joint-audit-return.json','joint-inventory.json','source-review.json','unexecuted/work-ports-boundaries-draft-01.txt','reference/full-fixture.mjs','reference/full-fixture-variant.json','verify-evidence.mjs','report.md']
for (const name of names) {
  assert.ok(typeof name === 'string' && name.length <= 200)
  if (name.startsWith('proof/')) assert.match(name, /^proof\/(?:constructor-red|constructor-green|constructor-boundaries|capture-red|capture-green|work-ports-red|work-ports-green|pure-ports-characterization)\/[A-Za-z0-9_.-]+$/u)
  else assert.ok(supplements.includes(name))
}
assert.deepEqual(names.filter(name=>!name.startsWith('proof/')).sort(),supplements.slice().sort())
const byName=new Map()
for(const row of rows){const file=fs.read(row.name);assert.equal(file.bytes,row.bytes);assert.equal(file.sha256,row.sha256);byName.set(row.name,file)}
assert.deepEqual(fs.members(names.concat('evidence.json','SHA256SUMS')).sort(),names.concat('evidence.json','SHA256SUMS').sort())
assert.equal(fs.read('SHA256SUMS').content.toString('utf8'),[...rows,{name:'evidence.json',sha256:metadata.sha256}].map(row=>row.sha256+'  '+row.name).join('\n')+'\n')
const json=name=>{const file=byName.get(name);assert.ok(file);return JSON.parse(file.content)}
const historyFile=byName.get('pure-history.json');assert.equal(historyFile.bytes,31160);assert.equal(historyFile.sha256,'bc1d0b2e044ea893a878958114b956956df813887e2411967d19b944535f36b6')
const program=byName.get('joint-audit-program.txt');assert.equal(program.bytes,49924);assert.equal(program.sha256,'03eb2f753c96d976aea33c3f048c3d72541ba20986f256c5473d67841bfd8328')
const text=program.content.toString('utf8'),marker='\nconst config=',at=text.indexOf(marker);assert.ok(at>=0);assert.equal(text.indexOf(marker,at+marker.length),-1)
const begin=at+marker.length,end=text.indexOf('\n',begin);assert.ok(end>begin)
const recorded=JSON.parse(text.slice(begin,end))
const history=JSON.parse(historyFile.content),inventory=json('joint-inventory.json'),auditTool=json('joint-audit-return.json')
assert.equal(byName.get('joint-inventory.json').bytes,45708);assert.equal(byName.get('joint-inventory.json').sha256,'6fa077188a41cbb3fc5447825a6cdce4876c1e354c10aad8ef39d68d311f98e5')
const terminal=(value,exit=0)=>{assert.equal(value.exit_code,exit);assert.equal(Object.hasOwn(value,'session_id'),false)}
terminal(auditTool)
const audit=JSON.parse(auditTool.output)
const kinds=['constructor-red','constructor-green','constructor-boundaries','capture-red','capture-green','work-ports-red','work-ports-green','pure-ports-characterization']
const expectedLeaves=[6,6,7,6,16,16,16,20]
assert.deepEqual(history.runs.map(run=>run.kind),kinds);assert.deepEqual(recorded.runs.map(run=>run.kind),kinds)
assert.equal(inventory.roots.length,8);assert.equal(inventory.proofs.length,93);assert.equal(inventory.currentOriginals.length,24)
const originalMap=new Map(inventory.currentOriginals.map(row=>[row.path,row]));assert.equal(originalMap.size,24)
const rootMap=new Map(inventory.roots.map(row=>[row.kind,row]));assert.equal(rootMap.size,8)
const proofMap=new Map(inventory.proofs.map(row=>[row.kind+'|'+row.name,row]));assert.equal(proofMap.size,93)
const primaryHashes=new Map()
let leaves=0,joins=0,tests=0,pass=0,fail=0
for(let index=0;index<kinds.length;index++){
 const run=history.runs[index],input=recorded.runs[index],kind=kinds[index],prefix='proof/'+kind+'/'
 assert.deepEqual(run.expected,input.expected)
 for(const key of ['freeze','external','execution','postflight']){assert.ok(Buffer.from(JSON.stringify(run[key])).equals(Buffer.from(JSON.stringify(input[key]))));joins++;terminal(run[key],key==='execution'?run.expected.exit:0)}
 for(const[key,value]of Object.entries(run.expected))if(key!=='exit')assert.match(run.execution.output,new RegExp('^ℹ '+key+' '+value+'$','mu'))
 for(const key of ['cancelled','skipped','todo'])assert.match(run.execution.output,new RegExp('^ℹ '+key+' 0$','mu'))
 assert.equal(/Warning:|unhandledRejection|asynchronous activity/iu.test(run.execution.output),false)
 if(run.expected.exit===1){assert.match(run.execution.output,/AssertionError \[ERR_ASSERTION\]: Missing expected exception/u);assert.equal(run.expected.fail,1)}
 const receipt=JSON.parse(run.freeze.output),frozenFile=byName.get(prefix+'frozen.json');assert.ok(frozenFile)
 assert.equal(frozenFile.sha256,receipt.frozen.sha256);assert.equal(frozenFile.bytes,receipt.frozen.bytes)
 const frozen=JSON.parse(frozenFile.content),group=rows.filter(row=>row.name.startsWith(prefix))
 assert.equal(group.length,expectedLeaves[index]);assert.equal(receipt.leaves,expectedLeaves[index]);assert.equal(receipt.files,frozen.files.length)
 assert.equal(frozen.root,receipt.root);assert.equal(frozen.sourceHead,evidence.sourceHead);assert.equal(frozen.kind,kind);assert.deepEqual(frozen.expected,run.expected)
 const capturedRoot=rootMap.get(kind);assert.ok(capturedRoot);assert.equal(capturedRoot.path,receipt.root);assert.equal(capturedRoot.frozenSha256,frozenFile.sha256);assert.deepEqual(capturedRoot.identity,frozen.proofRoot)
 for(const key of ['fixtureCreated','fullBuilderImported','nativeAddonLoaded','hostResourcesRead','performanceMeasured','fullGoalComplete'])assert.equal(frozen[key],false)
 assert.equal(frozen.sourcePreparationOnly,true)
 assert.deepEqual(group.map(row=>row.name.slice(prefix.length)).sort(),frozen.files.map(row=>row.name).concat('frozen.json','SHA256SUMS','EXTERNAL-SHA256SUMS').sort())
 for(const row of group){const pin=proofMap.get(kind+'|'+row.name.slice(prefix.length));assert.ok(pin);assert.equal(row.bytes,pin.bytes);assert.equal(row.sha256,pin.sha256)}
 for(const row of frozen.files){
  const copy=byName.get(prefix+row.name),pin=proofMap.get(kind+'|'+row.name);assert.ok(copy&&pin);assert.equal(copy.bytes,row.bytes);assert.equal(copy.sha256,row.sha256);assert.deepEqual(pin.identity,row.copyIdentity)
  if(row.name==='saved-menu-comparison-full-harness.mjs'){
   assert.equal(copy.sha256,recorded.sourceByKind[kind]);assert.equal(row.originalPath,recorded.current.path)
   if(copy.sha256===recorded.current.sha256){assert.equal(copy.bytes,recorded.current.bytes);assert.deepEqual(row.originalIdentity,recorded.current.identity)}
  }else{const original=originalMap.get(row.originalPath);assert.ok(original);assert.equal(original.bytes,row.bytes);assert.equal(original.sha256,row.sha256);assert.deepEqual(original.identity,row.originalIdentity)}
  if(['saved-menu-comparison-full-constructor.test.mjs','saved-menu-comparison-full-capture.test.mjs','saved-menu-comparison-full-work-ports.test.mjs'].includes(row.name))primaryHashes.set(kind+'|'+row.name,copy.sha256)
 }
 const local=frozen.files.map(row=>({name:row.name,sha256:row.sha256})).concat({name:'frozen.json',sha256:frozenFile.sha256}).sort((a,b)=>a.name<b.name?-1:1)
 assert.equal(byName.get(prefix+'SHA256SUMS').content.toString('utf8'),local.map(row=>row.sha256+'  '+row.name).join('\n')+'\n')
 assert.deepEqual(frozen.runtime,recorded.runtime);assert.deepEqual(frozen.ledger,recorded.ledger)
 for(const row of frozen.externalInputs??[])assert.deepEqual(row,recorded.savedState)
 const external=[frozen.runtime,frozen.ledger,...(frozen.externalInputs??[])].sort((a,b)=>a.path<b.path?-1:1)
 assert.equal(receipt.localChecksumEntries,local.length);assert.equal(receipt.externalChecksumEntries,external.length)
 assert.equal(byName.get(prefix+'EXTERNAL-SHA256SUMS').content.toString('utf8'),external.map(row=>row.sha256+'  '+row.path).join('\n')+'\n')
 assert.equal(run.external.output,local.map(row=>row.name+': OK').concat(external.map(row=>row.path+': OK')).join('\n')+'\n')
 const command='/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 '+recorded.runtime.path+' --test --test-concurrency=4 '+recorded.testsByKind[kind].map(name=>receipt.root+'/'+name).join(' ')
 assert.equal(frozen.command,command)
 const post=JSON.parse(run.postflight.output),postCounts={'constructor-red':6,'constructor-green':12,'constructor-boundaries':19,'capture-red':6,'capture-green':22,'work-ports-red':16,'work-ports-green':32,'pure-ports-characterization':20}
 assert.equal(post.proofLeaves??post.verifiedProofLeaves,postCounts[kind]);assert.equal(post.fixtureCreated,false);assert.equal(post.fullBuilderImported,false);assert.equal(post.fullGoalComplete,false)
 leaves+=group.length;tests+=run.expected.tests;pass+=run.expected.pass;fail+=run.expected.fail
}
for(const[red,green,name]of [['constructor-red','constructor-green','saved-menu-comparison-full-constructor.test.mjs'],['capture-red','capture-green','saved-menu-comparison-full-capture.test.mjs'],['work-ports-red','work-ports-green','saved-menu-comparison-full-work-ports.test.mjs']])assert.equal(primaryHashes.get(red+'|'+name),primaryHashes.get(green+'|'+name))
assert.equal(leaves,93);assert.equal(joins,32);assert.equal(tests,32);assert.equal(pass,29);assert.equal(fail,3)
assert.equal(recorded.current.sha256,'6b1521b6dbb5e59bfb2d28157c667703d4c2be897f64c0132b18785259b87212');assert.equal(recorded.current.bytes,3435)
for(const[key,value]of Object.entries({proofRoots:8,proofLeaves:93,serializedOriginalApiReturns:32,tests:32,pass:29,controlledRed:3,finalTests:18,finalPass:18,currentOriginals:24,savedDataOnly:true,producerRerun:false,fullBuilderImported:false,fixtureCreated:false,setupImplemented:false,fullGoalComplete:false}))assert.equal(audit[key],value)
assert.equal(audit.inventory.sha256,byName.get('joint-inventory.json').sha256);assert.equal(audit.inventory.bytes,byName.get('joint-inventory.json').bytes)
for(const[key,value]of Object.entries({proofLeaves:93,serializedOriginalApiReturns:32,tests:32,pass:29,controlledRed:3,finalTests:18,finalPass:18,sourcePreparationOnly:true,setupImplemented:false,fixtureCreated:false,fullBuilderImported:false,nativeAddonLoaded:false,performanceMeasured:false,portableHashesConferOriginOrCleanupAuthority:false,fullGoalComplete:false}))assert.equal(inventory[key],value)
const review=json('source-review.json');assert.equal(byName.get('source-review.json').bytes,8763);assert.equal(byName.get('source-review.json').sha256,'0005062339cd075c0174015788f155f6adceed2fbe8532c018eb1d3689cbeb1b');assert.equal(review.reviewedSource.sha256,recorded.current.sha256);assert.equal(review.reviewReferencesApplied.length,3);assert.deepEqual(review.findings.currentHelperFindings,[]);assert.deepEqual(review.findings.currentProductFindings,[])
assert.equal(review.aggregateProof.actualRun.chunkId,history.runs.at(-1).execution.chunk_id);assert.equal(review.aggregateProof.actualRun.passed,18)
const draft=byName.get('unexecuted/work-ports-boundaries-draft-01.txt');assert.equal(draft.bytes,11269);assert.equal(draft.sha256,'b71159c83af656bf1cf61488d9b4317e6bd4ac9045eba95ced2577babcafacd7')
const builder=byName.get('reference/full-fixture.mjs'),variantFile=byName.get('reference/full-fixture-variant.json'),variant=JSON.parse(variantFile.content)
assert.equal(builder.bytes,14453);assert.equal(builder.sha256,'2c24d79d83f3e9254fe2f7825da93dea67450138098c0f9e73af2a964745dfde');assert.equal(variantFile.bytes,10870);assert.equal(variantFile.sha256,'59ffd03a4feb5e8c5d2e47c65f143fb2d298dcad03281555c468ca3403b4ddac')
assert.equal(variant.builderInvoked,false);assert.equal(variant.fullFixtureCreated,false);assert.equal(variant.variant.modulePin.sha256,builder.sha256)
for(const block of Object.values(variant.variant.blocks))assert.ok(builder.content.toString('utf8').includes(block))
for(const[key,value]of Object.entries({partialCheckpoint:true,proofLeaves:93,serializedOriginalApiReturns:32,tests:32,pass:29,controlledRed:3,finalTests:18,finalPass:18,sourcePreparationOnly:true,setupImplemented:false,finiteTaskAcceptanceMet:false,fixtureCreated:false,fullBuilderImported:false,nativeAddonLoaded:false,hostResourcesRead:false,performanceMeasured:false,portableHashesConferOriginOrCleanupAuthority:false,fullGoalComplete:false}))assert.equal(evidence[key],value)
fs.guard()
console.log(JSON.stringify({files:105,artifacts:103,proofRoots:8,proofLeaves:93,serializedOriginalApiReturns:32,tests:32,pass:29,controlledRed:3,finalTests:18,finalPass:18,savedDataOnly:true,producerRerun:false,sourceModulesEvaluated:false,setupImplemented:false,originOrCleanupAuthorityEstablished:false,finiteTaskAcceptanceMet:false,fullGoalComplete:false}))
