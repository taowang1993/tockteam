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



const scopePin={"name":"launcher-package-source-policy-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-source-policy-scope-01.json","bytes":4359,"sha256":"1509d5aacfd4290d2c541211baf3044088abb227e457ea2ecf2c128f025cca1f","identity":{"dev":"16777234","ino":"522009600","uid":"501","mode":"33152","size":"4359","mtimeNs":"1793784660205269972","ctimeNs":"1793784660205269972"}};
function check(p,retain=false){assert.equal(dirname(p.path),work);assert.equal(basename(p.path),p.name);assert.ok(p.bytes>0&&p.bytes<=65536);const f=checkedFile(p.path,65536,retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const scope=JSON.parse(check(scopePin,true).content);
assert.equal(scope.schema,'owned-source-policy-saved-data-scope/v1');assert.equal(scope.normalRetainedFileCap,65536);
assert.equal(scope.task,'tockteam-qwzg.10.5.12.12');assert.equal(scope.head,'03b5bf54eeaa0c9995da84c6a687df00a4e05a26');
assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const entries=Object.entries(scope.inputs);assert.deepEqual(entries.map(([key])=>key),['root','cpu','manifest','authority']);assert.equal(entries.length,4);assert.equal(entries.reduce((n,[,p])=>n+p.bytes,0),79712);
const inputData=Object.fromEntries(entries.map(([key,p])=>[key,JSON.parse(check(p,true).content)]));
const {root,cpu,manifest,authority}=inputData;
assert.equal(cpu.schema,'launcher-owned-cpu-build-outputs/v1');
const own=(value,key)=>Object.hasOwn(value,key);
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
const integer=value=>Number.isSafeInteger(value)&&value>=0&&!Object.is(value,-0);
const exact=(value,keys)=>record(value)&&Reflect.ownKeys(value).length===keys.length&&keys.every(k=>own(value,k));
function pathValid(path){return typeof path==='string'&&path.length>0&&Buffer.byteLength(path)<=4096&&Buffer.from(path).toString('utf8')===path&&!path.includes(String.fromCharCode(92))&&path.split('/').every(part=>part!==''&&part!=='.'&&part!=='..')&&![...path].some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127)}
assert.equal(cpu.head,'c707508c362b24f7d9b616bd2560f38ac1a234da');assert.equal(cpu.outputs.length,225);const seen=new Set();let files=0,directories=0,fileBytes=0;
for(const row of cpu.outputs){
 assert.ok(record(row)&&pathValid(row.path)&&(row.path==='dist'||row.path.startsWith('dist/')));assert.ok(!seen.has(row.path));seen.add(row.path);
 assert.ok(integer(row.mode)&&row.mode<=0xffffffff&&(row.mode&0o022)===0);
 if(own(row,'directory')){assert.equal(row.directory,true);assert.ok(exact(row,['path','directory','mode']));assert.equal(row.mode&0o170000,0o040000);directories++}
 else{assert.ok(exact(row,['path','bytes','sha256','mode']));assert.ok(integer(row.bytes)&&typeof row.sha256==='string'&&/^[a-f0-9]{64}$/.test(row.sha256));assert.equal(row.mode&0o170000,0o100000);files++;fileBytes+=row.bytes;assert.ok(integer(fileBytes))}
}
assert.equal(files,207);assert.equal(directories,18);assert.equal(fileBytes,66656576);
const byPath=new Map(cpu.outputs.map((row,index)=>[row.path,{row,index}]));
for(const row of cpu.outputs){const segments=row.path.split('/');segments.pop();while(segments.length){const parent=segments.join('/');assert.equal(byPath.get(parent)?.row.directory,true);segments.pop()}}
assert.equal(manifest.schema,'private-app-manifest-value-candidate/v1');assert.equal(authority.schema,'private-app-manifest-payload-authority-candidate/v1');
assert.equal(authority.expected.length,10);assert.equal(authority.cpuOutputFileRawSha256,scope.inputs.cpu.sha256);assert.equal(authority.cpuOutputSummary.entries,225);assert.equal(authority.cpuOutputSummary.files,207);assert.equal(authority.cpuOutputSummary.directories,18);assert.equal(authority.cpuOutputSummary.fileBytes,66656576);
assert.deepEqual(manifest.inputs.source,scope.inputs.root);assert.deepEqual(authority.inputs.manifest,scope.inputs.manifest);
const fields=['name','productName','version','description','homepage','author','desktopName','private','license','type','main','bin','exports','dsh','engines','dependencies'];
assert.equal(Object.keys(root).length,20);assert.ok(fields.every(key=>own(root,key)));const manifestValue=Object.fromEntries(fields.map(key=>[key,root[key]]));assert.deepEqual(manifestValue,manifest.proposedManifest);assert.deepEqual(Object.keys(manifestValue),fields);
assert.equal(Object.keys(manifestValue.dependencies).length,10);assert.deepEqual(Object.entries(manifestValue.dependencies).sort(([a],[b])=>a<b?-1:a>b?1:0),manifest.selectorDependencyBindings);assert.equal(own(manifestValue,'packageManager'),false);
const required=manifest.requiredApplicationRelativePaths.map(item=>item.path);assert.deepEqual(required,['bin/tockteam','client.d.ts','dist/client-api.js','dist/client.js','dist/cordis.patch.yml','dist/host.js','dist/main.js','dist/plugin.js','host.d.ts','package.json']);
const expectedByPath=new Map(authority.expected.map(row=>[row.path,row]));assert.equal(expectedByPath.size,10);assert.deepEqual([...expectedByPath.keys()],required);
for(const row of authority.expected){assert.ok(pathValid(row.path));const cpuRow=byPath.get(row.path)?.row;if(cpuRow){for(const key of['bytes','sha256','mode'])assert.equal(cpuRow[key],row[key])}}
const outside=required.filter(path=>!byPath.has(path));
assert.deepEqual(outside,['bin/tockteam','client.d.ts','host.d.ts','package.json']);
const historicalOutside=outside.filter(path=>path!=='package.json').map(path=>({path,historicalDescriptor:expectedByPath.get(path),currentSourceIdentityEstablished:false,currentPayloadSealVerified:false}));
assert.equal(historicalOutside.length,3);
const host=expectedByPath.get('host.d.ts');for(const key of['path','bytes','sha256'])assert.equal(host[key],cpu.hostDeclaration[key]);assert.deepEqual(host.historicalIdentity,cpu.hostDeclaration.identity);
assert.equal(manifest.unresolvedDeclarations.length,1);assert.equal(manifest.unresolvedDeclarations[0].edgeIndex,279);assert.equal(manifest.unresolvedDeclarations[0].dependency,'@electron/windows-sign');assert.equal(manifest.unresolvedDeclarations[0].alias.absent,true);
const rules=root.build.files;assert.equal(rules.length,19);assert.ok(rules.every(rule=>pathValid(rule)&&(!rule.includes('*')||rule.endsWith('/**')&&rule.indexOf('*')===rule.length-2)));
const match=(path,rule)=>rule.endsWith('/**')?(path===rule.slice(0,-3)||path.startsWith(rule.slice(0,-3)+'/')):path===rule;
const literal=cpu.outputs.filter(row=>rules.some(rule=>match(row.path,rule)));
assert.equal(literal.filter(row=>!row.directory).length,149);assert.equal(literal.filter(row=>row.directory).length,6);
assert.equal(root.build.extraResources.length,5);assert.equal(root.build.asarUnpack.length,4);assert.equal(root.build.afterPack,'scripts/after-pack.cjs');
assert.deepEqual(root.build.asarUnpack,['dist/trusted-raycast/**','dist/trusted-raycast-kaomoji/**','dist/trusted-raycast-can-i-use/**','dist/user-raycast/**']);
assert.equal(root.build.mac.icon,'assets/TockTeam-Desktop.icns');
for(const name of scope.outputs)assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'});
const save=(name,value)=>saveNew(name,JSON.stringify(value,null,2)+'\n');
const manifestPin=save(scope.outputs[0],manifestValue);
const cpuRows=save(scope.outputs[1],{schema:'owned-source-policy-cpu-rows/v1',source:scope.inputs.cpu,sourceJsonPointer:'/outputs',sourceArrayIndexPreserved:true,historicalOnly:true,candidateOnly:true,currentSourceIdentitiesEstablished:false,currentPayloadSealsVerified:false,files,directories,fileBytes,rows:cpu.outputs});
const requirements=save(scope.outputs[2],{schema:'owned-source-policy-outside-cpu/v1',source:scope.inputs.authority,historicalOutsideCpu:historicalOutside,generatedManifest:{path:'package.json',value:manifestPin,actualAppInputCreated:false,readyForPackageConsumption:false},unsealedRootLiterals:[{path:'LICENSE',required:true,identityAndContentSealed:false},{path:'THIRD_PARTY_NOTICES.md',required:true,identityAndContentSealed:false}],directoryRequirementsOutsideCpu:[{path:'bin',kind:'required-directory',currentIdentityEstablished:false}],structuralRequirementIsNotPhysicalDirectoryRow:true,currentPhysicalInventoryComplete:false});
const resources=save(scope.outputs[3],{schema:'owned-source-policy-resource-requirements/v1',source:scope.inputs.root,sourceJsonPointer:'/build',extraResources:root.build.extraResources,macIcon:root.build.mac.icon,asarUnpack:root.build.asarUnpack,asarUnpackOnlyNamedHistoricalPrefixes:true,noResourceTraversalOrGlobEvaluation:true,sourceDestinationMappingsSeparateFromAppRoot:true,noCurrentResourceIdentitiesOrPayloadsVerified:true,rootAfterPackOmitted:true,rootBuildNotSpread:true,signingSeparate:true,toolTargetExportBindingStillOpen:true});
const candidate=save(scope.outputs[4],{schema:'owned-source-policy-candidate/v1',head:scope.head,task:scope.task,scope:scopePin,inputs:scope.inputs,outputs:{manifestValue:manifestPin,cpuRows,requirements,resources},choice:'Retain all admitted historical first-party CPU descriptors for the first private verification pass, then exact outside-CPU manifest requirements by path union. Do not prune transitive plugin or map outputs without evidence.',verificationInputPolicyChosenAsDataOnly:true,historicalOnly:true,candidateOnly:true,noEffectiveBuilderSelectionClaim:true,literalRuleComparison:{rules:19,files:149,directories:6,adoptedAsCompleteSelection:false},historicalCpuSelection:{files,directories,fileBytes},knownHistoricalOutsideCpuDescriptors:3,generatedManifestFields:16,legacyPredeployFields:19,manifestFormsKeptDistinct:true,manifestReadyForConsumption:false,unsealedRootRequirements:2,extraResourceMappings:5,asarUnpackPrefixes:4,unresolvedDeclarations:manifest.unresolvedDeclarations,dshInjectionIdsRemainConfigurationOnly:true,noActualSelectorsWired:true,noActualAppInputOrPackageOwnerCreated:true,noCurrentSourcePayloadOrTreeQueried:true,producerOrTestsReplayed:false,noNewReusableEmitterOrTestFramework:true,normalRetainedFileCap:65536,currentSourceIdentitiesEstablished:false,currentPayloadSealsVerified:false,wholeInventoryAdmitted:false,finalSelectionAdmitted:false,actualDependencyResolution:false,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,physicalClosureAdmitted:false,destinationInventoryAdmitted:false,copyEligible:false,completeInspectorAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false});
for(const p of[manifestPin,cpuRows,requirements,resources,candidate])check(p);
for(const[,p]of entries)check(p);check(scopePin);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
console.log(JSON.stringify({outputs:{manifestValue:manifestPin,cpuRows,requirements,resources,candidate},historicalCpu:{files,directories,fileBytes},historicalOutsideCpuDescriptors:3,unsealedRootRequirements:2,currentPhysicalAdmission:false,actualPackageOwnerGo:false,wholeGoalComplete:false}));
