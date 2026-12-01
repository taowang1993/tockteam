import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fingerprintMacBundle, fingerprintMacBundleFile } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'

export const product = '29422c838435575bbc2dabfad1957a5f5e38bcc4'
export const packageFact = Object.freeze({"path":"/private/var/tmp/tockteam-submenu-package.noindex-oNWQCSTQ/package/signed-package.json","bytes":3775,"sha256":"e8d2afd304f9c756b8f68d8ee53c4e1a0065c95666808082dedf1247d3b2c613"})
export const sourceProof = Object.freeze({"revision":"29422c838435575bbc2dabfad1957a5f5e38bcc4","path":".beads/reports/2026-12-02-raycast-action-submenu-focus/proof.json","bytes":3441,"sha256":"8e392fcc794dfb01c16e4c280ee10f6b833e3103f65bec417a2880112bf25fba"})
export const acceptedBuild = Object.freeze({"path":"/private/var/tmp/tockteam-submenu-package.noindex-oNWQCSTQ/accepted-build.json","bytes":41923,"sha256":"7fc79fec09f770f5115d7e9dc8fc4cd903c03030ca0ce6485f317ba993df10a7"})
export const archiveSha256 = 'e29c231dc696764604fcebebb6a09f9a68fb5ccce2dd7f17cb513d57260ed661'
export const bundleSha256 = '903743760fd35694aec79427e1ba835d6d7bbccfc29495e2b317b612ed56ef94'
const repo="/Users/taowang/projects/tockteam",baseProduct="c6c4b2d30f6f2b1e49de1e35a432516306ce0dfe"
const baseReceipt={"path":"/private/var/tmp/tockteam-action-icon-package.noindex-OvepUN/package/signed-package.json","bytes":3795,"sha256":"ee001a51254322f014307de85518a3c4367ac14419fc449529bd0945f08256fe"}
const sha=b=>createHash('sha256').update(b).digest('hex')
function stable(path,ref) {
 const before=lstatSync(path,{bigint:true})
 assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.nlink===1n&&before.size<=64n*1024n*1024n)
 const bytes=readFileSync(path),after=lstatSync(path,{bigint:true})
 for(const k of ['dev','ino','size','mtimeNs','ctimeNs','uid','mode','nlink']) assert.equal(after[k],before[k],path)
 if(ref) assert.deepEqual([bytes.length,sha(bytes)],[ref.bytes,ref.sha256],path)
 return bytes
}
function tracked(ref) {
 const bytes=execFileSync('/usr/bin/git',['--no-optional-locks','-C',repo,'show',ref.revision+':'+ref.path],{timeout:10000,maxBuffer:256*1024})
 assert.deepEqual([bytes.length,sha(bytes)],[ref.bytes,ref.sha256],ref.path)
 return bytes
}
export function readSourceProof() {
 const bytes=tracked(sourceProof),p=JSON.parse(bytes)
 assert.deepEqual([p.schema,p.signedBaselineProduct,p.typescript,p.focusedTests,p.liveAcceptance,p.wholeGoalComplete],
  ['tockteam-action-submenu-focus-source/v1',baseProduct,'passed',53,false,false])
 assert.deepEqual(p.changes.map(x=>x.path),['src/user-raycast-action-panel.ts','tests/user-raycast-action-panel-submenus.test.ts'])
 for(const fact of p.changes) tracked({...fact,revision:sourceProof.revision})
 const b=stable(acceptedBuild.path,acceptedBuild), build=JSON.parse(b)
 assert.deepEqual([build.schema,build.candidate,build.identicalOutputs,build.fullReleaseAccepted],
  ['tockteam-action-submenu-reproducible-build/v1',product,true,false])
 return bytes
}
export function readArchivedMatrixPackage(path,digest) {
 assert.deepEqual([path,digest],[packageFact.path,packageFact.sha256])
 const raw=stable(path,packageFact),r=JSON.parse(raw)
 assert.deepEqual([r.schema,r.product,r.baseProduct],['tockteam-action-submenu-renderer-signed-package/v1',product,baseProduct])
 assert.deepEqual([r.signatureVerified,r.adHoc,r.installed,r.launched,r.notarized,r.published,r.normalReleaseSigningVerified,r.fullReleaseAccepted],
 [true,true,false,false,false,false,false,false])
 assert.deepEqual([r.archive.bytes,r.archive.sha256,r.bundle.sha256],[37362498,archiveSha256,bundleSha256])
 assert.deepEqual([r.archiveMembersChecked,r.declaredSchemes],[3896,['tockteam','tocktutor']])
 assert.deepEqual(r.members.map(x=>x.name),['dist/launcher.js','dist/launcher.js.map'])
 assert.deepEqual([r.baseReceipt.path,r.baseReceipt.bytes,r.baseReceipt.sha256],[baseReceipt.path,baseReceipt.bytes,baseReceipt.sha256])
 stable(baseReceipt.path,baseReceipt)
 assert.deepEqual([r.build.path,r.build.bytes,r.build.sha256],[acceptedBuild.path,acceptedBuild.bytes,acceptedBuild.sha256])
 const built=JSON.parse(stable(acceptedBuild.path,acceptedBuild))
 assert.deepEqual([built.schema,built.candidate,built.identicalOutputs,built.fullReleaseAccepted],
 ['tockteam-action-submenu-reproducible-build/v1',product,true,false])
 const app=r.app
 assert.equal(app,r.appIdentity.path);assert.equal(realpathSync(app),app)
 const stat=lstatSync(app,{bigint:true})
 assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===BigInt(process.getuid()))
 assert.deepEqual(r.appIdentity,{path:app,dev:String(stat.dev),ino:String(stat.ino),uid:String(stat.uid),mode:Number(stat.mode&0o777n)})
 const executable=join(app,'Contents/MacOS/TockTeam Desktop')
 assert.ok(lstatSync(executable).isFile()&&realpathSync(executable)===executable)
 const asarPath=join(app,'Contents/Resources/app.asar')
 assert.equal(r.archive.path,asarPath)
 assert.deepEqual(fingerprintMacBundleFile(asarPath),{bytes:r.archive.bytes,sha256:archiveSha256})
 assert.deepEqual(fingerprintMacBundle(app),r.bundle)
 const plist=join(app,'Contents/Info.plist')
 assert.deepEqual([r.infoPlist.path,r.infoPlist.bytes,r.infoPlist.sha256],[plist,4697,'ade1d5a32a3b4a2f619896302c8f3b658259a05612e0a0b33f0adade0e4fe36c'])
 const extract=(key,format)=>execFileSync('/usr/bin/plutil',['-extract',key,format,'-o','-',plist],{encoding:'utf8',timeout:5000,maxBuffer:16384}).trim()
 assert.equal(extract('CFBundleIdentifier','raw'),'ai.deepseek.tockteam-desktop')
 assert.equal(extract('CFBundleShortVersionString','raw'),'0.1.14')
 assert.deepEqual(JSON.parse(extract('CFBundleURLTypes','json')).flatMap(x=>x.CFBundleURLSchemes).sort(),['tockteam','tocktutor'])
 return {work:dirname(path),privateApp:app,executable,asarPath,asarSha256:archiveSha256,bundle:r.bundle,
  inspection:{appPath:asarPath,appId:'ai.deepseek.tockteam-desktop',version:'0.1.14',electron:{architecture:r.architecture}},
  built:true,signatureVerified:true,adHoc:true,installed:false,launched:false}
}
