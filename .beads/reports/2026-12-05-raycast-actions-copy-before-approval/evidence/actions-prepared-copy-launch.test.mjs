
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const root=import.meta.dirname, runner=join(root,'run-prepared-actions-keyboard-check.mjs')
const config={"path":"/private/var/tmp/tockteam-actions-keyboard-current.noindex-xF2QBT/actions-keyboard-prepared-installation-config.json","bytes":6359,"sha256":"f2d54fdb31032ad1f4707fbe3e7bde0023b0cde993ebc64a29e3dfd926a55d79"}
const stage={"path":"/private/var/tmp/tockteam-actions-keyboard-current.noindex-xF2QBT/actions-profile.json","bytes":2706,"sha256":"d43d7c6ec73bd679c6481e1a0fea14ab8920c85565d3f351765f319489893ecf"}
const profile="/private/tmp/raycast-packaged-desktop.noindex-f81bf7"
const launch=(mode, digest=config.sha256)=>spawnSync(process.execPath,[runner,mode,config.path,digest],{
 cwd:root,encoding:'utf8',timeout:120000,maxBuffer:512*1024,stdio:['ignore','pipe','pipe'],
})

test('admits only the current signed Actions keyboard setup with the app still closed',()=>{
 const r=launch('--file-only')
 assert.ifError(r.error)
 assert.equal(r.status,0,r.stderr)
 const result=JSON.parse(r.stdout)
 assert.deepEqual([result.phase,result.product,result.profile.sha256,result.identity.extensionId,result.identity.command,result.fixtureFiles,
   result.extendedDisplayRequired,result.deniedEffectsRequired,result.appCopyCreated,result.appLaunched,result.approvalConsumed],
  ['actions-keyboard-file-verified','1bcea8cfc95fda1a9a30e3235ca193bd7e4b4a07',stage.sha256,'installed-action-ime-proof','composition',7,true,true,false,false,false])
 assert.deepEqual(result.supportedDisplayNames,['Sidecar Display','Sidecar Display (AirPlay)'])
 assert.equal(result.preparedCopyVerified,true)
 assert.deepEqual(result.preparedInstallation,{"path":"/private/var/tmp/tockteam-actions-keyboard-current.noindex-xF2QBT/actions-installation-stage.json","bytes":2065,"sha256":"a843e9311bfeb195ffd387341df43ed0a4c87e7db5e84f9fa23450c453799c2c"})
 assert.equal(existsSync(join(profile,'approved-run.claimed.json')),false)
})

test('refuses a run without the scoped approval and refuses a changed configuration digest',()=>{
 const unauthorized=launch('--stage-and-wait')
 assert.equal(unauthorized.status,1)
 assert.match(unauthorized.stderr,/fresh foreground approval receipt/u)
 const changed=launch('--file-only','a'.repeat(64))
 assert.equal(changed.status,1)
 assert.match(changed.stderr,/Actions keyboard configuration changed/u)
 assert.equal(existsSync(join(profile,'approved-run.claimed.json')),false)
})
