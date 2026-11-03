import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, posix } from 'node:path'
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


const {readlinkSync}=await import('node:fs');
const sourceManifest={"path":"/Users/taowang/projects/tockteam/package.json","bytes":12397,"sha256":"e5a87c33b11a48ab61e8892563a56d438ab9a007cb75a62537e7af3f29d39318","identity":{"dev":"16777234","ino":"443833219","uid":"501","mode":"33188","size":"12397","mtimeNs":"1792803285091196058","ctimeNs":"1792803285091196058"}},prior={"name":"launcher-package-builder-declared-graph-candidate-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-builder-declared-graph-candidate-02.json","bytes":1015608,"sha256":"aad6c59117f77cfa936161020b782a45f88c0aa41d26c77ac1fc7c0d5b6a0f83","identity":{"dev":"16777234","ino":"521886692","uid":"501","mode":"33152","size":"1015608","mtimeNs":"1793674887607305026","ctimeNs":"1793674887607305026"}},readerPins=[{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-json-parser-loader-01.mjs"},{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-inventory-projector-01.mjs"},{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}}],parserPins=[{"name":"package.json","bytes":551,"sha256":"fd84a394475582d3aca1da89b9d2dbb193ba7952da9f8c01a5a5474505185a29","identity":{"dev":"16777234","ino":"469489436","uid":"501","mode":"33188","size":"551","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369355473"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/package.json"},{"name":"jsonparse.js","bytes":15570,"sha256":"8fee0da896c802ccc73d8f0db740625ad0dd6b403a7bc5c86f4afdd17ba8941e","identity":{"dev":"16777234","ino":"469489439","uid":"501","mode":"33188","size":"15570","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369711973"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/jsonparse.js"}],nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},head='6385062c90a356a82617998a5a6c05e8a22553be';
const limits={sourceMetadataBytes:4194304,manifestBytes:65536,manifestHashBytes:4194304,rootCount:10,aliasLiteralBytes:4096,outputBytes:65536},rootModules=join(repo,'node_modules'),pnpmRoot=join(rootModules,'.pnpm'),started=new Date().toISOString();
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f;}
for(const p of [...readerPins,...parserPins])check(p);check(nodePin,false);assert.ok(prior.bytes<=limits.sourceMetadataBytes);check(prior,false);
let manifestHashBytes=0;
function readManifest(path,expected){const f=checkedFile(path,65536);manifestHashBytes+=f.bytes;assert.ok(manifestHashBytes<=limits.manifestHashBytes);if(expected){assert.equal(f.bytes,expected.bytes);assert.equal(f.sha256,expected.sha256);assert.deepEqual(f.identity,expected.identity);}const text=f.content.toString();assert.ok(Buffer.from(text).equals(f.content));const value=JSON.parse(text);assert.ok(value&&typeof value==='object'&&!Array.isArray(value));return{pin:{path,bytes:f.bytes,sha256:f.sha256,identity:f.identity},value};}
const source=readManifest(sourceManifest.path,sourceManifest),names=Object.keys(source.value.dependencies).sort();assert.equal(names.length,10);for(const name of names){assert.match(name,/^(?:@[A-Za-z0-9][A-Za-z0-9._-]*\/)?[A-Za-z0-9][A-Za-z0-9._-]*$/);assert.match(source.value.dependencies[name],/^[0-9]+\.[0-9]+\.[0-9]+$/);}
const {loadPinnedJsonParser}=await import(pathToFileURL(readerPins[0].path).href),{readPinnedJsonArray}=await import(pathToFileURL(readerPins[2].path).href),Parser=loadPinnedJsonParser();
let prefixRow,count=0;
const prefixSeal=await readPinnedJsonArray({source:prior,Parser,arrayKey:'records',expectedCount:1497,onRow(row){if(row.path===pnpmRoot){assert.equal(row.kind,'directory');prefixRow=JSON.parse(JSON.stringify(row));count++;}}});assert.equal(prefixSeal.complete,true);assert.equal(count,1);
function directory(path,expected){assert.equal(realpathSync(path),path);const stat=lstatSync(path,{bigint:true});assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===501n&&(Number(stat.mode)&0o022)===0);const identity=full(stat);if(expected)assert.deepEqual(identity,expected);return{path,identity};}
directory(pnpmRoot,prefixRow.identity);const publicDirectory=directory(rootModules),rootEntries=[];
for(const name of names){
 const aliasPath=join(rootModules,name),before=lstatSync(aliasPath,{bigint:true});assert.ok(before.isSymbolicLink()&&before.uid===501n&&before.size>0n&&before.size<=4096n);const bytes=readlinkSync(aliasPath,{encoding:'buffer'}),literalTarget=bytes.toString();
 assert.ok(bytes.length<=4096&&Buffer.from(literalTarget).equals(bytes)&&!literalTarget.includes('\0')&&!literalTarget.includes('\\')&&!posix.isAbsolute(literalTarget));assert.equal(bytes.length,Number(before.size));assert.ok(literalTarget.split('/').every(Boolean));assert.deepEqual(full(lstatSync(aliasPath,{bigint:true})),full(before));
 const target=posix.resolve(rootModules,literalTarget);assert.ok(target.startsWith(pnpmRoot+'/'));assert.equal(realpathSync(aliasPath),target);const parts=target.slice(pnpmRoot.length+1).split('/');assert.ok((parts.length===3&&!parts[2].startsWith('@'))||(parts.length===4&&parts[2].startsWith('@')));assert.equal(parts[1],'node_modules');assert.equal(parts.slice(2).join('/'),name);
 const root=directory(target),manifest=readManifest(join(target,'package.json'));assert.equal(manifest.value.name,name);assert.equal(manifest.value.version,source.value.dependencies[name]);
 rootEntries.push({name,specifier:source.value.dependencies[name],alias:{path:aliasPath,identity:full(before),literalTarget},root,manifest:manifest.pin,declared:{name:manifest.value.name,version:manifest.value.version}});
}
assert.equal(new Set(rootEntries.map(row=>row.root.path)).size,10);
function guard(){
 directory(pnpmRoot,prefixRow.identity);directory(rootModules,publicDirectory.identity);readManifest(sourceManifest.path,sourceManifest);
 for(const row of rootEntries){directory(row.root.path,row.root.identity);const stat=lstatSync(row.alias.path,{bigint:true});assert.ok(stat.isSymbolicLink()&&stat.uid===501n);assert.deepEqual(full(stat),row.alias.identity);assert.equal(readlinkSync(row.alias.path),row.alias.literalTarget);assert.equal(realpathSync(row.alias.path),row.root.path);readManifest(row.manifest.path,row.manifest);}
 for(const p of [...readerPins,...parserPins])check(p);assert.deepEqual(full(lstatSync(nodePin.path,{bigint:true})),nodePin.identity);
}
guard();const output=saveNew('launcher-package-production-root-selection-01.json',JSON.stringify({schema:'launcher-package-production-root-selection/v1',head,started,finished:new Date().toISOString(),sourceManifest,sourceGitCommit:'0745183c1715c27001ffdd3be860ca96c6557bb6',priorBuilderMetadata:prior,originalPnpmPrefix:{path:pnpmRoot,identity:prefixRow.identity},prefixSeal,publicNodeModulesDirectory:publicDirectory,publicDirectoryIsFirstCapture:true,limits,rootEntries,rootCount:10,allSourceNamesSpecifiersAndTargetManifestVersionsMatch:true,originalPnpmPrefixDirectoryIdentityMatched:true,manifestHashBytesBeforeSave:manifestHashBytes,allRootAliasesAndManifestsRecheckedBeforeSave:true,candidateOnly:true,sourcePayloadProvenanceAttested:false,actualDependencyResolution:false,productionClosureAdmitted:false,dependencyGraphAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false},null,2)+'\n');
guard();console.log(JSON.stringify({output,rootCount:10,manifestHashBytesAfterSave:manifestHashBytes,allRootAliasesAndManifestsRecheckedAfterSave:true,sourcePayloadProvenanceAttested:false,productionClosureAdmitted:false,packageExecutionAdmitted:false}));
