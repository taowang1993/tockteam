import assert from 'node:assert/strict'
import fs from 'node:fs'
import {hash} from 'node:crypto'
import {join} from 'node:path'
import {createRequire} from 'node:module'
const dir=import.meta.dirname, src="/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/build/source-export-cow", fixture="/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/trash-search-recovery.noindex-cnBJ6y/remaining-three.noindex-JZ2bkQ/background-return.noindex-RHtHvZ/batch-method-candidate/continuation-generator/generated-bound/fixture", repo="/Users/taowang/projects/tockteam"
const bind=JSON.parse(fs.readFileSync(join(dir,'binding.json')))
const old=await import(bind.oldSearch),fixed=await import(bind.helper.path)
assert.equal(hash('sha256',fs.readFileSync(bind.helper.path)),bind.helper.sha256)
assert.equal(hash('sha256',fs.readFileSync(bind.host.path)),bind.host.sha256)
const title=bind.title, legacy='Owned Trash Put Back Check'
assert.throws(()=>old.ownedSearchInputSource(title),/Unexpected search text/)
const {JSDOM}=createRequire(join(repo,'plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json'))('jsdom')
const page=new JSDOM('<!doctype html><html data-launcher-ready="true"><head><title>TockLauncher</title></head><body><input id="launcher-search"></body></html>',{pretendToBeVisual:true,runScripts:'outside-only'})
const entries=[],samples=[]
try{
 const field=page.window.document.querySelector('#launcher-search')
 field.getClientRects=()=>[{}]
 field.addEventListener('input',e=>entries.push({type:e.inputType,data:e.data,value:field.value,focused:page.window.document.activeElement===field}))
 for(const query of [title,'',title]) {
  const result=page.window.eval(fixed.ownedSearchInputSource(query))
  assert.equal(result.value,query);assert.ok(result.focused)
  assert.deepEqual(entries.at(-1),{type:'insertText',data:query,value:query,focused:true})
 }
 for(const other of [legacy,'Trash Three Restored Samples','Unexpected command'])assert.throws(()=>fixed.ownedSearchInputSource(other),/Unexpected search text/)
 for(const change of ['readonly','wrong-document','inert','disabled']){
  if(change==='readonly')field.readOnly=true
  if(change==='wrong-document')page.window.document.title='Unrelated'
  if(change==='inert')field.parentElement.setAttribute('inert','')
  if(change==='disabled')field.disabled=true
  assert.throws(()=>page.window.eval(fixed.ownedSearchInputSource(title)),/owned search field is unavailable|launcher search is not ready/)
  field.readOnly=field.disabled=false;page.window.document.title='TockLauncher';field.parentElement.removeAttribute('inert');samples.push(change)
 }
 assert.equal(entries.length,3)
}finally{page.window.close()}
const {UserRaycastInstall}=await import(repo+'/src/user-raycast-install.ts')
const {UserRaycastInstallCatalog}=await import(src+'/src/user-raycast-catalog.ts')
const {createUserRaycastLauncherSearch}=await import(src+'/src/user-raycast-launcher-search.ts')
const root=fs.mkdtempSync(join(dir,'inventory-')),st=fs.lstatSync(root)
let result
try{
 const copy=join(root,'fixture'),user=join(root,'user-data');fs.mkdirSync(copy,{mode:0o700});fs.mkdirSync(user,{mode:0o700})
 for(const [name,digest] of Object.entries(bind.fixture.files)){
  const bytes=fs.readFileSync(join(fixture,name));assert.equal(hash('sha256',bytes),digest)
  fs.writeFileSync(join(copy,name),bytes,{flag:'wx',mode:0o600})
 }
 const legacyRoot=join(user,'launcher/user-raycast-install'),inst=new UserRaycastInstall(legacyRoot),candidate=inst.prepare(copy,'show')
 assert.equal(candidate.title,title);assert.equal(candidate.digest,bind.fixture.candidateDigest);inst.approve(candidate.digest);inst.enable()
 const catalog=new UserRaycastInstallCatalog({legacyRoot,root:join(user,'launcher/user-raycast-catalog')})
 const search=createUserRaycastLauncherSearch(()=>catalog,{readFallbacks:()=>[],writeFallbacks:()=>{throw Error('Unexpected fallback change')}})
 const items=await search.loadIndexedItems()
 assert.deepEqual(items.map(row=>[row.id,row.name,row.sourceExtension]),[['user-raycast:legacy:show',title,'User Extensions']])
 result={originalFailed:true,newInput:entries,unrelatedQueriesRejected:3,unavailableSurfaceRefusals:samples,catalogTitle:items[0].name,catalogId:items[0].id,
  digest:candidate.digest,fixtureCodeExecuted:false,appStarted:false,trashCalls:0,priorDiagnosticSha256:'bf03325f02c5537b977bcc8fe3792c0a16a6264f53e5c5571165074c2a62ed70'}
}finally{
 const actual=fs.lstatSync(root);assert.deepEqual([actual.dev,actual.ino,actual.uid,fs.realpathSync(root)],[st.dev,st.ino,st.uid,root]);fs.rmSync(root,{recursive:true,force:false})
}
assert.ok(!fs.existsSync(root))
fs.writeFileSync(join(dir,'checked-search.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600})
console.log(JSON.stringify(result))
