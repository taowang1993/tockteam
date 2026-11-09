import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import childProcess, { execFileSync, type ChildProcess } from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { createUserRaycastApplicationReader, type NativeApplicationRequest } from '/Users/taowang/projects/tockteam/src/user-raycast-applications.ts'
import { hasOwnedChildRetired } from '/Users/taowang/projects/tockteam/src/user-raycast-process.ts'
import { UserRaycastInstall } from '/Users/taowang/projects/tockteam/src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '/Users/taowang/projects/tockteam/src/user-raycast-manager.ts'

const repo = '/Users/taowang/projects/tockteam'
const packageRoot = join(repo, '.cache/raycast-private-mac-package.noindex-5quRbP')
const receiptPath = join(packageRoot, 'result.json')
const receiptDigest = '4493e52e5b5b6805e223bd8d670efbeba77193792700357e591e15a2e5400938'
const archiveDigest = 'c20978e9cc058aaf40f7287312f359a222508a722344ab85af1a7ba94c4edd3d'
const appBundle = join(packageRoot, 'output/mac-arm64/TockTeam Desktop.app')
const resources = join(appBundle, 'Contents/Resources')
const runtime = join(resources, 'app.asar.unpacked/dist/user-raycast')
const artifact = join(resources, 'app.asar.unpacked/dist/trusted-raycast/artifact.tar')
const nodePath = join(resources, 'node-runtime/bin/node')
const applicationsHelper = join(runtime, 'applications-helper')
const payload = [
  [receiptPath, receiptDigest],
  [join(resources, 'app.asar'), archiveDigest],
  [join(runtime, 'api.mjs'), 'ec3ce6b1ccf9bf91ec193f5832c98f74efffc23bd7a9784f449a4deaeb5f1dab'],
  [join(runtime, 'child.mjs'), '7a309747c3f4e5d1b46aa9467a74fadb3c01885c85e98494ffb610c59ad92070'],
  [nodePath, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'],
  [artifact, '7a27b1a75d4ee978fab04281dd93e187a6c32fd1de5de1f01eb66ce7682ea3ac'],
  [applicationsHelper, '052f644f434691d9a561678cee2e52d0d5260b0df2f718c62284b41d7b4d1498'],
] as const
function checkPackage() {
  return payload.map(([path, sha256]) => {
    assert.equal(realpathSync(path), path)
    const before = lstatSync(path, { bigint: true })
    assert.ok(before.isFile() && before.uid === BigInt(process.getuid!()))
    const bytes = readFileSync(path)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), sha256, path)
    const after = lstatSync(path, { bigint: true })
    assert.deepEqual([after.ino, after.size, after.ctimeNs], [before.ino, before.size, before.ctimeNs])
    if (path === receiptPath) {
      const receipt = JSON.parse(bytes.toString())
      assert.deepEqual([receipt.built, receipt.signatureVerified, receipt.launched, receipt.installed], [true, true, false, false])
      assert.equal(receipt.privateApp, appBundle)
      assert.equal(receipt.inspection.archive.sha256, archiveDigest)
    }
    return { path, sha256, inode: String(after.ino), bytes: bytes.length }
  })
}

const catalogName = 'Synthetic Catalog'
const name = 'Catalog Fixture', localizedName = 'Café Fixture', bundleId = 'invalid.fixture.owned.catalog'
const info = '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict>'
  + '<key>CFBundleName</key><string>' + name + '</string>'
  + '<key>CFBundleDisplayName</key><string>' + localizedName + '</string>'
  + '<key>CFBundleIdentifier</key><string>' + bundleId + '</string>'
  + '<key>CFBundlePackageType</key><string>APPL</string>'
  + '<key>FixturePadding</key><string>' + 'a'.repeat(70000) + '</string></dict></plist>'

function safeHost() {
  const comm=execFileSync('/bin/ps',['-axo','comm='],{encoding:'utf8',timeout:5000,maxBuffer:2*1024*1024})
    .split('\n').map(row=>row.trim())
  assert.ok(!comm.some(path=>path.split('/').at(-1)==='SecurityAgent'),'SecurityAgent appeared')
  assert.ok(!comm.some(path=>path.includes('/raycast-packaged-desktop.noindex-')),'An Electron proof is active')
}

test('signed SDK and native application helper read an owned synthetic catalog', { timeout: 45000 }, async t => {
  assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
  assert.equal(process.version, 'v24.20.0')
  assert.equal(process.env.HOME, '/Users/taowang')
  assert.equal(process.cwd(), repo)
  const temp = process.env.TMPDIR!
  assert.match(temp, /^\/private\/tmp\/tockteam-signed-app-catalog-[A-Za-z0-9]+$/u)
  assert.equal(realpathSync(temp), temp)
  assert.equal(lstatSync(temp).mode, 0o40700)
  assert.deepEqual(readdirSync(temp), [])
  const pins = checkPackage()
  safeHost()

  const root = mkdtempSync(join(temp,'owned-')), inode = lstatSync(root).ino
  const apps=join(root,catalogName), appPath=join(apps,'Fixture & Café.app'), contents=join(appPath,'Contents')
  const linkedPath=join(root,'Owned Link.app'), linkedContents=join(linkedPath,'Contents')
  const appPlist=join(contents,'Info.plist'), linkPlist=join(linkedContents,'Info.plist')
  const expected={name,path:appPath,localizedName,bundleId}
  const expectedInputs: NativeApplicationRequest[]=[
    {kind:'info',path:appPath}, {kind:'info',path:linkedPath}, {kind:'all',roots:[apps,apps]},
  ]
  const delivered: NativeApplicationRequest[]=[]
  const actors: Array<{ role: 'native'|'command'; child:ChildProcess; close?:{code:number|null;signal:NodeJS.Signals|null} }>=[]
  const realSpawn=childProcess.spawn
  let commandStarts=0,nativeStarts=0
  childProcess.spawn=function (...args:unknown[]):ChildProcess {
    safeHost()
    const [file,argv,options]=args as [string,string[],{cwd?:string;detached?:boolean;shell?:boolean}]
    assert.equal(options.detached,true)
    const role=file===applicationsHelper?'native':'command'
    if(role==='native') {
      assert.deepEqual(argv,[])
      assert.equal(options.shell,false)
      assert.ok(++nativeStarts<=expectedInputs.length)
    } else {
      assert.equal(file,nodePath)
      assert.equal(++commandStarts,1)
      assert.ok(options.cwd?.startsWith(temp+'/tockteam-user-raycast-'))
      assert.deepEqual(argv,[join(options.cwd!,'child.mjs')])
    }
    const child=Reflect.apply(realSpawn,childProcess,args) as ChildProcess
    const actor: (typeof actors)[number]={role,child}
    actors.push(actor)
    child.once('close',(code,signal)=>{actor.close={code,signal}})
    if(role==='native') {
      const end=child.stdin!.end
      child.stdin!.end=function (chunk:unknown,...args:unknown[]) {
        assert.equal(typeof chunk,'string')
        const request=JSON.parse(chunk as string)
        assert.deepEqual(request,expectedInputs[delivered.length])
        delivered.push(request)
        return Reflect.apply(end,this,[chunk,...args])
      } as typeof end
    }
    return child
  } as typeof childProcess.spawn
  syncBuiltinESMExports()
  const reader=createUserRaycastApplicationReader({helperPath:applicationsHelper,roots:()=>[apps,apps]})
  const frames:UserRaycastMessage[]=[], errors:Error[]=[]
  const owner={webContentsId:81}, install=new UserRaycastInstall(join(root,'installed'))
  let denied=0, publicReads=0, securityStop:unknown
  const deny=()=>{denied++;throw Error('Fixture effect is prohibited')}
  const manager=new UserRaycastManager({
    install,runtime,nodePath,artifact,copyText:deny,openApplication:deny,openFile:deny,openWebURL:deny,showInFinder:deny,trashPaths:deny,
    applicationLookupForSession(actual,mode){
      assert.deepEqual(actual,owner)
      assert.equal(mode,'no-view')
      const read=reader.forSession(mode)
      return (caller,request,current,signal)=>{
        assert.deepEqual(caller,owner)
        assert.deepEqual(request,{kind:'all'})
        assert.ok(current()&&!signal.aborted)
        publicReads++
        return read(request,current,signal)
      }
    },
    onMessage(actual,message){assert.deepEqual(actual,owner);frames.push(message)},
    onError(_actual,error){errors.push(error)},
  })
  const monitor=setInterval(()=>{
    try{safeHost()}catch(error){
      if(securityStop)return
      securityStop=error
      void Promise.allSettled([manager.close(),reader.close()])
    }
  },250)
  try {
    mkdirSync(contents,{recursive:true})
    writeFileSync(appPlist,info,{flag:'wx',mode:0o600})
    const nested=join(contents,'Nested.app','Contents')
    mkdirSync(nested,{recursive:true})
    writeFileSync(join(nested,'Info.plist'),info,{flag:'wx',mode:0o600})
    mkdirSync(linkedContents,{recursive:true})
    symlinkSync(appPlist,linkPlist)
    assert.deepEqual(await reader.application(appPath,()=>true,new AbortController().signal),expected)
    await assert.rejects(reader.application(linkedPath,()=>true,new AbortController().signal),/Application preference could not be read/)

    const folder=join(root,'command')
    mkdirSync(folder)
    writeFileSync(join(folder,'package.json'),JSON.stringify({name:'owned-application-catalog-fixture',title:'Owned Application Catalog',
      type:'module',commands:[{name:'run',mode:'no-view'}]}),{flag:'wx',mode:0o600})
    writeFileSync(join(folder,'run.js'),[
      "import assert from 'node:assert/strict'; import {getApplications} from '@raycast/api';",
      "globalThis.fetch=()=>{throw Error('Fixture network access is prohibited')};",
      'const expected='+JSON.stringify(expected)+';',
      "const apps=await getApplications(); assert.equal(apps.length,1);",
      "assert.deepEqual({...apps[0],path:apps[0].path.normalize('NFC')},expected);",
      "export default function Run(){}",
    ].join('\n'),{flag:'wx',mode:0o600})
    const selected=install.prepare(folder,'run')
    install.approve(selected.digest)
    install.enable()
    await manager.start(owner,undefined,selected.digest)
    const deadline=performance.now()+5000
    while((!frames.some(frame=>frame.type==='outcome')||manager.childPid!==undefined)&&errors.length===0&&performance.now()<deadline) await delay(10)
    assert.deepEqual(errors,[])
    assert.equal(manager.childPid,undefined)
    assert.deepEqual(frames.map(frame=>frame.type),['ready','outcome'])
    assert.deepEqual([frames[1].eventId,frames[1].succeeded],['run',true])
    assert.equal(publicReads,1)
    assert.deepEqual(delivered,expectedInputs)
    assert.equal(denied,0)
    const publicData=JSON.stringify(frames)
    for(const value of Object.values(expected)) assert.equal(publicData.includes(value),false)
    assert.equal(readFileSync(appPlist,'utf8'),info)
    assert.equal(readFileSync(join(nested,'Info.plist'),'utf8'),info)
    assert.ok(lstatSync(linkPlist).isSymbolicLink())
    assert.equal(securityStop,undefined)
    t.diagnostic(JSON.stringify({receiptDigest,nativeCalls:3,catalogRequest:delivered.at(-1)?.kind,
      duplicatesCollapsed:true,nestedBundleExcluded:true,linkedPlistRejected:true,largeMetadataAccepted:true,
      exactInfoPath:true,publicFrames:frames.map(frame=>frame.type),privateMetadataExposed:false,prohibitedEffects:denied,pins}))
  } finally {
    clearInterval(monitor)
    const cleanup=await Promise.allSettled([manager.close(),reader.close()])
    childProcess.spawn=realSpawn
    syncBuiltinESMExports()
    const rejected=cleanup.filter(result=>result.status==='rejected')
    assert.deepEqual(rejected,[])
    assert.ok(actors.every(({child,close})=>close && hasOwnedChildRetired(child,{group:true})))
    assert.deepEqual(checkPackage(),pins)
    assert.equal(lstatSync(root).ino,inode)
    rmSync(root,{recursive:true})
    assert.equal(existsSync(root),false)
    assert.deepEqual(readdirSync(temp),[])
    t.diagnostic(JSON.stringify({actors:actors.map(({role,child,close})=>({role,pid:child.pid,close,retired:hasOwnedChildRetired(child,{group:true})})),fixtureRetired:true}))
    if(securityStop)throw securityStop
  }
  assert.deepEqual(actors.filter(actor=>actor.role==='native').map(actor=>actor.close),[
    {code:0,signal:null},{code:4,signal:null},{code:0,signal:null},
  ])
  assert.equal(actors.filter(actor=>actor.role==='command').length,1)
  safeHost()
})
