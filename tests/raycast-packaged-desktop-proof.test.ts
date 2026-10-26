import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
// @ts-expect-error Reusable first-party private app proof helper.
const { readPrivateMacProof, recordPackagedMainFaults, installPackagedNativeLoad } = await import('../scripts/raycast-packaged-desktop-proof.mjs')

test('packaged native loader refuses plain Node before reading files or scheduling app work', () => {
  const electron=new Proxy({},{get:()=>{throw Error('Must not access Electron outside Main')}})
  assert.throws(()=>installPackagedNativeLoad(electron,'/not/a/native/file','0'.repeat(64),()=>{throw Error('Must not write outside Main')}),/macOS Electron Main/u)
})

test('packaged fault recorder preserves fatal exception behavior', () => {
  const result=spawnSync(process.execPath,['-e',`(${recordPackagedMainFaults.toString()})(process, proof=>console.log(JSON.stringify(proof)));throw new Error('Isolated Startup Fault')`],{encoding:'utf8',timeout:5000})
  assert.equal(result.status,1)
  assert.match(result.stderr,/Isolated Startup Fault/u)
  const proof=JSON.parse(result.stdout)
  assert.equal(proof.origin,'uncaughtException')
  assert.equal(proof.message,'Isolated Startup Fault')
  assert.match(proof.stack,/Error: Isolated Startup Fault/u)
})

test('packaged Desktop proof accepts only pinned private app evidence', t => {
  const repo=resolve(import.meta.dirname,'..'),root=mkdtempSync(join(repo,'.cache/raycast-private-mac-package.noindex-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const app=join(root,'output/TockTeam Desktop.app'),executable=join(app,'Contents/MacOS/TockTeam Desktop'),asar=join(app,'Contents/Resources/app.asar'),path=join(root,'result.json')
  mkdirSync(join(app,'Contents/MacOS'),{recursive:true});mkdirSync(join(app,'Contents/Resources'),{recursive:true})
  writeFileSync(executable,'inert fixture, never execute');writeFileSync(asar,'inert archive')
  const proof={built:true,launched:false,installed:false,work:root,privateApp:app,executable,inspection:{appPath:asar}}
  writeFileSync(path,JSON.stringify(proof));const sha=createHash('sha256').update(readFileSync(path)).digest('hex')
  assert.equal(readPrivateMacProof(path,sha).executable,executable)
  assert.throws(()=>readPrivateMacProof(path,'0'.repeat(64)),/proof changed/)
  assert.throws(()=>readPrivateMacProof('/Applications/TockTeam Desktop.app/result.json',sha),/private package/)
})
