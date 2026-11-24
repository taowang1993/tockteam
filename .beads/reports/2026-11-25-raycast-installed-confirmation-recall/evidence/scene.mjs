import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join,dirname} from 'node:path'
import {setTimeout as delay} from 'node:timers/promises'
import {prepare,extensionId,titles,expectedLines} from './prepare.mjs'
export {prepare}
const timeout=25000
export async function prepareReopen(fixtures,{activeChildren,signal}){
 signal.throwIfAborted();assert.deepEqual(activeChildren(),[]);assert.deepEqual(fixtures.inspect(),fixtures.initial)
}
export async function run(page,{fixtures,phase,shot,activeChildren,signal,reopened=false}){
 const {identity}=fixtures;assert.equal(identity.extensionId,extensionId);const search=page.locator('#launcher-search')
 const children=[],observations=[]
 const parent=page.context();const initialPages=parent.pages().length
 const unexpectedPages=[]
 const onPage=p=>unexpectedPages.push(p)
 parent.on('page',onPage)
 async function openCommand(name,values){
  const title=titles[name],id='user-raycast:'+identity.installationId+':'+name,expected=expectedLines(values)
  assert.deepEqual(activeChildren(),[]);signal.throwIfAborted()
  phase('saved-confirmation-'+(reopened?'reopened-':'cold-')+name)
  await search.fill(title);await page.locator('[data-result-id="'+id+'"][aria-selected="true"]').waitFor({state:'visible',timeout})
  await search.press('Enter')
  const review=page.locator('dialog[data-launcher-command-shortcut="true"][open]')
  await page.waitForFunction(({result})=>document.body.innerText.includes(result)||document.body.innerText.includes('Confirmation failed.')||!!document.querySelector('dialog[data-launcher-command-shortcut="true"][open]'),{result:expected[0]},{timeout})
  if(await review.count()){
    assert.ok((await review.innerText()).includes(title))
    await review.getByRole('button',{name:'Open Command',exact:true}).click()
  }
  for(const t of expected)await page.getByText(t,{exact:true}).waitFor({state:'visible',timeout})
  const actors=activeChildren();assert.equal(actors.length,1);assert.ok(!children.includes(actors[0]));children.push(actors[0])
  observations.push({name,answers:values,visible:expected,actor:actors[0]})
  await shot('confirmation-'+(reopened?'reopened-':'cold-')+name+'.png')
  await page.getByRole('button',{name:'Back to Search',exact:true}).click()
  await search.waitFor({state:'visible',timeout})
  const end=Date.now()+timeout
  while(activeChildren().length&&Date.now()<end)await delay(70,undefined,{signal})
  assert.deepEqual(activeChildren(),[])
 }
 let reset
 try {
  assert.deepEqual(fixtures.inspect(),fixtures.initial)
  await openCommand('show',[true,false])
  if(reopened){
   const local=page.locator('#launcher-local-extensions'),settings=page.locator('[aria-label="Raycast-Compatible Extensions"][data-user-raycast]')
   await local.click();await settings.waitFor({state:'visible',timeout})
   const selected=await page.evaluate(async()=>{const s=await window.tockteamLauncher.userRaycastState();return {id:s.selectedId,command:s.launch?.command,digest:s.digest}})
   assert.deepEqual(selected,{id:identity.installationId,command:'show',digest:identity.digest})
   await settings.getByRole('button',{name:'Reset Confirmation Dialogs',exact:true}).click()
   const text='Saved confirmation choices were reset for this command.'
   await settings.getByText(text,{exact:true}).waitFor({state:'visible',timeout})
   const values=fixtures.inspect();assert.deepEqual(values,{show:[null,null],peer:[false,true]})
   reset={command:'show',feedback:text,values}
   await shot('confirmation-reset-settings.png')
   await settings.getByRole('button',{name:'Back to Search',exact:true}).click()
   await search.waitFor({state:'visible',timeout})
   await openCommand('peer',[false,true])
   assert.deepEqual(fixtures.inspect(),values)
  }
  assert.equal(unexpectedPages.length,0);assert.equal(parent.pages().length,initialPages)
  const result={children,observations,reset:reset??null,reopened,additionalPages:unexpectedPages.length}
  const root=dirname(dirname(fixtures.fixture))
  const file=join(root,'proof-confirmation-'+(reopened?'reopened':'cold')+'.json')
  fs.writeFileSync(file,JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600,flush:true})
  return result
 }finally{parent.off('page',onPage)}
}
