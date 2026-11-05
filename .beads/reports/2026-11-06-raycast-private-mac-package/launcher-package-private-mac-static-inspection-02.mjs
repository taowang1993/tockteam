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



import {readlinkSync} from 'node:fs';
import {relative} from 'node:path';
const evidencePin={"name":"launcher-package-private-mac-archive-evidence-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-private-mac-archive-evidence-01.json","bytes":53788,"sha256":"fa8d3d1f5bdfe5636bce70cf66c01a8e3fbf8183ecd26f2d3822cc4575aeb0db","identity":{"dev":"16777234","ino":"522869410","uid":"501","mode":"33152","size":"53788","mtimeNs":"1793901601437499731","ctimeNs":"1793901601437499731"}};
const ef=checkedFile(evidencePin.path,65536);assert.equal(ef.sha256,evidencePin.sha256);assert.deepEqual(ef.identity,evidencePin.identity);
const e=JSON.parse(ef.content);assert.equal(e.successfulArchiveInspection.exit_code,0);
const a=JSON.parse(e.successfulArchiveInspection.output),app="/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-private-mac-package-d16bcfda-01/output/mac-arm64/TockTeam Desktop.app",resource=join(app,'Contents/Resources'),appInput=join(work,'launcher-private-application-k3xivg/app'),stage=join(work,'launcher-private-runtime-v2-J5CUX8/.stage');
const archive=join(resource,'app.asar');assert.deepEqual(full(lstatSync(archive,{bigint:true})),e.archive.identity);
const build=checkedFile(e.buildResult.path,65536);assert.equal(build.sha256,e.buildResult.sha256);assert.deepEqual(build.identity,e.buildResult.identity);
const buildResult=JSON.parse(build.content);assert.ok(buildResult.builderSucceeded&&buildResult.ownedProcessTreeStopped);assert.equal(buildResult.error,null);
const plistFile=checkedFile(e.plistPin.path,65536);assert.equal(plistFile.sha256,e.plistPin.sha256);assert.deepEqual(plistFile.identity,e.plistPin.identity);
const env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'};
const plist=JSON.parse(execFileSync('/usr/bin/plutil',['-convert','json','-o','-',e.plistPin.path],{env,maxBuffer:65536,timeout:10000}));
assert.deepEqual(plist,e.plist);assert.equal(plist.ElectronAsarIntegrity['Resources/app.asar'].hash,a.headerSha);assert.equal(plist.CFBundleIdentifier,'ai.deepseek.tockteam-desktop');assert.equal(plist.CFBundleShortVersionString,'0.1.14');assert.equal(plist.CFBundleExecutable,'TockTeam Desktop');
const executable=join(app,'Contents/MacOS/TockTeam Desktop'),fileInfo=execFileSync('/usr/bin/file',['-b',executable],{env,maxBuffer:65536,timeout:10000}).toString();assert.match(fileInfo,/^Mach-O 64-bit executable arm64\n$/);
function whole(path){const st=lstatSync(path,{bigint:true});assert.ok(st.isFile()&&!st.isSymbolicLink()&&st.uid===501n);const identity=full(st),fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),h=createHash('sha256'),b=Buffer.alloc(65536);let total=0;try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),identity);while(total<Number(st.size)){const n=readSync(fd,b,0,Math.min(b.length,Number(st.size)-total),total);assert.ok(n>0);h.update(b.subarray(0,n));total+=n}assert.equal(readSync(fd,b,0,1,total),0);assert.deepEqual(full(fstatSync(fd,{bigint:true})),identity)}finally{closeSync(fd)}assert.deepEqual(full(lstatSync(path,{bigint:true})),identity);return{path,bytes:total,sha256:h.digest('hex'),identity}}
const ignored=new Set(['dist','gitHead','build','jspm','ava','xo','nyc','eslintConfig','contributors','bundleDependencies','tags','scripts','keywords','bugs']);
const direct=a.direct.map(d=>{const v=JSON.parse(JSON.stringify(d.original)),deps=v.dependencies,removeBabel=deps!=null&&typeof deps==='object'&&!Object.getOwnPropertyNames(deps).some(k=>k.startsWith('babel'));for(const prop of Object.getOwnPropertyNames(v))if(prop[0]==='_'||ignored.has(prop)||(removeBabel&&prop==='babel'))delete v[prop];assert.deepEqual(v,d.packaged,'Unexpected manifest field change '+d.path);return{path:d.path,name:d.packaged.name,version:d.packaged.version,bytes:d.bytes,sha256:d.sha256,removedMetadataKeys:Object.keys(d.original).filter(k=>!Object.hasOwn(d.packaged,k)),allRemainingFieldsMatch:true}});
assert.equal(direct.length,10);assert.equal(a.files.length,10);
const node=whole(join(resource,'node-runtime/bin/node'));assert.equal(node.bytes,121911744);assert.equal(node.sha256,'9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a');
const extras=[['bin/tockteam','bin/tockteam'],['bin/tockteam.cmd','bin/tockteam.cmd'],['lib/tockteam/cli.js','dist/tockteam.js'],['lib/tockteam/package.json','dist/release-package.json'],['tockteam-desktop.png','assets/icons/512x512.png']].map(([out,input])=>{const output=whole(join(resource,out)),source=whole(join(appInput,input));assert.equal(output.bytes,source.bytes);assert.equal(output.sha256,source.sha256);return{path:out,bytes:output.bytes,sha256:output.sha256}});
function directory(path){assert.equal(realpathSync(path),path);const s=lstatSync(path,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===501n&&(Number(s.mode)&0o022)===0);return full(s)}
directory(stage);directory(resource);directory(app);
const started=Date.now(),deadline=started+180000,tree=createHash('sha256'),sourceMetadata=createHash('sha256'),destMetadata=createHash('sha256'),counts={files:0,directories:0,aliases:0,fileBytes:0};
function within(root,path){const r=relative(root,path);assert.ok(r!==''&&!r.startsWith('../')&&r!=='..'&&!r.startsWith('/'));return r}
function walk(rel,depth){assert.ok(Date.now()<=deadline,'Runtime namespace inspection timeout');assert.ok(depth<=1024);const sp=join(stage,rel),dp=join(resource,rel),s=lstatSync(sp,{bigint:true}),t=lstatSync(dp,{bigint:true}),si=full(s),ti=full(t);assert.equal(s.uid,501n);assert.equal(t.uid,501n);assert.equal(Number(s.mode)&0o177777,Number(t.mode)&0o177777,'Mode/type changed '+rel);
 sourceMetadata.update(JSON.stringify([rel,si])+'\n');destMetadata.update(JSON.stringify([rel,ti])+'\n');
 if(s.isSymbolicLink()){const literal=readlinkSync(sp);assert.equal(readlinkSync(dp),literal,'Alias literal '+rel);const sr=realpathSync(sp),dr=realpathSync(dp);assert.equal(within(stage,sr),within(resource,dr),'Alias physical target '+rel);const se=lstatSync(sr,{bigint:true}),de=lstatSync(dr,{bigint:true});assert.ok(!se.isSymbolicLink()&&!de.isSymbolicLink());assert.equal(Number(se.mode)&0o177777,Number(de.mode)&0o177777);assert.equal(se.size,de.size);counts.aliases++;tree.update(JSON.stringify([rel,'l',Number(s.mode),literal,within(stage,sr)])+'\n')}
 else if(s.isDirectory()){assert.ok(t.isDirectory());const sn=readdirSync(sp).sort(),tn=readdirSync(dp).sort();assert.deepEqual(tn,sn,'Child namespace '+rel);assert.ok(sn.length<=30000);counts.directories++;tree.update(JSON.stringify([rel,'d',Number(s.mode),sn])+'\n');for(const name of sn){assert.ok(name!=='.'&&name!=='..'&&!name.includes('/'));walk(rel+'/'+name,depth+1)}assert.deepEqual(readdirSync(sp).sort(),sn);assert.deepEqual(readdirSync(dp).sort(),tn)}
 else{assert.ok(s.isFile()&&t.isFile(),'Unexpected runtime leaf '+rel);assert.equal(s.size,t.size,'File size '+rel);counts.files++;counts.fileBytes+=Number(s.size);tree.update(JSON.stringify([rel,'f',Number(s.mode),String(s.size)])+'\n')}
 assert.deepEqual(full(lstatSync(sp,{bigint:true})),si);assert.deepEqual(full(lstatSync(dp,{bigint:true})),ti);
}
for(const name of ['dsh-runtime','node-runtime'])walk(name,0);
assert.deepEqual(counts,{files:232812,directories:40738,aliases:18831,fileBytes:2626608809});
assert.deepEqual(full(lstatSync(archive,{bigint:true})),e.archive.identity);
const result={schema:'private-mac-package-static-inspection/v2',app,buildResult:e.buildResult,archiveEvidence:evidencePin,archive:{path:archive,bytes:e.archive.bytes,identity:e.archive.identity,sha256:a.archiveSha,headerSha256:a.headerSha,headerIntegrityMatchesPlist:true,wholeArchiveStreamChunkBytes:65536},criticalFiles:a.files,directDependencyManifests:direct,plist:e.plistPin,executable:{path:executable,fileInfo,identity:full(lstatSync(executable,{bigint:true})),arm64:true},node,extraResources:extras,runtimeNamespace:{source:stage,destination:resource,counts,namespaceModesSizesAliasTargetsMatch:true,namespaceDigest:tree.digest('hex'),sourceObservedMetadataDigest:sourceMetadata.digest('hex'),destinationObservedMetadataDigest:destMetadata.digest('hex'),elapsedMs:Date.now()-started,allRuntimeFileContentsRehashed:false,comparisonIsAtomicSnapshot:false},appLaunched:false,installed:false,signatureVerificationPerformed:false,wholeGoalComplete:false};
const pin=saveNew('launcher-package-private-mac-static-inspection-02.json',JSON.stringify(result,null,2)+'\n');process.stdout.write(JSON.stringify({pin,archive:result.archive,runtime:result.runtimeNamespace,directDependencies:direct.length,criticalFiles:a.files.length,extraResources:extras.length}));
