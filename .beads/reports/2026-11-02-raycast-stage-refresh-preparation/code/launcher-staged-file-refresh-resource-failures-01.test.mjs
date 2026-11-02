import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as fs from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join, relative } from 'node:path'
import { refreshPinnedFiles } from './launcher-staged-file-refresh-01.mjs'

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const full = stat => Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(k => [k, String(stat[k])]))
const fixed = id => Object.fromEntries(['dev','ino','uid','mode'].map(k => [k, id[k]]))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const pin = path => { const content = fs.readFileSync(path); return { bytes: content.length, sha256: sha(content), identity: full(fs.lstatSync(path, { bigint: true })) } }

function fixture(t) {
  const base = fs.mkdtempSync(join(work, 'launcher-stage-refresh-fixture-'))
  const baseIdentity = fixed(full(fs.lstatSync(base, { bigint: true })))
  const ownerPath = join(base, 'owner')
  fs.mkdirSync(ownerPath, { mode: 0o700 })
  fs.writeFileSync(join(ownerPath, 'owner.json'), '{"fixture":true}\n', { flag: 'wx', mode: 0o600 })
  const old = [Buffer.from('old desktop'), Buffer.from('old map'), Buffer.from('old skins'), Buffer.from('old runtime')]
  const next = [Buffer.from('new desktop data'), Buffer.from('new map data'), Buffer.from('new skins data'), Buffer.from('new runtime data')]
  const targets = ['stage/desktop/client.js', 'stage/desktop/client.js.map', 'stage/skins/client.js', 'stage/trusted/runtime.js']
  const directories = new Set(['.'])
  const files = targets.map((target, i) => {
    const source = 'dist/file-' + i + '.js'
    for (const path of [source, target]) {
      fs.mkdirSync(dirname(join(base, path)), { recursive: true, mode: 0o755 })
      for (let dir = dirname(path); dir !== '.'; dir = dirname(dir)) directories.add(dir)
    }
    fs.writeFileSync(join(base, source), next[i], { flag: 'wx', mode: 0o644 })
    fs.writeFileSync(join(base, target), old[i], { flag: 'wx', mode: 0o644 })
    return { source, target, sourcePin: pin(join(base, source)), targetPin: pin(join(base, target)) }
  })
  const owner = { path: ownerPath, identity: fixed(full(fs.lstatSync(ownerPath, { bigint: true }))), marker: { path: join(ownerPath, 'owner.json'), ...pin(join(ownerPath, 'owner.json')) } }
  const options = { base, owner, files, directories: [...directories].map(path => ({ path, identity: full(fs.lstatSync(join(base, path), { bigint: true })) })) }
  t.after(() => {
    assert.equal(fs.realpathSync(base), base)
    assert.deepEqual(fixed(full(fs.lstatSync(base, { bigint: true }))), baseIdentity)
    assert.equal(sha(fs.readFileSync(owner.marker.path)), owner.marker.sha256)
    fs.rmSync(base, { recursive: true })
  })
  return { base, owner, options, old, next, targets }
}


test('an interrupted write preserves its incomplete copy and closes its descriptor', t => {
 const f=fixture(t);let injected=false,error
 const io={...fs,writeSync(fd,buffer,offset,length){
  if(!injected){injected=true;fs.writeSync(fd,buffer,offset,Math.min(2,length));throw Error('fixture partial write')}
  return fs.writeSync(fd,buffer,offset,length)
 }}
 try{refreshPinnedFiles(f.options,io)}catch(caught){error=caught}
 assert.ok(error);assert.equal(injected,true);assert.equal(error.receipt.replacements.length,0)
 const created=error.receipt.createdFiles[0]
 assert.equal(created.closedSuccessfully,true);assert.equal(created.sealedPin,null);assert.equal(created.finalIdentity,null)
 assert.deepEqual(fs.readFileSync(created.path),f.old[0].subarray(0,2))
 for(let i=0;i<4;i++)assert.deepEqual(fs.readFileSync(join(f.base,f.targets[i])),f.old[i])
})
test('a copy close error stays uncertain and does not publish a sealed backup pin', t => {
 const f=fixture(t);let injected=false,error,closedFd
 const io={...fs,closeSync(fd){
  const stat=fs.fstatSync(fd)
  if(!injected&&stat.isFile()&&(stat.mode&0o777)===0o600&&stat.size===f.old[0].length){
   fs.closeSync(fd);closedFd=fd;injected=true;throw Error('fixture close reported failure')
  }
  return fs.closeSync(fd)
 }}
 try{refreshPinnedFiles(f.options,io)}catch(caught){error=caught}
 assert.ok(error);assert.equal(injected,true);assert.equal(error.receipt.replacements.length,0)
 const created=error.receipt.createdFiles[0]
 assert.equal(created.closedSuccessfully,false);assert.equal(created.sealedPin,null);assert.ok(created.finalIdentity)
 assert.throws(()=>fs.fstatSync(closedFd),{code:'EBADF'})
 assert.deepEqual(fs.readFileSync(created.path),f.old[0])
 for(let i=0;i<4;i++)assert.deepEqual(fs.readFileSync(join(f.base,f.targets[i])),f.old[i])
})
