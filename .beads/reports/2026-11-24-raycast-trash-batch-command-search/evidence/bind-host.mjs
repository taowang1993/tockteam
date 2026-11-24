import assert from 'node:assert/strict'
import {hash} from 'node:crypto'
import fs from 'node:fs'
import {join} from 'node:path'
const dir=import.meta.dirname, boundary="/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/trash-search-recovery.noindex-cnBJ6y/remaining-three.noindex-JZ2bkQ/background-return.noindex-RHtHvZ/batch-method-candidate/continuation-generator/generated-bound", oldSearch="/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/trash-search-recovery.noindex-cnBJ6y/fill-owned-search.mjs"
const hostPath=join(boundary,'host/run-background-trash-batch-continuation.mjs'), bindingPath=join(boundary,'reviewed-binding.json')
const sha=b=>hash('sha256',b)
function pinned(p,h){assert.equal(fs.realpathSync(p),p);const b=fs.readFileSync(p);assert.equal(sha(b),h,p);return b}
function write(p,bytes){fs.writeFileSync(p,bytes,{flag:'wx',mode:0o600,flush:true});return {path:p,sha256:sha(fs.readFileSync(p))}}
function replace(s,from,to,count=1){assert.equal(s.split(from).length-1,count,from);return s.replaceAll(from,()=>to)}
const binding=JSON.parse(pinned(bindingPath,'adc2b6d0e889e26be3adfc10f68166d39ec6da293a72015672a539b04cef14df'))
const manifest=JSON.parse(pinned(join(boundary,'fixture/package.json'),binding.fixture.files['package.json']))
const title=binding.selection.title
assert.equal(title,'Finish Recovered Trash Batch');assert.equal(manifest.title,title);assert.equal(manifest.name,binding.selection.extensionId)
assert.deepEqual(manifest.commands,[{name:'show',title,mode:'view'}])
const hist='Owned Trash Put Back Check'
const before=pinned(oldSearch,'527b6ff521684b5cb036f444948c057797b2dd72f6b5fb09c53fe51839559d34').toString()
const original=await import(oldSearch);assert.throws(()=>original.ownedSearchInputSource(title),/Unexpected search text/)
const newSearch=write(join(dir,'batch-search.mjs'),replace(before,"const commandName = '"+hist+"'","const commandName = "+JSON.stringify(title)))
let host=pinned(hostPath,'007d472b3aaef6867a3e2cb82bb9cc1bae90f1f57d64a42b78c71948a83e9ffb').toString()
host=replace(host,oldSearch,newSearch.path,2)
host=replace(host,'527b6ff521684b5cb036f444948c057797b2dd72f6b5fb09c53fe51839559d34',newSearch.sha256)
host=replace(host,"    selection: { name: 'Finish Recovered Trash Batch', id: EXPECTED_SELECTION_ID },","    selection: { name: suppliedBinding.selection.title, id: EXPECTED_SELECTION_ID },")
host=replace(host,'  const helper = await import(pathToFileURL(SOURCE_HELPER).href)',"  assert.equal(typeof ownedSearchInputSource(suppliedBinding.selection.title), 'string', 'Bound search must accept the reviewed command before any app launches')\n  const helper = await import(pathToFileURL(SOURCE_HELPER).href)")
const newHost=write(join(dir,'run-batch.mjs'),host)
const receipt={title,source:hostPath,originalHostSha256:sha(fs.readFileSync(hostPath)),oldSearch,oldSearchSha256:sha(fs.readFileSync(oldSearch)),beforeFailed:true,fixture:binding.fixture,reviewedBindingSha256:sha(fs.readFileSync(bindingPath)),helper:newSearch,host:newHost}
write(join(dir,'binding.json'),JSON.stringify(receipt,null,2)+'\n')
console.log(JSON.stringify({title:newSearch.path,host:newHost,originalRejectedCommand:true}))
