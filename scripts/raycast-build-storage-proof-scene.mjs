// Offline first-party fixtures and app-scoped assertions for packaged Build Storage.
import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

export function prepareBuildStorageProof(userData) {
  assert.equal(realpathSync(userData),userData)
  const owner=lstatSync(userData)
  assert.ok(owner.isDirectory()&&!owner.isSymbolicLink()&&owner.uid===process.getuid()&&(owner.mode&0o777)===0o700,'Use a fresh private proof profile')
  const launcher=join(userData,'launcher'),temporaryRoot=join(userData,'tmp')
  for(const path of [launcher,temporaryRoot])mkdirSync(path,{mode:0o700})
  const registryRoot=join(launcher,'user-raycast-build-workspaces')
  assert.equal(existsSync(registryRoot),false,'Never adopt a prior build registry')
  const store=createUserRaycastBuildWorkspaceStore({registryRoot,temporaryRoot,ownerPid:process.pid})
  const fixtures={}
  for(const [index,key] of ['finished','live','pending','unknown'].entries()) {
    const title={finished:'Finished Fixture Build',live:'Live Fixture Build',pending:'Pending Fixture Build',unknown:'Unknown Fixture Build'}[key]
    const lease=store.create({digest:String(index+1).repeat(64),command:'fixture-'+key,title})
    writeFileSync(join(lease.workspace,'fixture-data.txt'),'Private first-party '+key+' build files.\n',{mode:0o600,flag:'wx'})
    if(key==='finished')lease.release()
    if(key==='pending'||key==='unknown')lease.beginTool('build')
    if(key==='unknown') {
      const path=join(registryRoot,'entries',lease.id,'tool-1-intent.json'),original=readFileSync(path,'utf8'),intent=JSON.parse(original)
      assert.equal(intent.workspace,lease.id)
      intent.workspace=lease.id==='0'.repeat(32)?'1'.repeat(32):'0'.repeat(32)
      // Deliberate corruption of this newly-created fixture's journal only.
      writeFileSync(path,JSON.stringify(intent)+'\n')
    }
    const entry=join(registryRoot,'entries',lease.id)
    fixtures[key]={id:lease.id,title,workspace:lease.workspace,entry,workspaceSeal:fingerprintMacBundle(lease.workspace),entrySeal:fingerprintMacBundle(entry)}
  }
  let fillersCreated=false
  const assertPreserved=(keys=['live','pending','unknown'])=>{
    for(const key of keys){const f=fixtures[key];assert.deepEqual(fingerprintMacBundle(f.workspace),f.workspaceSeal,key+' workspace changed');assert.deepEqual(fingerprintMacBundle(f.entry),f.entrySeal,key+' journal changed')}
    return keys
  }
  const assertFinishedRemoved=()=>{
    assert.equal(existsSync(fixtures.finished.workspace),false,'Finished workspace remains')
    assert.equal(existsSync(fixtures.finished.entry),false,'Finished record remains')
    assert.equal(existsSync(join(registryRoot,'recovery-claim-'+fixtures.finished.id+'.json')),false,'Removal claim remains')
    assert.equal(existsSync(join(registryRoot,'recovery-actor-'+fixtures.finished.id)),false,'Removal actor remains')
  }
  return {
    fixtures,registryRoot,temporaryRoot,assertPreserved,assertFinishedRemoved,
    addPaginationFixtures() {
      assertFinishedRemoved();assert.equal(fillersCreated,false);fillersCreated=true
      for(let index=1;index<=31;index++){
        const lease=store.create({digest:'e'.repeat(64),command:'page-fixture',title:'Page Fixture '+String(index).padStart(2,'0')})
        writeFileSync(join(lease.workspace,'fixture-data.txt'),'Private pagination fixture.\n',{mode:0o600,flag:'wx'});lease.release()
      }
      return 34
    },
    description:{syntheticFirstPartyOnly:true,registryInitiallyAbsent:true,noBuildPerformed:true,noExtensionInstalled:true,noSavedToolPidCreated:true,liveOwnerPid:process.pid,unknownJournalDeliberatelyCorrupted:true},
  }
}

export async function runBuildStorageProof(page,{fixtures,phase,shot,reopened=false}) {
  const state=await page.evaluate(()=>window.tockteamLauncher.userRaycastState())
  assert.equal(state.installed,false);assert.equal(state.enabled,false)
  await page.locator('#launcher-local-extensions').click()
  const widget=page.locator('[aria-label="Build Storage"]')
  await widget.waitFor({state:'visible'})
  await widget.scrollIntoViewIfNeeded()
  assert.equal(await widget.locator('li').count(),0,'Opening the panel must not scan storage')
  const check=widget.locator('[data-build-storage-action="check"]'),measure=widget.locator('[data-build-storage-action="measure"]')
  const idle=()=>page.waitForFunction(()=>document.querySelector('[aria-label="Build Storage"]')?.getAttribute('aria-busy')==='false')
  const status=()=>widget.locator('[role="status"],[role="alert"]')
  if(reopened){
    phase('storage-reopened-disabled-no-install')
    await check.click();await idle();assert.equal(await widget.locator('li').count(),32)
    fixtures.assertPreserved();fixtures.assertFinishedRemoved()
    await shot('packaged-build-storage-reopened.png')
    return {installed:false,enabled:false,noAutomaticScan:true,pageRows:32,finishedRemovalPersisted:true,preserved:['live','pending','unknown']}
  }
  phase('storage-disabled-no-install')
  await shot('packaged-build-storage-before-check.png')
  await check.click();await idle()
  assert.equal(await widget.locator('li').count(),4)
  await status().filter({hasText:'4 recorded builds on this page.'}).waitFor()
  const row=key=>widget.locator('li').filter({has:page.getByText(fixtures.fixtures[key].title,{exact:true})})
  for(const key of ['finished','live','pending','unknown'])assert.equal(await row(key).count(),1)
  await row('finished').getByText('fixture-finished · Finished Build',{exact:true}).waitFor()
  await row('live').getByText('fixture-live · Unreleased Build',{exact:true}).waitFor()
  await row('pending').getByText('fixture-pending · Unreleased Build',{exact:true}).waitFor()
  await row('unknown').getByText('fixture-unknown · Activity Unavailable',{exact:true}).waitFor()
  assert.equal(await row('unknown').getByRole('button',{name:'Remove Build Files for Unknown Fixture Build',exact:true}).isVisible(),false)
  assert.equal(await row('finished').getByRole('button').isEnabled(),false,'Removal needs measurement')
  const visible=await widget.innerText()
  for(const path of [fixtures.registryRoot,fixtures.temporaryRoot,...Object.values(fixtures.fixtures).map(f=>f.workspace)])assert.equal(visible.includes(path),false,'Renderer leaked a host path')
  await page.evaluate(()=>{
    const root=document.querySelector('[aria-label="Build Storage"]')
    window.__storageBusyProof=[]
    const record=()=>{if(root.getAttribute('aria-busy')==='true')window.__storageBusyProof.push({busy:true,checkDisabled:root.querySelector('[data-build-storage-action="check"]').disabled,measureDisabled:root.querySelector('[data-build-storage-action="measure"]').disabled})}
    window.__storageBusyObserver=new MutationObserver(record);window.__storageBusyObserver.observe(root,{attributes:true,subtree:true,attributeFilter:['aria-busy','disabled']})
  })
  phase('storage-measuring-page')
  await measure.click();await idle()
  await status().filter({hasText:'Build sizes were checked.'}).waitFor()
  const busy=await page.evaluate(()=>{window.__storageBusyObserver.disconnect();return window.__storageBusyProof})
  assert.ok(busy.some(x=>x.busy&&x.checkDisabled&&x.measureDisabled),'No rendered busy/disabled state observed')
  for(const key of ['finished','live','pending','unknown'])await row(key).getByText(/Files · 1 Folder$/u).waitFor()
  await shot('packaged-build-storage-measured.png')
  const finishedRemove=row('finished').getByRole('button',{name:'Remove Build Files for Finished Fixture Build',exact:true})
  const confirmation=widget.getByRole('group',{name:'Confirm Build File Removal',exact:true})
  phase('storage-confirmation-cancel')
  await finishedRemove.click();await confirmation.waitFor({state:'visible'})
  await confirmation.getByRole('button',{name:'Cancel',exact:true}).click()
  assert.equal(await confirmation.count(),0);fixtures.assertPreserved(['finished','live','pending','unknown'])
  await finishedRemove.click();await confirmation.waitFor({state:'visible'})
  await confirmation.getByRole('button',{name:'Cancel',exact:true}).press('Escape')
  assert.equal(await confirmation.count(),0);fixtures.assertPreserved(['finished','live','pending','unknown'])
  const cancelledFocus=await finishedRemove.evaluate(element=>element===document.activeElement)
  assert.equal(cancelledFocus,true)
  for(const key of ['live','pending']){
    phase('storage-preserving-'+key)
    await row(key).getByRole('button').click();await confirmation.waitFor({state:'visible'})
    await confirmation.getByRole('button',{name:'Remove Build Files',exact:true}).click();await idle()
    await status().filter({hasText:'Removal could not be confirmed.'}).waitFor()
    fixtures.assertPreserved(['finished','live','pending','unknown'])
    await check.click();await idle();await measure.click();await idle()
  }
  phase('storage-removing-finished-fixture')
  await finishedRemove.click();await confirmation.waitFor({state:'visible'})
  await shot('packaged-build-storage-confirm-removal.png')
  await confirmation.getByRole('button',{name:'Remove Build Files',exact:true}).click();await idle()
  await status().filter({hasText:'The recorded build files were removed.'}).waitFor()
  assert.equal(await row('finished').count(),0);fixtures.assertFinishedRemoved();fixtures.assertPreserved()
  await shot('packaged-build-storage-removed.png')
  phase('storage-bounded-pagination')
  const total=fixtures.addPaginationFixtures();assert.equal(total,34)
  await check.click();await idle();assert.equal(await widget.locator('li').count(),32)
  await widget.locator('[data-build-storage-action="next"]').click();await idle()
  assert.equal(await widget.locator('li').count(),2)
  assert.equal(await widget.locator('[data-build-storage-action="next"]').isVisible(),false)
  await widget.locator('[data-build-storage-action="previous"]').click();await idle()
  assert.equal(await widget.locator('li').count(),32);fixtures.assertPreserved();fixtures.assertFinishedRemoved()
  return {installed:false,enabled:false,noAutomaticScan:true,firstRows:4,measuredRows:4,busyControlsObserved:true,cancelAndEscapePreserved:true,cancelReturnedFocus:true,liveAndPendingRemovalRefused:true,unknownRemovalHidden:true,finishedRemoved:true,boundedPagination:[32,2,32],totalRecords:34,qualifications:fixtures.description}
}
