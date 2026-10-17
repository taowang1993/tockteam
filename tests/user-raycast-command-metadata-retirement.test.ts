import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'

test('closing an owner during one packet revokes its trailing metadata before any commit', { timeout: 20000 }, async t => {
  const root=mkdtempSync(join(tmpdir(),'tockteam-metadata-retirement-')),source=join(root,'source'),runtime=join(root,'runtime'),install=new UserRaycastInstall(join(root,'installed'));mkdirSync(source)
  writeFileSync(join(source,'package.json'),JSON.stringify({name:'metadata-retirement',title:'Metadata Retirement',commands:[{name:'run',mode:'view',subtitle:'Preserve Default'}]}))
  writeFileSync(join(source,'run.js'),`const identity={extensionId:process.env.TOCKTEAM_USER_RAYCAST_ID,sessionId:process.env.TOCKTEAM_USER_RAYCAST_SESSION,revision:0};process.stdout.write(JSON.stringify({...identity,type:'ready',root:{type:'root',props:{},children:[]}})+'\\n'+JSON.stringify({...identity,type:'command-metadata',requestId:'metadata-1',request:{subtitle:'Retired Write'}})+'\\n');exports.default=function FirstParty(){return null}`)
  const events:string[]=[],pids:number[]=[];let closing:Promise<void>|undefined
  const manager=new UserRaycastManager({install,runtime,nodePath:process.execPath,artifact:resolve('plugins/trusted-raycast/vendor/google-translate.tar'),onMessage:(_owner,message)=>{events.push(message.type);if(message.type==='ready')closing=manager.close()}})
  t.after(async()=>{try{await manager.close();for(const pid of pids)assert.throws(()=>process.kill(-pid,0),/ESRCH/);t.diagnostic('Stopped retirement groups: '+pids.join(','))}finally{rmSync(root,{recursive:true,force:true})}})
  await buildUserRaycast(runtime);const chosen=install.prepare(source,'run');install.approve(chosen.digest);install.enable();const opening=manager.start({webContentsId:17});if(manager.childPid)pids.push(manager.childPid)
  await assert.rejects(opening,/closed before readiness/);await closing;await manager.close()
  assert.equal(install.launchInfo()!.subtitle,'Preserve Default','An already retired owner must not commit a trailing request from its last packet');assert.deepEqual(events,['ready'])
})
