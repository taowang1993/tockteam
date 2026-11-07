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
const { mkdirSync, readFileSync, readlinkSync } = await import('node:fs')
const { resolve } = await import('node:path')
const { createRequire, isBuiltin } = await import('node:module')
const head='2da82cb7bc01d1cea5472df1ca2a8f11e539afad'
assert.equal(git(['rev-parse','HEAD']).toString().trim(),head)
assert.equal(git(['status','--porcelain=v1','--untracked-files=all','-z']).length,0)
function pin(path, maximum=65536) { const {bytes,sha256,identity}=checkedFile(path,maximum,false);return {path,bytes,sha256,identity} }
function bound(p, retain=false) {
  const f=checkedFile(p.path,Math.max(p.bytes,65536),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256)
  if(p.identity)assert.deepEqual(f.identity,p.identity)
  return f
}
const staged=JSON.parse(bound({path:join(work,'saved-menu-restore-roster-scope-05.json'),bytes:59555,sha256:'aabbd5f581634d29a46f4826540f89ebc0a71eab127a83f0e395feda2f4fe227'},true).content)
const packages=JSON.parse(bound(staged.closure.installed,true).content)
for(const p of [...staged.inputs,...packages.pins])bound(p)
for(const a of packages.aliases) {
  assert.equal(readlinkSync(a.path),a.link);assert.equal(realpathSync(a.path),a.targetRoot)
  assert.deepEqual(full(lstatSync(a.path,{bigint:true})),a.identity)
}
const measurement={"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-electron-roster-measurement.mjs","bytes":5455,"sha256":"22fa034a9b5b0f80afd397857b95bcbbc1f50e4a3144cdbffda02d2cc9ace9e2","identity":{"dev":"16777234","ino":"525806370","uid":"501","mode":"33152","size":"5455","mtimeNs":"1794058043075210284","ctimeNs":"1794058043075210284"}},test={"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-electron-roster-measurement.test.mjs","bytes":4161,"sha256":"71de8c904ea383948bcc684de0020aee3a2debbb2494716f7c8549d71fa2f8dc","identity":{"dev":"16777234","ino":"525806371","uid":"501","mode":"33152","size":"4161","mtimeNs":"1794058043079536161","ctimeNs":"1794058043079536161"}}
bound(measurement);bound(test)
const bridge=pin(join(repo,'src/user-raycast-mac-menu.ts'))
assert.equal(bridge.sha256,'61c8e031d5bb35c8f6cdb7b8eb79ecd6a0a52e39daa99972605eb884ea180139')
const compiler=pin(join(repo,'node_modules/.pnpm/@esbuild+darwin-arm64@0.25.12/node_modules/@esbuild/darwin-arm64/bin/esbuild'),10*1024*1024)
assert.equal(compiler.bytes,9934834);assert.equal(compiler.sha256,'3e030ee2aa86ad3c33e5e95ae0e53bb03de40e0da35c9b1180a67de4a497cae5')
const { captureRosterFixture }=await import(pathToFileURL(join(repo,'scripts/user-raycast-roster-saved-state.mjs')).href)
const { emitRestoreTimingProbe }=await import(pathToFileURL(join(work,'saved-menu-restore-probe-copy.mjs')).href)
const {createSnapshotResourceBoundary}=await import(pathToFileURL(join(work,'saved-menu-snapshot-resources.mjs')).href)
const {readSnapshotSystemResources}=await import(pathToFileURL(join(work,'saved-menu-snapshot-system-sampler.mjs')).href)
const cache=join(repo,'.cache')
const sample=createSnapshotResourceBoundary({readResources(){const x=readSnapshotSystemResources(cache);assert.deepEqual(x.failures,[]);return x.values}}).check('before-module-preparation')
const newName=()=> 'tockteam-user-raycast-roster-'+randomUUID()+'.noindex'
const root=join(work,newName()),roster=join(cache,newName()),options={mode:0o600,flag:'wx'}
const originalMask=process.umask(0o077)
try {
  mkdirSync(root,{mode:0o700});mkdirSync(roster,{mode:0o700})
  const receipt=captureRosterFixture(root),rosterEmpty=captureRosterFixture(roster)
  assert.deepEqual(receipt.totals,{files:0,directories:1,bytes:0,symlinks:0})
  assert.deepEqual(rosterEmpty.totals,receipt.totals)
  const rosterIdentity=directoryPin(roster,true)
  console.log(JSON.stringify({phase:'module-and-roster-roots-owned',root,roster,rosterIdentity}))
  const {catalogPath,menusPath,installPath,timingPath}=emitRestoreTimingProbe(root,receipt.owner)
  const sources=join(root,'bundle-inputs')
  mkdirSync(sources,{mode:0o700})
  for(const p of [catalogPath,menusPath,installPath,timingPath]){
    const text=checkedFile(p,65536).content.toString('utf8').replaceAll('file://'+repo+'/',repo+'/').replaceAll('file://'+work+'/',work+'/')
    writeFileSync(join(sources,basename(p)),text,options)
  }
  const entry=join(sources,'entry.mjs')
  const imports=[
    "import assert from 'node:assert/strict'",
    "import { lstatSync, realpathSync } from 'node:fs'",
    "import { join } from 'node:path'",
    "import { createUserRaycastDesktopMenus } from './user-raycast-desktop-menus.ts'",
    "import { UserRaycastInstallCatalog } from './user-raycast-catalog.ts'",
    "import { probe } from './restore-timing-instance.mjs'",
    "import { createUserRaycastMacMenu } from "+JSON.stringify(bridge.path),
    "import { measureElectronSavedMenus } from "+JSON.stringify(measurement.path),
    "import { createSnapshotResourceBoundary } from "+JSON.stringify(join(work,'saved-menu-snapshot-resources.mjs')),
    "import { readSnapshotSystemResources } from "+JSON.stringify(join(work,'saved-menu-snapshot-system-sampler.mjs')),
  ]
  const main=[
    'const fixture = '+JSON.stringify(rosterIdentity),
    'function checkFixture() {',
    '  const stat=lstatSync(fixture.path);assert.ok(stat.isDirectory());assert.equal(realpathSync(fixture.path),fixture.path)',
    "  for(const key of ['dev','ino','uid','mode'])assert.equal(stat[key],fixture[key])",
    '}',
    'export async function runSavedMenuRestore(moduleRoot, nativePath, nativeImage, current) {',
    '  assert.equal(moduleRoot,'+JSON.stringify(root)+')',
    '  checkFixture()',
    '  const resources=createSnapshotResourceBoundary({readResources(){',
    '    const sample=readSnapshotSystemResources(fixture.path);assert.deepEqual(sample.failures,[]);return sample.values',
    '  }})',
    "  const catalog=new UserRaycastInstallCatalog({root:join(fixture.path,'catalog'),legacyRoot:join(fixture.path,'legacy')})",
    '  const measurement=await measureElectronSavedMenus({createMenus:createUserRaycastDesktopMenus,catalog,probe,nativeImage,current,',
    '    createNative:(click,tracking)=>createUserRaycastMacMenu(nativePath,click,tracking),',
    '    resourceCheck(stage){checkFixture();resources.check(stage)}',
    '  })',
    '  return {...measurement,resources:resources.snapshots()}',
    '}',
  ]
  writeFileSync(entry,[...imports,...main].join('\n')+'\n',options)
  const module=join(root,'restore.mjs'),meta=join(root,'bundle-metafile.json')
  const args=[entry,'--bundle','--platform=node','--target=node24','--format=esm','--log-level=warning',
    "--banner:js=import { createRequire as requireForProof } from 'node:module'; const require = requireForProof(import.meta.url);",
    '--metafile='+meta,'--outfile='+module]
  const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'}
  assert.equal(execFileSync(compiler.path,['--version'],{cwd:root,env:environment,timeout:5000}).toString().trim(),'0.25.12')
  execFileSync(compiler.path,args,{cwd:root,env:environment,timeout:20000,maxBuffer:8192,stdio:['ignore','pipe','pipe']})
  bound(compiler)
  const metaPin=pin(meta,128*1024),metaBytes=readFileSync(meta)
  assert.equal(metaBytes.length,metaPin.bytes);assert.equal(hash(metaBytes),metaPin.sha256);assert.deepEqual(pin(meta,128*1024),metaPin)
  const metadata=JSON.parse(metaBytes)
  assert.deepEqual(Object.keys(metadata.outputs),['restore.mjs'])
  assert.ok(metadata.outputs['restore.mjs'].imports.every(item=>item.external&&isBuiltin(item.path)))
  const known=new Map([...staged.inputs,...packages.pins,bridge,measurement].map(p=>[p.path,p]))
  const compiled=[]
  for(const [name,item] of Object.entries(metadata.inputs)){
    const abs=realpathSync(resolve(root,name)),p=known.get(abs)
    if(p)bound(p)
    else {
      assert.equal(dirname(abs),sources,'Unreviewed compile input: '+abs)
      assert.ok(['entry.mjs',basename(catalogPath),basename(menusPath),basename(installPath),basename(timingPath)].includes(basename(abs)))
    }
    const row=pin(abs,1024*1024);assert.equal(row.bytes,item.bytes);compiled.push(row)
  }
  const modulePin=pin(module,1024*1024)
  assert.equal(Number(modulePin.identity.mode)&0o777,0o600)
  const loaded=createRequire(entry)(module)
  assert.deepEqual(Object.keys(loaded),['runSavedMenuRestore']);assert.equal(typeof loaded.runSavedMenuRestore,'function')
  const completed=captureRosterFixture(root)
  assert.deepEqual(completed.owner,receipt.owner);assert.deepEqual(captureRosterFixture(roster),rosterEmpty)
  assert.deepEqual(completed.totals,{files:11,directories:3,bytes:completed.totals.bytes,symlinks:0})
  assert.ok(completed.totals.bytes<2*1024*1024)
  const compileInputs=saveNew('saved-menu-electron-roster-compile-inputs-01.json',JSON.stringify(compiled,null,2)+'\n')
  const record=saveNew('saved-menu-electron-roster-module-01.json',JSON.stringify({schema:'saved-menu-electron-roster-module/v1',head,root,roster,rosterIdentity,rosterEmpty,receipt:completed,module:modulePin,
    compileInputs,metafile:metaPin,compiler,args,measurement,test,sample,sourceCount:compiled.length,noNativeLoaded:true,wholeGoalComplete:false},null,2)+'\n')
  console.log(JSON.stringify({phase:'module-ready',record,root,roster,module:modulePin,sourceCount:compiled.length,resource:sample}))
} finally {process.umask(originalMask)}
