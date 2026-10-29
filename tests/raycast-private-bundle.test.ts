import assert from 'node:assert/strict'
import { chmodSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { cp } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import test from 'node:test'

const repo=resolve(import.meta.dirname,'..')
// @ts-expect-error First-party runtime proof helper.
const { fingerprintMacBundle } = await import('../scripts/raycast-private-bundle.mjs')

function privateBundle(t:import('node:test').TestContext) {
  const root=mkdtempSync(join(repo,'.cache/raycast-bundle-fingerprint.noindex-'))
  t.after(()=>rmSync(root,{recursive:true,force:true}))
  const app=join(root,'TockTeam Desktop.app')
  const executable=join(app,'Contents/MacOS/TockTeam Desktop')
  const resources=join(app,'Contents/Resources')
  const asar=join(resources,'app.asar')
  const alternate=join(resources,'alternate.bin')
  mkdirSync(resolve(executable,'..'),{recursive:true})
  mkdirSync(resources,{recursive:true})
  writeFileSync(executable,'inert executable payload')
  writeFileSync(asar,'inert ASAR payload')
  writeFileSync(alternate,'alternate inert payload')
  chmodSync(executable,0o755)
  symlinkSync('../MacOS/TockTeam Desktop',join(resources,'executable-link'))
  return {root,app,executable,asar,alternate,resources}
}

test('private bundle fingerprint gives a stable sorted inventory for an independent copy',async t=>{
  const f=privateBundle(t),fingerprint=fingerprintMacBundle
  const original=fingerprint(f.app)
  const clone=join(f.root,'Clone.app')
  await cp(f.app,clone,{recursive:true,dereference:false,verbatimSymlinks:true})
  assert.deepEqual(fingerprint(clone),original)
  assert.match(original.sha256,/^[a-f0-9]{64}$/u)
  assert.equal(original.files,3)
  assert.equal(original.directories,4)
  assert.equal(original.symlinks,1)
  assert.equal(original.bytes,Buffer.byteLength('inert executable payload')+Buffer.byteLength('inert ASAR payload')+Buffer.byteLength('alternate inert payload'))
})

test('private bundle digest covers executable bytes, modes, and symlink targets independently of ASAR',async t=>{
  const f=privateBundle(t),fingerprint=fingerprintMacBundle
  const baseline=fingerprint(f.app)
  writeFileSync(f.executable,'different executable payload')
  assert.equal(readFileSync(f.asar,'utf8'),'inert ASAR payload')
  const changedExecutable=fingerprint(f.app)
  assert.notEqual(changedExecutable.sha256,baseline.sha256)

  writeFileSync(f.executable,'inert executable payload')
  chmodSync(f.executable,0o700)
  const changedMode=fingerprint(f.app)
  assert.notEqual(changedMode.sha256,baseline.sha256)

  chmodSync(f.executable,0o755)
  rmSync(join(f.resources,'executable-link'))
  symlinkSync('app.asar',join(f.resources,'executable-link'))
  const changedLink=fingerprint(f.app)
  assert.notEqual(changedLink.sha256,baseline.sha256)
  assert.equal(changedLink.files,baseline.files)
  assert.equal(changedLink.symlinks,baseline.symlinks)
})

test('private bundle fingerprint rejects noncanonical roots, escaping links, and special files',async t=>{
  const f=privateBundle(t),fingerprint=fingerprintMacBundle
  assert.throws(()=>fingerprint(f.app.slice(repo.length+1)),/absolute|canonical|private|bundle/iu)
  const linkedRoot=join(f.root,'Linked.app')
  symlinkSync(f.app,linkedRoot,'dir')
  assert.throws(()=>fingerprint(linkedRoot),/owned|link|canonical|private|bundle/iu)

  const outside=join(f.root,'outside.txt')
  writeFileSync(outside,'must not be traversed')
  const escaping=join(f.resources,'outside-link')
  symlinkSync(outside,escaping)
  assert.throws(()=>fingerprint(f.app),/outside|escape|link|bundle/iu)
  rmSync(escaping)

  const fifo=join(f.resources,'special.pipe')
  const made=spawnSync('mkfifo',[fifo],{encoding:'utf8'})
  assert.equal(made.status,0,`The private fixture FIFO was created: ${made.stderr}`)
  assert.equal(lstatSync(fifo).isFIFO(),true)
  assert.throws(()=>fingerprint(f.app),/special|regular|file|bundle/iu)
})
