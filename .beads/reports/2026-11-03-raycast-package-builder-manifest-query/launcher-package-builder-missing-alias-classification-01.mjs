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


const candidate={"name":"launcher-package-builder-declared-graph-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-builder-declared-graph-candidate-01.json","bytes":314634,"sha256":"c2f5f3bdfd0e9c620941d6386ee121008231ab154c1bc2bea5acfec7e026e42f","identity":{"dev":"16777234","ino":"521879170","uid":"501","mode":"33152","size":"314634","mtimeNs":"1793668448232422535","ctimeNs":"1793668448232422535"}},admissionPin={"name":"launcher-package-builder-declared-graph-root-admission-saved-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-builder-declared-graph-root-admission-saved-01.json","bytes":7487,"sha256":"182f68a0c58a95c9ffa679ea4c80495bb90f7b06156daa87e4827637a5c77f48","identity":{"dev":"16777234","ino":"521879603","uid":"501","mode":"33152","size":"7487","mtimeNs":"1793668965563266926","ctimeNs":"1793668965563266926"}},observedPin={"name":"launcher-package-builder-declared-graph-saved-consumer-observed-terminal-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-builder-declared-graph-saved-consumer-observed-terminal-01.json","bytes":5322,"sha256":"c4c7d05cfb67ba719605032d35b4d97b238ac55190216a31fd20f930a0a39799","identity":{"dev":"16777234","ino":"521879631","uid":"501","mode":"33152","size":"5322","mtimeNs":"1793669063768162021","ctimeNs":"1793669063768162021"}},readerPins=[{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-json-parser-loader-01.mjs"},{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-inventory-projector-01.mjs"},{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}}],parserPins=[{"name":"package.json","bytes":551,"sha256":"fd84a394475582d3aca1da89b9d2dbb193ba7952da9f8c01a5a5474505185a29","identity":{"dev":"16777234","ino":"469489436","uid":"501","mode":"33188","size":"551","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369355473"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/package.json"},{"name":"jsonparse.js","bytes":15570,"sha256":"8fee0da896c802ccc73d8f0db740625ad0dd6b403a7bc5c86f4afdd17ba8941e","identity":{"dev":"16777234","ino":"469489439","uid":"501","mode":"33188","size":"15570","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369711973"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/jsonparse.js"}],identityPin={"name":"launcher-package-captured-identity-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-captured-identity-01.mjs","bytes":419,"sha256":"f9bc2c32c5cbe16f0aec67b69fac49a4bb773cc94a9de77ea3850235a74a9c6d","identity":{"dev":"16777234","ino":"521879293","uid":"501","mode":"33152","size":"419","mtimeNs":"1793668634695328181","ctimeNs":"1793668634695328181"}},target="/Users/taowang/projects/tockteam/node_modules/.pnpm/electron-winstaller@5.4.0_supports-color@7.2.0/node_modules/electron-winstaller/package.json",missing="/Users/taowang/projects/tockteam/node_modules/.pnpm/electron-winstaller@5.4.0_supports-color@7.2.0/node_modules/@electron/windows-sign",dependency='@electron/windows-sign';
function pin(p){const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
function guard(){for(const p of[admissionPin,observedPin,...readerPins,...parserPins,identityPin])pin(p);const f=checkedFile(candidate.path,candidate.bytes,false);assert.equal(f.sha256,candidate.sha256);assert.deepEqual(f.identity,candidate.identity);assert.equal(git(['rev-parse','HEAD']).toString().trim(),'0c7cd2c0134cea19066a9de3d500271fcb703b99');assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)}
guard();assert.ok(candidate.bytes<=4194304);const {loadPinnedJsonParser}=await import(pathToFileURL(readerPins[0].path).href),{readPinnedJsonArray}=await import(pathToFileURL(readerPins[2].path).href),{assertCapturedIdentity}=await import(pathToFileURL(identityPin.path).href);guard();
let manifestRow,rootRow,missingParent,absence;
const seal=await readPinnedJsonArray({source:candidate,Parser:loadPinnedJsonParser(),arrayKey:'records',expectedCount:1006,onRow(row){if(row.path===target){assert.equal(row.kind,'manifest');assert.equal(manifestRow,undefined);manifestRow=row}if(row.path===dirname(target)){assert.equal(row.kind,'directory');rootRow=row}if(row.path===dirname(missing)){assert.equal(row.kind,'directory');missingParent=row}if(row.path===missing){assert.equal(row.kind,'absent-alias');absence=row}}});
assert.equal(seal.complete,true);assert.ok(manifestRow&&rootRow&&missingParent&&absence);
function physicalParents(){for(const r of[rootRow,missingParent]){const stat=lstatSync(r.path,{bigint:true});assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===BigInt(process.getuid())&&(Number(stat.mode)&0o022)===0);assert.equal(realpathSync(r.path),r.path);assertCapturedIdentity(full(stat),r.identity)}assert.throws(()=>lstatSync(missing),{code:'ENOENT'})}
physicalParents();const before=lstatSync(target,{bigint:true});assert.ok(before.isFile()&&!before.isSymbolicLink());assertCapturedIdentity(full(before),manifestRow.identity);const manifest=checkedFile(target,65536);assert.equal(manifest.bytes,manifestRow.bytes);assert.equal(manifest.sha256,manifestRow.sha256);assertCapturedIdentity(manifest.identity,manifestRow.identity);
const text=manifest.content.toString();assert.ok(Buffer.from(text).equals(manifest.content));const data=JSON.parse(text);assert.equal(data.name,'electron-winstaller');assert.equal(data.version,'5.4.0');const declarations=[];
for(const kind of['dependencies','optionalDependencies','peerDependencies']){const map=data[kind];if(map&&Object.hasOwn(map,dependency))declarations.push({kind,specifier:map[dependency]})}assert.ok(declarations.length>0);const selected={};for(const key of['name','version','main','os','cpu','engines','dependencies','optionalDependencies','peerDependencies','peerDependenciesMeta'])if(Object.hasOwn(data,key))selected[key]=data[key];
const again=checkedFile(target,65536);assert.equal(again.sha256,manifestRow.sha256);assertCapturedIdentity(again.identity,manifestRow.identity);physicalParents();guard();
const result=saveNew('launcher-package-builder-missing-alias-classification-01.json',JSON.stringify({schema:'launcher-package-builder-missing-alias-classification/v1',head:'0c7cd2c0134cea19066a9de3d500271fcb703b99',savedCandidate:candidate,savedAdmission:admissionPin,observedTerminal:observedPin,metadataSeal:seal,selectedManifest:{path:target,bytes:manifest.bytes,sha256:manifest.sha256,identity:manifest.identity},selectedCapturedRows:{manifest:manifestRow,root:rootRow,missingParent,absence},dependency,missingAlias:missing,declarations,manifestData:selected,capturedIdentityAndShaMatchedBeforeAndAfter:true,noQueryReplayed:true,staticDeclarationsOnly:true,macRouteReachabilityProven:false,dependencyGraphAdmitted:false,toolExecutionAdmitted:false,wholeGoalComplete:false},null,2)+'\n');physicalParents();guard();console.log(JSON.stringify({result,package:data.name,version:data.version,dependency,declarations,os:data.os??null,main:data.main??null,macRouteReachabilityProven:false,noQueryReplayed:true}));
