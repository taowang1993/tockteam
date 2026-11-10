import assert from 'node:assert/strict'
import { lstatSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

test('closing an owner during one packet revokes its trailing metadata before any commit', { timeout: 20000 }, async t => {
  const children=observeSpawnedChildren(t),retirements=new Set<CapturedChildRetirement>()
  const root=mkdtempSync(join(tmpdir(),'tockteam-metadata-retirement-')),rootIdentity=lstatSync(root),source=join(root,'source'),runtime=join(root,'runtime'),install=new UserRaycastInstall(join(root,'installed'))
  t.diagnostic(`Owned runtime fixture root: ${root} dev=${rootIdentity.dev} ino=${rootIdentity.ino}`)
  mkdirSync(source)
  writeFileSync(join(source,'package.json'),JSON.stringify({name:'metadata-retirement',title:'Metadata Retirement',commands:[{name:'run',mode:'view',subtitle:'Preserve Default'}]}))
  writeFileSync(join(source,'run.js'),`const identity={extensionId:process.env.TOCKTEAM_USER_RAYCAST_ID,sessionId:process.env.TOCKTEAM_USER_RAYCAST_SESSION,revision:0};process.stdout.write(JSON.stringify({...identity,type:'ready',root:{type:'root',props:{},children:[]}})+'\\n'+JSON.stringify({...identity,type:'command-metadata',requestId:'metadata-1',request:{subtitle:'Retired Write'}})+'\\n');exports.default=function FirstParty(){return null}`)
  const events:string[]=[];let closing:Promise<void>|undefined
  const manager=new UserRaycastManager({install,runtime,nodePath:process.execPath,artifact:resolve('plugins/trusted-raycast/vendor/google-translate.tar'),onMessage:(_owner,message)=>{events.push(message.type);if(message.type==='ready')closing=manager.close()}})
  t.after(async()=>{
    await manager.close()
    for(const retirement of retirements)retirement.assertRetired({group:true})
    t.diagnostic(`Retired owned runtime children: ${[...retirements].map(retirement=>retirement.pid).join(',')}`)
    const currentRoot=lstatSync(root)
    assert.ok(currentRoot.isDirectory()&&currentRoot.dev===rootIdentity.dev&&currentRoot.ino===rootIdentity.ino&&currentRoot.uid===rootIdentity.uid,'Only the original runtime fixture root can be removed')
    rmSync(root,{recursive:true,force:false})
    t.diagnostic(`Removed owned runtime fixture root: ${root} dev=${rootIdentity.dev} ino=${rootIdentity.ino}`)
  })
  await buildUserRaycast(runtime);const chosen=install.prepare(source,'run');install.approve(chosen.digest);install.enable();const opening=manager.start({webContentsId:17});if(manager.childPid)retirements.add(children.capture(manager.childPid))
  await assert.rejects(opening,/closed before readiness/);await closing;await manager.close()
  assert.equal(install.launchInfo()!.subtitle,'Preserve Default','An already retired owner must not commit a trailing request from its last packet');assert.deepEqual(events,['ready'])
})
