import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'

test('a hidden pop-out page is not accepted as a shown native window', async () => {
  const {shownNativePopout}=await import(new URL('../scripts/tocktutor-native-flow-proof.mjs',import.meta.url).href)
  const hidden={id:2,focusable:false,primaryDisplayId:1}
  assert.equal(shownNativePopout([{id:1},hidden],[1]),null)
  const shown={...hidden,showAttempt:{visibleAfterReturn:true},firstShow:{displayId:1}}
  assert.deepEqual(shownNativePopout([{id:1},shown],[1]),shown)
  assert.throws(()=>shownNativePopout([{...shown,focusable:true}],[1]),/focus/u)
  assert.throws(()=>shownNativePopout([{...shown,firstShow:{displayId:2}}],[1]),/primary/u)
})

test('native export choices stay inside a fresh private run and reject unrelated dialogs', async context => {
  const { installNativeExportChoices } = await import(new URL('../scripts/tocktutor-native-flow-proof.mjs', import.meta.url).href)
  const root=realpathSync(mkdtempSync('/tmp/tocktutor-installed-proof.noindex-')),output=join(root,'native-output')
  mkdirSync(output,{mode:0o700});context.after(()=>rmSync(root,{recursive:true,force:true}))
  const electron={dialog:{showSaveDialog:async(..._args:unknown[])=>{throw Error('real dialog must not run')}}}
  const proof=installNativeExportChoices(electron,{root,output})
  assert.deepEqual(await electron.dialog.showSaveDialog({title:'导出 PDF',filters:[{name:'.pdf',extensions:['pdf']}]}),{canceled:false,filePath:join(output,'note.pdf')})
  await assert.rejects(electron.dialog.showSaveDialog({title:'Unexpected',filters:[]}),/unexpected/u)
  await assert.rejects(electron.dialog.showSaveDialog({title:'导出 PDF',filters:[{extensions:['pdf']}]}),/already/u)
  writeFileSync(join(output,'note.html'),'owned sentinel')
  await assert.rejects(electron.dialog.showSaveDialog({title:'导出 HTML',filters:[{extensions:['html']}]}),/existing/u)
  assert.equal(proof.nativeDialogExercised,false)
  assert.equal(proof.choices.length,1)
  const outside=realpathSync(mkdtempSync('/tmp/tocktutor-export-outside-'))
  context.after(()=>rmSync(outside,{recursive:true,force:true}))
  assert.throws(()=>installNativeExportChoices(electron,{root,output:outside}),/inside/u)
  const alias=join(root,'linked-output');symlinkSync(outside,alias)
  assert.throws(()=>installNativeExportChoices(electron,{root,output:alias}),/private directory/u)
})
