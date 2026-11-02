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


const inputs=[{"accepted":{"name":"launcher-package-tool-pnpm-candidate-admission-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-pnpm-candidate-admission-01.json","bytes":3116,"sha256":"32fdc363b782d8d51c284632951ed713868e8d79e412350b12c43dcdc1d8fed3","identity":{"dev":"16777234","ino":"521835172","uid":"501","mode":"33152","size":"3116","mtimeNs":"1793632358193944187","ctimeNs":"1793632358193944187"}},"terminal":{"name":"launcher-package-tool-pnpm-capture-external-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-pnpm-capture-external-01.json","bytes":3231,"sha256":"d2679024239824c0c445227cdd18d07991ba068e25afe287c2d7d22ea66c5060","identity":{"dev":"16777234","ino":"521835171","uid":"501","mode":"33152","size":"3231","mtimeNs":"1793632358056396486","ctimeNs":"1793632358056396486"}},"result":{"name":"launcher-package-tool-pnpm-candidate-result-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-pnpm-candidate-result-01.json","bytes":5593,"sha256":"a5376cda1bf1c41a9e69ac50503f00a271ef2f0f8d5f14755a1018c20759657e","identity":{"dev":"16777234","ino":"521835170","uid":"501","mode":"33152","size":"5593","mtimeNs":"1793632358048689917","ctimeNs":"1793632358048689917"}},"dataset":{"name":"launcher-package-tool-pnpm-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-pnpm-candidate-01.json","bytes":353381,"sha256":"ce8e64ba3f1dd2cbb0ec48a44210414c8c55dd19b7b83a50014977e4243afd20","identity":{"dev":"16777234","ino":"521835169","uid":"501","mode":"33152","size":"353381","mtimeNs":"1793632358037056961","ctimeNs":"1793632358037056961"}},"counts":{"entries":1103,"files":895,"directories":208,"symlinks":0,"fileBytes":36803640},"elapsedMs":745,"toolExecutionAdmitted":false},{"role":"electron","accepted":{"name":"launcher-package-tool-electron-candidate-admission-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-electron-candidate-admission-01.json","bytes":3149,"sha256":"8e29a7c1e68ffbe36424fc9a7557341dea22c2b13e8845d4e8c551a78e4bbfb3","identity":{"dev":"16777234","ino":"521835308","uid":"501","mode":"33152","size":"3149","mtimeNs":"1793632657855640528","ctimeNs":"1793632657855640528"}},"terminal":{"name":"launcher-package-tool-electron-capture-external-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-electron-capture-external-01.json","bytes":3295,"sha256":"bced03972ecdb5a30801af207871f30765ba462f4d2a63a3d6f8059130deb8d6","identity":{"dev":"16777234","ino":"521835305","uid":"501","mode":"33152","size":"3295","mtimeNs":"1793632657715273510","ctimeNs":"1793632657715273510"}},"result":{"name":"launcher-package-tool-electron-candidate-result-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-electron-candidate-result-01.json","bytes":5685,"sha256":"2a2f2c0e4f8ec5ef50f75e2d26f9ba5ecf2e3511f4b1f780ed66aff3d0b1e73b","identity":{"dev":"16777234","ino":"521835304","uid":"501","mode":"33152","size":"5685","mtimeNs":"1793632657708166168","ctimeNs":"1793632657708166168"}},"dataset":{"name":"launcher-package-tool-electron-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-electron-candidate-01.json","bytes":207124,"sha256":"06215c81f4828af0adcc3b876447cdeec433e089ecf7c0256051192780d7526f","identity":{"dev":"16777234","ino":"521835303","uid":"501","mode":"33152","size":"207124","mtimeNs":"1793632657695427817","ctimeNs":"1793632657695427817"}},"counts":{"entries":602,"files":274,"directories":314,"symlinks":14,"fileBytes":301152514},"elapsedMs":956,"toolExecutionAdmitted":false},{"role":"electron-builder","accepted":{"name":"launcher-package-tool-electron-builder-candidate-admission-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-electron-builder-candidate-admission-01.json","bytes":3202,"sha256":"5227ea8a7d387bc28adefd80730753913f45862f0c214b9f3a60cfff5553cf50","identity":{"dev":"16777234","ino":"521835325","uid":"501","mode":"33152","size":"3202","mtimeNs":"1793632669038676256","ctimeNs":"1793632669038676256"}},"terminal":{"name":"launcher-package-tool-electron-builder-capture-external-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-electron-builder-capture-external-01.json","bytes":3363,"sha256":"a605666d73b885282f69399d981a1db4ee9ee0c380847033b70d2583b916feab","identity":{"dev":"16777234","ino":"521835324","uid":"501","mode":"33152","size":"3363","mtimeNs":"1793632668901625450","ctimeNs":"1793632668901625450"}},"result":{"name":"launcher-package-tool-electron-builder-candidate-result-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-electron-builder-candidate-result-01.json","bytes":5864,"sha256":"0ceb056ffb7fca358d48bbb03653812e6abad40bd9cc9df4cb32fb2a327afac3","identity":{"dev":"16777234","ino":"521835323","uid":"501","mode":"33152","size":"5864","mtimeNs":"1793632668894572359","ctimeNs":"1793632668894572359"}},"dataset":{"name":"launcher-package-tool-electron-builder-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-electron-builder-candidate-01.json","bytes":15622,"sha256":"fcbc1ac0802d584069c07c086add5ea87bb45d13d6ac2ab45129faba68622753","identity":{"dev":"16777234","ino":"521835322","uid":"501","mode":"33152","size":"15622","mtimeNs":"1793632668889281802","ctimeNs":"1793632668889281802"}},"counts":{"entries":38,"files":33,"directories":5,"symlinks":0,"fileBytes":91730},"elapsedMs":126,"toolExecutionAdmitted":false}],codePins=[{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-json-parser-loader-01.mjs"},{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-inventory-projector-01.mjs"},{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}},{"name":"launcher-package-link-resolver-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-link-resolver-01.mjs","bytes":3759,"sha256":"cf5372a035066c5ac641ac9692c4734ba088ae5f14d7dc6a1218f120afbc64eb","identity":{"dev":"16777234","ino":"521816555","uid":"501","mode":"33152","size":"3759","mtimeNs":"1793620127337359225","ctimeNs":"1793620127337359225"}}],head='33f6b93cee29563b2f03fb3b114d109cc6cc9eb9';
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:p.bytes,retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
function cleanGit(){assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)}
cleanGit();for(const p of codePins)check(p);
for(const i of inputs){for(const k of ['accepted','terminal','result'])check(i[k]);check(i.dataset,false)}
const {loadPinnedJsonParser}=await import(pathToFileURL(codePins[0].path).href),{readPinnedJsonArray}=await import(pathToFileURL(codePins[2].path).href),{resolveLiteralLink}=await import(pathToFileURL(codePins[3].path).href),Parser=loadPinnedJsonParser();
const observations=[];let totalEncodedNames=0;
for(const i of inputs){
 const result=JSON.parse(check(i.result).content),admission=JSON.parse(check(i.accepted).content),terminal=JSON.parse(check(i.terminal).content);
 assert.equal(terminal.status,0);assert.equal(terminal.signal,null);assert.equal(terminal.error,null);assert.deepEqual(admission.externalTerminal,i.terminal);assert.deepEqual(admission.dataset,i.dataset);assert.deepEqual(result.dataset,i.dataset);assert.deepEqual(result.counts,i.counts);assert.equal(result.allKnownAndCapturedIdentitiesStableAfterWrite,true);assert.equal(result.snapshotComplete,true);assert.equal(result.toolExecutionAdmitted,false);
 const namespace=new Map(),links=new Map(),logical=createHash('sha256');let files=0,directories=0,fileBytes=0;
 const seal=await readPinnedJsonArray({source:i.dataset,Parser,arrayKey:'records',expectedCount:result.counts.entries,onRow(item){
  assert.deepEqual(Object.keys(item).sort(),['identity','row']);const r=item.row;
  assert.equal(typeof r.path,'string');assert.ok(r.path===result.role||r.path.startsWith(result.role+'/'));assert.ok(!namespace.has(r.path));
  totalEncodedNames+=Buffer.byteLength(JSON.stringify(r.path))+16;assert.ok(totalEncodedNames<=4*1024*1024,'Selected namespace metadata exceeds its encoded budget');
  const kind=r.directory===true?'directory':Object.hasOwn(r,'symlink')?'symlink':'file';namespace.set(r.path,kind);logical.update(JSON.stringify(item)+'\n');
  if(kind==='directory')directories++;else if(kind==='symlink'){assert.equal(typeof r.symlink,'string');links.set(r.path,{target:r.symlink})}else{assert.ok(Number.isSafeInteger(r.bytes)&&r.bytes>=0);assert.match(r.sha256,/^[0-9a-f]{64}$/);files++;fileBytes+=r.bytes}
 }});
 assert.equal(seal.complete,true);assert.deepEqual({entries:namespace.size,files,directories,symlinks:links.size,fileBytes},result.counts);
 assert.equal(namespace.get(result.role),'directory');for(const path of namespace.keys())if(path!==result.role)assert.equal(namespace.get(dirname(path)),'directory','A saved parent is not a true directory');
 const resolved=[];for(const [path,entry]of links){const resolution=resolveLiteralLink({root:result.role,path,target:entry.target,lookup:path=>links.get(path)??null});assert.equal(resolution.status,'resolved');assert.ok(namespace.has(resolution.path),'Resolved target is absent from the complete captured namespace');assert.notEqual(namespace.get(resolution.path),'symlink');resolved.push({path,literalTarget:entry.target,finalTarget:resolution.path,targetKind:namespace.get(resolution.path),expansions:resolution.expansions})}
 observations.push({role:result.role,source:i.dataset,externalTerminal:i.terminal,package:result.package,base:result.base,root:result.sourceRoot,counts:result.counts,sourceSeal:seal,recordsRowsSha256:logical.digest('hex'),allParentsTrueDirectories:true,links:resolved,allCapturedLinksResolveInsideExistingCapturedNamespace:true,declaredDependencyGraphAdmitted:false,toolExecutionAdmitted:false})
}
for(const p of codePins)check(p);for(const i of inputs){for(const k of ['accepted','terminal','result'])check(i[k]);check(i.dataset,false)}cleanGit();
const record={schema:'launcher-package-tool-saved-candidate-analysis/v1',head,inputs,codePins,selectedEncodedNamesBytes:totalEncodedNames,encodedNamesLimit:4194304,noTotalHeapBoundClaim:true,observations,scope:'Saved package-root inventories only; no actual package payload rereads or filesystem link following',dependencyGraphAdmitted:false,toolExecutionAdmitted:false,noPackageOwnerGoAcquisitionBuilderSigningAppNativeInstalledEffects:true,wholeGoalComplete:false};
const pin=saveNew('launcher-package-tool-saved-candidate-analysis-01.json',JSON.stringify(record,null,2)+'\n');
process.stdout.write(JSON.stringify({pin,tools:observations.map(o=>({role:o.role,counts:o.counts,linksResolved:o.links.length})),noExternalDependencyClosureClaim:true})+'\n');
