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



const {mkdirSync,mkdtempSync,readlinkSync,symlinkSync}=await import('node:fs');
const admissionPath=join(work,'launcher-refresh-grid-cpu-root-admission-03.json'),admissionFile=checkedFile(admissionPath,65536);assert.equal(admissionFile.sha256,'2a3619c32ec48824346c37eb5d75536000a7cd45b28782eb4cffe5f5c00c60f6');const admission=JSON.parse(admissionFile.content);assert.equal(admission.actualExternalToolExitZeroObserved,true);assert.equal(admission.sessionRetired,true);
const oldPath=join(work,'launcher-native-app-clone-01.json'),oldFile=checkedFile(oldPath,65536);assert.equal(oldFile.sha256,'d48c2c9a7a1d16d4d49912947ce6f8535ce83e62895cf73da9eb0a981b737b46');const old=JSON.parse(oldFile.content),oldApp=old.destination;
assert.equal(old.onlyChangedPath,'dist/user-raycast/menu-native.node');assert.deepEqual(old.rows.find(r=>r.path===old.onlyChangedPath),old.oldAddon);assert.equal(old.newAddon.sha256,'154cf98d92811b5f3d3b1a0187b57768e967c10baaffac6ea063e30dfb047610');const acceptedNative=checkedFile(old.newAddon.path,old.newAddon.bytes,false);assert.equal(acceptedNative.sha256,old.newAddon.sha256);assert.deepEqual(acceptedNative.identity,old.newAddon.identity);
const templateRows=old.rows.map(r=>r.path===old.onlyChangedPath?{...r,bytes:old.newAddon.bytes,sha256:old.newAddon.sha256}:r);

const outputFile=checkedFile(admission.outputManifest.path,65536);assert.equal(outputFile.sha256,admission.outputManifest.sha256);assert.deepEqual(outputFile.identity,admission.outputManifest.identity);const output=JSON.parse(outputFile.content);assert.equal(output.outputs.length,225);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),'abf5f1981e5486b4e9835ef2d04dd8059d04f632');for(const binding of admission.sourceMapBindings){const f=checkedFile(binding.source.path,1024*1024,false);assert.equal(f.sha256,binding.source.sha256);assert.deepEqual(f.identity,binding.source.identity)}assert.equal(git(['status','--porcelain=v1','--untracked-files=all'],1048576).length,0);
const oldByName=new Map(templateRows.map(r=>[r.path,r])),newDistByName=new Map(output.outputs.map(r=>[r.path,r])),priorDist=JSON.parse(checkedFile(join(work,'launcher-refresh-grid-dist-baseline-01.json'),65536).content);
const priorRelease=priorDist.dist.find(r=>r.path==='dist/release-package.json');assert.deepEqual(newDistByName.get('dist/release-package.json'),priorRelease);
const curatedPath=join(oldApp,'package.json'),curatedFile=checkedFile(curatedPath,65536);assert.equal(curatedFile.sha256,oldByName.get('package.json').sha256);const curated=JSON.parse(curatedFile.content),release=JSON.parse(checkedFile(join(repo,'dist/release-package.json'),65536).content);
assert.deepEqual(Object.keys(release).filter(k=>!Object.hasOwn(curated,k)).sort(),['build','files','scripts']);assert.equal(release.dependencies,undefined);
const reconstructed={...release,dependencies:curated.dependencies};for(const k of['build','files','scripts'])delete reconstructed[k];assert.deepEqual(reconstructed,curated);
const aliasPath=join(oldApp,'node_modules'),oldAliasBefore=full(lstatSync(aliasPath,{bigint:true}));assert.ok(lstatSync(aliasPath).isSymbolicLink());assert.equal(readlinkSync(aliasPath),old.alias.literal);assert.equal(realpathSync(aliasPath),old.alias.resolvedTarget);const dependencyRootPin=directoryPin(old.alias.resolvedTarget);
const sourcePins=new Map(),sourceDirectories=[],oldNames=new Map([['',templateRows.filter(r=>!r.path.includes('/')).map(r=>r.path).concat('node_modules').sort()]]);
for(const r of templateRows)if(r.directory)oldNames.set(r.path,templateRows.filter(c=>dirname(c.path)===r.path).map(c=>basename(c.path)).sort());
const oldRootStat=lstatSync(oldApp,{bigint:true});assert.ok(oldRootStat.isDirectory()&&!oldRootStat.isSymbolicLink()&&oldRootStat.uid===BigInt(process.getuid()));sourceDirectories.push({path:oldApp,identity:full(oldRootStat),children:oldNames.get('')});
for(const r of templateRows){const path=join(oldApp,r.path),s=lstatSync(path,{bigint:true});assert.equal(realpathSync(path),path);assert.equal(Number(s.mode),r.mode);assert.equal(s.uid,BigInt(process.getuid()));if(r.directory){assert.ok(s.isDirectory()&&!s.isSymbolicLink());sourceDirectories.push({path,identity:full(s),children:oldNames.get(r.path)})}else{assert.ok(s.isFile()&&!s.isSymbolicLink());assert.equal(s.nlink,1n);const f=checkedFile(path,Math.max(1,r.bytes),false);assert.equal(f.bytes,r.bytes);assert.equal(f.sha256,r.sha256);sourcePins.set(path,{path,bytes:f.bytes,sha256:f.sha256,identity:f.identity,nlink:'1'})}}
for(const dir of sourceDirectories){assert.deepEqual(full(lstatSync(dir.path,{bigint:true})),dir.identity);assert.deepEqual(readdirSync(dir.path).sort(),dir.children)}
const combined=[...templateRows.filter(r=>r.path!=='dist'&&!r.path.startsWith('dist/')),...output.outputs].sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);assert.equal(combined.length,237);assert.equal(combined.filter(r=>!r.directory).length,216);
const targetParent=mkdtempSync(join(work,'launcher-refresh-grid-application.noindex-')),app=join(targetParent,'app');assert.match(basename(targetParent),/^launcher-refresh-grid-application\.noindex-[A-Za-z0-9]+$/u);assert.equal(Number(lstatSync(targetParent,{bigint:true}).mode)&0o777,0o700);mkdirSync(app,{mode:0o700});const destinationRows=[],extraInputPins=[],changed=[];
function copy(from,to,r){
 const f=checkedFile(from,Math.max(1,r.bytes),false);assert.equal(f.bytes,r.bytes);assert.equal(f.sha256,r.sha256);assert.equal(Number(lstatSync(from,{bigint:true}).mode),r.mode);assert.equal(lstatSync(from,{bigint:true}).nlink,1n);sourcePins.set(from,{path:from,bytes:f.bytes,sha256:f.sha256,identity:f.identity,nlink:'1'});
 const src=openSync(from,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),dst=openSync(to,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,r.mode&0o777),buffer=Buffer.alloc(65536),h=createHash('sha256');let size=0;
 try{assert.deepEqual(full(fstatSync(src,{bigint:true})),f.identity);while(true){const n=readSync(src,buffer,0,buffer.length,null);if(!n)break;size+=n;assert.ok(size<=r.bytes);writeFileSync(dst,buffer.subarray(0,n));h.update(buffer.subarray(0,n))}fsyncSync(dst);assert.equal(size,r.bytes);assert.equal(h.digest('hex'),r.sha256);assert.deepEqual(full(fstatSync(src,{bigint:true})),f.identity)}finally{closeSync(src);closeSync(dst)}
 const saved=checkedFile(to,Math.max(1,r.bytes),false);assert.equal(saved.sha256,r.sha256);assert.equal(saved.bytes,r.bytes);assert.equal(Number(lstatSync(to,{bigint:true}).mode),r.mode);assert.equal(lstatSync(to,{bigint:true}).nlink,1n);destinationRows.push({...r});if(oldByName.get(r.path)?.sha256!==r.sha256)changed.push({path:r.path,oldSha256:oldByName.get(r.path)?.sha256,newSha256:r.sha256,bytes:r.bytes});if(!r.path.startsWith('dist/'))extraInputPins.push(sourcePins.get(from));
}
for(const r of combined){const to=join(app,r.path);if(r.directory){mkdirSync(to,{mode:r.mode&0o777});destinationRows.push({...r})}else copy(r.path.startsWith('dist/')?join(repo,r.path):join(oldApp,r.path),to,r)}
const alias=join(app,'node_modules');symlinkSync(old.alias.literal,alias);assert.equal(readlinkSync(alias),old.alias.literal);assert.equal(realpathSync(alias),old.alias.resolvedTarget);assert.deepEqual(directoryPin(old.alias.resolvedTarget),dependencyRootPin);
const meta=[],namesByDir=new Map([['',combined.filter(r=>!r.path.includes('/')).map(r=>r.path).concat('node_modules').sort()]]);
for(const r of combined)if(r.directory)namesByDir.set(r.path,combined.filter(c=>dirname(c.path)===r.path).map(c=>basename(c.path)).sort());
for(const name of['',...combined.map(r=>r.path),'node_modules'].sort()){
 const path=join(app,name),s=lstatSync(path,{bigint:true}),identity=full(s),row={path:name||'.',identity,nlink:String(s.nlink)};
 if(name==='node_modules'){assert.ok(s.isSymbolicLink());assert.equal(readlinkSync(path),old.alias.literal);assert.equal(realpathSync(path),old.alias.resolvedTarget);row.symlink=old.alias.literal}
 else if(namesByDir.has(name)){assert.ok(s.isDirectory()&&!s.isSymbolicLink());assert.deepEqual(readdirSync(path).sort(),namesByDir.get(name));row.directory=true;row.children=namesByDir.get(name)}
 else{const expected=combined.find(r=>r.path===name),f=checkedFile(path,Math.max(1,expected.bytes),false);assert.equal(f.sha256,expected.sha256);assert.deepEqual(f.identity,identity);assert.equal(s.nlink,1n)}
 meta.push(row);
}
for(const p of sourcePins.values()){assert.deepEqual(full(lstatSync(p.path,{bigint:true})),p.identity);assert.equal(lstatSync(p.path,{bigint:true}).nlink,1n)}
for(const dir of sourceDirectories){assert.deepEqual(full(lstatSync(dir.path,{bigint:true})),dir.identity);assert.deepEqual(readdirSync(dir.path).sort(),dir.children)}
assert.deepEqual(full(lstatSync(aliasPath,{bigint:true})),oldAliasBefore);assert.equal(readlinkSync(aliasPath),old.alias.literal);assert.equal(realpathSync(aliasPath),old.alias.resolvedTarget);
const digest=createHash('sha256');for(const row of meta)digest.update(JSON.stringify(row)+'\n');const parts=[];for(let i=0;i<meta.length;i+=100)parts.push(saveNew('launcher-refresh-grid-app-metadata-02-part'+(parts.length+1)+'.json',JSON.stringify(meta.slice(i,i+100),null,2)+'\n'));
const clone={schema:'launcher-refresh-grid-app-clone/v1',head:admission.head,currentProofHead:'abf5f1981e5486b4e9835ef2d04dd8059d04f632',shortAlphanumericTemporaryRootRequiredForNpmOutput:true,cpuAdmission:{path:admissionPath,bytes:admissionFile.bytes,sha256:admissionFile.sha256,identity:admissionFile.identity},template:{path:oldPath,bytes:oldFile.bytes,sha256:oldFile.sha256,identity:oldFile.identity},sourceApp:oldApp,sourceAppRootIdentity:full(oldRootStat),destination:app,destinationRootIdentity:directoryPin(app),distManifest:admission.outputManifest,files:216,directories:22,symlinks:1,fileBytes:combined.filter(r=>!r.directory).reduce((s,r)=>s+r.bytes,0),rows:destinationRows,changedFilesFromNativeTemplate:changed,unchangedFilesFromNativeTemplate:216-changed.length,sourceInputFilesVerified:sourcePins.size,sourceMetadataBeforeAfterEqual:true,extraInputPins,alias:{path:alias,literal:old.alias.literal,resolvedTarget:old.alias.resolvedTarget,targetIdentity:dependencyRootPin},metadataRecords:meta.length,metadataSha256:digest.digest('hex'),metadataParts:parts,nativeSha256:newDistByName.get('dist/user-raycast/menu-native.node').sha256,templateNativeOverride:{path:old.onlyChangedPath,old:old.oldAddon,published:old.newAddon,exactlyOnePriorRootOverride:true},packageManifestAndDependencyContractUnchanged:true,packageManifestContract:'Same accepted curated app manifest; current release manifest unchanged from prior CPU baseline, with files/scripts/build omitted and the same ten runtime dependencies injected',actualPackageBuild:false,appLaunch:false,wholeGoalComplete:false};
assert.equal(changed.length,4);assert.equal(clone.fileBytes,66973027);assert.equal(meta.length,239);const saved=saveNew('launcher-refresh-grid-app-clone-02.json',JSON.stringify(clone,null,2)+'\n');assert.equal(git(['status','--porcelain=v1','--untracked-files=all'],1048576).length,0);
console.log(JSON.stringify({clone:saved,app,fileBytes:clone.fileBytes,files:216,directories:22,symlinks:1,changed,metadataParts:parts,sourceInputFilesVerified:sourcePins.size}));
