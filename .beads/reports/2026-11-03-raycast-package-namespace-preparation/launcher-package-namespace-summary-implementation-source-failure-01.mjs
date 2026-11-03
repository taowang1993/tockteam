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


const {ftruncateSync}=await import('node:fs');
function replaceOwned(pin,content){
 assert.equal(dirname(pin.path),work);const before=checkedFile(pin.path,65536);assert.equal(before.bytes,pin.bytes);assert.equal(before.sha256,pin.sha256);assert.deepEqual(before.identity,pin.identity);
 const bytes=Buffer.from(content);assert.ok(bytes.length<=65536);const wp=directoryPin(work),fd=openSync(pin.path,constants.O_WRONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),errors=[];let id;
 try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),pin.identity);ftruncateSync(fd,0);writeFileSync(fd,bytes);fsyncSync(fd);id=full(fstatSync(fd,{bigint:true}))}catch(e){errors.push(e)}try{closeSync(fd)}catch(e){errors.push(e)}
 if(errors.length)throw new AggregateError(errors,'Owned file update and close failed');const saved=checkedFile(pin.path,65536);assert.deepEqual(saved.identity,id);assert.ok(saved.content.equals(bytes));assert.deepEqual(directoryPin(work),wp);
 return{name:basename(pin.path),path:pin.path,bytes:saved.bytes,sha256:saved.sha256,identity:saved.identity}
}

const original={"name":"launcher-package-namespace-summary-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-summary-01.mjs","bytes":124,"sha256":"2edaa6a87fdc9bc585b768b2149c192a78c2d77e1e4801b179f4b40fdbd0957c","identity":{"dev":"16777234","ino":"521905142","uid":"501","mode":"33152","size":"124","mtimeNs":"1793688988741286409","ctimeNs":"1793688988741286409"}},before=checkedFile(original.path,65536);assert.equal(before.sha256,original.sha256);assert.deepEqual(before.identity,original.identity);
const preservedStub=saveNew('launcher-package-namespace-summary-before-implementation-01.mjs',before.content);
const implementation=replaceOwned(original,"import assert from 'node:assert/strict';\nimport { createHash } from 'node:crypto';\nimport { types } from 'node:util';\n\nconst FIELDS=Object.freeze(['dev','ino','uid','mode','size','mtimeNs','ctimeNs']);\nconst ENTRY_CAP=300000, METADATA_CAP=64*1024*1024, NAME_CAP=16*1024*1024, FILE_BYTES_CAP=1024**4;\nfunction integer(value,min,max,label) {\n assert.ok(Number.isSafeInteger(value)&&value>=min&&value<=max,'Invalid '+label);\n return value;\n}\nfunction string(value,max,label) {\n assert.ok(typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=max&&!value.includes('\\0')&&Buffer.from(value).toString()===value,'Invalid '+label);\n return value;\n}\nfunction identity(value) {\n assert.ok(value!==null&&typeof value==='object'&&!Array.isArray(value),'Missing full7 identity');\n const descriptors=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(descriptors);\n assert.ok(keys.length===FIELDS.length&&keys.every(key=>typeof key==='string'&&FIELDS.includes(key)),'Identity must have exactly seven own fields');\n const copy={};\n for(const key of FIELDS) {\n  const descriptor=descriptors[key];\n  assert.ok(descriptor&&Object.hasOwn(descriptor,'value'),'Identity fields must be data properties');\n  const v=descriptor.value;\n  assert.ok(typeof v==='string'&&v.length<=64&&(key.endsWith('Ns')?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(v),'Invalid full7 identity field');\n  copy[key]=v;\n }\n integer(Number(copy.uid),0,0xffffffff,'identity owner');\n integer(Number(copy.mode),0,0xffffffff,'identity mode');\n integer(Number(copy.size),0,Number.MAX_SAFE_INTEGER,'identity size');\n return Object.freeze(copy);\n}\nfunction synchronous(value) {\n if(types.isPromise(value)) {\n  // Attach directly through the native primitive; never assimilate an arbitrary\n  // thenable. The rejected return is drained before the synchronous refusal.\n  Promise.prototype.then.call(value,undefined,()=>{});\n  throw new Error('Namespace ports must be synchronous');\n }\n if(value!==null&&(typeof value==='object'||typeof value==='function'))\n  assert.ok(!('then' in value),'Namespace ports must be synchronous');\n return value;\n}\nfunction ownedKind(id,uid) {\n const mode=Number(id.mode),kind=mode&0o170000;\n assert.equal(Number(id.uid),uid,'Source owner differs');\n assert.ok([0o040000,0o100000,0o120000].includes(kind)&&mode===(kind|(mode&0o777)),'Unsupported source mode or type');\n if(kind!==0o120000)assert.equal(mode&0o022,0,'Source is writable by another owner');\n return kind;\n}\n\n// Read-only metadata candidate, with no payload hashes and no symlink following.\n// Trusted synchronous ports provide canonical owned parent/descriptor checks.\n// Two agreeing traversals are not an atomic filesystem snapshot, containment,\n// dependency-resolution proof, payload provenance, or execution admission.\nexport function captureNamespaceSummary(ports,options) {\n assert.ok(options!==null&&typeof options==='object','Missing namespace options');\n const root=string(options.root,1024,'root');\n assert.ok(!root.includes('/')&&root!=='.'&&root!=='..','Root must be one normalized component');\n const uid=integer(options.uid,0,0xffffffff,'owner');\n const maxEntries=integer(options.maxEntries??ENTRY_CAP,1,ENTRY_CAP,'entry cap');\n const maxMetadataBytes=integer(options.maxMetadataBytes??METADATA_CAP,1,METADATA_CAP,'metadata byte cap');\n const expectedRootIdentity=identity(options.expectedRootIdentity);\n assert.equal(ownedKind(expectedRootIdentity,uid),0o040000,'Pinned root must be a directory');\n const io={};\n for(const key of ['stat','names','readLink']) {\n  const fn=ports?.[key];\n  assert.equal(typeof fn,'function','Missing source port '+key);\n  assert.ok(!types.isAsyncFunction(fn),'Namespace ports must be synchronous');\n  io[key]=fn;\n }\n Object.freeze(io);\n const stat=path=>identity(synchronous(io.stat(path)));\n\n function pass() {\n  const digest=createHash('sha256'),stack=[];\n  const counts={entries:0,files:0,directories:0,symlinks:0,fileBytes:0,maxFileBytes:0};\n  let metadataBytes=0,named=0,activeNames=0,legacyCaptureRecordsJsonBytes=2;\n  assert.deepEqual(stat(root),expectedRootIdentity,'Pinned source root changed before enumeration');\n\n  function ancestors() {\n   for(let i=0;i<stack.length;i++) {\n    const ancestor=stack[i];\n    assert.deepEqual(stat(ancestor.path),ancestor.identity,'Source ancestor changed');\n   }\n  }\n  function record(kind,path,id,literalTarget) {\n   const row=kind==='symlink'?{kind,path,identity:id,literalTarget}:{kind,path,identity:id};\n   const encoded=Buffer.from(JSON.stringify(row)+'\\n');\n   assert.ok(encoded.length<=65536,'Metadata row exceeds its cap');\n   assert.ok(metadataBytes+encoded.length<=maxMetadataBytes,'Metadata stream exceeds its cap');\n   digest.update(encoded);metadataBytes+=encoded.length;\n   const mode=Number(id.mode);\n   let legacyRow,extra=0;\n   if(kind==='directory')legacyRow={path,directory:true,mode};\n   else if(kind==='file') {\n    legacyRow={path,bytes:Number(id.size),mode};\n    // Exact width of comma + \"sha256\": + quotes + 64 hex characters.\n    // No fabricated payload digest is retained or returned.\n    extra=76;\n   } else legacyRow={path,symlink:literalTarget,mode};\n   legacyCaptureRecordsJsonBytes+=Buffer.byteLength(JSON.stringify({row:legacyRow,identity:id}))+extra+(counts.entries?1:0);\n   counts.entries++;\n  }\n  function names(path,countLimit,byteLimit) {\n   const listing=synchronous(io.names(path,countLimit,byteLimit));\n   assert.ok(listing&&typeof listing==='object'&&listing.complete===true,'Directory listing lacks an EOF seal');\n   const source=listing.names;\n   assert.ok(Array.isArray(source),'Directory names must be an array');\n   const length=source.length;\n   integer(length,0,countLimit,'directory name count');\n   const copy=new Array(length),seen=new Set();let bytes=0;\n   // Snapshot the indexed length and values. Do not consult a caller iterator.\n   for(let i=0;i<length;i++) {\n    assert.ok(Object.hasOwn(source,i),'Sparse directory names');\n    const name=string(source[i],1024,'directory name');\n    assert.ok(name!=='.'&&name!=='..'&&!name.includes('/')&&!seen.has(name),'Invalid or duplicate directory name');\n    seen.add(name);bytes+=Buffer.byteLength(name);\n    assert.ok(bytes<=byteLimit,'Active directory names exceed their cap');\n    copy[i]=name;\n   }\n   copy.sort();\n   return {names:copy,bytes};\n  }\n  function visit(path,depth) {\n   string(path,4096,'path');\n   integer(depth,1,64,'namespace depth');\n   assert.ok(counts.entries<maxEntries,'Namespace entry count exceeds its cap');\n   ancestors();\n   const id=stat(path),kind=ownedKind(id,uid);\n   if(path===root)assert.deepEqual(id,expectedRootIdentity,'Pinned source root changed');\n   if(kind===0o040000) {\n    record('directory',path,id);\n    const listing=names(path,maxEntries-1-named,NAME_CAP-activeNames);\n    named+=listing.names.length;activeNames+=listing.bytes;\n    assert.deepEqual(stat(path),id,'Source directory changed after names');\n    ancestors();stack.push({path,identity:id});\n    for(let i=0;i<listing.names.length;i++) {\n     const name=listing.names[i];listing.names[i]=undefined;\n     activeNames-=Buffer.byteLength(name);\n     visit(path+'/'+name,depth+1);\n    }\n    ancestors();stack.pop();\n    assert.deepEqual(stat(path),id,'Source directory changed after traversal');\n    counts.directories++;\n   } else if(kind===0o100000) {\n    const bytes=Number(id.size);\n    assert.ok(counts.fileBytes+bytes<=FILE_BYTES_CAP,'Namespace file bytes exceed their cap');\n    assert.deepEqual(stat(path),id,'Source file changed');\n    ancestors();record('file',path,id);\n    counts.files++;counts.fileBytes+=bytes;counts.maxFileBytes=Math.max(counts.maxFileBytes,bytes);\n   } else {\n    const target=string(synchronous(io.readLink(path)),4096,'literal symlink');\n    assert.equal(Buffer.byteLength(target),Number(id.size),'Literal link size differs');\n    assert.deepEqual(stat(path),id,'Source link changed');\n    ancestors();record('symlink',path,id,target);counts.symlinks++;\n   }\n  }\n  visit(root,1);\n  assert.equal(stack.length,0);assert.equal(activeNames,0);\n  assert.equal(named,counts.entries-1);\n  assert.equal(counts.entries,counts.files+counts.directories+counts.symlinks);\n  assert.deepEqual(stat(root),expectedRootIdentity,'Pinned source root changed after traversal');\n  return {counts,metadataSha256:digest.digest('hex'),metadataBytes,legacyCaptureRecordsJsonBytes};\n }\n const first=pass(),second=pass();\n assert.deepEqual(second,first,'Namespace metadata changed between complete passes');\n return Object.freeze({\n  snapshotComplete:true,contentHashed:false,toolExecutionAdmitted:false,\n  rawLiteralLinksOnly:true,noTotalHeapBoundClaim:true,passes:2,\n  rootIdentity:expectedRootIdentity,metadataSha256:first.metadataSha256,\n  metadataBytes:first.metadataBytes,legacyCaptureRecordsJsonBytes:first.legacyCaptureRecordsJsonBytes,\n  counts:Object.freeze(first.counts),\n });\n}\n");
const guardPin={"name":"launcher-package-namespace-summary-guards-01.test.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-summary-guards-01.test.mjs","bytes":6307,"sha256":"4e216bc4115e6625b9b1749b4c7949668d25036f42bbb41c12e680e016cbe0a8","identity":{"dev":"16777234","ino":"521905145","uid":"501","mode":"33152","size":"6307","mtimeNs":"1793689285180845004","ctimeNs":"1793689285180845004"}},guard=checkedFile(guardPin.path,65536);assert.equal(guard.sha256,guardPin.sha256);assert.deepEqual(guard.identity,guardPin.identity);
const needle="'x"+String.fromCharCode(92).repeat(2)+"0y'";assert.ok(guard.content.toString().includes(needle));
const preservedGuard=saveNew('launcher-package-namespace-summary-guards-before-nul-01.test.mjs',guard.content);
const correctedGuard=replaceOwned(guardPin,guard.content.toString().replace(needle,'String.fromCharCode(0)'));
const receipt=saveNew('launcher-package-namespace-summary-implementation-change-01.json',JSON.stringify({schema:'launcher-package-namespace-summary-owned-change/v1',original,preservedStub,implementation,guardPin,preservedGuard,correctedGuard,positiveTestUnchanged:true,actualNamespaceCensusRun:false,payloadOpened:false},null,2)+'\n');
console.log(JSON.stringify({implementation,correctedGuard,preservedStub,preservedGuard,receipt}));
