import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import test from 'node:test'
// @ts-expect-error Reusable first-party private app proof helper.
const { readPrivateMacProof } = await import('../scripts/raycast-packaged-desktop-proof.mjs')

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
