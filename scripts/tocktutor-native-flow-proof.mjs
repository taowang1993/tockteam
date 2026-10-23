// Native action verification reuses the current private installed app and its
// authenticated bridge. Only the OS save-dialog choice is injected.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { executeSurface, pngDimensions, selectSurfaces } from './capture-tocktutor.mjs'

// Self-contained so the owned pre-entry inspector can serialize this function.
export function installNativeExportChoices(electron, {root,output}, writeProof) {
  const fs=process.getBuiltinModule('fs'),path=process.getBuiltinModule('path')
  const inside=(base,leaf)=>{const relative=path.relative(base,leaf);return relative!==''&&relative!=='..'&&!relative.startsWith('../')&&!path.isAbsolute(relative)}
  const verify=directory=>{
    const stat=fs.lstatSync(directory)
    if(fs.realpathSync(directory)!==directory||!stat.isDirectory()||stat.uid!==process.getuid()||(stat.mode&0o777)!==0o700)throw Error('Export fixture needs an owned private directory')
  }
  verify(root);verify(output)
  if(path.dirname(root)!==fs.realpathSync('/tmp')||!path.basename(root).startsWith('tocktutor-installed-proof.noindex-')||!inside(root,output))throw Error('Export choices must stay inside the private run')
  const proof={nativeDialogExercised:false,choices:[]},used=new Set()
  electron.dialog.showSaveDialog=async(...args)=>{
    verify(root);verify(output)
    const options=args.at(-1),extension=options?.title==='导出 PDF'?'pdf':options?.title==='导出 HTML'?'html':null
    if(!extension||JSON.stringify(options.filters?.[0]?.extensions)!==JSON.stringify([extension]))throw Error('unexpected native save dialog')
    if(used.has(extension))throw Error('Export choice already used')
    const filePath=path.join(output,`note.${extension}`)
    if(fs.existsSync(filePath))throw Error('Refusing existing export destination')
    used.add(extension);proof.choices.push({extension,filePath,choiceInjected:true});writeProof?.(proof)
    return {canceled:false,filePath}
  }
  writeProof?.(proof)
  return proof
}

export function shownNativePopout(windows,priorIds) {
  const fresh=windows.filter(window=>!priorIds.includes(window.id))
  if(fresh.length!==1||!fresh[0].firstShow)return null
  const window=fresh[0]
  assert.equal(window.focusable,false,'Pop-out can take focus')
  assert.equal(window.firstShow.displayId,window.primaryDisplayId,'Pop-out is not on the primary display')
  assert.equal(window.showAttempt?.visibleAfterReturn,true,'Pop-out has no visible show result')
  return window
}

export async function verifyInstalledNativeActions(page,{plan,output,budget,onNavigation=()=>{},captureRoot,readWindows,observe}) {
  const evidence={popout:false,exports:[],captures:[],nativeDialogExercised:false}
  await executeSurface(page,selectSurfaces('reviews')[0],{plan,budget,capture:async()=>{},onNavigation})
  const actions=page.getByRole('group',{name:'Desktop Note Actions',exact:true})
  await actions.waitFor()
  const priorIds=readWindows().map(window=>window.id)
  let observer
  const [popout]=await Promise.all([page.context().waitForEvent('page',{timeout:10000}).then(page=>{observer=observe(page);return page}),actions.getByRole('button',{name:'Open Pop-Out',exact:true}).click()])
  await popout.waitForURL(url=>decodeURIComponent(url.pathname)==='/tocktutor/comparison.md')
  await popout.getByText('Markdown Rendering Lab',{exact:false}).first().waitFor()
  const source=popout.locator('.tocktutor-source-surface .cm-content:visible').first()
  if(await source.isVisible())await source.press('Meta+End')
  await popout.getByText('Installed reopen verification.',{exact:false}).first().waitFor()
  const deadline=Date.now()+5000
  while(!(evidence.nativePopoutWindow=shownNativePopout(readWindows(),priorIds))){budget();assert.ok(Date.now()<deadline,'Pop-out never became visible');await new Promise(resolve=>setTimeout(resolve,50))}
  const state=await popout.evaluate(()=>({route:location.pathname,kind:window.dshDesktop?.windowKind,node:typeof window.require,scheme:document.documentElement.style.colorScheme,skin:document.documentElement.dataset.tockteamSkin??null,bodySkin:document.body.dataset.tockteamSkin??null,visibility:document.visibilityState}))
  assert.deepEqual(state,{route:'/tocktutor/comparison.md',kind:'note-popout',node:'undefined',scheme:'dark',skin:null,bodySkin:null,visibility:'visible'})
  const cdp=await popout.context().newCDPSession(popout)
  try {
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false})
    await popout.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'})
    await popout.evaluate(()=>document.fonts.ready)
    const geometry=await popout.evaluate(()=>[innerWidth,innerHeight,devicePixelRatio]);assert.deepEqual(geometry,[1512,949,2])
    const mode=await popout.evaluate(()=>document.querySelector('.cm-content')?'source':document.querySelector('.ProseMirror')?'live-preview':'reading')
    const bytes=await popout.screenshot({type:'png',fullPage:false,animations:'disabled',scale:'device'})
    assert.deepEqual(pngDimensions(bytes),[3024,1898])
    const file='native-popout.png';writeFileSync(join(captureRoot,file),bytes,{mode:0o600,flag:'wx'})
    evidence.captures.push({file,path:join(captureRoot,file),sha256:createHash('sha256').update(bytes).digest('hex'),pixels:[3024,1898],geometry,state,mode,rendererGeometryEmulated:true})
  } finally {await cdp.detach()}
  await observer.check();observer.stop();evidence.popoutBrowser=observer.evidence
  await Promise.all([popout.waitForEvent('close',{timeout:10000}),actions.getByRole('button',{name:'Close Pop-Out',exact:true}).click()])
  evidence.popout=true
  for(const [label,extension] of [['Export PDF','pdf'],['Export HTML','html']]) {
    budget();await actions.getByRole('button',{name:label,exact:true}).click()
    await actions.getByRole('status').getByText('Note exported.',{exact:true}).waitFor()
    const path=join(output,`note.${extension}`);assert.ok(existsSync(path))
    const bytes=readFileSync(path)
    if(extension==='pdf')assert.ok(bytes.subarray(0,5).equals(Buffer.from('%PDF-'))&&bytes.length>1000)
    else {assert.match(bytes.toString(),/Installed reopen verification\./u);assert.doesNotMatch(bytes.toString(),/<script\b/iu)}
    evidence.exports.push({format:extension,path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')})
  }
  return evidence
}

export async function verifyInstalledCredentialIpc(page,{plan,budget,onNavigation=()=>{}}) {
  const ref='TOCKTUTOR_REVIEW_API_KEY',expected='disposable-native-ipc-fixture'
  const deniedOutsideSettings=await page.evaluate(async ref=>{
    try {await window.dshDesktop.revealSavedModelKey(ref);return false} catch {return true}
  },ref)
  assert.equal(deniedOutsideSettings,true)
  await executeSurface(page,selectSurfaces('settings')[0],{plan,budget,capture:async()=>{},onNavigation})
  const result=await page.evaluate(async({ref,expected})=>({
    savedKeyMatched:await window.dshDesktop.revealSavedModelKey(ref)===expected,
    absentKeyIsNull:await window.dshDesktop.revealSavedModelKey('ABSENT_REVIEW_API_KEY')===null,
    invalidReferenceDenied:await window.dshDesktop.revealSavedModelKey('../.env').then(()=>false,()=>true),
  }),{ref,expected})
  assert.deepEqual(result,{savedKeyMatched:true,absentKeyIsNull:true,invalidReferenceDenied:true})
  return {deniedOutsideSettings,...result,realCredentialsUsed:false,keychainUsed:false}
}
