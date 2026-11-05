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



function specs() {
  return [
    { index: 0, path: '.stage', root: null, type: 'dir', size: 4096, ino: '1000' },
    { index: 1, path: '.stage/dsh-runtime', root: 0, type: 'dir', size: 4096, ino: '1001' },
    { index: 2, path: '.stage/dsh-runtime/empty', root: 0, type: 'dir', size: 4096, ino: '1002' },
    { index: 3, path: '.stage/dsh-runtime/pkg', root: 0, type: 'dir', size: 4096, ino: '1003' },
    { index: 4, path: '.stage/dsh-runtime/pkg/café☃☃☃☃☃.txt', root: 0, type: 'file', size: 5, sha256: 'a'.repeat(64), mode: 33188, ino: '1004' },
    { index: 5, path: '.stage/dsh-runtime/pkg/link', root: 0, type: 'link', target: '../outside/literal', size: 18, ino: '1005' },
    { index: 6, path: '.stage/dsh-runtime/z-link', root: 0, type: 'link', target: '../outside/z', size: 12, ino: '1006' },
    { index: 7, path: '.stage/node-runtime', root: 1, type: 'dir', size: 4096, ino: '1007' },
    { index: 8, path: '.stage/node-runtime/bin', root: 1, type: 'dir', size: 4096, ino: '1008' },
    { index: 9, path: '.stage/node-runtime/bin/tool', root: 1, type: 'file', size: 121911744, sha256: 'b'.repeat(64), mode: 33261, ino: '1009' },
    { index: 10, path: '.stage/node-runtime/é', root: 1, type: 'link', target: '/outside/literal', size: 16, ino: '1010' },
  ];
}
function identity(s) {
  const mode = s.type === 'dir' ? 16877 : s.type === 'link' ? 41471 : s.mode;
  return { dev: '16777234', ino: s.ino, uid: '501', mode: String(mode), size: String(s.size), mtimeNs: '1700000000000000000', ctimeNs: '1700000000000000001' };
}
function request(s, tweak = {}) {
  const id = identity(s);
  const row = s.type === 'dir' ? { path: s.path, directory: true, mode: Number(id.mode) }
    : s.type === 'file' ? { path: s.path, bytes: s.size, sha256: s.sha256, mode: Number(id.mode) }
      : { path: s.path, symlink: s.target, mode: Number(id.mode) };
  const record = { kind: 'logical-row', stageRecordIndex: s.index, runtimeRoot: s.root, row };
  const identityRecord = [0, s.index, id.dev, id.ino, id.uid, id.mode, id.size, id.mtimeNs, id.ctimeNs];
  const out = { record, identityRecord };
  if (s.type === 'link') out.linkRecord = [2, s.index, s.target];
  return Object.assign(out, tweak);
}

const all=specs(), logical=[], metadata=[], summaries=[], closes=[]
const idFor=s=>identity(s), append=x=>JSON.stringify(x)+'\n'
function visit(s) {
 const req=request(s);logical.push(req.record);metadata.push(req.identityRecord);if(req.linkRecord)metadata.push(req.linkRecord)
 if(s.type!=='dir')return
 const children=all.filter(child=>child.path.slice(0,child.path.lastIndexOf('/'))===s.path).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0)
 for(const child of children)visit(child)
 const names=children.map(child=>child.path.slice(child.path.lastIndexOf('/')+1))
 const namesArray=hash(JSON.stringify(names)),namesLine=hash(names.map(name=>JSON.stringify(name)+'\n').join(''))
 const namesBytes=names.reduce((n,name)=>n+Buffer.byteLength(name),0)
 const childMeta=hash(children.map(child=>append({name:child.path.slice(child.path.lastIndexOf('/')+1),identity:idFor(child),symlink:child.type==='link'?child.target:undefined})).join(''))
 const summary={path:s.path,identity:idFor(s),childCount:children.length,namesBytes,namesSha256:namesLine,metadataSha256:childMeta},summaryHash=hash(append(summary))
 const record={kind:'logical-directory',path:s.path,runtimeRoot:s.root,children:children.length,namesArraySha256:namesArray,physicalEnumerationPerformed:false}
 const tuple=[1,s.index,s.path,children.length,namesBytes,namesArray,namesLine,childMeta,summaryHash]
 logical.push(record);metadata.push(tuple);summaries.push(summary)
 closes.push({request:record,metadata:tuple,returned:[3,s.index,s.root,s.path==='.stage'?'':s.path.slice('.stage/'.length),children.length,namesBytes,namesArray,namesLine,childMeta,summaryHash]})
}
visit(all[0])
assert.equal(logical.length,17);assert.equal(metadata.length,20)
const rows=logical.filter(r=>r.kind==='logical-row')
assert.equal(rows.length,11)
const digests={logicalRowsSha256:hash(rows.map(r=>append(r.row)).join('')),logicalWireSha256:hash(logical.map(append).join('')),metadataWireSha256:hash(metadata.map(append).join('')),metadataSha256:hash(summaries.map(append).join(''))}
const result={schema:'runtime-inventory-join-fixture-oracle/v1',method:'Independent recursive fixture calculation, no production module or test evaluation',digests,closes,logicalRecords:logical.length,metadataRecords:metadata.length,fixtureLinkLengths:all.filter(s=>s.type==='link').map(s=>({index:s.index,declared:s.size,utf8:Buffer.byteLength(s.target)}))}
for(const link of result.fixtureLinkLengths)assert.equal(link.declared,link.utf8)
console.log(JSON.stringify({oracle:saveNew('launcher-package-runtime-inventory-join-fixture-oracle-01.json',JSON.stringify(result)+'\n'),pureFixtureMaterialization:true,productionOrTestsInvoked:false}))
