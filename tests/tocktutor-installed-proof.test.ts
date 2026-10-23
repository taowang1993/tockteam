import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('installed placement accepts only a complete window and available screen inside the primary display', async () => {
  const { validateInstalledWindowPlacement } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const geometry = {left:116,top:71,width:1280,height:840,screen:{width:1512,height:982,availLeft:0,availTop:33,availWidth:1512,availHeight:949}}
  assert.deepEqual(validateInstalledWindowPlacement(geometry,[1512,982]),{left:116,top:71,width:1280,height:840})
  assert.throws(()=>validateInstalledWindowPlacement({...geometry,screen:{...geometry.screen,width:1920}},[1512,982]),/different display/u)
  assert.throws(()=>validateInstalledWindowPlacement({...geometry,screen:{...geometry.screen,availLeft:1512}},[1512,982]),/screen.*outside/u)
  for(const width of [NaN,0,1600]) assert.throws(()=>validateInstalledWindowPlacement({...geometry,width},[1512,982]),/incomplete|frame.*outside/u)
})

test('installed TockTutor proof refuses app preparation before direct main-display authorization', () => {
  const result = spawnSync(process.execPath, ['scripts/tocktutor-installed-proof.mjs'], { encoding: 'utf8' })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /direct human main-display authorization/u)
})

test('installed TockTutor proof rejects network/account scenes before app preparation', async () => {
  const { selectInstalledTockTutorSurfaces } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  assert.deepEqual(selectInstalledTockTutorSurfaces('reading,source').map((surface: { id: string }) => surface.id), ['reading','source'])
  for (const selection of ['marketplace','web-viewer','all']) assert.throws(() => selectInstalledTockTutorSurfaces(selection), /offline/u)
})

test('a private installed copy preserves Framework-relative links and independent file contents', async context => {
  const { copyInstalledTockTutorBundle } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const root = mkdtempSync(join(tmpdir(),'tocktutor-installed-copy-'))
  context.after(()=>rmSync(root,{recursive:true,force:true}))
  const source=join(root,'source'),target=join(root,'target')
  mkdirSync(join(source,'Versions/A'),{recursive:true})
  writeFileSync(join(source,'Versions/A/payload'),'original')
  symlinkSync('A',join(source,'Versions/Current'))
  await copyInstalledTockTutorBundle(source,target)
  assert.equal(readlinkSync(join(target,'Versions/Current')),'A')
  writeFileSync(join(target,'Versions/Current/payload'),'copy')
  assert.equal(readFileSync(join(source,'Versions/A/payload'),'utf8'),'original')
})

test('installed fixture admission rejects outside roots and files linked outside the recorded run', async context => {
  const { validateInstalledFixturePlan } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const root=realpathSync(mkdtempSync('/tmp/tocktutor-main-display.noindex-')),outside=mkdtempSync(join(tmpdir(),'tocktutor-outside-'))
  context.after(()=>{rmSync(root,{recursive:true,force:true});rmSync(outside,{recursive:true,force:true})})
  mkdirSync(join(root,'vault'));writeFileSync(join(outside,'private.md'),'outside sentinel')
  const result={privateRoot:root,checksPassed:true,cleanupPassed:true},plan={privateRoot:root,fixtureRoot:outside,files:{'private.md':'a'.repeat(64)}}
  assert.throws(()=>validateInstalledFixturePlan(result,plan),/fixture.*(outside|escape)/iu)
  symlinkSync(join(outside,'private.md'),join(root,'vault/private.md'))
  assert.throws(()=>validateInstalledFixturePlan(result,{...plan,fixtureRoot:join(root,'vault')}),/fixture.*(outside|escape)/iu)
})

test('a private installed copy rejects a link to data outside the bundle before creating the copy', async context => {
  const { copyInstalledTockTutorBundle } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const root=mkdtempSync(join(tmpdir(),'tocktutor-installed-copy-'))
  context.after(()=>rmSync(root,{recursive:true,force:true}))
  mkdirSync(join(root,'source'));writeFileSync(join(root,'outside'),'sentinel')
  symlinkSync('../outside',join(root,'source/link'))
  await assert.rejects(copyInstalledTockTutorBundle(join(root,'source'),join(root,'copy')),/link escapes/u)
  assert.equal(readFileSync(join(root,'outside'),'utf8'),'sentinel')
})

test('known native group ownership retains fast reparented members and cleans after root exit', async () => {
  const { collectInstalledProcesses, stopInstalledChild } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const root={pid:10,parent:1,group:10,birth:'original',command:'owned'},helper={pid:11,parent:1,group:10,birth:'helper',command:'reparented helper'}
  const observed=new Map([['10:original',root]])
  assert.deepEqual(collectInstalledProcesses([root,helper],observed),[root,helper])
  const calls:unknown[]=[]
  await stopInstalledChild({pid:10,exitCode:1,signalCode:null},observed,[helper],async (...args:unknown[])=>{calls.push(args)})
  assert.equal(calls.length,1)
  const foreign={...root,birth:'reused',command:'foreign'}
  const old=new Map([['10:original',root]])
  assert.deepEqual(collectInstalledProcesses([foreign],old),[])
  await assert.rejects(stopInstalledChild({pid:10,exitCode:1,signalCode:null},old,[foreign],async()=>{throw Error('must not signal')}),/unowned.*group/iu)
})
