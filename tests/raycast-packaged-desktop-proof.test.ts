import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { cp } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
// @ts-expect-error Reusable first-party private app proof helper.
const { readPrivateMacProof, recordPackagedMainFaults, installPackagedNativeLoad, createPrivateMacInstallation } = await import('../scripts/raycast-packaged-desktop-proof.mjs')
// First-party installer with an inert signature-free fixture check.
const { validateMacBundle } = await import('../scripts/install-mac.mjs')
// @ts-expect-error First-party no-follow bundle seal.
const { fingerprintMacBundle } = await import('../scripts/raycast-private-bundle.mjs')

const repo=resolve(import.meta.dirname,'..')
function privateMacFixture(t: import('node:test').TestContext, options: { copyBundle?: (from:string,pending:string)=>Promise<void>, validateBundle?: (path:string)=>Promise<void>|void } = {}) {
  const root=mkdtempSync(join(repo,'.cache/raycast-installed-proof.noindex-')),source=join(root,'source.app')
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  for(const file of ['Contents/MacOS/TockTeam Desktop','Contents/Frameworks/Electron Framework.framework/Electron Framework','Contents/Resources/app.asar']) {
    const path=join(source,file);mkdirSync(resolve(path,'..'),{recursive:true});writeFileSync(path,'Inert Signed-Payload Fixture')
  }
  const sha=createHash('sha256').update(readFileSync(join(source,'Contents/Resources/app.asar'))).digest('hex')
  const create=()=>createPrivateMacInstallation({root,source,asarSha256:sha,validateBundle:options.validateBundle??((path:string)=>validateMacBundle(path,{verifySignature:false})),...(options.copyBundle?{copyBundle:options.copyBundle}:{})})
  return {root,source,sha,create}
}

test('private Mac installation preserves its source and profile through reinstall and forced rollback', async t => {
  const repo=resolve(import.meta.dirname,'..'),root=mkdtempSync(join(repo,'.cache/raycast-installed-proof.noindex-')),source=join(root,'source.app')
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  for(const file of ['Contents/MacOS/TockTeam Desktop','Contents/Frameworks/Electron Framework.framework/Electron Framework','Contents/Resources/app.asar']) {
    const path=join(source,file);mkdirSync(resolve(path,'..'),{recursive:true});writeFileSync(path,'Inert Signed-Payload Fixture')
  }
  const sha=createHash('sha256').update(readFileSync(join(source,'Contents/Resources/app.asar'))).digest('hex')
  assert.equal(typeof createPrivateMacInstallation,'function','A guarded private install transaction is available')
  const installation=createPrivateMacInstallation({root,source,asarSha256:sha,bundle:fingerprintMacBundle(source),validateBundle:(path:string)=>validateMacBundle(path,{verifySignature:false})})
  mkdirSync(join(installation.root,'user-data'));const profile=join(installation.root,'user-data/keep.json');writeFileSync(profile,'{"Keep":"Private Profile"}')
  const first=await installation.install()
  assert.equal(first.backup,undefined)
  assert.equal(readFileSync(join(installation.destination,'Contents/Resources/app.asar'),'utf8'),'Inert Signed-Payload Fixture')
  const second=await installation.install()
  assert.ok(second.backup);assert.ok(existsSync(second.backup))
  const rollback=await installation.forceRollback()
  assert.equal(rollback.validationFailureRecovered,true)
  assert.equal(readFileSync(profile,'utf8'),'{"Keep":"Private Profile"}')
  assert.equal(readFileSync(join(source,'Contents/Resources/app.asar'),'utf8'),'Inert Signed-Payload Fixture')
  await installation.removeOwnedCopies()
  assert.equal(existsSync(installation.destination),false)
  assert.equal(existsSync(second.backup),false)
  assert.equal(readFileSync(profile,'utf8'),'{"Keep":"Private Profile"}')
})

test('private installation rejects non-private, symlinked, or replaced owner roots before touching their data', async t => {
  await t.test('non-private root', async t => {
    const f=privateMacFixture(t);chmodSync(f.root,0o755)
    assert.throws(()=>f.create(),/owner-only/u)
    assert.equal(existsSync(join(f.root,'transition.noindex')),false)
    assert.equal(readFileSync(join(f.source,'Contents/Resources/app.asar'),'utf8'),'Inert Signed-Payload Fixture')
  })
  await t.test('symlink root', async t => {
    const f=privateMacFixture(t),link=join(repo,'.cache','raycast-installed-proof.noindex-'+Math.random().toString(16).slice(2).padEnd(12,'0'))
    symlinkSync(f.root,link,'dir');t.after(()=>rmSync(link,{force:true}))
    assert.throws(()=>createPrivateMacInstallation({root:link,source:f.source,asarSha256:f.sha,validateBundle:(path:string)=>validateMacBundle(path,{verifySignature:false})}),/Private install directory is unavailable/u)
    assert.equal(existsSync(join(f.root,'transition.noindex')),false)
    assert.equal(readFileSync(join(f.source,'Contents/Resources/app.asar'),'utf8'),'Inert Signed-Payload Fixture')
  })
  await t.test('replaced owner root', async t => {
    const f=privateMacFixture(t),sentinel=join(f.root,'outside-sentinel.txt'),moved=join(repo,'.cache','raycast-owner-root-moved-'+process.pid+'-'+Date.now())
    writeFileSync(sentinel,'Keep outside data')
    const installation=f.create()
    renameSync(f.root,moved);mkdirSync(f.root,{mode:0o700})
    t.after(()=>rmSync(moved,{recursive:true,force:true}))
    await assert.rejects(installation.install(),/Private install directory changed/u)
    assert.equal(readFileSync(join(moved,'outside-sentinel.txt'),'utf8'),'Keep outside data')
    assert.equal(readFileSync(join(moved,'source.app/Contents/Resources/app.asar'),'utf8'),'Inert Signed-Payload Fixture')
    assert.deepEqual(readdirSync(f.root),[])
  })
})

test('private installation refuses foreign Applications and Backups entries without deleting them', async t => {
  await t.test('Applications entry', async t => {
    const f=privateMacFixture(t),installation=f.create(),first=await installation.install()
    const foreign=join(installation.root,'Applications','foreign.txt');writeFileSync(foreign,'Keep foreign entry')
    const installedAsar=readFileSync(join(installation.destination,'Contents/Resources/app.asar'))
    await assert.rejects(installation.install(),/Private Applications contains unowned entries/u)
    await assert.rejects(installation.removeOwnedCopies(),/Private Applications contains unowned entries/u)
    assert.equal(readFileSync(foreign,'utf8'),'Keep foreign entry')
    assert.deepEqual(readFileSync(join(installation.destination,'Contents/Resources/app.asar')),installedAsar)
    assert.equal(first.destination,installation.destination)
  })
  await t.test('Backups entry', async t => {
    const f=privateMacFixture(t),installation=f.create()
    await installation.install();const second=await installation.install()
    assert.ok(second.backup)
    const foreign=join(installation.backupDirectory,'foreign.txt');writeFileSync(foreign,'Keep foreign backup entry')
    const installedAsar=readFileSync(join(installation.destination,'Contents/Resources/app.asar'))
    const ownedBackupAsar=readFileSync(join(second.backup,'Contents/Resources/app.asar'))
    await assert.rejects(installation.install(),/Private Backups contains unowned entries/u)
    await assert.rejects(installation.removeOwnedCopies(),/Private Backups contains unowned entries/u)
    assert.equal(readFileSync(foreign,'utf8'),'Keep foreign backup entry')
    assert.deepEqual(readFileSync(join(installation.destination,'Contents/Resources/app.asar')),installedAsar)
    assert.deepEqual(readFileSync(join(second.backup,'Contents/Resources/app.asar')),ownedBackupAsar)
  })
})

test('private installation validates source and installed ASAR before reinstall or removal', async t => {
  for(const changed of ['source','installed'] as const) await t.test(changed+' payload', async t => {
    const f=privateMacFixture(t),installation=f.create();await installation.install()
    const path=join(changed==='source'?f.source:installation.destination,'Contents/Resources/app.asar')
    writeFileSync(path,'Changed payload')
    await assert.rejects(installation.install(),/Source package changed|Owned installed payload changed/u)
    await assert.rejects(installation.removeOwnedCopies(),/Source package changed|Owned installed payload changed/u)
    assert.equal(readFileSync(path,'utf8'),'Changed payload')
    const other=join(changed==='source'?installation.destination:f.source,'Contents/Resources/app.asar')
    assert.equal(readFileSync(other,'utf8'),'Inert Signed-Payload Fixture')
  })
})

test('a failed bundle copy preserves the existing private installation and profile', async t => {
  let failCopy=false
  const f=privateMacFixture(t,{copyBundle:async(from,pending)=>{if(failCopy)throw Error('Controlled bundle copy failure');await cp(from,pending,{recursive:true,force:false,errorOnExist:true})}})
  const installation=f.create(),first=await installation.install(),profile=join(installation.root,'user-data/keep.json')
  mkdirSync(join(installation.root,'user-data'));writeFileSync(profile,'{"Keep":"Private Profile"}')
  const installedAsar=readFileSync(join(installation.destination,'Contents/Resources/app.asar'))
  failCopy=true
  await assert.rejects(installation.install(),/Controlled bundle copy failure/u)
  assert.deepEqual(readFileSync(join(installation.destination,'Contents/Resources/app.asar')),installedAsar)
  assert.equal(readFileSync(profile,'utf8'),'{"Keep":"Private Profile"}')
  assert.equal(readFileSync(join(f.source,'Contents/Resources/app.asar'),'utf8'),'Inert Signed-Payload Fixture')
  assert.deepEqual(readdirSync(join(installation.root,'Applications')),['TockTeam Desktop.app'])
  assert.equal(first.backup,undefined)
})

test('aborting an in-flight bundle copy waits for transaction settlement before owned removal', async t => {
  const copied=Promise.withResolvers<void>(),releaseCopy=Promise.withResolvers<void>()
  let holdCopy=false,pendingPath:string|undefined
  const f=privateMacFixture(t,{copyBundle:async(from,pending)=>{
    await cp(from,pending,{recursive:true,force:false,errorOnExist:true})
    if(holdCopy){pendingPath=pending;copied.resolve();await releaseCopy.promise}
  }})
  const installation=f.create();await installation.install()
  const profile=join(installation.root,'user-data/keep.json')
  mkdirSync(join(installation.root,'user-data'));writeFileSync(profile,'{"Keep":"Private Profile"}')
  const installedAsar=readFileSync(join(installation.destination,'Contents/Resources/app.asar'))
  holdCopy=true
  const controller=new AbortController(),installing=installation.install(controller.signal)
  await copied.promise
  assert.ok(pendingPath)
  assert.equal(readFileSync(join(pendingPath!,'Contents/Resources/app.asar'),'utf8'),'Inert Signed-Payload Fixture')
  controller.abort()
  let settling:Promise<void>|undefined,settled=false
  try {
    assert.equal(typeof installation.settle,'function','The adapter exposes a public transaction drain')
    settling=installation.settle().then(()=>{settled=true})
    await Promise.resolve()
    assert.equal(settled,false,'Settlement remains pending while the copy barrier is held')
    await assert.rejects(installation.removeOwnedCopies(),'Owned removal refuses to race the active copy transaction')
  } finally {
    releaseCopy.resolve()
    await installing.catch(()=>{})
    await settling?.catch(()=>{})
  }
  await assert.rejects(installing,{name:'AbortError'})
  await installation.settle()
  assert.deepEqual(readFileSync(join(installation.destination,'Contents/Resources/app.asar')),installedAsar)
  assert.equal(readFileSync(profile,'utf8'),'{"Keep":"Private Profile"}')
  assert.deepEqual(readdirSync(join(installation.root,'Applications')),['TockTeam Desktop.app'])
  await installation.removeOwnedCopies()
  assert.equal(existsSync(installation.destination),false)
  assert.equal(readFileSync(profile,'utf8'),'{"Keep":"Private Profile"}')
})

test('aborting final validation rolls back to the original private installation', async t => {
  const controller=new AbortController(),destinationName='/Applications/TockTeam Desktop.app'
  let abortDestinationValidation=false
  const f=privateMacFixture(t,{validateBundle:async path=>{
    await validateMacBundle(path,{verifySignature:false})
    if(abortDestinationValidation&&path.endsWith(destinationName))controller.abort()
  }})
  const installation=f.create(),profile=join(installation.root,'user-data/keep.json')
  mkdirSync(join(installation.root,'user-data'));writeFileSync(profile,'{"Keep":"Private Profile"}')
  await installation.install()
  const original=lstatSync(installation.destination),originalAsar=readFileSync(join(installation.destination,'Contents/Resources/app.asar'))
  abortDestinationValidation=true
  const replacement=installation.install(controller.signal)
  await assert.rejects(replacement,{name:'AbortError'})
  await installation.settle()

  const restored=lstatSync(installation.destination)
  assert.equal(restored.dev,original.dev,'Rollback restores the original destination device identity')
  assert.equal(restored.ino,original.ino,'Rollback restores the original destination inode')
  assert.deepEqual(readFileSync(join(installation.destination,'Contents/Resources/app.asar')),originalAsar)
  assert.equal(readFileSync(profile,'utf8'),'{"Keep":"Private Profile"}')
  assert.deepEqual(readdirSync(join(installation.root,'Applications')),['TockTeam Desktop.app'])
  assert.deepEqual(readdirSync(installation.backupDirectory),[])
  assert.equal(existsSync(join(installation.root,'Applications','.TockTeam Desktop.app.install.lock')),false)
  await installation.removeOwnedCopies()
  assert.equal(existsSync(installation.destination),false)
  assert.equal(readFileSync(profile,'utf8'),'{"Keep":"Private Profile"}')
})

test('owned removal excludes a new install while its destination validation is pending', async t => {
  const validationEntered=Promise.withResolvers<void>(),releaseValidation=Promise.withResolvers<void>()
  let holdRemovalValidation=false
  const f=privateMacFixture(t,{validateBundle:async path=>{
    await validateMacBundle(path,{verifySignature:false})
    if(holdRemovalValidation&&path.endsWith('/Applications/TockTeam Desktop.app')){
      validationEntered.resolve()
      await releaseValidation.promise
    }
  }})
  const installation=f.create()
  await installation.install()
  holdRemovalValidation=true
  let removal:ReturnType<typeof installation.removeOwnedCopies>|undefined
  let unexpectedlyStarted:ReturnType<typeof installation.install>|undefined
  try {
    removal=installation.removeOwnedCopies()
    await validationEntered.promise
    assert.throws(()=>{unexpectedlyStarted=installation.install()},/transaction is already active/u,
      'Install is rejected synchronously for the entire removal transaction')
  } finally {
    releaseValidation.resolve()
    await removal?.catch(()=>{})
    await unexpectedlyStarted?.catch(()=>{})
  }
  assert.deepEqual(await removal,{temporaryInstallRemoved:true,backupsRemoved:true,sourcePreserved:true})
  assert.equal(existsSync(installation.destination),false)
})

test('packaged native loader refuses plain Node before reading files or scheduling app work', () => {
  const electron=new Proxy({},{get:()=>{throw Error('Must not access Electron outside Main')}})
  assert.throws(()=>installPackagedNativeLoad(electron,'/not/a/native/file','0'.repeat(64),()=>{throw Error('Must not write outside Main')}),/macOS Electron Main/u)
})

test('packaged fault recorder preserves fatal exception behavior', () => {
  const result=spawnSync(process.execPath,['-e',`(${recordPackagedMainFaults.toString()})(process, proof=>console.log(JSON.stringify(proof)));throw new Error('Isolated Startup Fault')`],{encoding:'utf8',timeout:5000})
  assert.equal(result.status,1)
  assert.match(result.stderr,/Isolated Startup Fault/u)
  const proof=JSON.parse(result.stdout)
  assert.equal(proof.origin,'uncaughtException')
  assert.equal(proof.message,'Isolated Startup Fault')
  assert.match(proof.stack,/Error: Isolated Startup Fault/u)
})

test('packaged Desktop proof accepts only pinned private app evidence', t => {
  const repo=resolve(import.meta.dirname,'..'),root=mkdtempSync(join(repo,'.cache/raycast-private-mac-package.noindex-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const app=join(root,'output/TockTeam Desktop.app'),executable=join(app,'Contents/MacOS/TockTeam Desktop'),asar=join(app,'Contents/Resources/app.asar'),path=join(root,'result.json')
  mkdirSync(join(app,'Contents/MacOS'),{recursive:true});mkdirSync(join(app,'Contents/Resources'),{recursive:true})
  writeFileSync(executable,'inert fixture, never execute');writeFileSync(asar,'inert archive')
  const proof={built:true,launched:false,installed:false,work:root,privateApp:app,executable,inspection:{appPath:asar}}
  writeFileSync(path,JSON.stringify(proof));const sha=createHash('sha256').update(readFileSync(path)).digest('hex')
  assert.equal(readPrivateMacProof(path,sha).executable,executable)
  assert.throws(()=>readPrivateMacProof(path,sha,{requireBundleSeal:true}),/producer-sealed bundle/u)
  const native=join(app,'Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node')
  mkdirSync(resolve(native,'..'),{recursive:true});writeFileSync(native,'inert native fixture')
  const node=join(app,'Contents/Resources/node-runtime/bin/node')
  mkdirSync(resolve(node,'..'),{recursive:true});writeFileSync(node,'inert Node fixture')
  const sealedProof={...proof,bundle:fingerprintMacBundle(app)}
  writeFileSync(path,JSON.stringify(sealedProof));const sealedSha=createHash('sha256').update(readFileSync(path)).digest('hex')
  assert.equal(readPrivateMacProof(path,sealedSha).executable,executable)
  writeFileSync(executable,'changed executable with unchanged ASAR and native bytes')
  assert.throws(()=>readPrivateMacProof(path,sealedSha),/Private package bundle differs/u)
  assert.throws(()=>readPrivateMacProof(path,'0'.repeat(64)),/proof changed/)
  assert.throws(()=>readPrivateMacProof('/Applications/TockTeam Desktop.app/result.json',sha),/private package/)
})
