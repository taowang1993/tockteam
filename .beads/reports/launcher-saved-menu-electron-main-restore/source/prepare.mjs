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



const { randomUUID } = await import('node:crypto')
const { mkdirSync, readlinkSync } = await import('node:fs')
const { resolve } = await import('node:path')
const { createRequire, isBuiltin } = await import('node:module')
const expectedHead = '0142bfc06521955f39fb3a89aea94369639512f9'
assert.equal(git(['rev-parse','HEAD']).toString().trim(), expectedHead)
const pinned = (p, retain = false) => {
  const f = checkedFile(p.path, Math.max(p.bytes, 65536), retain)
  assert.equal(f.bytes, p.bytes)
  assert.equal(f.sha256, p.sha256)
  if (p.identity) assert.deepEqual(f.identity, p.identity)
  return f
}
const smallPin = (path, max = 65536) => {
  const { bytes, sha256, identity } = checkedFile(path, max, false)
  return { path, bytes, sha256, identity }
}
const oldScopePath = join(work, 'saved-menu-restore-roster-scope-05.json')
const old = JSON.parse(pinned({path:oldScopePath,bytes:59555,sha256:'aabbd5f581634d29a46f4826540f89ebc0a71eab127a83f0e395feda2f4fe227'},true).content)
const packages = JSON.parse(pinned(old.closure.installed,true).content)
for (const p of [...old.inputs, ...packages.pins]) pinned(p)
for (const a of packages.aliases) {
  assert.equal(readlinkSync(a.path), a.link)
  assert.equal(realpathSync(a.path), a.targetRoot)
  assert.deepEqual(full(lstatSync(a.path, { bigint: true })), a.identity)
}
const wrapper = {"name":"saved-menu-electron-two-restore-02.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-electron-two-restore-02.mjs","bytes":4067,"sha256":"22ce30ef1875d8e1b703f9c34fe94f73907507b9c679d676e076b1c0340ae198","identity":{"dev":"16777234","ino":"525799447","uid":"501","mode":"33152","size":"4067","mtimeNs":"1794055498475321330","ctimeNs":"1794055498475321330"}}
pinned(wrapper)
const assetPath = join(repo, 'assets/icon.png')
const asset = pinned({path:assetPath,bytes:23740,sha256:'6d71ab68d14fa45a73cf454bb23fc42dd7779101a56edf9ce7e18d7b44d0bd69'},true).content
const bridge = {path:join(repo,'src/user-raycast-mac-menu.ts'),bytes:1303,sha256:'61c8e031d5bb35c8f6cdb7b8eb79ecd6a0a52e39daa99972605eb884ea180139'}
pinned(bridge)
const compiler = smallPin(join(repo, 'node_modules/.pnpm/@esbuild+darwin-arm64@0.25.12/node_modules/@esbuild/darwin-arm64/bin/esbuild'), 10 * 1024 * 1024)
assert.equal(compiler.bytes, 9934834)
assert.equal(compiler.sha256, '3e030ee2aa86ad3c33e5e95ae0e53bb03de40e0da35c9b1180a67de4a497cae5')
const { captureRosterFixture } = await import(pathToFileURL(join(repo, 'scripts/user-raycast-roster-saved-state.mjs')).href)
const { emitRestoreTimingProbe } = await import(pathToFileURL(join(work, 'saved-menu-restore-probe-copy.mjs')).href)
const { savedMenuTitles, savedMenuTooltip } = await import(pathToFileURL(wrapper.path).href)
const root = join(work, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
const options = {mode:0o600,flag:'wx'}
const setMode = process.umask(0o077)
mkdirSync(root, {mode:0o700})
const owner = captureRosterFixture(root).owner
console.log(JSON.stringify({phase:'fixture-created',owner}))
let retained = false
try {
  const { catalogPath, menusPath, installPath, timingPath } = emitRestoreTimingProbe(root, owner)
  const { UserRaycastInstallCatalog } = await import(pathToFileURL(catalogPath).href)
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const installations = []
  for (const [index, name] of ['menu-alpha', 'menu-zeta'].entries()) {
    const dir = join(root, 'source-' + name)
    mkdirSync(dir, {mode:0o700})
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name, title: savedMenuTitles[index], author: 'Fixture Author', commands: [{ name: 'run', mode: 'menu-bar' }] }), options)
    writeFileSync(join(dir, 'run.js'), "throw new Error('This synthetic command must remain inert')\n", options)
    writeFileSync(join(dir, 'icon.png'), asset, options)
    const candidate = await catalog.prepare(dir, 'run')
    const approved = await catalog.approve(candidate.digest)
    approved.install.enable()
    const launch = { arguments: {} }
    approved.install.activateMenu('run', launch, candidate.digest)
    approved.install.updateMenuButton(candidate.extensionId, 'run', candidate.digest, launch, {
      type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title: savedMenuTitles[index], tooltip: savedMenuTooltip, icon: 'Circle' }, children: [] }],
    })
    installations.push({ name, id: approved.id, digest: candidate.digest, title: savedMenuTitles[index] })
  }
  const sources = join(root, 'bundle-inputs')
  mkdirSync(sources, {mode:0o700})
  for (const p of [catalogPath, menusPath, installPath, timingPath]) {
    const bytes = checkedFile(p, 65536).content
    // esbuild resolves absolute paths. The only changes here are file URL spellings.
    const text = bytes.toString('utf8').replaceAll('file://' + repo + '/', repo + '/').replaceAll('file://' + work + '/', work + '/')
    writeFileSync(join(sources, basename(p)), text, options)
  }
  const entry = join(sources, 'entry.mjs')
  writeFileSync(entry, [
    "import { join } from 'node:path'",
    "import { createUserRaycastDesktopMenus } from './user-raycast-desktop-menus.ts'",
    "import { UserRaycastInstallCatalog } from './user-raycast-catalog.ts'",
    "import { probe } from './restore-timing-instance.mjs'",
    "import { createUserRaycastMacMenu } from " + JSON.stringify(bridge.path),
    "import { measureTwoSavedMenus } from " + JSON.stringify(wrapper.path),
    'export function runSavedMenuRestore(fixture, nativePath, nativeImage, current) {',
    "  const catalog = new UserRaycastInstallCatalog({ root: join(fixture, 'catalog'), legacyRoot: join(fixture, 'legacy') })",
    '  return measureTwoSavedMenus({ createMenus: createUserRaycastDesktopMenus, catalog, probe, nativeImage, current,',
    '    createNative: (click, tracking) => createUserRaycastMacMenu(nativePath, click, tracking) })',
    '}',
  ].join('\n')+'\n', options)
  const module = join(root, 'restore.mjs'), meta = join(root, 'bundle-metafile.json')
  const args = [entry,'--bundle','--platform=node','--target=node24','--format=esm','--log-level=warning',
    "--banner:js=import { createRequire as requireForProof } from 'node:module'; const require = requireForProof(import.meta.url);",
    '--metafile=' + meta, '--outfile=' + module]
  const environment = { HOME: '/Users/taowang', PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' }
  assert.equal(execFileSync(compiler.path, ['--version'], {cwd:root,env:environment,timeout:5000}).toString().trim(), '0.25.12')
  execFileSync(compiler.path, args, {cwd:root,env:environment,timeout:20000,maxBuffer:8192,stdio:['ignore','pipe','pipe']})
  pinned(compiler)
  const metaPin = smallPin(meta, 128 * 1024)
  const metaBytes = (await import('node:fs')).readFileSync(meta)
  assert.equal(metaBytes.length,metaPin.bytes)
  assert.equal(hash(metaBytes),metaPin.sha256)
  assert.deepEqual(smallPin(meta,128*1024),metaPin)
  const metadata = JSON.parse(metaBytes)
  assert.deepEqual(Object.keys(metadata.outputs), ['restore.mjs'])
  assert.ok(metadata.outputs['restore.mjs'].imports.every(item => item.external && isBuiltin(item.path)))
  const known = new Map([...old.inputs, ...packages.pins, bridge, wrapper].map(pin => [pin.path, pin]))
  const compiled = []
  for (const [path, value] of Object.entries(metadata.inputs)) {
    const abs = realpathSync(resolve(root,path))
    const pin = known.get(abs)
    if (pin) pinned(pin)
    else {
      assert.equal(dirname(abs), sources, 'Unreviewed compile input: ' + abs)
      assert.ok(['entry.mjs',basename(catalogPath),basename(menusPath),basename(installPath),basename(timingPath)].includes(basename(abs)))
    }
    const read = smallPin(abs, 1024 * 1024)
    assert.equal(read.bytes, value.bytes)
    compiled.push(read)
  }
  const result = smallPin(module, 1024 * 1024)
  assert.equal(Number(result.identity.mode) & 0o777, 0o600)
  const exports = createRequire(entry)(module)
  assert.deepEqual(Object.keys(exports), ['runSavedMenuRestore'])
  assert.equal(typeof exports.runSavedMenuRestore, 'function')
  const receipt = captureRosterFixture(root)
  assert.deepEqual(receipt.owner, owner)
  assert.ok(receipt.totals.files <= 60 && receipt.totals.bytes <= 2 * 1024 * 1024 && receipt.totals.symlinks === 0)
  const compiledPin = saveNew('saved-menu-electron-two-compile-inputs-02.json', JSON.stringify(compiled,null,2)+'\n')
  const manifest = saveNew('saved-menu-electron-two-fixture-02.json', JSON.stringify({schema:'saved-menu-electron-two-fixture/v1',root,receipt,module:result,metafile:metaPin,compiler,args,compiledPin,installations,stagedNodeModuleLoad:true,nativeStarted:false},null,2)+'\n')
  retained = true
  console.log(JSON.stringify({phase:'prepared',manifest,root,totals:receipt.totals,module:result,compiled:compiled.length,installations}))
} finally {
  process.umask(setMode)
  if (!retained) {
    console.log(JSON.stringify({phase:'failed-setup-fixture-retained',root,owner}))
  }
}
