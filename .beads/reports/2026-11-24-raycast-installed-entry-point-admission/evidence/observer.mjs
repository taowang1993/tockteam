import assert from 'node:assert/strict'
import {setTimeout as delay} from 'node:timers/promises'

const title = 'Entry Point Admission Check'
const ready = 'Entry Point Admission Ready'
const refusal = 'Local OAuth refusal: OAuth provider registration is unavailable'
const tool = 'private-tool-check'
const provider = 'private-provider-check'
const timeout = 20000

async function installedState(page, installationId) {
  return page.evaluate(async id => {
    const state = await window.tockteamLauncher.userRaycastState()
    const row = state.installations?.find(item => item.id === id)
    return {selected:state.selectedId, command:state.launch?.command, digest:row?.digest,
      installed:row?.installed, enabled:row?.enabled, extensionId:row?.extension?.extensionId}
  }, installationId)
}

async function committedSearch(page, search, term, id) {
  const revision = await page.evaluate(() => Number(document.documentElement.dataset.launcherResultRevision || 0))
  await search.fill(term)
  await page.waitForFunction(({term, revision}) => document.querySelector('#launcher-search')?.value === term &&
    Number(document.documentElement.dataset.launcherResultRevision || 0) > revision, {term, revision}, {timeout})
  const rendered = await page.evaluate(({id}) => {
    const prefixes = ['user-raycast:' + id + ':', 'user-raycast-fallback:' + id + ':']
    return [...document.querySelectorAll('[data-result-id]')].map(e => e.dataset.resultId)
      .filter(result => prefixes.some(pre => result?.startsWith(pre)))
  }, {id})
  const bridge = await page.evaluate(async ({id, term}) => {
    const api = window.tockteamLauncher
    const {fuzziness, maxSearchResultItems, searchEngineId} = await api.getSurfaceSettings()
    const res = await api.search(term,{fuzziness,maxSearchResultItems,searchEngineId})
    const prefixes = ['user-raycast:' + id + ':', 'user-raycast-fallback:' + id + ':']
    const rows = res.sections.flatMap(section => section.items)
      .filter(item => prefixes.some(pre => item.id.startsWith(pre)))
      .map(({id,name,sourceExtension}) => ({id,name,sourceExtension}))
    return {resultSetId:res.resultSetId,rows,error:res.status.lastError || null}
  }, {id, term})
  assert.match(bridge.resultSetId,/^launcher-results:[1-9][0-9]{0,46}$/u)
  assert.equal(bridge.error,null,'The signed search response must be successful')
  assert.deepEqual(rendered.sort(),bridge.rows.map(row=>row.id).sort(),'Rendered and public command IDs differ')
  return {term, rendered, ...bridge}
}

export async function run(page, { fixtures, activeChildren, phase, shot, signal }) {
  signal.throwIfAborted()
  const {identity, setupEvidence} = fixtures
  assert.equal(identity.title,title)
  assert.deepEqual([identity.extensionId,identity.command],['entrypoint-admission-proof','show'])
  const manifest = setupEvidence.manifestAfterReopen
  assert.deepEqual(manifest.commands.map(c => c.name),['show'])
  assert.deepEqual(manifest.tools.map(t => t.name),[tool])
  assert.equal(manifest.ai.modelProvider,provider + '.js')
  assert.deepEqual(setupEvidence.inventoryCommandNames,['show'])
  const inventory = fixtures.install.inventory()
  assert.equal(inventory.enabled,true)
  assert.equal(inventory.candidate.digest,identity.digest)
  assert.deepEqual(inventory.commands.map(c => [c.command,c.mode]),[['show','view']])
  const state = await installedState(page,identity.installationId)
  assert.deepEqual(state,{selected:identity.installationId,command:'show',digest:identity.digest,
    installed:true,enabled:true,extensionId:identity.extensionId})
  assert.deepEqual(activeChildren(),[])
  const search = page.locator('#launcher-search')
  const id = 'user-raycast:'+identity.installationId+':show'
  phase('entrypoint-admission-ordinary-command')
  await search.fill(title)
  await page.locator('[data-result-id="'+id+'"][aria-selected="true"]').waitFor({state:'visible',timeout})
  await search.press('Enter')
  await page.getByText(ready,{exact:true}).waitFor({state:'visible',timeout})
  await page.getByText(refusal,{exact:true}).waitFor({state:'visible',timeout})
  const children = activeChildren()
  assert.equal(children.length,1)
  assert.equal(typeof children[0],'string')
  assert.ok(children[0].length>2)
  await shot('entrypoint-admission-ready.png')
  phase('entrypoint-admission-return-to-search')
  await page.getByRole('button',{name:'Back to Search',exact:true}).click()
  await search.waitFor({state:'visible',timeout})
  const deadline = Date.now()+timeout
  while(activeChildren().length && Date.now()<deadline) await delay(100,undefined,{signal})
  assert.deepEqual(activeChildren(),[])
  const searches = []
  // Change the text on each search, so a completed renderer revision witnesses each term.
  for (const term of [tool,provider,title]) {
    const result = await committedSearch(page,search,term,identity.installationId)
    for(const row of result.rows) assert.deepEqual(row,{id,name:title,sourceExtension:'User Extensions'})
    if(term===title) assert.equal(result.rows.length,1)
    searches.push(result)
  }
  assert.deepEqual(activeChildren(),[])
  phase('entrypoint-admission-exclusions-checked')
  return {identity,state,commands:['show'],tool,modelProvider:manifest.ai.modelProvider,searches,
    visible:[ready,refusal],openedFromSearch:true,children,childrenAfterBack:[],
    requestedExternalAuthorization:false,requestedTokenOperation:false}
}
