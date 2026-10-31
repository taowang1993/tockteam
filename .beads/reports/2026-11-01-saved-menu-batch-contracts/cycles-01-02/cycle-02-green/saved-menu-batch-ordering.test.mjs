import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { emitVariant } from './saved-menu-batch-variant.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repo = '/Users/taowang/projects/tockteam'
const button = title => ({ type:'root', props:{}, children:[{ type:'raycast-menu-bar', props:{ title, icon:'Circle' }, children:[] }] })
const nodeHash = jobs => jobs.map(spans => {
  const hash = createHash('sha256')
  for (const span of spans) hash.update(span)
  return hash.digest('hex')
})

function controllers(createMenus, catalog, ports) {
  const forbidden = () => { throw Error('Cold restoration must not execute a command') }
  return createMenus({ catalog, icon:bytes=>bytes, open:forbidden, send:forbidden, onTracking:forbidden,
    onError:error=>{throw error},
    createNative:()=>{
      const port = { closes:0 }; ports.push(port)
      return { update:()=>{}, close:()=>{port.closes++} }
    },
  })
}

// Install a controlled failure at the owned-member boundary only after ordinary
// discovery. The preceding disable is a public, creator-owned fixture mutation.
function finalBoundary(catalog, afterDisable) {
  const discover = catalog.iterateSavedMenuSnapshots.bind(catalog)
  const installation = catalog.installation.bind(catalog)
  let final = false, firstId, laterId
  catalog.iterateSavedMenuSnapshots = function* () {
    const ids = []
    for (const entry of discover()) { ids.push(entry.id); yield entry }
    assert.equal(ids.length, 2)
    ;[firstId, laterId] = ids
    installation(firstId).disable()
    afterDisable()
    final = true
  }
  catalog.installation = id => {
    if (final && id === laterId) throw Error('Injected later member failure')
    return installation(id)
  }
  return () => {
    final = false
    catalog.installation = installation
    catalog.iterateSavedMenuSnapshots = discover
    installation(firstId).enable()
  }
}

test('an earlier disabled saved menu keeps its result when a later member fails', async t => {
  const root = join(fileURLToPath(new URL('.', import.meta.url)), `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  mkdirSync(root, {mode:0o700}); chmodSync(root, 0o700)
  const source = join(root, 'private-src'); mkdirSync(source, {mode:0o700})
  let receipt, activeMenus, originalResult, derivedResult
  const ports = []
  try {
    const { UserRaycastInstallCatalog:OriginalCatalog } = await import(pathToFileURL(join(repo,'src/user-raycast-catalog.ts')))
    const { createUserRaycastDesktopMenus:createOriginalMenus } = await import(pathToFileURL(join(repo,'src/user-raycast-desktop-menus.ts')))
    const { fileIconPNG } = await import(pathToFileURL(join(repo,'tests/fixtures/user-raycast-file-icon.ts')))
    const icon = Buffer.from(fileIconPNG.split(',')[1], 'base64')
    const catalogRoot = join(root,'catalog'), legacyRoot = join(root,'legacy')
    const original = new OriginalCatalog({root:catalogRoot,legacyRoot})
    for (let index = 0; index < 2; index++) {
      const folder = join(root,`source-${String(index).padStart(3,'0')}`)
      mkdirSync(folder, {mode:0o700})
      writeFileSync(join(folder,'package.json'), JSON.stringify({name:`ordering-${index}`,title:`Ordering ${index}`,author:`Ordering Owner ${index}`,commands:[{name:'menu',mode:'menu-bar'}]}), {flag:'wx',mode:0o600})
      writeFileSync(join(folder,'menu.js'), "throw Error('Synthetic command must never run')", {flag:'wx',mode:0o600})
      writeFileSync(join(folder,'icon.png'), icon, {flag:'wx',mode:0o600})
      const candidate = await original.prepare(folder,'menu'), applied = await original.approve(candidate.digest)
      applied.install.enable()
      applied.install.activateMenu('menu',{},candidate.digest)
      applied.install.updateMenuButton(candidate.extensionId,'menu',candidate.digest,{},button(`Ordering Button ${index}`))
    }
    const variant = emitVariant({repoRoot:repo,directory:source})
    receipt = captureRosterFixture(root)
    assert.ok(receipt.totals.bytes < 1024*1024)
    activeMenus = controllers(createOriginalMenus,original,ports)
    assert.equal(await activeMenus.restore(),true)
    assert.equal(ports.length,2)
    activeMenus.close(); activeMenus = undefined
    assert.ok(ports.every(port=>port.closes===1)); ports.length=0

    const resetOriginal = finalBoundary(original,()=>{receipt=captureRosterFixture(root)})
    activeMenus = controllers(createOriginalMenus,original,ports)
    originalResult = await activeMenus.restore()
    assert.equal(originalResult,false)
    assert.equal(ports.length,0)
    activeMenus.close(); activeMenus=undefined
    resetOriginal(); receipt=captureRosterFixture(root)

    const { UserRaycastInstallCatalog:DerivedCatalog } = await import(pathToFileURL(join(source,'user-raycast-catalog.ts')))
    const { createUserRaycastDesktopMenus:createDerivedMenus } = await import(pathToFileURL(join(source,'user-raycast-desktop-menus.ts')))
    const derived = new DerivedCatalog({root:catalogRoot,legacyRoot,hashBatch:nodeHash})
    finalBoundary(derived,()=>{receipt=captureRosterFixture(root)})
    activeMenus = controllers(createDerivedMenus,derived,ports)
    let error
    try { derivedResult=await activeMenus.restore() } catch (caught) { error=caught }
    assert.equal(error,undefined,'A later member error must not replace the earlier disabled result')
    assert.equal(derivedResult,originalResult)
    assert.equal(ports.length,0)
  } finally {
    activeMenus?.close()
    assert.ok(ports.every(port=>port.closes===1))
    if (receipt) {
      assert.deepEqual(captureRosterFixture(root),receipt)
      const cleanup=removeRosterFixture(root,receipt)
      assert.equal(cleanup.removed,true)
      t.diagnostic(JSON.stringify({event:'ordering-fixture-cleanup',removed:true,bytes:receipt.totals.bytes,originalResult,derivedResult,published:ports.length}))
    } else console.error(`Incomplete fixture preserved without a cleanup receipt: ${root}`)
  }
})
