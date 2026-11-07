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

const gitConfig={"path":"/Users/taowang/projects/tockteam/.git/config","bytes":1257,"sha256":"75738af72510098712bfa54c54e130401f02debccc91842f05ee0b0e08ca27ab","identity":{"dev":"16777234","ino":"330292769","uid":"501","mode":"33188","size":"1257","mtimeNs":"1790957222709405896","ctimeNs":"1790957222709473146"}};
const gitEnvironment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_SYSTEM:'/dev/null',GIT_ATTR_NOSYSTEM:'1',GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',GIT_OPTIONAL_LOCKS:'0'};
const gitBase=['--no-pager','--no-optional-locks','--literal-pathspecs','--git-dir='+join(repo,'.git'),'--work-tree='+repo,'-c','core.fsmonitor=false','-c','core.untrackedCache=false','-c','core.hooksPath=/dev/null','-c','core.attributesFile=/dev/null','-c','core.pager=cat','-c','color.ui=false'];
function checkGitConfig(){const f=checkedFile(gitConfig.path,65536);assert.equal(f.bytes,gitConfig.bytes);assert.equal(f.sha256,gitConfig.sha256);assert.deepEqual(f.identity,gitConfig.identity)}
function git(args,maxBuffer=65536,extraEnv={}){checkGitConfig();const result=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:{...gitEnvironment,...extraEnv},maxBuffer,timeout:30000});checkGitConfig();return result}




import { randomUUID } from 'node:crypto'
import { chmodSync, mkdirSync, statfsSync } from 'node:fs'
import { performance } from 'node:perf_hooks'

const base = '3e3d36ed711e3d8d6d3e5776a037d87310e693bc'
assert.equal(git(['rev-parse','HEAD']).toString().trim(), base)
const productPaths = ['src/trusted-raycast-artifact-admission.ts', 'src/user-raycast-bundle-files.ts', 'src/user-raycast-install.ts']
const beforeProduct = productPaths.map(path => {
  const { bytes, sha256, identity } = checkedFile(join(repo, path), 65536)
  return { path, bytes, sha256, identity }
})
const helper = join(work, 'saved-menu-comparison-guarded-tiny-pure-ports-final-01.noindex/user-raycast-roster-saved-state.mjs')
const helperPin = checkedFile(helper, 65536)
assert.equal(helperPin.sha256, '0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0')
const { captureRosterFixture, removeRosterFixture } = await import(pathToFileURL(helper).href)
assert.deepEqual(checkedFile(helper, 65536).identity, helperPin.identity)
const storage = statfsSync(work, { bigint: true })
assert.ok(storage.bavail * storage.bsize >= 2n * 1024n * 1024n * 1024n)
const root = join(work, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
mkdirSync(root, { mode: 0o700 })
const rootPin = directoryPin(root)
console.log(JSON.stringify({fixtureRoot: root, rootPin}))
const count = 8, totalPayload = 15 * 1024 * 1024 + 768 * 1024
const original = {}, installRoots = [], candidates = []
let expected
try {
  const moduleFolder = join(root, 'original')
  mkdirSync(moduleFolder, { mode: 0o700 })
  for (const basename of ['user-raycast-install.ts','trusted-raycast-artifact-admission.ts']) {
    const old = git(['show', base + ':src/' + basename])
    const relocated = old.toString('utf8').replace(/from '\.\/([^'\n]+\.ts)'/g, (match, name) => {
      if (name === 'trusted-raycast-artifact-admission.ts') return match
      return 'from ' + JSON.stringify(pathToFileURL(join(repo, 'src', name)).href)
    })
    const path = join(moduleFolder, basename)
    writeFileSync(path, relocated, { mode: 0o600, flag: 'wx' })
    original[basename] = { gitBytes: old.length, gitSha256: hash(old), relocatedSha256: hash(relocated) }
  }
  const { UserRaycastInstall: Original } = await import(pathToFileURL(join(moduleFolder, 'user-raycast-install.ts')).href)
  const { UserRaycastInstall: Streamed } = await import(pathToFileURL(join(repo, 'src/user-raycast-install.ts')).href)
  const icon = checkedFile(join(repo, 'assets/icon.png'), 65536).content
  const smallCode = Buffer.from("throw Error('Saved menu benchmark cannot execute extension code')\n")
  const names = ['run', ...Array.from({length:124}, (_, n) => 'view' + String(n).padStart(3, '0'))]
  for (let i = 0; i < count; i++) {
    assert.deepEqual(directoryPin(root), rootPin)
    const extensionId = 'streamed-menu-' + i, source = join(root, 'source-' + String(i).padStart(3, '0'))
    const data = join(root, 'install-' + i)
    mkdirSync(source, { mode: 0o700 })
    const manifest = Buffer.from(JSON.stringify({ name: extensionId, author: 'Owned Fixture', title: 'Streamed Menu ' + i, commands: names.map((name, j) => ({ name, mode: j === 0 ? 'menu-bar' : 'view' })) }))
    const commandSize = totalPayload - manifest.length - icon.length - (names.length - 1) * smallCode.length
    const code = Buffer.alloc(commandSize, 0x20)
    smallCode.copy(code)
    writeFileSync(join(source, 'package.json'), manifest, { mode: 0o600, flag:'wx' })
    writeFileSync(join(source, 'icon.png'), icon, { mode: 0o600, flag:'wx' })
    for (const name of names) writeFileSync(join(source, name + '.js'), name === 'run' ? code : smallCode, { mode: 0o600, flag:'wx' })
    if (i % 2) chmodSync(join(source, 'view123.js'), 0o700)
    const install = new Streamed(data), candidate = install.prepare(source, 'run')
    install.approve(candidate.digest)
    install.enable()
    const launch = { arguments: {}, fallbackText: 'Saved Query 李 ' + i }
    install.activateMenu('run', launch, candidate.digest)
    install.updateMenuButton(extensionId, 'run', candidate.digest, launch, { type:'root', props:{}, children:[
      { type:'raycast-menu-bar', props:{ title:'Saved ' + extensionId, tooltip:'Saved Menu Help', icon:'Circle' }, children:[] }
    ]})
    installRoots.push(data)
    candidates.push(candidate)
    removeRosterFixture(source, captureRosterFixture(source))
  }
  expected = captureRosterFixture(root)
  const bundles = expected.entries.filter(entry => /^install-\d+\/current\//.test(entry.path) && entry.kind === 'file' && !entry.path.endsWith('/selection.json'))
  assert.equal(bundles.length, count * 127)
  assert.equal(bundles.reduce((n, entry) => n + entry.bytes, 0), count * totalPayload)
  const originals = installRoots.map(data => new Original(data)), streamed = installRoots.map(data => new Streamed(data))
  const measure = installs => {
    const start = performance.now(), snapshots = installs.map(install => install.savedMenuSnapshot())
    return { ms: performance.now() - start, snapshots }
  }
  function verify(left, right) {
    assert.deepEqual(left.snapshots, right.snapshots)
    for (const [i, snapshot] of right.snapshots.entries()) {
      assert.equal(snapshot?.enabled, true)
      assert.deepEqual(snapshot.candidate, candidates[i])
      assert.equal(snapshot.records.length, 1)
      assert.equal(snapshot.records[0].button?.title, 'Saved ' + candidates[i].extensionId)
      assert.equal(snapshot.records[0].launch.fallbackText, 'Saved Query 李 ' + i)
      assert.ok(snapshot.icon.equals(icon))
      assert.equal(snapshot.error, undefined)
    }
  }
  const warmup = [measure(originals), measure(streamed)]
  verify(...warmup)
  const rounds = []
  for (let round = 0; round < 6; round++) {
    const order = round % 2 ? 'streamed-first' : 'original-first'
    let legacy, current
    if (order === 'original-first') { legacy = measure(originals); current = measure(streamed) }
    else { current = measure(streamed); legacy = measure(originals) }
    verify(legacy, current)
    rounds.push({ order, originalMs: legacy.ms, streamedMs: current.ms })
    await new Promise(resolve => setImmediate(resolve))
  }
  const median = list => { const values = list.toSorted((a,b) => a-b); return (values[2] + values[3]) / 2 }
  const originalMedianMs = median(rounds.map(row => row.originalMs))
  const streamedMedianMs = median(rounds.map(row => row.streamedMs))
  const afterProduct = productPaths.map(path => {
    const { bytes, sha256, identity } = checkedFile(join(repo, path), 65536)
    return { path, bytes, sha256, identity }
  })
  assert.deepEqual(afterProduct, beforeProduct)
  assert.equal(git(['rev-parse','HEAD']).toString().trim(), base)
  const cleanup = removeRosterFixture(root, expected)
  expected = undefined
  const result = { schema: 1, base, product: beforeProduct, original, helperSha256: helperPin.sha256, node: process.version,
    method: 'Direct savedMenuSnapshot, eight distinct immutable installations, warmed, six paired alternating rounds, no forced GC or cache flush',
    installs: count, authenticatedFiles: bundles.length, authenticatedBytes: count * totalPayload, largestFileBytes: Math.max(...bundles.map(entry => entry.bytes)),
    projectionMatches: true, originalMedianMs, streamedMedianMs, rounds, cleanup }
  const saved = saveNew('saved-menu-streamed-reader-benchmark-01-result.json', JSON.stringify(result,null,2) + '\n')
  console.log(JSON.stringify({result, saved}))
} catch (error) {
  console.error('Owned fixture retained for inspection if it remains at', root)
  throw error
}
