import assert from 'node:assert/strict'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs'
import { createHash } from 'node:crypto'
const nativeVariants={"variable":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-native-width-variable-verified.noindex-GHhI7I/menu-native.node","bytes":610512,"sha256":"ad5e3fd2d35383946981d07abab55f7a76b570bc6f671c43d3c2f4f6994f3479","identity":{"dev":"16777234","ino":"534577728","uid":"501","mode":"33261","size":"610512","mtimeNs":"1794114707631152315","ctimeNs":"1794114707631228940"}},"fixed":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-native-width-fixed-verified.noindex-g6nmiQ/menu-native.node","bytes":610528,"sha256":"a7cbf88f6c1c94979e86ad05afa8e49dd0c09ea9ae87eab2206bc65139bcbc7e","identity":{"dev":"16777234","ino":"534577727","uid":"501","mode":"33261","size":"610528","mtimeNs":"1794114707631170731","ctimeNs":"1794114707631244940"}}}
const timingNames=["wire-decode","source-image","menu-build","status-item-allocation","menu-attachment","button-text","button-artwork","button-image-and-layout","bridge-return"]
function checkNativeProbe(nativeProbe) {
  assert.equal(realpathSync(nativeProbe.path),nativeProbe.path)
  assert.ok(nativeProbe.bytes>0&&nativeProbe.bytes<=8*1024*1024)
  const check = stat => assert.ok(stat.isFile()&&stat.nlink===1n&&Object.entries(nativeProbe.identity).every(([key,expected])=>String(stat[key])===expected))
  const fd = openSync(nativeProbe.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  try {
    check(fstatSync(fd,{bigint:true}))
    const bytes=Buffer.alloc(nativeProbe.bytes+1)
    let length=0
    while(length<bytes.length){const size=readSync(fd,bytes,length,bytes.length-length,null);if(!size)break;length+=size}
    assert.equal(length,nativeProbe.bytes)
    assert.equal(createHash('sha256').update(bytes.subarray(0,length)).digest('hex'),nativeProbe.sha256)
    check(fstatSync(fd,{bigint:true}))
  } finally { closeSync(fd) }
  check(lstatSync(nativeProbe.path,{bigint:true}))
}
function finishNativeTiming(addon, measurement, nativeProbe) {
  checkNativeProbe(nativeProbe)
  const rows=addon.takeRestoreUpdateTimings()
  assert.equal(rows.length,64)
  const totals=timingNames.map(()=>0)
  for(const [index,row] of rows.entries()){
    assert.ok(Array.isArray(row)&&row.length===timingNames.length&&row.every(ns=>Number.isSafeInteger(ns)&&ns>=0))
    const duration=row.reduce((sum,ns)=>sum+ns,0)/1e6
    assert.ok(duration>0&&duration<=measurement.buttons[index].updateMs+0.2)
    row.forEach((ns,phase)=>{totals[phase]+=ns})
  }
  const phases=Object.fromEntries(timingNames.map((name,index)=>[name,totals[index]/1e6]))
  const measuredMs=totals.reduce((sum,ns)=>sum+ns,0)/1e6
  const wrapperUpdateMs=measurement.buttons.reduce((sum,button)=>sum+button.updateMs,0)
  assert.ok(measuredMs<=wrapperUpdateMs+0.5)
  return { addonSha256:nativeProbe.sha256,timingNames,rows,phases,measuredMs,wrapperUpdateMs }
}
import { join } from 'node:path'
import * as probe from './product-restore-timing.mjs'
import { createUserRaycastDesktopMenus } from './user-raycast-desktop-menus.ts'
import { measureElectronSavedMenus } from './measure.mjs'
import { UserRaycastInstallCatalog } from "/Users/taowang/projects/tockteam/src/user-raycast-catalog.ts"
import { createUserRaycastMacMenu, readUserRaycastMacMenuBatch } from "/Users/taowang/projects/tockteam/src/user-raycast-mac-menu.ts"
import { createSnapshotResourceBoundary } from "/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-resources.mjs"
import { readSnapshotSystemResources } from "/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-system-sampler.mjs"
const roster = {"path":"/Users/taowang/projects/tockteam/.cache/tockteam-user-raycast-roster-b97275fd-515b-43cf-80bb-7c4a3f625d50.noindex","dev":16777234,"ino":534524636,"uid":501,"mode":16832}
const moduleDirectory = "/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-5b7e9b1d-5945-4d76-b443-05de9224f6fa.noindex"
function checkRoster(){const stat=lstatSync(roster.path);assert.ok(stat.isDirectory());assert.equal(realpathSync(roster.path),roster.path);for(const key of ["dev","ino","uid","mode"])assert.equal(stat[key],roster[key])}
function canonicalState(state) {
  return [state.title,state.tooltip,state.enabled,state.length,state.image,state.imagePosition,state.lineBreak,state.rows]
}
export async function runSavedMenuRestore(moduleRoot,nativePath,nativeImage,current){
  assert.equal(moduleRoot,moduleDirectory)
  assert.equal(process.type,'browser')
  checkRoster()
  const resources=createSnapshotResourceBoundary({readResources(){
    const sample=readSnapshotSystemResources(roster.path)
    assert.deepEqual(sample.failures,[])
    return sample.values
  }})
  const loaded = Object.fromEntries(Object.entries(nativeVariants).map(([role,artifact])=>{
    checkNativeProbe(artifact)
    const addon=require(artifact.path)
    assert.equal(addon.abiVersion,6)
    assert.equal(typeof addon.takeRestoreUpdateTimings,'function')
    return [role,addon]
  }))
  const order=['variable','fixed','fixed','variable']
  const runs=[],differences=[]
  let reference
  for(const [index,role] of order.entries()){
    assert.equal(current(),true)
    checkRoster()
    if(index){
      await new Promise(resolve=>setTimeout(resolve,150))
      probe.resetForWidthComparison()
    }
    const catalog=new UserRaycastInstallCatalog({root:join(roster.path,'catalog'),legacyRoot:join(roster.path,'legacy')})
    const nativeProbe=nativeVariants[role]
    const measurement=await measureElectronSavedMenus({createMenus:createUserRaycastDesktopMenus,catalog,probe,nativeImage,current,
      readSavedMenuBatch:jobs=>probe.readNative(jobs,jobs=>readUserRaycastMacMenuBatch(nativePath,jobs)),
      createNative:(click,tracking)=>createUserRaycastMacMenu(nativeProbe.path,click,tracking),
      resourceCheck(stage){checkRoster();resources.check(stage)}
    })
    const nativeTiming=finishNativeTiming(loaded[role],measurement,nativeProbe)
    const states=measurement.buttons.map(({nativeState})=>canonicalState(nativeState)).sort(([a],[b])=>a.localeCompare(b))
    if(!reference)reference=states
    else for(const [row,value] of states.entries()){
      if(JSON.stringify(value)!==JSON.stringify(reference[row]))differences.push({run:index,role,title:value[0],first:reference[row],value})
    }
    const nativeWidths=measurement.buttons.map(({title,nativeState})=>({title,requested:nativeState.requestedLength,length:nativeState.length,writes:nativeState.lengthWrites}))
    const initiallyAtFinalWidth=nativeWidths.filter(row=>row.requested===row.length&&row.writes===0).length
    const lengthWrites=nativeWidths.reduce((sum,row)=>sum+row.writes,0)
    if(role==='variable')assert.equal(initiallyAtFinalWidth,0)
    assert.equal(lengthWrites,role==='fixed'?0:64)
    if(role==='variable')assert.ok(nativeWidths.every(row=>row.requested===-1&&row.writes===1))
    const widths=nativeWidths.map(row=>row.length)
    const buttons=measurement.buttons.map(({title,wireSha256,closeAttempts})=>({title,wireSha256,closeAttempts}))
    runs.push({index,role,buttons,nativeWidths,initiallyAtFinalWidth,lengthWrites,widthRange:[Math.min(...widths),Math.max(...widths)],
      stateSha256:createHash('sha256').update(JSON.stringify(states)).digest('hex'),callbacks:measurement.callbacks,nativeTiming,
      beforeCloseReadbackMs:measurement.buttons.reduce((sum,row)=>sum+row.beforeCloseReadbackMs,0),
      timings:measurement.timing,gapThroughReadbackAndTeardownMs:measurement.maxEventLoopGapThroughTeardownMs})
  }
  return {restored:true,order,runs,nativeStateParity:differences.length===0,differences,referenceNativeState:reference,resources:resources.snapshots()}
}
