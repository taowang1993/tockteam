import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 1)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, ['--input-type=module'])
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const helperName = 'saved-menu-snapshot-custody-prepare.mjs'
const helperPath = join(work, helperName)
const helperSha = 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b'
const folderIdentity = () => {
  assert.equal(realpathSync(work), work)
  const stat = lstatSync(work, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
}
const bootstrapFolder = folderIdentity()
function bootstrapHelper() {
  assert.deepEqual(folderIdentity(), bootstrapFolder)
  assert.equal(realpathSync(helperPath), helperPath)
  const before = lstatSync(helperPath, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0)
  assert.equal(before.size, 12476n)
  const identity = full(before), fd = openSync(helperPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const errors = []
  try {
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(12477)
    let total = 0
    while (total < buffer.length) {
      const count = readSync(fd, buffer, total, buffer.length - total, null)
      if (count === 0) break
      total += count
    }
    assert.equal(total, 12476); assert.equal(hash(buffer.subarray(0, total)), helperSha)
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(full(lstatSync(helperPath, { bigint: true })), identity)
    assert.deepEqual(folderIdentity(), bootstrapFolder)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Helper preflight and close failed', { cause: errors[0] })
  return identity
}
const helperIdentity = bootstrapHelper()
const { checkedFile, directoryPin } = await import(pathToFileURL(helperPath).href)
assert.deepEqual(bootstrapHelper(), helperIdentity)


function saveNew(name, content) {
 assert.ok(typeof name==='string'&&!name.includes('/')&&!name.includes('\n'))
 const bytes=Buffer.from(content),path=join(work,name)
 assert.ok(bytes.length<=65536);assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const pin=directoryPin(work),fd=openSync(path,'wx',0o600),errors=[]
 let identity
 try {writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Create and close failed',{cause:errors[0]})
 const saved=checkedFile(path,65536);assert.ok(saved.content.equals(bytes));assert.deepEqual(saved.identity,identity)
 assert.deepEqual(directoryPin(work),pin);assert.equal(Number(saved.identity.mode)&0o777,0o600)
 return {name,path,bytes:saved.bytes,sha256:saved.sha256,identity:saved.identity}
}

const specs=[{"name":"launcher-next-cpu-build-launch-03.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-cpu-build-launch-03.mjs","bytes":24545,"sha256":"55b2bc15468f7b0fe582cb577813ab9330047bc3fde0ecb1dc0300276d5145cf","identity":{"dev":"16777234","ino":"521794418","uid":"501","mode":"33152","size":"24545","mtimeNs":"1793598400970468018","ctimeNs":"1793598400970468018"}},{"name":"launcher-next-cpu-build-go-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-cpu-build-go-02.json","bytes":3523,"sha256":"bade4d8202742e0282ca0934ea0a5798773f3befd2a9f212af4387dba94144d4","identity":{"dev":"16777234","ino":"521794706","uid":"501","mode":"33152","size":"3523","mtimeNs":"1793598670056330915","ctimeNs":"1793598670056330915"}},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-cpu-build-prelaunch-review-02.json","bytes":7959,"sha256":"fdc400540650e030e423be62fbb6daa42b4d2f91f7b9519ee7fa269c2ca2ba17","identity":{"dev":"16777234","ino":"521794681","uid":"501","mode":"33152","size":"7959","mtimeNs":"1793598637273533894","ctimeNs":"1793598637273533894"}}];
function verify(s){const f=checkedFile(s.path,65536,false);assert.equal(f.bytes,s.bytes);assert.equal(f.sha256,s.sha256);assert.deepEqual(f.identity,s.identity)}
for(const s of specs)verify(s);
await import(pathToFileURL(specs[0].path).href);
for(const s of specs)verify(s);
console.log(JSON.stringify({event:'owned-cpu-build-wrapper-returned',scriptExitCode:process.exitCode??0,launchCodeAndGoAndPeerStable:true,externalObservedToolTerminalRequired:true}));
