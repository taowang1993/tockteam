import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'
const fields=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const maxFileBytes=5*1024**2,maxTotalBytes=32*1024**2,maxRawBytes=64*1024**2,maxFiles=256
const json=(bytes,label)=>{try{return JSON.parse(bytes)}catch(error){throw new Error('Invalid JSON: '+label,{cause:error})}}
const exact=(value,keys)=>{assert.ok(value&&typeof value==='object'&&!Array.isArray(value));assert.deepEqual(Object.keys(value).sort(),[...keys].sort())}
const nameOf=name=>{assert.equal(typeof name,'string');assert.ok(name.length>0&&name.length<=4096&&!name.includes('\\')&&!name.includes('\0')&&!name.startsWith('/'));assert.ok(name.split('/').every(part=>part&&part!=='.'&&part!=='..'));return name}
const integer=(value,cap)=>{assert.ok(Number.isSafeInteger(value)&&value>=0&&value<=cap);return value}
const digest=value=>{assert.equal(typeof value,'string');assert.match(value,/^[a-f0-9]{64}$/u)}
function directoryPin(path) {
  assert.equal(resolve(path), path, 'Report folder must be normalized')
  assert.equal(requireRealpath(path), path, 'Report folder must be canonical')
  const stat = lstatSync(path, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, BigInt(process.getuid()))
  assert.equal(stat.mode & 0o022n, 0n)
  return { dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}

function requireRealpath(path) {
  return realpathSync(path)
}

function assertDirectoryPin(path, expected) {
  assert.deepEqual(directoryPin(path), expected, 'Report folder creator identity changed during read')
}

function identity(stat) {
  return Object.fromEntries(fields.map(key => [key, stat[key]]))
}

function readRegular(path, maximum) {
  const before = lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink(), 'Report entry must be an ordinary file')
  assert.equal(before.uid, BigInt(process.getuid()))
  assert.equal(before.mode & 0o022n, 0n)
  assert.equal(requireRealpath(path), path, 'Report entry must be canonical')
  assert.ok(before.size >= 0n && before.size <= BigInt(maximum), 'Report entry exceeds its read bound')
  const pin = identity(before), limit = Math.min(Number(before.size), maximum) + 1
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const parts = []
  let total = 0, primary, primaryFailed = false
  try {
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), pin, 'Report entry changed while opening')
    const buffer = Buffer.alloc(Math.min(65536, limit))
    while (total < limit) {
      const count = readSync(fd, buffer, 0, Math.min(buffer.length, limit - total), null)
      if (count === 0) break
      total += count
      assert.ok(total <= Number(before.size) && total <= maximum, 'Report entry grew beyond its pinned size')
      parts.push(Buffer.from(buffer.subarray(0, count)))
    }
    assert.equal(total, Number(before.size), 'Report entry byte count changed')
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), pin, 'Report entry changed while reading')
    assert.deepEqual(identity(lstatSync(path, { bigint: true })), pin, 'Report entry changed after reading')
    assert.equal(requireRealpath(path), path)
  } catch (error) { primaryFailed = true; primary = error }
  try { closeSync(fd) } catch (error) {
    if (primaryFailed) throw new AggregateError([primary, error], 'Report read and close failed', { cause: primary })
    throw error
  }
  if (primaryFailed) throw primary
  return { bytes: Buffer.concat(parts, total), identity: pin }
}

function readSibling(folder, pin, name, maximum) {
  let result, primary, primaryFailed = false
  try {
    assertDirectoryPin(folder, pin)
    result = readRegular(join(folder, name), maximum)
  } catch (error) { primaryFailed = true; primary = error }
  try { assertDirectoryPin(folder, pin) } catch (error) {
    if (primaryFailed) throw new AggregateError([primary, error], 'Report read and folder verification failed', { cause: primary })
    throw error
  }
  if (primaryFailed) throw primary
  return result
}

const rawNames=['freeze-exec-result.json','external-preflight-exec-result.json','exec-result.json']
const identityKeys=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const sameSet=(a,b)=>assert.deepEqual([...a].sort(),[...b].sort())
const terminal=value=>{
 assert.ok(value&&typeof value==='object'&&!Array.isArray(value))
 assert.equal(Object.hasOwn(value,'session_id'),false)
 assert.ok(Number.isSafeInteger(value.exit_code));assert.equal(typeof value.chunk_id,'string')
 assert.equal(typeof value.output,'string');assert.ok(Buffer.byteLength(value.output)<=65536)
}
const summaryOf=output=>Object.fromEntries(['tests','pass','fail','cancelled','skipped','todo'].map(key=>{
 const match=new RegExp('^ℹ '+key+' (\\d+)$','mu').exec(output);assert.ok(match);return[key,Number(match[1])]
}))
const pinFrom=row=>({path:row.absolutePath??row.path,dev:Number(row.dev),ino:Number(row.ino),uid:Number(row.uid),mode:Number(row.mode)})
const finalPins={
 'saved-menu-worker-progress.mjs':'0fcfe9e4254b71ae6924cf5921f48dbac286ff4e97696dd4bf1aaeaab3e28fd5',
 'saved-menu-worker-progress-parent-port.mjs':'3785b076596f4b1f7de495ed745eac6ffc5c8ac3ae4357cecb50897ad895fc74',
 'saved-menu-worker-progress-parent-port.test.mjs':'3ff3fdde93bebd595d15ab505a77bd298465ad63aeb4d5448718acb7b519e9c6',
 'saved-menu-worker-progress-ipc-child.mjs':'b8a5f1782bb11be44f6f4186edbf2d3557a15888743ee2c1ff1b1c44c67efa53',
 'saved-menu-worker-progress-ipc.test.mjs':'65cf820c6ee0888a8e2f5dc74633a24f616ef24fc71ed088e149af96ac1beccb',
 'saved-menu-worker-progress-ipc-fixture.mjs':'80d4b97284a45e1924ef0c4cd39c1e2eb70b16cf98a9a65e99f5172df3145223',
 'freeze-saved-menu-worker-progress-ipc-stop-proof.mjs':'4801a20c55a2cb940e885f997c8aab73fe281cb653e867225f263cf84ae5c19d',
 'saved-menu-worker-progress.test.mjs':'18da6e4e2a31ff1bbf859e0d9d0305d0566d580bbb000fee6310ce9159aef4a6',
 'saved-menu-worker-progress-client.test.mjs':'d0abd78e80606011de535c229a181b643643de553b7db81afc091d37a9a36d71',
 'saved-menu-worker-progress-writer.test.mjs':'8c830818373e2daebd2390a399e8a40ba04097c411a3cbf63e54d5e134a4fff0',
}
function validLeaf(root,path){
 assert.equal(dirname(path),root)
 assert.match(basename(path),/^(?:tockteam-user-raycast-roster|progress-ipc-tmp)-[a-f0-9-]+\.noindex$/u)
 return path
}
export function assessSavedParentProgress(spec,files,origins){
 const totals={tests:0,pass:0,fail:0,cancelled:0,skipped:0,todo:0}
 let joins=0,closedActors=0,unconfirmedActors=0,cleanupBytes=0,diagnosticReproduced=false
 const absent=[],preserved=[],rootResults=[]
 const get=(name)=>{const file=files.get(name);assert.ok(file,'Missing '+name);return file}
 const object=name=>JSON.parse(get(name).content)
 for(const definition of spec.roots){
  const prefix='artifacts/'+definition.name+'/',frozenFile=get(prefix+'frozen.json'),frozen=JSON.parse(frozenFile.content)
  assert.equal(frozenFile.sha256,definition.frozenSha256)
  assert.equal(frozen.sourceHead,spec.sourceHead);assert.equal(frozen.fullGoalComplete,false)
  assert.equal(frozen.executionStateAtFreeze,'Not yet invoked');assert.equal(frozen.sources.length,definition.sourceCount)
  assert.equal(frozen.runtime.sha256,spec.runtimeSha256)
  if(frozen.ledger)assert.equal(frozen.ledger.sha256,spec.ledgerSha256)
  if(definition.family.startsWith('ipc')||definition.family==='all'){
   assert.equal(frozen.externalInputs.length,1)
   const external=frozen.externalInputs[0];assert.equal(external.sha256,spec.externalHelperSha256)
   assert.equal(get(prefix+'EXTERNAL-SHA256SUMS').content.toString('utf8'),external.sha256+'  '+external.path+'\n')
  }
  const expectedRaw=rawNames.concat(definition.family==='parent'?[]:['source-postflight-exec-result.json'])
  const expectedLeaves=frozen.sources.map(row=>row.name).concat('frozen.json','SHA256SUMS',...(definition.family.startsWith('ipc')||definition.family==='all'?['EXTERNAL-SHA256SUMS']:[]),expectedRaw)
  assert.equal(expectedLeaves.length,definition.leafCount);sameSet(new Set(expectedLeaves),expectedLeaves)
  sameSet([...files.keys()].filter(name=>name.startsWith(prefix)).map(name=>name.slice(prefix.length)),expectedLeaves)
  for(const row of frozen.sources){
   const copy=get(prefix+row.name)
   assert.equal(copy.bytes,row.bytes);assert.equal(copy.sha256,row.sha256);assert.deepEqual(copy.identity,row.copyIdentity)
  }
  const sums=get(prefix+'SHA256SUMS').content.toString('utf8').trimEnd().split('\n')
  const expectedSums=frozen.sources.map(row=>row.sha256+'  '+row.name).concat(frozenFile.sha256+'  frozen.json')
  sameSet(sums,expectedSums)
  const origin=origins.get(definition.name);assert.ok(origin);assert.equal(origin.rootName,definition.name)
  sameSet(origin.records.map(row=>row[0]),expectedRaw)
  const returns=new Map()
  for(const [name,value] of origin.records){
   terminal(value);const raw=get(prefix+name)
   assert.ok(raw.content.equals(Buffer.from(JSON.stringify(value,null,2)+'\n')))
   assert.deepEqual(JSON.parse(raw.content),value);returns.set(name,value);joins++
  }
  assert.equal(returns.get('freeze-exec-result.json').exit_code,0)
  assert.equal(returns.get('external-preflight-exec-result.json').exit_code,0)
  const freeze=JSON.parse(returns.get('freeze-exec-result.json').output)
  assert.equal(freeze.frozenSha256,frozenFile.sha256);assert.equal(freeze.root,frozen.proofRoot.path)
  const execution=returns.get('exec-result.json')
  assert.equal(execution.chunk_id,definition.executionChunkId);assert.equal(execution.exit_code,definition.expectedExitCode)
  assert.equal(/unhandledRejection|asynchronous activity|Warning: truncated output/iu.test(execution.output),false)
  if(definition.family==='diagnostic'){
   const result=JSON.parse(execution.output)
   for(const key of ['exited','stdoutClosed','stderrClosed','disconnected','lifecycleClockRead'])assert.equal(result[key],true)
   for(const key of ['closeObserved','timedOut','actorCloseClaim','benchmarkMeasured','filesystemFixtureCreated','fullGoalComplete'])assert.equal(result[key],false)
   assert.equal(result.code,0);assert.equal(result.signal,null);assert.equal(result.closesGot,3);assert.equal(result.closesNeeded,4)
   assert.equal(returns.get('source-postflight-exec-result.json').exit_code,0);diagnosticReproduced=true
  }else{
   const selected=summaryOf(execution.output);assert.deepEqual(selected,definition.summary)
   for(const key of Object.keys(totals))totals[key]+=selected[key]
   if(definition.family!=='parent'){
    const events=execution.output.split('\n').filter(line=>line.startsWith('ℹ {')).map(line=>JSON.parse(line.slice(2)))
    const actors=events.filter(row=>row.event==='progress-ipc-actor-cleanup')
    assert.equal(actors.length,2);sameSet(actors.map(row=>row.mode),['saved','owner-changed'])
    for(const actor of actors){
     assert.equal(actor.forcedStop,false);assert.equal(actor.fullGoalComplete,false)
     if(definition.family==='ipc-failed'&&actor.mode==='owner-changed'){
      assert.equal(actor.closed,false);assert.equal(actor.terminal,null);assert.equal(actor.listenersRemoved,false);unconfirmedActors++
      assert.equal(actor.temporaryRemoved,false);assert.equal(actor.releaseCallbackRetired,true)
      assert.equal(actor.acknowledgementSends,0);assert.equal(actor.acknowledgementCallbacks,0);assert.equal(actor.parentDrainStatus,'rejected')
      const keptTemporary=definition.preservedDirectories.filter(row=>row.name.startsWith('progress-ipc-tmp-'))
      assert.equal(keptTemporary.length,1);assert.equal(actor.temporary,join(frozen.proofRoot.path,keptTemporary[0].name))
     }else{
      assert.equal(actor.closed,true);assert.equal(actor.terminal.signal,null)
      assert.equal(actor.terminal.code,definition.expectedExitCode===0&&actor.mode==='owner-changed'?7:0)
      for(const key of ['releaseCallbackRetired','listenersRemoved','temporaryRemoved'])assert.equal(actor[key],true)
      const acks=(definition.expectedExitCode===0||definition.family==='ipc-failed')&&actor.mode==='saved'?2:0
      assert.equal(actor.acknowledgementSends,acks);assert.equal(actor.acknowledgementCallbacks,acks)
      if(definition.name.includes('ipc-02-green')||definition.family==='all'){
       assert.equal(actor.stopControlSent,actor.mode==='owner-changed');assert.equal(actor.stopCallbackRetired,true)
      }
      validLeaf(frozen.proofRoot.path,actor.temporary);absent.push(actor.temporary);closedActors++
     }
    }
    for(const row of events.filter(row=>/^progress-(?:ipc|parent)-fixture-cleanup$/u.test(row.event))){
     assert.equal(row.removed,true);validLeaf(frozen.proofRoot.path,row.root);absent.push(row.root);cleanupBytes+=row.bytes
    }
    for(const row of events.filter(row=>/^progress-(?:ipc|parent)-fixture-contract$/u.test(row.event))){
     assert.equal(row.openDescriptors,0);assert.equal(row.pendingOperations,0);assert.equal(row.actualWriterExercised,true);assert.equal(row.fullGoalComplete,false)
    }
    const post=returns.get('source-postflight-exec-result.json');assert.equal(post.exit_code,0)
    const report=JSON.parse(post.output)
    if(definition.family==='ipc-failed'){
     assert.equal(report.cleanupAuthorized,false);assert.equal(report.sourceReadOnly,true);assert.equal(report.oldProcessIdsQueried,false)
     assert.equal(report.confirmedClosedActors,1);assert.equal(report.unconfirmedCloseActors,1)
     sameSet(report.knownRemovedPaths,absent.filter(path=>dirname(path)===frozen.proofRoot.path))
     assert.equal(definition.preservedDirectories.length,2)
     const expectedPreserved=definition.preservedDirectories.map(row=>({path:join(frozen.proofRoot.path,row.name),dev:row.dev,ino:row.ino,uid:row.uid,mode:row.mode}))
     sameSet(report.observedPreservedDirectories.map(row=>row.path),expectedPreserved.map(row=>row.path))
     for(const row of report.observedPreservedDirectories){
      const expected=expectedPreserved.find(item=>item.path===row.path);assert.ok(expected)
      assert.deepEqual(row.identity,expected);assert.equal(row.cleanupAuthorized,false)
      assert.equal(report.knownRemovedPaths.includes(row.path),false);assert.equal(absent.includes(row.path),false)
     }
     const keptFixture=expectedPreserved.filter(row=>basename(row.path).startsWith('tockteam-user-raycast-roster-'))
     const preservation=events.filter(row=>row.event==='progress-ipc-fixture-preserved')
     assert.equal(keptFixture.length,1);assert.equal(preservation.length,1)
     assert.equal(preservation[0].root,keptFixture[0].path);assert.deepEqual(preservation[0].owner,keptFixture[0])
     assert.equal(preservation[0].label,'owner-changed');assert.equal(preservation[0].quiescent,false)
     assert.equal(events.some(row=>/^progress-(?:ipc|parent)-fixture-cleanup$/u.test(row.event)&&expectedPreserved.some(item=>item.path===row.root)),false)
    }else{
     assert.equal(report.actualActorsClosed,2);assert.equal(report.parentListenersRemoved,true);assert.equal(report.callbackRetirementConfirmed,true)
     sameSet([...report.fixtureRootsAbsent,...report.temporaryRootsAbsent],absent.filter(path=>dirname(path)===frozen.proofRoot.path))
    }
   }
  }
  if(definition.family==='all'){
   for(const [name,sha]of Object.entries(finalPins))assert.equal(get(prefix+name).sha256,sha)
   assert.deepEqual(summaryOf(execution.output),{tests:61,pass:61,fail:0,cancelled:0,skipped:0,todo:0})
   assert.equal(frozen.invocation.args[0],'--test');assert.equal(frozen.invocation.args[1],'--test-concurrency=4')
   sameSet(frozen.invocation.args.slice(2).map(path=>basename(path)),['saved-menu-worker-progress.test.mjs','saved-menu-worker-progress-client.test.mjs','saved-menu-worker-progress-writer.test.mjs','saved-menu-worker-progress-parent-port.test.mjs','saved-menu-worker-progress-ipc.test.mjs'])
  }
  for(const row of definition.preservedDirectories)preserved.push({path:join(frozen.proofRoot.path,row.name),...row})
  rootResults.push({name:definition.name,family:definition.family,files:expectedLeaves.length,summary:definition.summary,expectedExitCode:definition.expectedExitCode})
 }
 assert.equal(joins,35);assert.equal(files.size,171);assert.equal(closedActors,7);assert.equal(unconfirmedActors,1)
 assert.equal(cleanupBytes,5377);assert.equal(absent.length,16);assert.equal(new Set(absent).size,16);assert.equal(preserved.length,2)
 assert.equal(diagnosticReproduced,true)
 for(const key of Object.keys(totals))assert.equal(totals[key],spec.totals[key])
 const fileOf=(root,name)=>get('artifacts/'+root+'/'+name).sha256
 assert.equal(fileOf(spec.roots[0].name,'saved-menu-worker-progress-parent-port.test.mjs'),fileOf(spec.roots[1].name,'saved-menu-worker-progress-parent-port.test.mjs'))
 assert.equal(fileOf(spec.roots[3].name,'saved-menu-worker-progress-parent-port.test.mjs'),fileOf(spec.roots[4].name,'saved-menu-worker-progress-parent-port.test.mjs'))
 assert.equal(fileOf(spec.roots[5].name,'saved-menu-worker-progress-ipc.test.mjs'),fileOf(spec.roots[6].name,'saved-menu-worker-progress-ipc.test.mjs'))
 assert.equal(fileOf(spec.roots[7].name,'saved-menu-worker-progress-ipc-child.mjs'),fileOf(spec.roots[9].name,'saved-menu-worker-progress-ipc-child.mjs'))
 return{totals,rootResults,originalApiReturnsMatched:joins,immutableProofFiles:files.size,confirmedHistoricalActorsClosed:closedActors,unconfirmedHistoricalActorCloses:unconfirmedActors,
  removedFixtureBytes:cleanupBytes,knownRemovedPaths:absent,preservedDirectories:preserved,minimalDiagnosticReproduced:true,finalGate:{tests:61,pass:61,fail:0},comparisonLaunchAuthorized:false,fullGoalComplete:false}
}

function main(){
 assert.ok(process.argv.length<=3)
 const folder=process.argv[2]??resolve(fileURLToPath(new URL('.',import.meta.url))),pin=directoryPin(folder)
 assert.equal(fileURLToPath(import.meta.url),join(folder,'verify-evidence.mjs'))
 const receipt=json(readSibling(folder,pin,'proof-index.json',65536).bytes,'proof-index.json')
 exact(receipt,['schemaVersion','configPin','scriptPin','fileCount','rawBytes','rawSha256','gzipBytes','gzipSha256','entries','checksPassed','scope'])
 assert.equal(receipt.schemaVersion,1);integer(receipt.fileCount,maxFiles);assert.ok(receipt.fileCount>0)
 integer(receipt.rawBytes,maxRawBytes);integer(receipt.gzipBytes,4*1024**2)
 for(const field of ['configPin','scriptPin','rawSha256','gzipSha256'])digest(receipt[field])
 assert.equal(typeof receipt.checksPassed,'boolean')
 const compressed=readSibling(folder,pin,'proof.json.gz',4*1024**2).bytes
 assert.equal(compressed.length,receipt.gzipBytes);assert.equal(hash(compressed),receipt.gzipSha256)
 const raw=gunzipSync(compressed,{maxOutputLength:maxRawBytes})
 assert.equal(raw.length,receipt.rawBytes);assert.equal(hash(raw),receipt.rawSha256)
 const container=json(raw,'archive');exact(container,['schemaVersion','scope','files'])
 assert.equal(container.schemaVersion,1);assert.equal(container.scope,receipt.scope)
 assert.ok(raw.equals(Buffer.from(JSON.stringify(container)+'\n')))
 assert.ok(Array.isArray(container.files));assert.equal(container.files.length,receipt.fileCount)
 const archived=new Map();let decodedBytes=0
 for(const file of container.files){
  exact(file,['name','originPath','bytes','sha256','mode','base64']);nameOf(file.name)
  assert.equal(typeof file.originPath,'string') // Inert text only; never resolved or opened.
  integer(file.bytes,maxFileBytes);integer(file.mode,0o777);assert.equal(file.mode&0o022,0);digest(file.sha256)
  assert.equal(typeof file.base64,'string');assert.equal(file.base64.length,4*Math.ceil(file.bytes/3))
  const content=Buffer.from(file.base64,'base64');assert.equal(content.length,file.bytes)
  assert.equal(content.toString('base64'),file.base64);assert.equal(hash(content),file.sha256)
  decodedBytes+=content.length;assert.ok(decodedBytes<=maxTotalBytes)
  assert.equal(archived.has(file.name),false);archived.set(file.name,{...file,content})
 }
 assert.ok(Array.isArray(receipt.entries));assert.equal(receipt.entries.length,archived.size)
 const seen=new Set()
 for(const row of receipt.entries){
  exact(row,['name','bytes','sha256','mode']);nameOf(row.name);assert.equal(seen.has(row.name),false);seen.add(row.name)
  const file=archived.get(row.name);assert.ok(file)
  assert.deepEqual({bytes:row.bytes,sha256:row.sha256,mode:row.mode},{bytes:file.bytes,sha256:file.sha256,mode:file.mode})
 }
 const get=name=>{const file=archived.get(name);assert.ok(file,'Missing '+name);return file}
 const catalogFile=get('metadata/catalog.json')
 assert.equal(catalogFile.sha256,'de77c7c0219689231bdefacbc1a8f350430ace518946d85c500f1f2685f426c6')
 const catalog=json(catalogFile.content,'catalog')
 assert.equal(catalog.schemaVersion,1);assert.equal(catalog.records.length,191)
 assert.deepEqual(catalog.flags,{requiresExternalExecutionOriginAuthentication:true,cleanupAuthorizedForPreservedDirectories:false,fullGoalComplete:false})
 const baseNames=new Set()
 for(const row of catalog.records){
  exact(row,['name','path','bytes','sha256','identity']);nameOf(row.name);assert.equal(baseNames.has(row.name),false);baseNames.add(row.name)
  const file=get(row.name);assert.equal(file.originPath,row.path);assert.equal(file.bytes,row.bytes);assert.equal(file.sha256,row.sha256)
  exact(row.identity,fields);for(const key of fields){assert.equal(typeof row.identity[key],'string');assert.match(row.identity[key],/^(?:0|[1-9][0-9]*)$/u)}
  assert.equal(BigInt(row.identity.size),BigInt(file.bytes));assert.equal(BigInt(row.identity.mode)&0o170000n,0o100000n)
  assert.equal(Number(BigInt(row.identity.mode)&0o777n),file.mode);file.identity=row.identity
 }
 const supplements=["metadata/catalog.json","tools/inspect-original-inventory.mjs","tools/assess-evidence.mjs","tools/pack-evidence.mjs","tools/original-fixture-helper.mjs","tools/verify-evidence.mjs","origin/inventory-verification.json","documents/report.md","reviews/parent-port.md","reviews/ipc-launch.md","reviews/ipc-green-launch.md","reviews/ipc-stop-launch.md","reviews/ipc-stop-result.md","reviews/close-diagnostic-launch.md","reviews/close-diagnostic-result.md","reviews/final-source.md","reviews/inventory.md","reviews/packing.md","documents/close-diagnosis.md","documents/ipc-source-inventory.md","documents/node24-internal-child-process-source.txt","drafts/parent-port-expanded-tests.mjs","drafts/ipc-listeners-tests.mjs","drafts/ipc-listeners-freezer.mjs","drafts/ipc-timeout-tests.mjs","drafts/ipc-timeout-freezer.mjs","drafts/ipc-child-stop.mjs","drafts/inventory-inspector.mjs","drafts/inventory-inspection-exec-result.json","drafts/mechanical-inventory.json","tools/ipc-composed-postflight-source.mjs","tools/ipc-green02-postflight-source.mjs","tools/catalog-creator-source.mjs","tools/origin-saver-template.mjs","drafts/inventory-inspector-02.mjs","drafts/portable-checker-01.mjs","drafts/config-creator-01.mjs","drafts/catalog-01.json","drafts/assessment-01.mjs","drafts/inventory-verification-01.json","drafts/catalog-creator-01.mjs","drafts/report-01.md"]
 sameSet(archived.keys(),[...baseNames,...supplements,'tools/pack-config.json'])
 const configFile=get('tools/pack-config.json'),packer=get('tools/pack-evidence.mjs')
 assert.equal(configFile.sha256,receipt.configPin);assert.equal(packer.sha256,receipt.scriptPin)
 assert.equal(packer.sha256,'0ea552568deb7286029117cdfdc561661152feb4256788cca50e2bc38903d50b')
 const config=json(configFile.content,'pack config');exact(config,['outputGzip','outputReceipt','extras'])
 assert.equal(typeof config.outputGzip,'string');assert.equal(typeof config.outputReceipt,'string')
 assert.ok(Array.isArray(config.extras));assert.equal(config.extras.length,archived.size)
 const configNames=new Set(),originPaths=new Set()
 for(const row of config.extras){
  nameOf(row.name);assert.equal(configNames.has(row.name),false);configNames.add(row.name)
  assert.equal(typeof row.path,'string');assert.equal(originPaths.has(row.path),false);originPaths.add(row.path)
  const file=get(row.name);assert.equal(file.originPath,row.path)
  if(row.name==='tools/pack-config.json'){exact(row,['name','path']);continue}
  exact(row,['name','path','bytes','sha256','identity']);assert.equal(file.bytes,row.bytes);assert.equal(file.sha256,row.sha256)
  exact(row.identity,fields);for(const key of fields){assert.equal(typeof row.identity[key],'string');assert.match(row.identity[key],/^(?:0|[1-9][0-9]*)$/u)}
  assert.equal(BigInt(row.identity.size),BigInt(file.bytes));assert.equal(Number(BigInt(row.identity.mode)&0o777n),file.mode)
  if(file.identity)assert.deepEqual(file.identity,row.identity)
 }
 sameSet(configNames,archived.keys())
 const specFile=get('metadata/proof-spec.json');assert.equal(specFile.sha256,'8e13bfb0fe1df8ff86cd3f197a256bb9786a6c051ae628d8bbd44303ff47bb84')
 const spec=json(specFile.content,'proof spec'),files=new Map(),origins=new Map()
 for(const [name,file]of archived)if(name.startsWith('artifacts/'))files.set(name,file)
 for(const [i,row]of spec.roots.entries())origins.set(row.name,json(get('origin/original-api/root-'+String(i+1).padStart(2,'0')+'.json').content,'original API document'))
 const assessment=assessSavedParentProgress(spec,files,origins)
 assert.deepEqual(assessment,catalog.summary)
 const inventory=get('inventories/index.json');assert.equal(inventory.sha256,spec.inventoryIndexSha256)
 const index=json(inventory.content,'historical inventory');assert.equal(index.documents.length,8)
 let count=0,bytes=0
 for(const row of index.documents){
  const docFile=get('inventories/'+row.name);assert.equal(docFile.bytes,row.bytes);assert.equal(docFile.sha256,row.sha256)
  assert.equal(fields.map(key=>docFile.identity[key]).join('/'),row.identityFull7)
  for(const item of json(docFile.content,'inventory root').files){
   const file=get('artifacts/'+item.relativeName);assert.equal(file.bytes,item.bytes);assert.equal(file.sha256,item.sha256);assert.deepEqual(file.identity,item.identity);count++;bytes+=file.bytes
  }
 }
 assert.equal(count,117);assert.equal(bytes,1000597)
 const actual=json(readSibling(folder,pin,'pack-exec-result.json',65536).bytes,'terminal packer return');terminal(actual);assert.equal(actual.exit_code,0)
 const packed=json(Buffer.from(actual.output),'terminal packer output')
 for(const key of ['fileCount','rawBytes','gzipBytes','gzipSha256','scope'])assert.equal(packed[key],receipt[key])
 const self=readSibling(folder,pin,'verify-evidence.mjs',65536).bytes
 assert.ok(self.equals(get('tools/verify-evidence.mjs').content))
 assertDirectoryPin(folder,pin)
 console.log(JSON.stringify({packedFiles:archived.size,decodedBytes,proofFiles:files.size,originalApiReturns:assessment.originalApiReturnsMatched,
 finalGate:assessment.finalGate,historicalTests:assessment.totals,terminalPackerReturnMatched:true,archivedCodeExecuted:false,
 externalExecutionOriginAuthenticated:false,currentFilesystemCustodyEstablished:false,preservedDirectoryCleanupAuthorized:false,fullGoalComplete:false}))
}
try{main()}catch(error){console.error(error?.stack??String(error));process.exitCode=1}
