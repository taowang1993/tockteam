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

const config = {"head":"4f1f5fe4f1afdab824231fe00d016b5c623ca000","source":{"name":"saved-menu-checked-batch-probe-02.cc","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-checked-batch-probe-02.cc","bytes":9805,"sha256":"66839127217bda17fdf99dd293701f0606a6596185a0e3dced763da51cfa9144","identity":{"dev":"16777234","ino":"525890538","uid":"501","mode":"33152","size":"9805","mtimeNs":"1794061372159198771","ctimeNs":"1794061372159198771"}},"productSha256":"83cba8d0e145263580afda1df66ef02955316573e0be5300c4c9c63ff0eb0ddb"}
assert.equal(git(['rev-parse','HEAD']).toString().trim(), config.head)
assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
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
gate.check('before-compiler-and-fixture')
assert.equal(process.arch, 'arm64')
const root = join(work, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
mkdirSync(root, { mode: 0o700 })
const rootPin = directoryPin(root)
console.log(JSON.stringify({ fixtureRoot: root, rootPin }))
try {
  const source = pinned(config.source.path, config.source.sha256)
  assert.deepEqual(source.identity, config.source.identity)
  const binary = join(root, 'read-batch.node')
  const compiler = '/Library/Developer/CommandLineTools/usr/bin/clang++'
  const args = ['-arch','arm64','-mmacosx-version-min=12.0','-isysroot','/Library/Developer/CommandLineTools/SDKs/MacOSX.sdk',
    '-std=c++17','-O2','-Wall','-Wextra','-Werror','-bundle','-undefined','dynamic_lookup',
    '-I',join(repo,'.stage/node-runtime/include/node'),config.source.path,'-o',binary]
  const child = spawnOwnedChild(compiler, args, {cwd:root,env:{HOME:process.env.HOME,PATH:'/usr/bin:/bin',TMPDIR:root,LANG:'C',LC_ALL:'C'},
    detached:true,stdio:['ignore','pipe','pipe'],shell:false})
  let timeout
  const output = { stdout: '', stderr: '' }
  let outputExceeded = false
  for (const stream of ['stdout', 'stderr']) child[stream].on('data', chunk => {
    if (output[stream].length + chunk.length > 32768) outputExceeded = true
    else output[stream] += chunk.toString()
  })
  let finished
  try {
    finished = await Promise.race([
      new Promise((resolve, reject) => {
        child.once('error', reject)
        child.once('close', (code, signal) => resolve({ code, signal }))
      }),
      new Promise((_, reject) => { timeout = setTimeout(() => reject(new Error('Compiler deadline exceeded')), 30000) }),
    ])
  } finally {
    clearTimeout(timeout)
    await stopOwnedChild(child, 250, true)
  }
  const processGroupRetired = hasOwnedChildRetired(child, { group: true })
  assert.equal(processGroupRetired, true)
  assert.equal(outputExceeded, false)
  const build = { compiler, args, ...finished, processGroupRetired, ...output }
  console.log(JSON.stringify({ build }))
  assert.equal(finished.code, 0, output.stderr)
  assert.equal(finished.signal, null)
  const compiled = checkedFile(binary, 2 * 1024 * 1024, false)
  assert.deepEqual(pinned(config.source.path, config.source.sha256).identity, source.identity)
  gate.check('before-private-addon-load')
  const { readBatch } = createRequire(join(root, 'driver.mjs'))(binary)
  assert.equal(typeof readBatch, 'function')
  assert.equal(checkedFile(binary, 2 * 1024 * 1024, false).sha256, compiled.sha256)

  const sourcePath = join(repo, 'src/user-raycast-bundle-files.ts')
  const product = pinned(sourcePath, config.productSha256)
  const relocated = join(root, 'reader-with-planner.ts')
  const reader = product.content.toString().replace(/from '\.\/([^'\n]+\.ts)'/g, (_match, name) =>
    'from ' + JSON.stringify(pathToFileURL(join(repo,'src',name)).href))
  writeFileSync(relocated, reader + '\nexport {walkBundleFiles, comparePaths, frameBundleFile, ownsExecute}\n', { mode: 0o600, flag: 'wx' })
  const { readSavedMenuBundle } = await import(pathToFileURL(sourcePath).href)
  const { walkBundleFiles, comparePaths, frameBundleFile, ownsExecute, USER_RAYCAST_BUNDLE_LIMITS: limits } = await import(pathToFileURL(relocated).href)
  const { readTrustedRaycastFileSnapshot } = await import(pathToFileURL(join(repo,'src/trusted-raycast-artifact-admission.ts')).href)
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

  function plan(directory) {
    const files = new Map(), directories = []
    let total = 0
    walkBundleFiles(directory, limits.entries, path => lstatSync(path,{bigint:true}), (name, path, stat) => {
      const maxBytes = Math.min(limits.bytes - total, name === 'selection.json' ? 4096 : limits.bytes)
      assert.ok(stat.isFile() && files.size < limits.files && stat.size <= BigInt(maxBytes) && !(stat.mode & 0o7000n))
      total += Number(stat.size)
      files.set(name,{path,stat})
    }, (path, stat) => directories.push({path,stat}))
    const selection = files.get('selection.json')
    files.delete('selection.json')
    const executable = [...files.values()].some(({stat}) => ownsExecute(stat))
    const rows = [...files].sort(([left],[right]) => comparePaths(left,right)).map(([name,{path,stat}]) => [
      path, frameBundleFile(name, Number(stat.size), executable, ownsExecute(stat)), stat.dev, stat.ino, stat.mode, stat.size, stat.mtimeNs, stat.ctimeNs,
      name === 'package.json' ? 1 : name === 'icon.png' ? 2 : 0,
    ])
    return { job:[executable, rows], selection, directories }
  }
  function complete(plans, results) {
    return plans.map(({selection,directories},index) => {
      const bytes = readTrustedRaycastFileSnapshot(selection.path,4096,selection.stat).bytes
      for (const {path,stat} of directories) {
        const current = lstatSync(path,{bigint:true})
        assert.ok(current.isDirectory() && current.dev === stat.dev && current.ino === stat.ino && current.mode === stat.mode
          && current.mtimeNs === stat.mtimeNs && current.ctimeNs === stat.ctimeNs, 'Directory changed after planning')
      }
      const [digest,manifest,icon] = results[index]
      return [digest,manifest,icon,bytes]
    })
  }
  const stream = () => roots.map(path => {
    const { digest, files, selection } = readSavedMenuBundle(path)
    return [digest,files.get('package.json'),files.get('icon.png'),selection]
  })
  const run = lanes => {
    const plans = roots.map(plan)
    return complete(plans, readBatch(plans.map(plan => plan.job),lanes))
  }

  const expected = stream()
  assert.deepEqual(run(1),expected)
  assert.deepEqual(run(4),expected)
  const cases = []
  {
    const plans = roots.map(plan), changed = join(roots[0],'assets/nested/body-003.txt')
    chmodSync(changed,0o700)
    try { assert.throws(() => readBatch(plans.map(plan => plan.job),4), /Checked read batch failed/); cases.push('owner-execute') }
    finally { chmodSync(changed,0o600) }
  }
  {
    const plans = roots.map(plan), selected = join(roots[0],'assets/nested/body-005.txt'), moved = selected + '.owned-backup'
    assert.throws(() => lstatSync(moved), { code:'ENOENT' })
    renameSync(selected,moved)
    symlinkSync(moved,selected)
    const link = lstatSync(selected,{bigint:true})
    try { assert.throws(() => readBatch(plans.map(plan => plan.job),4), /Checked read batch failed/); cases.push('symlink-substitution') }
    finally {
      const current = lstatSync(selected,{bigint:true})
      assert.ok(current.isSymbolicLink() && current.dev === link.dev && current.ino === link.ino)
      unlinkSync(selected)
      renameSync(moved,selected)
    }
  }
  {
    const plans = roots.map(plan), extra = join(roots[0],'new-unreviewed-leaf.txt')
    writeFileSync(extra,'Inert new file',{mode:0o600,flag:'wx'})
    const inserted = lstatSync(extra,{bigint:true})
    try {
      const result = readBatch(plans.map(plan => plan.job),4)
      assert.throws(() => complete(plans,result), /Directory changed after planning/)
      cases.push('new-directory-leaf')
    } finally {
      assert.deepEqual(full(lstatSync(extra,{bigint:true})),full(inserted))
      unlinkSync(extra)
    }
  }
  assert.throws(() => readBatch(Array(9),4), /exceeds its bound/)
  assert.throws(() => readBatch([plan(roots[0]).job],5), /lane count/)
  cases.push('max-eight-jobs','max-four-lanes')

  // Measure the whole checked reader, including enumeration, marshaling, copies and namespace verification.
  const custody = captureRosterFixture(root)
  const rows = custody.entries.filter(row => /^source-\d+\//.test(row.path) && row.kind === 'file' && !row.path.endsWith('/selection.json'))
  assert.equal(rows.length,8 * 127)
  assert.equal(rows.reduce((n,row) => n + row.bytes, 0), 8 * payload)
  const commands = { streamed:stream, nativeOne:() => run(1), nativeFour:() => run(4) }
  const orders = [
    ['streamed','nativeOne','nativeFour'],['nativeOne','nativeFour','streamed'],['nativeFour','streamed','nativeOne'],
    ['nativeFour','nativeOne','streamed'],['streamed','nativeFour','nativeOne'],['nativeOne','streamed','nativeFour'],
  ]
  const timings = []
  for (const [index, order] of orders.entries()) {
    gate.check('before-round-' + index)
    const round = { order }
    for (const name of order) {
      const start = performance.now()
      const results = commands[name]()
      round[name] = performance.now() - start
      assert.deepEqual(results,expected)
    }
    timings.push(round)
    await new Promise(resolve => setImmediate(resolve))
  }
  const medians = Object.fromEntries(Object.keys(commands).map(name => {
    const samples = timings.map(row => row[name]).toSorted((a,b)=>a-b)
    return [name, (samples[2] + samples[3])/2]
  }))
  const decision = { ratio: medians.nativeFour / medians.streamed, requiredRatio: 0.60,
    allPairsFaster: timings.every(row => row.nativeFour < row.streamed),
    maxBatchMs: Math.max(...timings.map(row => row.nativeFour)), maxAllowedBatchMs: 50 }
  decision.passed = decision.ratio <= decision.requiredRatio && decision.allPairsFaster && decision.maxBatchMs <= decision.maxAllowedBatchMs
  gate.check('before-verified-removal')
  assert.deepEqual(pinned(sourcePath,config.productSha256).identity,product.identity)
  assert.equal(git(['rev-parse','HEAD']).toString().trim(),config.head)
  assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
  assert.deepEqual(directoryPin(root),rootPin)
  const cleanup = removeRosterFixture(root,custody)
  const result = { schema:1, head:config.head, compiler:build, source:config.source, productSha256:config.productSha256,
    addon:{sha256:compiled.sha256,bytes:compiled.bytes}, runtime:process.version, scope:'Direct read only, excludes trust, saved state and native menu publication',
    bundles:8, bodyBytes:8 * payload, files:rows.length, lanes:[1,4], scratchBytesPerLane:256 * 1024,
    allDigestsAndMetadataMatch:true, cases, timings, medians, decision, resourceChecks:gate.snapshots(), cleanup }
  const receipt = saveNew('saved-menu-checked-batch-probe-02-result.json',JSON.stringify(result,null,2)+'\n')
  console.log(JSON.stringify({ receipt, medians, decision, cases, cleanup }))
} catch (error) {
  console.error('Owned fixture retained for inspection if it remains at', root)
  throw error
}
