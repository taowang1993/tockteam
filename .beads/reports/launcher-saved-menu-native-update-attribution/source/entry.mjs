import assert from 'node:assert/strict'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs'
import { createHash } from 'node:crypto'
const nativeProbe={"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-native-update-profile.noindex-WrBsT2/menu-native.node","bytes":609712,"sha256":"055b336eb52563b0219c7f784c5597b269ea814353c579743aff2bd9c73430b8","identity":{"dev":"16777234","ino":"534461458","uid":"501","mode":"33261","size":"609712","mtimeNs":"1794113056377877650","ctimeNs":"1794113056377928692"}}
const timingNames=["wire-decode","source-image","menu-build","status-item-allocation","menu-attachment","button-text","button-artwork","button-image-and-layout","bridge-return"]
function checkNativeProbe() {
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
function finishNativeTiming(addon, measurement) {
  checkNativeProbe()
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
const roster = {"path":"/Users/taowang/projects/tockteam/.cache/tockteam-user-raycast-roster-dd4d532b-36c7-42bd-b97d-bb980eb3ef52.noindex","dev":16777234,"ino":534461644,"uid":501,"mode":16832}
const moduleDirectory = "/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-3200587e-b991-413f-bbd4-466316a3cc19.noindex"
function checkRoster(){const stat=lstatSync(roster.path);assert.ok(stat.isDirectory());assert.equal(realpathSync(roster.path),roster.path);for(const key of ["dev","ino","uid","mode"])assert.equal(stat[key],roster[key])}
export async function runSavedMenuRestore(moduleRoot,nativePath,nativeImage,current){
 assert.equal(moduleRoot,moduleDirectory);checkRoster();assert.equal(process.type,"browser");checkNativeProbe()
 const timed = require(nativeProbe.path); assert.equal(timed.abiVersion,6); assert.equal(typeof timed.takeRestoreUpdateTimings,"function")
 const resources=createSnapshotResourceBoundary({readResources(){const sample=readSnapshotSystemResources(roster.path);assert.deepEqual(sample.failures,[]);return sample.values}})
 const catalog=new UserRaycastInstallCatalog({root:join(roster.path,"catalog"),legacyRoot:join(roster.path,"legacy")})
 const measurement=await measureElectronSavedMenus({createMenus:createUserRaycastDesktopMenus,catalog,probe,nativeImage,current,
   readSavedMenuBatch:jobs=>probe.readNative(jobs,jobs=>readUserRaycastMacMenuBatch(nativePath,jobs)),
   createNative:(click,tracking)=>createUserRaycastMacMenu(nativeProbe.path,click,tracking),
   resourceCheck(stage){checkRoster();resources.check(stage)}
 })
 return {...measurement,resources:resources.snapshots(),nativeUpdatePhases:finishNativeTiming(timed,measurement)}
}
