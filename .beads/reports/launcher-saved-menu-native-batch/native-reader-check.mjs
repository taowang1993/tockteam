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
import { chmodSync, mkdirSync, renameSync, symlinkSync, unlinkSync } from 'node:fs'
import { createRequire } from 'node:module'
import { performance } from 'node:perf_hooks'

const config = {"head":"ba5539ed7f73402d9b9343cb051308d9180a5cf7","status":" M src/main.ts\n M src/user-raycast-bundle-files.ts\n M src/user-raycast-catalog.ts\n M src/user-raycast-desktop-menus.ts\n M src/user-raycast-install.ts\n M src/user-raycast-mac-menu.ts\n M src/user-raycast-menu-native.mm\n M tests/user-raycast-desktop-menus.test.ts\n?? src/user-raycast-menu-bundle-native.h\n","pins":[{"relative":"src/main.ts","path":"/Users/taowang/projects/tockteam/src/main.ts","bytes":320728,"sha256":"d3f26d36064163c8d6b14cb6f6837e6ceb1a42a7742451c34b095bc7611d881c","identity":{"dev":"16777234","ino":"235488532","uid":"501","mode":"33188","size":"320728","mtimeNs":"1794062865507246102","ctimeNs":"1794062865507246102"}},{"relative":"src/user-raycast-bundle-files.ts","path":"/Users/taowang/projects/tockteam/src/user-raycast-bundle-files.ts","bytes":12479,"sha256":"4d1cec044ea368a294b640d3729b657f3c54d2a930406bcd7d0a144418cde40a","identity":{"dev":"16777234","ino":"525872047","uid":"501","mode":"33188","size":"12479","mtimeNs":"1794062865483089318","ctimeNs":"1794062865483089318"}},{"relative":"src/user-raycast-catalog.ts","path":"/Users/taowang/projects/tockteam/src/user-raycast-catalog.ts","bytes":23616,"sha256":"b6cec9b26a9c2393957a42970b3feeebc52c7e9838e2298f0b22a6f0a7770222","identity":{"dev":"16777234","ino":"384487730","uid":"501","mode":"33188","size":"23616","mtimeNs":"1794062865489840474","ctimeNs":"1794062865489840474"}},{"relative":"src/user-raycast-desktop-menus.ts","path":"/Users/taowang/projects/tockteam/src/user-raycast-desktop-menus.ts","bytes":7762,"sha256":"b92e0fb6c1a802e2b4f7e860010d0724c8a1c1894787d69bec39a5945f9b6d8b","identity":{"dev":"16777234","ino":"393511786","uid":"501","mode":"33188","size":"7762","mtimeNs":"1794062865494861184","ctimeNs":"1794062865494861184"}},{"relative":"src/user-raycast-install.ts","path":"/Users/taowang/projects/tockteam/src/user-raycast-install.ts","bytes":61319,"sha256":"7bbe816879e7d7e3ca39a2a5ab73aeb8f19eae0523647aa4e178c22065622135","identity":{"dev":"16777234","ino":"400078741","uid":"501","mode":"33188","size":"61319","mtimeNs":"1794062101636928666","ctimeNs":"1794062101636928666"}},{"relative":"src/user-raycast-mac-menu.ts","path":"/Users/taowang/projects/tockteam/src/user-raycast-mac-menu.ts","bytes":2199,"sha256":"17ef37e216c23e47e4eb04908cbb7a95baec206ce1fbbac8d33862aa2617199f","identity":{"dev":"16777234","ino":"388964922","uid":"501","mode":"33188","size":"2199","mtimeNs":"1794062865499593264","ctimeNs":"1794062865499593264"}},{"relative":"src/user-raycast-menu-native.mm","path":"/Users/taowang/projects/tockteam/src/user-raycast-menu-native.mm","bytes":33922,"sha256":"f331e8d6a0951ad8233a707ec2b34c9f0f5c47fd66df05524f0310be81ba6787","identity":{"dev":"16777234","ino":"388964512","uid":"501","mode":"33188","size":"33922","mtimeNs":"1794062213108220498","ctimeNs":"1794062213108220498"}},{"relative":"src/user-raycast-menu-bundle-native.h","path":"/Users/taowang/projects/tockteam/src/user-raycast-menu-bundle-native.h","bytes":10256,"sha256":"57130025f1bde020d76d09312acc9a554d8e343af7d078813328db787585538e","identity":{"dev":"16777234","ino":"525893502","uid":"501","mode":"33188","size":"10256","mtimeNs":"1794062213104355878","ctimeNs":"1794062213104355878"}},{"relative":"tests/user-raycast-desktop-menus.test.ts","path":"/Users/taowang/projects/tockteam/tests/user-raycast-desktop-menus.test.ts","bytes":37917,"sha256":"52182e0025b6f50bc403a396a4a0a77450a448e625e9251f72afb9cc03fcd27c","identity":{"dev":"16777234","ino":"393511994","uid":"501","mode":"33188","size":"37917","mtimeNs":"1794062792083705309","ctimeNs":"1794062792083705309"}},{"relative":"src/user-raycast-menu-raster.h","path":"/Users/taowang/projects/tockteam/src/user-raycast-menu-raster.h","bytes":13150,"sha256":"1380ed01f296142d8394dad7c2a84733f6251edaa49f0989c6323883acc94e52","identity":{"dev":"16777234","ino":"477830559","uid":"501","mode":"33188","size":"13150","mtimeNs":"1792444643910395370","ctimeNs":"1792444643910395370"}},{"relative":"src/user-raycast-menu-artwork.h","path":"/Users/taowang/projects/tockteam/src/user-raycast-menu-artwork.h","bytes":2330,"sha256":"5cbfe65f590553ea0d8066a61ef8c5a676725d53dac3763c4df427e5919c2bc7","identity":{"dev":"16777234","ino":"479664478","uid":"501","mode":"33188","size":"2330","mtimeNs":"1792446118863991881","ctimeNs":"1792446118863991881"}},{"relative":"src/user-raycast-menu-svg-draw.h","path":"/Users/taowang/projects/tockteam/src/user-raycast-menu-svg-draw.h","bytes":37691,"sha256":"8d2531082af925de2f613ed031114bf8cdbc50bcea6a1907f8ec2d8ed53ebc41","identity":{"dev":"16777234","ino":"479703338","uid":"501","mode":"33188","size":"37691","mtimeNs":"1792541710264351015","ctimeNs":"1792541710264351015"}},{"relative":"src/user-raycast-menu-reconcile.h","path":"/Users/taowang/projects/tockteam/src/user-raycast-menu-reconcile.h","bytes":715,"sha256":"6907f47cc3bd24362267981bfa0223821f95203fd52898b80ad58c1f0ca3d329","identity":{"dev":"16777234","ino":"477878198","uid":"501","mode":"33188","size":"715","mtimeNs":"1792426348698291071","ctimeNs":"1792426348698291071"}},{"relative":"src/launcher-symbol-native.h","path":"/Users/taowang/projects/tockteam/src/launcher-symbol-native.h","bytes":13959,"sha256":"52b6ed6fd6006fd0a76a36bd36c8968d746626466bda412d5a24aa82ecf6fca6","identity":{"dev":"16777234","ino":"519070283","uid":"501","mode":"33188","size":"13959","mtimeNs":"1793365254290150719","ctimeNs":"1793365254290150719"}},{"relative":"src/trusted-raycast-artifact-admission.ts","path":"/Users/taowang/projects/tockteam/src/trusted-raycast-artifact-admission.ts","bytes":10918,"sha256":"6e3bd6c0af49f4693cdbf977f504997b59ca383c81851e105be08b04da5ce299","identity":{"dev":"16777234","ino":"176496125","uid":"501","mode":"33188","size":"10918","mtimeNs":"1794059958003880835","ctimeNs":"1794059958003880835"}},{"relative":"src/user-raycast-file-modes.ts","path":"/Users/taowang/projects/tockteam/src/user-raycast-file-modes.ts","bytes":4034,"sha256":"a64e9d5b51600db55dc929aabb4dfdc99c1417fa095c502527a9b7abf68549af","identity":{"dev":"16777234","ino":"471147490","uid":"501","mode":"33188","size":"4034","mtimeNs":"1792437172236171283","ctimeNs":"1792437172236171283"}},{"relative":"src/user-raycast-source-limits.ts","path":"/Users/taowang/projects/tockteam/src/user-raycast-source-limits.ts","bytes":214,"sha256":"33c338751640c23a985bd392a2d0e4ad3df34a2983d148e7ea15a513450c21a1","identity":{"dev":"16777234","ino":"479013970","uid":"501","mode":"33188","size":"214","mtimeNs":"1792437670225515204","ctimeNs":"1792437670225515204"}}]}
assert.equal(git(['rev-parse','HEAD']).toString().trim(), config.head)
assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),config.status)
function pinned(path, sha256) {
  const file = checkedFile(path, 65536)
  assert.equal(file.sha256, sha256)
  return file
}
async function importPinned(path, sha256) {
  const before = pinned(path, sha256)
  const module = await import(pathToFileURL(path).href)
  assert.deepEqual(pinned(path, sha256).identity, before.identity)
  return module
}
const { captureRosterFixture, removeRosterFixture } = await importPinned(
  join(work, 'saved-menu-comparison-guarded-tiny-pure-ports-final-01.noindex/user-raycast-roster-saved-state.mjs'), '0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0')
const { createSnapshotResourceBoundary } = await importPinned(join(work, 'saved-menu-snapshot-resources.mjs'), 'c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28')
const { readSnapshotSystemResources } = await importPinned(join(work, 'saved-menu-snapshot-system-sampler.mjs'), '57bdccd26cb6b3ec37e1dbaaffd32b1b29c728f3d26686a3e21005587478e4ed')
const { hasOwnedChildRetired, spawnOwnedChild, stopOwnedChild } = await importPinned(join(repo, 'scripts/trusted-raycast-process.mjs'), '81b814bbf45b58bf82347d9b59cfc24f9f6d2c439f7c14775db9d14a36be0993')
const gate = createSnapshotResourceBoundary({ readResources: () => {
  const { values, failures } = readSnapshotSystemResources(work)
  assert.equal(failures.length, 0)
  return values
} })
gate.check('before-addon-and-fixture')
assert.equal(process.arch, 'arm64')
const checkInputs = () => {
  for (const expected of config.pins) {
    const actual = checkedFile(expected.path, 2 * 1024 * 1024, false)
    assert.deepEqual([actual.bytes, actual.sha256, actual.identity],[expected.bytes, expected.sha256, expected.identity])
  }
}
checkInputs()
const root = join(work, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
mkdirSync(root, { mode: 0o700 })
const rootPin = directoryPin(root)
console.log(JSON.stringify({ fixtureRoot: root, rootPin }))
try {
  const retained = {"build":{"compiler":"/Library/Developer/CommandLineTools/usr/bin/clang++","args":["-arch","arm64","-arch","x86_64","-mmacosx-version-min=12.0","-isysroot","/Library/Developer/CommandLineTools/SDKs/MacOSX.sdk","-std=c++17","-O2","-fobjc-arc","-Wall","-Wextra","-Werror","-bundle","-undefined","dynamic_lookup","-I","/Users/taowang/projects/tockteam/.stage/node-runtime/include/node","-framework","Foundation","-framework","AppKit","-framework","CoreGraphics","-framework","CoreText","/Users/taowang/projects/tockteam/src/user-raycast-menu-native.mm","-o","/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-menu-batch-addon-e9ec2ce2-ceed-43a8-ad54-363f7a7fa0bd.noindex/menu-native.node"],"code":0,"signal":null,"processGroupRetired":true,"stdout":"","stderr":""},"artifact":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-menu-batch-addon-e9ec2ce2-ceed-43a8-ad54-363f7a7fa0bd.noindex/menu-native.node","sha256":"98f9bf88bcbe8eb98819f00299e1bead7ae8ef5bb6a66dd0addf15f39ffc6d9e","bytes":1248064,"identity":{"dev":"16777234","ino":"525901770","uid":"501","mode":"33261","size":"1248064","mtimeNs":"1794062511944326662","ctimeNs":"1794062511944326662"},"owner":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-menu-batch-addon-e9ec2ce2-ceed-43a8-ad54-363f7a7fa0bd.noindex","dev":16777234,"ino":525901752,"uid":501,"mode":16832}},"scratch":[{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-menu-batch-addon-e9ec2ce2-ceed-43a8-ad54-363f7a7fa0bd.noindex/user-raycast-menu-native-a11692","dev":16777234,"ino":525901754,"uid":501,"mode":16872},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-menu-batch-addon-e9ec2ce2-ceed-43a8-ad54-363f7a7fa0bd.noindex/user-raycast-menu-native-bc7c47","dev":16777234,"ino":525901756,"uid":501,"mode":16872},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-menu-batch-addon-e9ec2ce2-ceed-43a8-ad54-363f7a7fa0bd.noindex/user-raycast-menu-native-f3b4df","dev":16777234,"ino":525901753,"uid":501,"mode":16872},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-menu-batch-addon-e9ec2ce2-ceed-43a8-ad54-363f7a7fa0bd.noindex/user-raycast-menu-native-f4b898","dev":16777234,"ino":525901755,"uid":501,"mode":16872}],"failedFixtureRemoved":true,"testTempRemoved":true}
  const build = retained.build, binary = retained.artifact.path, buildRoot = dirname(binary), buildOwner = directoryPin(buildRoot)
  assert.deepEqual(buildOwner,retained.artifact.owner)
  assert.equal(build.code,0)
  assert.equal(build.processGroupRetired,true)
  const compiled = checkedFile(binary,2 * 1024 * 1024,false)
  assert.deepEqual([compiled.sha256,compiled.identity],[retained.artifact.sha256,retained.artifact.identity])
  for (const temporary of retained.scratch) {
    assert.deepEqual(directoryPin(temporary.path),temporary)
    assert.deepEqual(readdirSync(temporary.path),[])
  }
  assert.deepEqual(readdirSync(buildRoot).sort(),['menu-native.node',...retained.scratch.map(row=>basename(row.path))].sort())
  gate.check('before-compiled-addon-admission')
  const fd = openSync(binary, constants.O_RDONLY | constants.O_NOFOLLOW)
  const header = Buffer.alloc(48)
  try {
    assert.deepEqual(full(fstatSync(fd,{bigint:true})),compiled.identity)
    assert.equal(readSync(fd,header,0,header.length,0),header.length)
  } finally { closeSync(fd) }
  assert.equal(header.readUInt32BE(0),0xcafebabe)
  assert.equal(header.readUInt32BE(4),2)
  assert.deepEqual([header.readUInt32BE(8),header.readUInt32BE(28)].sort((a,b)=>a-b),[0x01000007,0x0100000c])
  const addon = createRequire(join(root, 'driver.mjs'))(binary)
  assert.equal(addon.abiVersion,6)
  assert.equal(typeof addon.create,'function')
  const { readSavedMenuBatch } = addon
  assert.equal(typeof readSavedMenuBatch,'function')
  const { readSavedMenuBundle, readSavedMenuBundles } = await import(pathToFileURL(join(repo,'src/user-raycast-bundle-files.ts')).href)
  const roots = [], payload = 15 * 1024 * 1024 + 768 * 1024
  const small = Buffer.from('Inert bundle fixture 李\n')
  const icon = checkedFile(join(repo, 'assets/icon.png'), 65536).content
  for (let index = 0; index < 8; index++) {
    gate.check('before-fixture-' + index)
    const directory = join(root,'source-' + String(index).padStart(3, '0'))
    mkdirSync(join(directory,'assets','nested'), { recursive: true, mode: 0o700 })
    const save = (name, bytes, mode = 0o600) => writeFileSync(join(directory,name),bytes,{mode,flag:'wx'})
    const manifest = Buffer.from(JSON.stringify({ name:'checked-bundle-' + index, title:'Checked Bundle ' + index,
      commands:[{ name:'run', mode:'menu-bar' }]}))
    const code = Buffer.alloc(payload - manifest.length - icon.length - small.length * 124, 0x20)
    code.write("throw Error('This benchmark cannot execute extension code')\n//")
    code[code.length - 1] = 48 + index
    save('package.json', manifest)
    save('icon.png', icon)
    save('run.js', code)
    save('selection.json', JSON.stringify({ selectionForFixture: index }))
    for (let leaf = 0; leaf < 124; leaf++) save('assets/nested/body-' + String(leaf).padStart(3,'0') + '.txt', small,
      index % 2 && leaf === 0 ? 0o700 : 0o600)
    roots.push(directory)
  }

  function project(bundle) {
    if (!bundle) return
    const {digest,files,selection} = bundle
    return [digest,files.get('package.json'),files.get('icon.png'),selection]
  }
  const serial = () => roots.map(path => project(readSavedMenuBundle(path)))
  const batch = reader => readSavedMenuBundles(roots, reader).map(project)
  let jobsSeen
  const concurrent = () => batch(jobs => { jobsSeen = jobs; return readSavedMenuBatch(jobs) })
  const expected = serial()
  assert.deepEqual(concurrent(),expected)
  assert.equal(jobsSeen.length,8)
  assert.deepEqual(batch(() => undefined),expected)
  assert.deepEqual(batch(() => []),Array(8).fill(undefined))
  assert.deepEqual(batch(() => { throw Error('Owned test refusal') }),Array(8).fill(undefined))
  const cases = ['matching-digest-and-metadata', 'optional-bridge-absence', 'malformed-bridge-output', 'bridge-error']
  {
    const changed = join(roots[0],'assets/nested/body-003.txt')
    const result = batch(jobs => {
      chmodSync(changed,0o700)
      try { return readSavedMenuBatch(jobs) }
      finally { chmodSync(changed,0o600) }
    })
    assert.deepEqual(result,[undefined,...expected.slice(1)])
    cases.push('owner-execute-during-native-read')
  }
  {
    const selected = join(roots[0],'assets/nested/body-005.txt'), moved = selected + '.owned-backup'
    const result = batch(jobs => {
      assert.throws(() => lstatSync(moved),{code:'ENOENT'})
      renameSync(selected,moved)
      symlinkSync(moved,selected)
      const link = lstatSync(selected,{bigint:true})
      try { return readSavedMenuBatch(jobs) }
      finally {
        const current = lstatSync(selected,{bigint:true})
        assert.ok(current.isSymbolicLink() && current.dev === link.dev && current.ino === link.ino)
        unlinkSync(selected)
        renameSync(moved,selected)
      }
    })
    assert.deepEqual(result,[undefined,...expected.slice(1)])
    cases.push('symlink-during-native-read')
  }
  {
    const changed = join(roots[0],'assets/nested/body-003.txt')
    const old = checkedFile(changed,65536).content, next = Buffer.from(old)
    next[0] ^= 1
    const result = batch(jobs => {
      const result = readSavedMenuBatch(jobs)
      const directory = dirname(changed), before = lstatSync(directory,{bigint:true})
      writeFileSync(changed,next,{flag:'r+'})
      const after = lstatSync(directory,{bigint:true})
      assert.equal(after.mtimeNs,before.mtimeNs)
      assert.equal(after.ctimeNs,before.ctimeNs)
      return result
    })
    assert.deepEqual(result,[undefined,...expected.slice(1)])
    assert.ok(checkedFile(changed,65536).content.equals(next))
    writeFileSync(changed,old,{flag:'r+'})
    cases.push('same-size-body-change-after-native-join')
  }
  {
    const extra = join(roots[0],'new-unreviewed-leaf.txt')
    let inserted
    const result = batch(jobs => {
      const result = readSavedMenuBatch(jobs)
      writeFileSync(extra,'Inert new file',{mode:0o600,flag:'wx'})
      inserted = lstatSync(extra,{bigint:true})
      return result
    })
    assert.deepEqual(result,[undefined,...expected.slice(1)])
    assert.deepEqual(full(lstatSync(extra,{bigint:true})),full(inserted))
    unlinkSync(extra)
    cases.push('new-leaf-after-native-join')
  }
  assert.throws(() => readSavedMenuBatch(Array(9)), /exceeds its bound/)
  const [domain, files] = jobsSeen[0]
  const exceededSize = files.map(row => row[8] === 1 ? row.with(5, 17n * 1024n * 1024n) : row)
  const exceededManifest = files.map(row => row[8] === 1 ? row.with(5, 129n * 1024n) : row)
  assert.throws(() => readSavedMenuBatch([[domain,exceededSize]]), /byte limit/)
  assert.throws(() => readSavedMenuBatch([[domain,exceededManifest]]), /Invalid retained file/)
  cases.push('max-eight-jobs','max-bundle-bytes','max-retained-manifest')


  // Use two additional tiny bundles to exercise two real native joins without a full-roster load.
  const tail = []
  for (let index=8;index<10;index++) {
    const dir = join(root,'source-00'+index)
    mkdirSync(dir,{mode:0o700})
    const put = (name,data) => writeFileSync(join(dir,name),data,{mode:0o600,flag:'wx'})
    put('package.json',JSON.stringify({name:'tail-'+index,commands:[{name:'run',mode:'menu-bar'}]}))
    put('icon.png',icon)
    put('run.js',"throw Error('Owned benchmark cannot execute this file')")
    put('selection.json','{}')
    tail.push(dir)
  }
  const larger = [...roots,...tail], expectedLarge = larger.map(path=>project(readSavedMenuBundle(path)))
  const late = join(roots[0],'assets/nested/body-003.txt')
  const intact = checkedFile(late,65536).content, changed = Buffer.from(intact)
  changed[0] ^= 1
  const groups = []
  const across = readSavedMenuBundles(larger,jobs=>{
    groups.push(jobs.length)
    const result=readSavedMenuBatch(jobs)
    if (groups.length===2) writeFileSync(late,changed,{flag:'r+'})
    return result
  }).map(project)
  assert.deepEqual(groups,[8,2])
  assert.deepEqual(across,[undefined,...expectedLarge.slice(1)])
  assert.ok(checkedFile(late,65536).content.equals(changed))
  writeFileSync(late,intact,{flag:'r+'})
  assert.throws(()=>readSavedMenuBundles(Array(65),()=>{throw Error('This port must stay unused')}),/Too many saved menu bundle reads/)
  cases.push('first-file-changed-after-second-native-group','max-64-bundle-roster')

  const custody = captureRosterFixture(root)
  const rows = custody.entries.filter(row => /^source-00[0-7]\//.test(row.path) && row.kind === 'file' && !row.path.endsWith('/selection.json'))
  assert.equal(rows.length,8 * 127)
  assert.equal(rows.reduce((n,row) => n + row.bytes, 0), 8 * payload)
  const timings = []
  for (let index = 0; index < 6; index++) {
    gate.check('before-round-' + index)
    const commands = index % 2 ? [['batch',concurrent],['serial',serial]] : [['serial',serial],['batch',concurrent]]
    const row = { order:commands.map(([name])=>name) }
    for (const [name,run] of commands) {
      const start = performance.now()
      const output = run()
      row[name] = performance.now() - start
      assert.deepEqual(output,expected)
    }
    timings.push(row)
    await new Promise(resolve => setImmediate(resolve))
  }
  const medians = Object.fromEntries(['serial','batch'].map(name => {
    const samples = timings.map(row => row[name]).toSorted((a,b)=>a-b)
    return [name,(samples[2] + samples[3])/2]
  }))
  const decision = { ratio:medians.batch/medians.serial, requiredRatio:0.60, allPairsFaster:timings.every(row=>row.batch<row.serial),
    maxBatchMs:Math.max(...timings.map(row=>row.batch)), maxAllowedBatchMs:50 }
  decision.passed = decision.ratio<=decision.requiredRatio && decision.allPairsFaster && decision.maxBatchMs<=decision.maxAllowedBatchMs
  gate.check('before-verified-removal')
  checkInputs()
  assert.equal(git(['rev-parse','HEAD']).toString().trim(),config.head)
  assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),config.status)
  assert.deepEqual(directoryPin(root),rootPin)
  assert.deepEqual(directoryPin(buildRoot),buildOwner)
  const after = checkedFile(binary,2 * 1024 * 1024,false)
  assert.deepEqual([after.sha256,after.identity],[compiled.sha256,compiled.identity])
  const cleanup = removeRosterFixture(root,custody)
  const result = { schema:1, base:config.head, compiler:build, inputs:config.pins, runtime:process.version,
    addon:{path:binary,bytes:after.bytes,sha256:after.sha256,identity:after.identity,owner:buildOwner,architectures:['arm64','x86_64'],abi:6},
    scope:'Exact product reader and addon in staged Node, without catalog trust, saved state, Electron Main or native menu publication',
    bundles:8, bodyBytes:8 * payload, files:rows.length, allDigestsAndMetadataMatch:true, cases, timings, medians, decision, resourceChecks:gate.snapshots(),cleanup }
  const receipt = saveNew('saved-menu-product-batch-03-result.json',JSON.stringify(result,null,2)+'\n')
  console.log(JSON.stringify({ receipt, addon:result.addon, medians, decision, cases, cleanup }))
} catch (error) {
  console.error('Owned fixture retained for inspection if it remains at', root)
  throw error
}
