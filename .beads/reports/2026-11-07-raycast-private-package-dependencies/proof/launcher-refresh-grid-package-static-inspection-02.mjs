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



const {readlinkSync}=await import('node:fs');
function bound(p,retain=true){const f=checkedFile(p.path,Math.max(1,p.bytes,65536),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
function pin(path,max=65536){const f=checkedFile(path,max,false);return{path,bytes:f.bytes,sha256:f.sha256,identity:f.identity}}
const scopePin=pin(join(work,'launcher-refresh-grid-package-scope-02.json'));assert.equal(scopePin.sha256,'b3b150a04a1e2ccfb817f204f46ae4812065d19ce2cfb30ac46d98208dbb6e6d');const scope=JSON.parse(bound(scopePin).content),clonePin=scope.productRefresh.clone,clone=JSON.parse(bound(clonePin).content);
const terminalPin=pin(join(work,'launcher-refresh-grid-package-controller-terminal-02.json')),terminal=JSON.parse(bound(terminalPin).content);assert.equal(terminal.complete,true);assert.equal(terminal.project,scope.project);assert.equal(terminal.result.builderSucceeded,true);assert.equal(terminal.result.ownedProcessTreeStopped,true);assert.deepEqual(terminal.cloneBefore,terminal.cloneAfter);
const buildResult=terminal.result.resultPin,builder=JSON.parse(bound(buildResult).content);assert.equal(buildResult.path,join(scope.project,'build-result.json'));assert.equal(builder.builderSucceeded,true);assert.equal(builder.ownedProcessTreeStopped,true);assert.equal(builder.error,null);
const wrapper=checkedFile(join(work,'launcher-refresh-grid-package-launch-02.mjs'),65536);assert.equal(wrapper.sha256,'47699fd40236a7cf54afcf2ad53f7b9da3c517934a44909eef6d66639e8fbf74');const wt=wrapper.content.toString(),from=wt.indexOf('function verifyClone(){'),to=wt.indexOf('function repoGuard(){',from);assert.ok(from>0&&to>from);const verifyClone=Function('assert','bound','clonePin','clone','directoryPin','createHash','join','lstatSync','full','readlinkSync','realpathSync','readdirSync','checkedFile',wt.slice(from,to)+';return verifyClone')(assert,bound,clonePin,clone,directoryPin,createHash,join,lstatSync,full,readlinkSync,realpathSync,readdirSync,checkedFile);const cloneBefore=verifyClone();
assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.expectedHead);assert.equal(git(['status','--porcelain=v1','--untracked-files=all'],1048576).length,0);for(const p of scope.workerInputPins)bound(p,false);
const config=JSON.parse(bound(scope.config).content),app=join(scope.output,'mac-arm64/TockTeam Desktop.app'),resource=join(app,'Contents/Resources');assert.match(app,/raycast-private-mac-package\.noindex-[A-Za-z0-9]+\/output\/mac-arm64\/TockTeam Desktop\.app$/);assert.equal(realpathSync(app),app);const appRootIdentity=directoryPin(app);
function exactRead(fd,size,offset){assert.ok(Number.isSafeInteger(size)&&size>=0&&size<=67108864);const bytes=Buffer.alloc(size);let n=0;while(n<size){const c=readSync(fd,bytes,n,size-n,offset+n);assert.ok(c>0);n+=c}return bytes}
function openArchive(path,expectedSha){const p=pin(path,67108864);if(expectedSha)assert.equal(p.sha256,expectedSha);const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);assert.deepEqual(full(fstatSync(fd,{bigint:true})),p.identity);const prefix=exactRead(fd,8,0),headerSize=prefix.readUInt32LE(4);assert.ok(headerSize>=8&&headerSize<=16777216&&8+headerSize<p.bytes);const buffer=exactRead(fd,headerSize,8),jsonLength=buffer.readUInt32LE(4);assert.ok(jsonLength>0&&jsonLength<=headerSize-8);const json=buffer.subarray(8,8+jsonLength),header=JSON.parse(json);const entries=new Map();function walk(tree,parent=''){assert.ok(tree.files&&typeof tree.files==='object');for(const[name,node]of Object.entries(tree.files)){assert.ok(name&&!['.','..'].includes(name)&&!name.includes('/'));const key=parent?parent+'/'+name:name;if(node.files)walk(node,key);else{assert.ok(!entries.has(key));entries.set(key,node)}}}walk(header);return{pin:p,fd,entries,dataOffset:8+headerSize,headerSha256:hash(json),close(){assert.deepEqual(full(fstatSync(fd,{bigint:true})),p.identity);closeSync(fd);assert.deepEqual(full(lstatSync(path,{bigint:true})),p.identity)}}}
const oldStaticPin=pin(join(work,'launcher-native-package-static-inspection-01.json'));assert.equal(oldStaticPin.sha256,'f66eb8e10f0ff840635714057b7a29089e4f2de6e69e71bbe29c6d3d093c226b');const oldStatic=JSON.parse(bound(oldStaticPin).content),fresh=openArchive(join(resource,'app.asar')),old=openArchive(oldStatic.archive.path,oldStatic.archive.sha256);const firstParty=[],direct=[];let compare;
try{
assert.equal(old.entries.size,3895);assert.equal(fresh.entries.size,3895);assert.deepEqual([...fresh.entries.keys()].sort(),[...old.entries.keys()].sort());const descriptor=n=>({size:n.size,unpacked:!!n.unpacked,sha256:n.integrity?.hash,algorithm:n.integrity?.algorithm,link:n.link});const changed=[];for(const[k,v]of fresh.entries){if(JSON.stringify(descriptor(v))!==JSON.stringify(descriptor(old.entries.get(k))))changed.push(k)}assert.deepEqual(changed.sort(),['dist/launcher.js','dist/launcher.js.map','dist/main.js']);compare={acceptedPreviousNamespaceFiles:3895,freshNamespaceFiles:3895,missing:[],added:[],onlyChangedFiles:changed,allDependencyArchiveDescriptorsUnchanged:true};
function readPacked(path,max=16777216){const n=fresh.entries.get(path);assert.ok(n&&!n.files&&!n.link);assert.ok(Number.isSafeInteger(n.size)&&n.size>=0&&n.size<=max);let bytes;if(n.unpacked){const file=join(resource,'app.asar.unpacked',path),f=checkedFile(file,max,false);assert.equal(f.bytes,n.size);const fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW);try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),f.identity);bytes=exactRead(fd,n.size,0);assert.deepEqual(full(fstatSync(fd,{bigint:true})),f.identity)}finally{closeSync(fd)}assert.deepEqual(full(lstatSync(file,{bigint:true})),f.identity)}else{assert.match(n.offset,/^[0-9]+$/);const offset=Number(n.offset);assert.ok(Number.isSafeInteger(offset)&&fresh.dataOffset+offset+n.size<=fresh.pin.bytes);bytes=exactRead(fresh.fd,n.size,fresh.dataOffset+offset)}assert.equal(n.integrity?.algorithm,'SHA256');assert.equal(hash(bytes),n.integrity.hash);return{bytes,unpacked:!!n.unpacked,sha256:hash(bytes)}}
const selected=clone.rows.filter(r=>!r.directory&&config.files.some(s=>s.endsWith('/**')?r.path.startsWith(s.slice(0,-2)):r.path===s));assert.equal(selected.length,152);assert.deepEqual(selected.map(r=>r.path).sort(),oldStatic.firstPartyArchiveFiles.map(r=>r.path).sort());for(const row of selected){const got=readPacked(row.path);assert.equal(got.bytes.length,row.bytes);assert.equal(got.sha256,row.sha256);firstParty.push({path:row.path,bytes:row.bytes,sha256:got.sha256,unpacked:got.unpacked})}
const packageManifest=JSON.parse(readPacked('package.json',65536).bytes),sourceManifest=JSON.parse(checkedFile(join(clone.destination,'package.json'),65536).content);assert.deepEqual(packageManifest,sourceManifest);assert.equal(packageManifest.version,'0.1.14');assert.equal(Object.keys(packageManifest.dependencies).length,10);for(const name of Object.keys(packageManifest.dependencies)){const path='node_modules/'+name+'/package.json',got=readPacked(path,65536),pkg=JSON.parse(got.bytes);assert.equal(pkg.name,name);assert.equal(got.sha256,old.entries.get(path).integrity.hash);direct.push({name,version:pkg.version,path,bytes:got.bytes.length,sha256:got.sha256,sameAsAcceptedPreviousPackage:true})}
}finally{fresh.close();old.close()}
const plistPin=pin(join(app,'Contents/Info.plist')),env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'},plist=JSON.parse(execFileSync('/usr/bin/plutil',['-convert','json','-o','-',plistPin.path],{env,timeout:10000,maxBuffer:65536}));bound(plistPin);assert.equal(plist.CFBundleIdentifier,'ai.deepseek.tockteam-desktop');assert.equal(plist.CFBundleShortVersionString,'0.1.14');assert.equal(plist.CFBundleExecutable,'TockTeam Desktop');assert.equal(plist.LSMinimumSystemVersion,'12.0.0');assert.deepEqual(plist.CFBundleURLTypes.flatMap(x=>x.CFBundleURLSchemes).sort(),['tockteam','tocktutor']);assert.equal(plist.ElectronAsarIntegrity['Resources/app.asar'].algorithm,'SHA256');assert.equal(plist.ElectronAsarIntegrity['Resources/app.asar'].hash,fresh.headerSha256);
const executable=join(app,'Contents/MacOS/TockTeam Desktop'),fileInfo=execFileSync('/usr/bin/file',['-b',executable],{env,timeout:10000,maxBuffer:65536}).toString();assert.equal(fileInfo,'Mach-O 64-bit executable arm64\n');const executablePin=pin(executable,2097152);
const extras=[['bin/tockteam','bin/tockteam'],['bin/tockteam.cmd','bin/tockteam.cmd'],['lib/tockteam/cli.js','dist/tockteam.js'],['lib/tockteam/package.json','dist/release-package.json'],['tockteam-desktop.png','assets/icons/512x512.png']].map(([out,input])=>{const output=pin(join(resource,out)),source=pin(join(clone.destination,input));assert.equal(output.bytes,source.bytes);assert.equal(output.sha256,source.sha256);return{path:out,bytes:output.bytes,sha256:output.sha256}});
const node=pin(join(resource,'node-runtime/bin/node'),121911744);assert.equal(node.sha256,scope.node.sha256);assert.equal(node.bytes,scope.node.bytes);const native=pin(join(resource,'app.asar.unpacked/dist/user-raycast/menu-native.node'),2097152);assert.equal(native.sha256,clone.nativeSha256);assert.equal(native.bytes,1226224);
assert.deepEqual(verifyClone(),cloneBefore);assert.deepEqual(directoryPin(app),appRootIdentity);bound(scopePin);bound(terminalPin);bound(buildResult);for(const p of scope.workerInputPins)bound(p,false);
const result={schema:'private-mac-package-static-inspection/v3',buildResult,scope:scopePin,app,appRootIdentity,archive:{...fresh.pin,headerSha256:fresh.headerSha256,headerIntegrityMatchesPlist:true},namespaceComparison:compare,originalUnacceptedUuidPackagePreserved:true,firstPartyArchiveFiles:firstParty,directDependencyManifests:direct,extraResources:extras,node,executable:{...executablePin,fileInfo,arm64:true},native:{...native,unpacked:true,headerIntegrityMatches:true},plist:{...plistPin,identifier:plist.CFBundleIdentifier,version:plist.CFBundleShortVersionString,minimumSystemVersion:plist.LSMinimumSystemVersion,protocols:['tockteam','tocktutor']},cloneAll216FileBodiesAnd239MetadataUnchanged:true,worker16PinsUnchanged:true,runtimeWholeInputBodiesRevalidated:false,appLaunched:false,nativeLoaded:false,explicitSigningPerformed:false,installed:false,wholeGoalComplete:false};
const saved=saveNew('launcher-refresh-grid-package-static-inspection-02.json',JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify({saved,archive:result.archive,files:firstParty.length,directDependencies:direct.length,namespaceComparison:compare,native:result.native.sha256}));
