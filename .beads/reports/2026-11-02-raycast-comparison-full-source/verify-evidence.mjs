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

function verifyPrior(root){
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
return { result: {files:105,artifacts:103,proofRoots:8,proofLeaves:93,serializedOriginalApiReturns:32,tests:32,pass:29,controlledRed:3,finalTests:18,finalPass:18,savedDataOnly:true,producerRerun:false,sourceModulesEvaluated:false,setupImplemented:false,originOrCleanupAuthorityEstablished:false,finiteTaskAcceptanceMet:false,fullGoalComplete:false}, history, recorded }

}

assert.equal(process.argv.length,4)
const prior=verifyPrior(process.argv[3]), fs=context(process.argv[2],209,14)
const metadata=fs.read('evidence.json'), evidence=JSON.parse(metadata.content)
assert.equal(evidence.schemaVersion,1);assert.equal(evidence.purpose,'full-comparison-guarded-source-preparation')
assert.equal(evidence.sourceHead,'4985abff687bc2fd2bd8a8c0ec9fc9b854d9e50c')
const supplements=[{"name":"new-history.json","bytes":46556,"sha256":"f8b3081d09001aadf39b5fed59fb0fb0d5b144bbce0c5c57e7272505645f680d"},{"name":"joint-audit-program.txt","bytes":33510,"sha256":"32953dc3ac4913dffe9936db09dff411640e3d9b91ea73eb7ef37cdd13310e00"},{"name":"joint-audit-return.json","bytes":1239,"sha256":"cc3744837bcd4426a944832a2904a19bd99f082536dbe5c41527cff102285a75"},{"name":"joint-summary.json","bytes":34978,"sha256":"90c7491f04a110d319da43ebe310ecc59f562851e2c5bf927db4760b2697fa98"},{"name":"review/fresh-disposal.json","bytes":4963,"sha256":"8e410a12057ac32b2200d221388104ce219743dcb8308b9f8651baa03a1ff676"},{"name":"review/pure-lifetime.json","bytes":6413,"sha256":"500c00eb130e983e8868e35d52b7ec996de03f246c0531270d4db86f9373d902"},{"name":"review/owner.json","bytes":7216,"sha256":"98b8a1a1d5f4a464e539c766d738b9f4de4ccbc3d15124c391c3e00e4757c111"},{"name":"review/composition.json","bytes":8221,"sha256":"468ab32a73df7a9395ef9eb9af2fe568cf50a98b03876767d8ce41e00fb42f3a"},{"name":"known-dependencies.json","bytes":4123,"sha256":"b10d727ebc409d8cee0f57a2d9b611c7df25ee711d3a198c243767b188deb3e0"},{"name":"public-source-audit.json","bytes":50616,"sha256":"27eb4486968464b3104bda866944d66aa7dbcea7c021993ea6f67009d41a61ea"},{"name":"package-source-audit.json","bytes":49748,"sha256":"f07c312ff29eaba619f329cbfb0b5a6bec830e2a517336be936c91f9697caf3a"},{"name":"evidence-notes.json","bytes":14531,"sha256":"66b09c446fda5fe7b3cf51e82e089c090e698c53f53574b6a0baec2ed3493a72"},{"name":"source-status-annotation.json","bytes":4318,"sha256":"7ba8d9c32f718cb7a75db74ae33a94708e2c4bccaf443b7c3b66cc81337f36f5"},{"name":"unexecuted/lifetime-boundaries-draft-01.txt","bytes":9038,"sha256":"eca7175ae16051c0cdce672d8951ae5162ce8344bde7468e318ffd6dd9a0bed3"},{"name":"unexecuted/owner-draft-01.txt","bytes":15615,"sha256":"6abb9a524f120e8875f9fc9de1ab41a8be3de6fb8281bf559fd1c043cb545668"},{"name":"unexecuted/owner-draft-02.txt","bytes":15504,"sha256":"2c6dda2a9b70e2f5f3914c4a80c841097a40ff185755a5cafb2ad7ac95063f9e"},{"name":"dependency-audit-return.json","bytes":859,"sha256":"c4582f527cae80b6648d1a91a9e11b8db2aac8b08984448b2762101f47fd9de2"},{"name":"dependency-audit-program.txt","bytes":10385,"sha256":"cfee5ab14560a390b180b4f26fdcbd2d74ecd399f29169e089e80d272c3107f2"},{"name":"post/lifecycle-red-inventory.json","bytes":10643,"sha256":"50700edfb1aa9620ad2741f02fa00ecc7b88a03e147aeb34a65cb155be5be988"},{"name":"post/lifecycle-cycle-inventory.json","bytes":16236,"sha256":"2b39384a9eaad3e71f32c371f66b059a00b4f8664ec32baae04d25a66f9ced25"},{"name":"post/fresh-disposal-inventory.json","bytes":13963,"sha256":"6db86864c3327c42ef3b82798873f4cfc4dee5408996524a474e4a4856281a3d"},{"name":"post/work-lifetime-red-inventory.json","bytes":10667,"sha256":"b50330fb40f77eb3cb93651bf0e397885bda838d9e620acd34b4ab415e5e1081"},{"name":"post/work-lifetime-cycle-inventory.json","bytes":16435,"sha256":"b2a8f6ef0cc3a8277c93be9d24d0e1a04767d77622496d0bf0c25e35d84a2106"},{"name":"post/work-lifetime-inventory.json","bytes":15369,"sha256":"db97d0f2aa9d6fd69a9902aedcd36230485e62702b8183a0dec20a4e887205b7"},{"name":"post/composition-red-inventory.json","bytes":10655,"sha256":"c030ee47004ac96a1e3207188ca7c935bc9d1101a09166c30cd8ed1c609ad9ad"},{"name":"post/composition-cycle-inventory.json","bytes":21321,"sha256":"85af2e9384bb113b68f52a08cec56b14e2d8685c4651b858a91e5b438c874eef"},{"name":"post/composition-inventory.json","bytes":20386,"sha256":"265f40ad7a936d660f12c2ef390759434c19813f84670842c1864f7a7270281f"},{"name":"report.md","bytes":6181,"sha256":"d417a2a8d5234f22ffd977ff1e598c5a51516bb6148d0da628803881251a3367"}]
const rows=evidence.artifacts;assert.ok(Array.isArray(rows));assert.equal(rows.length,207)
const names=rows.map(row=>row.name);assert.equal(new Set(names).size,207)
assert.deepEqual(names.filter(name=>!name.startsWith('proof/')).sort(),supplements.map(row=>row.name).concat('verify-evidence.mjs').sort())
const kinds=['lifecycle-red','lifecycle-green','fresh-disposal-characterization','work-lifetime-red','work-lifetime-green','work-lifetime-characterization','composition-interface-red','composition-interface-green','composition-characterization']
for(const name of names)if(name.startsWith('proof/')){const parts=name.split('/');assert.equal(parts.length,3);assert.ok(kinds.includes(parts[1]));assert.match(parts[2],/^[A-Za-z0-9_.-]+$/u)}
const byName=new Map()
for(const row of rows){const f=fs.read(row.name);assert.equal(f.bytes,row.bytes);assert.equal(f.sha256,row.sha256);byName.set(row.name,f)}
fs.members(names.concat('evidence.json','SHA256SUMS'))
assert.equal(fs.read('SHA256SUMS').content.toString(),[...rows,{name:'evidence.json',sha256:metadata.sha256}].map(row=>row.sha256+'  '+row.name).join('\n')+'\n')
for(const pin of supplements){const f=byName.get(pin.name);assert.ok(f);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256)}
const json=name=>JSON.parse(byName.get(name).content)
const terminal=(v,exit=0)=>{assert.equal(v.exit_code,exit);assert.equal(Object.hasOwn(v,'session_id'),false)}
const text=byName.get('joint-audit-program.txt').content.toString(),marker='\nconst config=',at=text.indexOf(marker)
assert.ok(at>=0);assert.equal(text.indexOf(marker,at+marker.length),-1)
const begin=at+marker.length,end=text.indexOf('\n',begin);assert.ok(end>begin)
const config=JSON.parse(text.slice(begin,end))
const history=json('new-history.json'),summary=json('joint-summary.json'),jointTool=json('joint-audit-return.json')
terminal(jointTool)
const joint=JSON.parse(jointTool.output);assert.equal(joint.summary.sha256,byName.get('joint-summary.json').sha256);assert.equal(joint.summary.bytes,byName.get('joint-summary.json').bytes)
assert.equal(summary.sourceHead,evidence.sourceHead);assert.equal(history.sourceHead,evidence.sourceHead)
assert.deepEqual(history.priorCheckpoint.history,{name:'pure-history.json',bytes:31160,sha256:'bc1d0b2e044ea893a878958114b956956df813887e2411967d19b944535f36b6'})
assert.equal(history.priorCheckpoint.commit,evidence.sourceHead)
assert.equal(history.priorCheckpoint.relativeRoot,config.priorRelativeRoot)
assert.equal(prior.history.runs.length,8);assert.equal(config.priorOriginalObjectHashes.length,8)
for(let i=0;i<8;i++)assert.equal(hash(JSON.stringify(prior.history.runs[i])),config.priorOriginalObjectHashes[i])
assert.deepEqual(history.runs.map(r=>r.kind),kinds);assert.deepEqual(config.runs.map(r=>r.kind),kinds)
assert.deepEqual(summary.profiles.map(r=>r.kind),kinds)
assert.equal(summary.currentOriginals.length,36)
const originals=new Map(summary.currentOriginals.map(p=>[p.path,p]));assert.equal(originals.size,36)
const postNames=['lifecycle-red','lifecycle-cycle','fresh-disposal','work-lifetime-red','work-lifetime-cycle','work-lifetime','composition-red','composition-cycle','composition']
let leaves=0,joins=0,tests=0,pass=0,fail=0
const primary=new Map()
for(let i=0;i<9;i++){
 const run=history.runs[i],expected=config.runs[i],profile=summary.profiles[i],prefix='proof/'+run.kind+'/'
 assert.equal(hash(JSON.stringify(run)),expected.originalObjectSha256);assert.equal(profile.originalObjectSha256,expected.originalObjectSha256)
 assert.deepEqual(run.expected,expected.expected);assert.deepEqual(profile.expected,run.expected)
 for(const key of ['freeze','external','execution','postflight']){terminal(run[key],key==='execution'?run.expected.exit:0);joins++}
 const receipt=JSON.parse(run.freeze.output),frozenFile=byName.get(prefix+'frozen.json'),frozen=JSON.parse(frozenFile.content)
 const post=JSON.parse(run.postflight.output),invFile=byName.get('post/'+postNames[i]+'-inventory.json'),inventory=JSON.parse(invFile.content)
 assert.equal(invFile.bytes,post.inventory.bytes);assert.equal(invFile.sha256,post.inventory.sha256);assert.deepEqual(profile.postInventory,post.inventory)
 assert.equal(frozenFile.sha256,receipt.frozen.sha256);assert.equal(frozenFile.bytes,receipt.frozen.bytes)
 assert.equal(profile.frozen.sha256,frozenFile.sha256);assert.equal(profile.frozen.bytes,frozenFile.bytes)
 assert.equal(frozen.kind,run.kind);assert.equal(frozen.sourceHead,evidence.sourceHead);assert.equal(frozen.root,receipt.root);assert.equal(profile.path,receipt.root)
 assert.deepEqual(profile.identity,frozen.proofRoot);assert.deepEqual(frozen.expected,run.expected);assert.equal(frozen.files.length,expected.files)
 const group=rows.filter(row=>row.name.startsWith(prefix)),leafNames=frozen.files.map(row=>row.name).concat('frozen.json','SHA256SUMS','EXTERNAL-SHA256SUMS').sort()
 assert.equal(group.length,expected.leaves);assert.equal(receipt.leaves,expected.leaves);assert.equal(receipt.files,expected.files)
 assert.deepEqual(group.map(r=>r.name.slice(prefix.length)).sort(),leafNames);assert.deepEqual(profile.names,leafNames)
 const detailed=inventory.proofs.filter(row=>!row.kind||row.kind===run.kind),pins=new Map(detailed.map(row=>[row.name,row]));assert.equal(pins.size,expected.leaves)
 for(const row of group){const p=pins.get(row.name.slice(prefix.length));assert.ok(p);assert.equal(row.bytes,p.bytes);assert.equal(row.sha256,p.sha256)}
 for(const row of frozen.files){
  const f=byName.get(prefix+row.name),p=pins.get(row.name);assert.equal(f.bytes,row.bytes);assert.equal(f.sha256,row.sha256);assert.deepEqual(p.identity,row.copyIdentity)
  if(row.name==='saved-menu-comparison-full-harness.mjs'){
   const h=config.mainVersions.find(p=>p.sha256===row.sha256);assert.ok(h);assert.equal(row.sha256,expected.mainSha256);assert.equal(row.bytes,h.bytes);assert.deepEqual(row.originalIdentity,h.identity);assert.equal(row.originalPath,config.main.path)
  }else{
   const original=originals.get(row.originalPath);assert.ok(original);assert.equal(original.bytes,row.bytes);assert.equal(original.sha256,row.sha256);assert.deepEqual(original.identity,row.originalIdentity)
  }
  if(['saved-menu-comparison-full-lifecycle.test.mjs','saved-menu-comparison-full-work-lifetime.test.mjs','saved-menu-comparison-full-composition.test.mjs'].includes(row.name))primary.set(run.kind+'|'+row.name,row.sha256)
 }
 const local=frozen.files.map(r=>({name:r.name,sha256:r.sha256})).concat({name:'frozen.json',sha256:frozenFile.sha256}).sort((a,b)=>a.name<b.name?-1:1)
 const external=[frozen.runtime,frozen.ledger,...frozen.externalInputs].sort((a,b)=>a.path<b.path?-1:1)
 assert.equal(byName.get(prefix+'SHA256SUMS').content.toString(),local.map(r=>r.sha256+'  '+r.name).join('\n')+'\n')
 assert.equal(byName.get(prefix+'EXTERNAL-SHA256SUMS').content.toString(),external.map(r=>r.sha256+'  '+r.path).join('\n')+'\n')
 assert.equal(run.external.output,local.map(r=>r.name+': OK').concat(external.map(r=>r.path+': OK')).join('\n')+'\n')
 assert.equal(receipt.localChecksumEntries,local.length);assert.equal(receipt.externalChecksumEntries,external.length)
 assert.deepEqual(frozen.runtime,config.runtime);assert.deepEqual(frozen.ledger,config.ledger);assert.deepEqual(frozen.externalInputs,[config.savedState])
 for(const key of ['fixtureCreated','fullBuilderImported','nativeAddonLoaded','hostResourcesRead','performanceMeasured','fullGoalComplete'])assert.equal(frozen[key],false)
 assert.equal(frozen.sourcePreparationOnly,true)
 for(const [key,value]of Object.entries(run.expected))if(key!=='exit')assert.match(run.execution.output,new RegExp('^ℹ '+key+' '+value+'$','mu'))
 for(const key of ['cancelled','skipped','todo'])assert.match(run.execution.output,new RegExp('^ℹ '+key+' 0$','mu'))
 assert.equal(/Warning:|unhandledRejection|asynchronous activity/iu.test(run.execution.output),false)
 if(run.expected.exit===1){assert.equal(run.expected.fail,1);if(i===0)assert.ok(run.execution.output.includes("undefined !== 'new'"));else{assert.match(run.execution.output,/actual: 'undefined'/u);assert.match(run.execution.output,/expected: 'function'/u)}}
 assert.equal(frozen.command,'/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 '+config.runtime.path+' --test --test-concurrency=4 '+expected.tests.map(name=>receipt.root+'/'+name).join(' '))
 if(i===7)assert.equal(post.setupImplemented,false)
 if(i===8){assert.equal(post.setupSourceImplemented,true);assert.equal(post.setupInvoked,false);assert.equal(post.tests,26);assert.equal(post.pass,26);assert.equal(post.noAsyncWarnings,true)}
 leaves+=group.length;tests+=run.expected.tests;pass+=run.expected.pass;fail+=run.expected.fail
}
for(const [red,green,name]of [['lifecycle-red','lifecycle-green','saved-menu-comparison-full-lifecycle.test.mjs'],['work-lifetime-red','work-lifetime-green','saved-menu-comparison-full-work-lifetime.test.mjs'],['composition-interface-red','composition-interface-green','saved-menu-comparison-full-composition.test.mjs']])assert.equal(primary.get(red+'|'+name),primary.get(green+'|'+name))
assert.equal(leaves,178);assert.equal(joins,36);assert.equal(tests,76);assert.equal(pass,73);assert.equal(fail,3)
for(const [key,value]of Object.entries({newProfiles:9,newProofLeaves:178,newOriginalApiReturns:36,newTests:76,newPass:73,newControlledRed:3,combinedProfiles:17,combinedProofLeaves:271,combinedOriginalApiReturns:68,combinedTests:108,combinedPass:102,combinedControlledRed:6,finalTests:26,finalPass:26,setupSourceImplemented:true,setupInvoked:false,fixtureCreated:false,fullBuilderImported:false,nativeAddonLoaded:false,hostResourcesRead:false,performanceMeasured:false,completeRuntimeClosureClaimed:false,portableHashesConferOriginOrCleanupAuthority:false,fullGoalComplete:false}))assert.equal(summary[key],value)
for(const [key,value]of Object.entries({newProfiles:9,newProofLeaves:178,newSerializedOriginalApiReturns:36,priorCommittedFiles:107,priorProofLeaves:93,combinedProofLeaves:271,combinedSerializedOriginalApiReturns:68,combinedTests:108,combinedPass:102,combinedControlledRed:6,finalTests:26,finalPass:26,currentOriginals:36,setupSourceImplemented:true,setupInvoked:false,fixtureCreated:false,fullBuilderImported:false,producerRerun:false,workloadModulesImported:false,fullFixtureLaunchApproved:false,fullGoalComplete:false}))assert.equal(joint[key],value)
const dep=json('known-dependencies.json'),pub=json('public-source-audit.json'),pkg=json('package-source-audit.json')
assert.equal(pub.files.length,131);assert.equal(pkg.files.length,46);assert.equal(pkg.aliases.length,14);assert.equal(pkg.packageRoots.length,12)
for(const [name,p]of [['public-source-audit.json',dep.priorPublicAudit],['package-source-audit.json',dep.priorPackageAudit]]){assert.equal(byName.get(name).bytes,p.bytes);assert.equal(byName.get(name).sha256,p.sha256)}
assert.equal(dep.completeRuntimeClosureClaimed,false);assert.equal(dep.packageOriginAuthenticationEstablished,false);assert.equal(dep.fullFixtureLaunchApproved,false)
const depTool=json('dependency-audit-return.json');terminal(depTool);assert.deepEqual(depTool,history.supportingOriginalApiReturns.knownDependencyRevalidation);assert.equal(hash(JSON.stringify(depTool)),config.dependencyReturnSha256)
const depResult=JSON.parse(depTool.output);assert.equal(depResult.pin.sha256,byName.get('known-dependencies.json').sha256)
for(const [name,refKey]of [['review/fresh-disposal.json','reviewReferencesApplied'],['review/pure-lifetime.json','reviewReferencesApplied'],['review/owner.json','references_applied'],['review/composition.json','review_references_applied']]){
 const review=json(name);assert.equal(review[refKey].length,3);assert.deepEqual(Array.isArray(review.findings)?review.findings:review.findings.currentFindings,[])
}
const annotation=json('source-status-annotation.json');assert.equal(annotation.priorPostflightReturn.chunk_id,'0f959d');assert.equal(annotation.correction.proofOutcomeChanged,false);assert.equal(annotation.correction.deferredSetupSourceImplemented,true);assert.equal(annotation.correction.setupInvoked,false)
for(const [key,value]of Object.entries({sourcePreparationOnly:true,setupSourceImplemented:true,setupInvoked:false,finiteSourcePreparationAcceptanceMet:true,fixtureCreated:false,fullBuilderImported:false,nativeAddonLoaded:false,hostResourcesRead:false,performanceMeasured:false,completeRuntimeClosureClaimed:false,portableHashesConferOriginOrCleanupAuthority:false,fullGoalComplete:false}))assert.equal(evidence[key],value)
fs.guard()
console.log(JSON.stringify({files:209,artifacts:207,newProofRoots:9,newProofLeaves:178,newSerializedOriginalApiReturns:36,priorFiles:105,combinedProofRoots:17,combinedProofLeaves:271,combinedSerializedOriginalApiReturns:68,combinedTests:108,combinedPass:102,combinedControlledRed:6,finalTests:26,finalPass:26,savedDataOnly:true,producerRerun:false,sourceModulesEvaluated:false,setupSourceImplemented:true,setupInvoked:false,originOrCleanupAuthorityEstablished:false,finiteSourcePreparationAcceptanceMet:true,fullGoalComplete:false}))
