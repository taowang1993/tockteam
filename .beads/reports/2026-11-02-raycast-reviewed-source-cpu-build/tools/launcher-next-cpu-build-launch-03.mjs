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

const selfPath=join(work,'launcher-next-cpu-build-launch-03.mjs');assert.equal(new URL(import.meta.url).pathname,selfPath);
const selfFile=checkedFile(selfPath,65536),self={path:selfPath,bytes:selfFile.bytes,sha256:selfFile.sha256,identity:selfFile.identity};
const proposalPin={"name":"launcher-next-cpu-build-launch-proposal-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-cpu-build-launch-proposal-02.json","bytes":876,"sha256":"8afd3f97d2e68c8d1c7c470fb9b29e7759f83db02081a2065043e47b95a5f2d5","identity":{"dev":"16777234","ino":"521794416","uid":"501","mode":"33152","size":"876","mtimeNs":"1793598400897727393","ctimeNs":"1793598400897727393"}},inputs=[{"name":"launcher-next-build-cpu-driver-03.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-cpu-driver-03.mjs","bytes":26992,"sha256":"5af4d8dfe669b3c73c917d84c6a6e2fa2e990ebbb50906deaef83ad7330f9fa6","identity":{"dev":"16777234","ino":"521794083","uid":"501","mode":"33152","size":"26992","mtimeNs":"1793598092841164835","ctimeNs":"1793598092841164835"}},{"name":"launcher-next-build-cpu-supervisor-05.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-cpu-supervisor-05.mjs","bytes":27191,"sha256":"6c81a38565e0053c49c5e8905afaf78e6cd4d55eda33aaf1640ed5b33c59ea5c","identity":{"dev":"16777234","ino":"521794256","uid":"501","mode":"33152","size":"27191","mtimeNs":"1793598173945162705","ctimeNs":"1793598173945162705"}},{"name":"launcher-build-sealed-gzip-tree-01.mjs","bytes":7261,"sha256":"cdad0a4ec9191115180a23aee852d7b700dc278736b8dd4aa5af0b74febb4722","identity":{"dev":"16777234","ino":"521779346","uid":"501","mode":"33152","size":"7261","mtimeNs":"1793590938043049558","ctimeNs":"1793590938043049558"}},{"name":"launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"}},{"name":"launcher-build-tree-verifier-01.mjs","bytes":13944,"sha256":"58d3255aff0746d5c4396b4f040eeafa5d1b94491ddb4d8ee74440b8f2736630","identity":{"dev":"16777234","ino":"521777842","uid":"501","mode":"33152","size":"13944","mtimeNs":"1793589761071299390","ctimeNs":"1793589761071299390"}},{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"}},{"name":"launcher-build-gzip-01.mjs","bytes":4383,"sha256":"ce3a3ab61a1f8cbbbceac27002e36a5556bcd325fb5cd144abd154cd3299d5d7","identity":{"dev":"16777234","ino":"521775776","uid":"501","mode":"33152","size":"4383","mtimeNs":"1793586273866630841","ctimeNs":"1793586273866630841"}},{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"}},{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}},{"name":"launcher-build-cpu-loop-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-cpu-loop-01.mjs","bytes":1717,"sha256":"bc212f459ca07f3bb0e6099f73811da08f6448d552e526d9a1158eb0d0808f28","identity":{"dev":"16777234","ino":"521791284","uid":"501","mode":"33152","size":"1717","mtimeNs":"1793595369630736118","ctimeNs":"1793595369630736118"}},{"name":"launcher-build-process-custody-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-process-custody-01.mjs","bytes":3905,"sha256":"0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41","identity":{"dev":"16777234","ino":"521791338","uid":"501","mode":"33152","size":"3905","mtimeNs":"1793595400144201472","ctimeNs":"1793595400144201472"}},{"name":"launcher-build-bounded-log-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-bounded-log-01.mjs","bytes":1454,"sha256":"cec8eb01b3dd30b76bc4ba8a7c39efaa2c1f5507ca110fce8f3df16bb4200e83","identity":{"dev":"16777234","ino":"521793035","uid":"501","mode":"33152","size":"1454","mtimeNs":"1793596787255088063","ctimeNs":"1793596787255088063"}},{"name":"launcher-next-build-current-input-snapshot-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-current-input-snapshot-01.json","bytes":1454762,"sha256":"dd68d71bc324207bf3a09ca32ee6a2e68ec65e78b580cee253b527ba73586765","identity":{"dev":"16777234","ino":"521791659","uid":"501","mode":"33152","size":"1454762","mtimeNs":"1793595718248721136","ctimeNs":"1793595718254926871"}},{"name":"launcher-next-build-current-input-snapshot-seal-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-current-input-snapshot-seal-01.json","bytes":4358,"sha256":"66d7c6df988c570794f31a67edca5b5fdc8721a6a78ac433c6b88cc2a40871b9","identity":{"dev":"16777234","ino":"521791662","uid":"501","mode":"33152","size":"4358","mtimeNs":"1793595718340688495","ctimeNs":"1793595718346939243"}},{"name":"launcher-next-build-current-input-snapshot-actual-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-current-input-snapshot-actual-01.json","bytes":8478,"sha256":"8a352defffe9df09109de0c2d65daa31b81ff94dd59018f4f7b25c63df23b152","identity":{"dev":"16777234","ino":"521791703","uid":"501","mode":"33152","size":"8478","mtimeNs":"1793595782609566086","ctimeNs":"1793595782609566086"}},{"name":"launcher-next-build-authenticated-dist-baseline-01.json","bytes":44137,"sha256":"f0653b95199db7e9583b272703659e46a322355174f20388aa7a39a831defd14","identity":{"dev":"16777234","ino":"521777033","uid":"501","mode":"33152","size":"44137","mtimeNs":"1793587873169985500","ctimeNs":"1793587873169985500"}},{"name":"launcher-next-build-current-tree-actual-01.json","bytes":8645,"sha256":"68494d39c6f355901a2e43a12668cbfa9f109c2267e215f7e524f264c4ff63db","identity":{"dev":"16777234","ino":"521782939","uid":"501","mode":"33152","size":"8645","mtimeNs":"1793591851217784996","ctimeNs":"1793591851217784996"}},{"name":"launcher-next-build-mutable-output-custody-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-mutable-output-custody-01.json","bytes":2230,"sha256":"37310dc4108f95d93b0c1d3455d8820f9bce97c26c5b326e151585e2b550a7f0","identity":{"dev":"16777234","ino":"521789647","uid":"501","mode":"33152","size":"2230","mtimeNs":"1793594211358132134","ctimeNs":"1793594211358132134"}},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-cpu-driver-review-01.json","bytes":9891,"sha256":"d92d7ad01832fd4c52a7ef0e651945a34a9c71125ac906079218c86bc005977e","identity":{"dev":"16777234","ino":"521792141","uid":"501","mode":"33152","size":"9891","mtimeNs":"1793596277690874636","ctimeNs":"1793596277690874636"}},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-cpu-supervisor-review-02.json","bytes":14097,"sha256":"b51a43b6b12e2e3ae78b6cc0fb26e2a4963a5366f1ad27b97d866a6a9eeb8f33","identity":{"dev":"16777234","ino":"521793184","uid":"501","mode":"33152","size":"14097","mtimeNs":"1793596995883286851","ctimeNs":"1793596995883286851"}},{"name":"launcher-next-build-preparation-acceptance-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-preparation-acceptance-01.json","bytes":9933,"sha256":"106c753c93c7000a00275188f6b83f6adf33230a9049ecbf9253cce8cbbee454","identity":{"dev":"16777234","ino":"521793330","uid":"501","mode":"33152","size":"9933","mtimeNs":"1793597264136677642","ctimeNs":"1793597264136677642"}},{"path":"/Users/taowang/projects/tockteam/.git/config","bytes":1257,"sha256":"75738af72510098712bfa54c54e130401f02debccc91842f05ee0b0e08ca27ab","identity":{"dev":"16777234","ino":"330292769","uid":"501","mode":"33188","size":"1257","mtimeNs":"1790957222709405896","ctimeNs":"1790957222709473146"}},{"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-cpu-realm-fix-review-01.json","bytes":7910,"sha256":"54c5bb9948ddd40040ed5acc4691a56b8052b168e5c307465d82a4c9a1374d10","identity":{"dev":"16777234","ino":"521794309","uid":"501","mode":"33152","size":"7910","mtimeNs":"1793598280580957987","ctimeNs":"1793598280580957987"}}];
const allowedEnvironment=new Set(['HOME','PATH','LANG','LC_ALL','NODE_DISABLE_COMPILE_CACHE','__CF_USER_TEXT_ENCODING']);assert.ok(Object.keys(process.env).every(key=>allowedEnvironment.has(key)));
function check(s,retain=false){const f=checkedFile(s.path??join(work,s.name),s.bytes>65536?s.bytes:65536,retain);assert.equal(f.bytes,s.bytes);assert.equal(f.sha256,s.sha256);assert.deepEqual(f.identity,s.identity);return f}
const proposal=JSON.parse(check(proposalPin,true).content.toString('utf8'));assert.equal(proposal.schema,'launcher-next-cpu-build-launch-proposal/v1');assert.equal(proposal.task,'tockteam-qwzg.10.5.12.9');assert.equal(proposal.head,'c707508c362b24f7d9b616bd2560f38ac1a234da');assert.deepEqual(proposal.scope,['dist','host.d.ts']);assert.equal(proposal.singleUse,true);
const goPath=join(work,'launcher-next-cpu-build-go-02.json'),goRead=checkedFile(goPath,65536),go=JSON.parse(goRead.content.toString('utf8'));
assert.equal(go.schema,'launcher-next-cpu-build-go/v1');assert.equal(go.state,'Admitted for One CPU Build');assert.equal(go.task,proposal.task);assert.equal(go.nonce,proposal.nonce);assert.equal(go.ownerPath,proposal.ownerPath);assert.deepEqual(go.proposal,proposalPin);assert.deepEqual(go.recipe,self);assert.deepEqual(go.scope,proposal.scope);assert.equal(go.singleUse,true);
assert.equal(go.peer.path,join(work,'launcher-next-cpu-build-prelaunch-review-02.json'));
const peer=JSON.parse(check(go.peer,true).content.toString('utf8'));assert.equal(peer.confirmedFindingCount,0);assert.equal(peer.scope.wrapper.sha256,self.sha256);assert.equal(peer.scope.reviewApplied.length,3);
const goSpec={path:goPath,bytes:goRead.bytes,sha256:goRead.sha256,identity:goRead.identity};
const expectedEnv={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'};
for(const [key,value]of Object.entries(expectedEnv))assert.equal(process.env[key],value);
const gitEnv={...expectedEnv,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_OPTIONAL_LOCKS:'0',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1'},gitPrefix=['--literal-pathspecs','--git-dir='+join(repo,'.git'),'--work-tree='+repo,'-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null','-c','core.untrackedCache=false'];
const git=args=>execFileSync('/usr/bin/git',[...gitPrefix,...args],{cwd:repo,env:gitEnv,encoding:'utf8',timeout:30000,maxBuffer:65536});
function guardFrozen(){for(const s of inputs)check(s);check(proposalPin);check(goSpec);check(go.peer);check(self);assert.deepEqual(directoryPin(join(repo,'.cache')),proposal.cacheParent);assert.equal(git(['rev-parse','HEAD']).trim(),proposal.head)}
guardFrozen();assert.equal(git(['status','--porcelain=v1','--untracked-files=all']),'');
const startedName='launcher-next-cpu-build-launch-started-02.json',locatorName='launcher-next-cpu-build-owner-locator-02.json',returnName='launcher-next-cpu-build-execution-return-02.json',logName='launcher-next-cpu-build-outer-02.log';
for(const name of [startedName,locatorName,returnName,logName])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'});
assert.throws(()=>lstatSync(proposal.ownerPath),{code:'ENOENT'});
const started=new Date().toISOString();
const startPin=saveNew(startedName,JSON.stringify({schema:'launcher-next-cpu-build-launch-started/v1',task:proposal.task,nonce:proposal.nonce,ownerPath:proposal.ownerPath,go:goSpec,recipe:self,started,singleUseSpent:true},null,2)+'\n');
// This exclusive marker spends the run before any owner directory is created.
// No failure path overwrites or deletes an existing root, marker, or result.
const {mkdirSync}=await import('node:fs'),{spawn}=await import('node:child_process');
const logModule=inputs.find(s=>s.name==='launcher-build-bounded-log-01.mjs');assert.ok(logModule);check(logModule);
const {createBoundedBuildLog}=await import(pathToFileURL(logModule.path).href);
const errors=[],handlers=[];let ownerRoot,markerPin,child,closed=false,terminal,logFd,logEpoch,logPin,interrupted=false,logProblem,closePromise,errorOverflow=false;
function remember(error){const text=error?.stack??String(error);if(!errors.includes(text)){if(errors.length<16)errors.push(text);else errorOverflow=true}}
const live=()=>!!child&&!closed&&child.exitCode===null&&child.signalCode===null;
function requestStop(){if(live())try{child.kill('SIGTERM')}catch(e){remember(e)}}
const outerLogPath=join(work,logName),logHash=createHash('sha256');
let logObserved=0;
const sink=createBoundedBuildLog({maxBytes:1024*1024,write(prefix){
 assert.ok(logFd!==undefined);assert.deepEqual(full(fstatSync(logFd,{bigint:true})),logEpoch);assert.deepEqual(full(lstatSync(outerLogPath,{bigint:true})),logEpoch);assert.equal(lstatSync(outerLogPath,{bigint:true}).nlink,1n);
 writeFileSync(logFd,prefix);logHash.update(prefix);logEpoch=full(fstatSync(logFd,{bigint:true}));assert.deepEqual(full(lstatSync(outerLogPath,{bigint:true})),logEpoch);
}});
function accept(chunk){
 try{logObserved+=chunk.length;const state=sink.append(chunk);if(state.overflowed&&!logProblem){logProblem=new Error('Supervisor output exceeded the one MiB outer capture cap');remember(logProblem);requestStop()}}catch(e){logProblem??=e;remember(e);requestStop()}
}
for(const signal of ['SIGINT','SIGTERM']){const handler=()=>{interrupted=true;remember(new Error('CPU launch interrupted by '+signal));requestStop()};handlers.push([signal,handler]);process.on(signal,handler)}
try{
 guardFrozen();assert.ok(!interrupted);assert.throws(()=>lstatSync(proposal.ownerPath),{code:'ENOENT'});mkdirSync(proposal.ownerPath,{mode:0o700});
 const s=lstatSync(proposal.ownerPath,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===BigInt(process.getuid())&&(Number(s.mode)&0o777)===0o700);assert.equal(realpathSync(proposal.ownerPath),proposal.ownerPath);
 ownerRoot={path:proposal.ownerPath,...Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,String(s[key])]))};
 const driver=inputs.find(s=>s.name==='launcher-next-build-cpu-driver-03.mjs'),supervisor=inputs.find(s=>s.name==='launcher-next-build-cpu-supervisor-05.mjs');assert.ok(driver&&supervisor);
 const owner={schema:'launcher-reviewed-cpu-build-owner/v1',head:proposal.head,nonce:proposal.nonce,root:ownerRoot,driver,phaseTmp:join(proposal.ownerPath,'tmp.noindex'),scope:proposal.scope};
 const bytes=Buffer.from(JSON.stringify(owner,null,2)+'\n');assert.ok(bytes.length<=65536);
 const markerPath=join(proposal.ownerPath,'owner.json'),fd=openSync(markerPath,'wx',0o600),writeErrors=[];let id;
 try{writeFileSync(fd,bytes);fsyncSync(fd);id=full(fstatSync(fd,{bigint:true}))}catch(e){writeErrors.push(e)}try{closeSync(fd)}catch(e){writeErrors.push(e)}if(writeErrors.length)throw new AggregateError(writeErrors,'Fresh owner marker write/close failed');
 const marker=checkedFile(markerPath,65536);assert.ok(marker.content.equals(bytes));assert.deepEqual(marker.identity,id);assert.equal(lstatSync(markerPath,{bigint:true}).nlink,1n);
 markerPin={path:markerPath,bytes:marker.bytes,sha256:marker.sha256,identity:marker.identity};
 logFd=openSync(outerLogPath,'wx',0o600);logEpoch=full(fstatSync(logFd,{bigint:true}));
 guardFrozen();check(markerPin);assert.ok(!interrupted);
 child=spawn(join(repo,'.stage/node-runtime/bin/node'),[supervisor.path],{cwd:repo,env:{...expectedEnv,TOCKTEAM_CPU_BUILD_OWNER_PIN:JSON.stringify(markerPin)},shell:false,detached:false,stdio:['ignore','pipe','pipe']});
 closePromise=new Promise(resolve=>{child.once('error',e=>{remember(e)});child.once('close',(code,signal)=>{closed=true;resolve({code,signal})})});
 child.stdout.on('data',accept);child.stderr.on('data',accept);
 for(const stream of [child.stdout,child.stderr])stream.on('error',e=>{remember(e);requestStop()});
 const locator={schema:'launcher-next-cpu-build-owner-locator/v1',task:proposal.task,nonce:proposal.nonce,owner:ownerRoot,marker:markerPin,go:goSpec,recipe:self,supervisor,supervisorPid:child.pid,parentPid:process.pid,started,notice:'These are actual fresh handles for this live tool run, never a source for later recovered numerical signal authority.'};
 const locatorPin=saveNew(locatorName,JSON.stringify(locator,null,2)+'\n');
 console.log(JSON.stringify({event:'cpu-build-launch-started',task:proposal.task,owner:ownerRoot.path,locator:locatorPin,accepted:false}));
 terminal=await closePromise;
 if(terminal.code!==0||terminal.signal)remember(new Error('Owned CPU supervisor exited unsuccessfully'));
}catch(e){remember(e);requestStop();if(closePromise)terminal=await closePromise}
finally{
 for(const [signal,handler]of handlers)process.removeListener(signal,handler);
 if(logFd!==undefined){
  const fd=logFd;logFd=undefined;try{fsyncSync(fd)}catch(e){remember(e)}try{closeSync(fd)}catch(e){remember(e)}
  try{const f=checkedFile(outerLogPath,1024*1024,false);assert.equal(f.bytes,sink.snapshot().writtenBytes);assert.equal(f.sha256,logHash.digest('hex'));assert.deepEqual(f.identity,logEpoch);logPin={path:outerLogPath,bytes:f.bytes,sha256:f.sha256,identity:f.identity}}catch(e){remember(e)}
 }
 let supervisorResult;
 try{
  guardFrozen();if(markerPin)check(markerPin);
  if(ownerRoot){const now=lstatSync(ownerRoot.path,{bigint:true});assert.deepEqual({path:ownerRoot.path,...Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,String(now[key])]))},ownerRoot)}
  if(terminal?.code===0&&!terminal.signal&&closed&&!interrupted&&!logProblem&&errors.length===0){
   const path=join(ownerRoot.path,'supervisor-result.json'),f=checkedFile(path,65536),record=JSON.parse(f.content.toString('utf8'));
   assert.equal(record.schema,'launcher-reviewed-cpu-build-supervisor/v1');assert.equal(record.nonce,proposal.nonce);assert.equal(record.head,proposal.head);assert.equal(record.complete,true);assert.equal(record.cleanupPassed,true);assert.equal(record.terminalInspectionPassed,true);assert.equal(record.finalBindingInspectionPassed,true);assert.equal(record.failures.length,0);
   supervisorResult={path,bytes:f.bytes,sha256:f.sha256,identity:f.identity};assert.throws(()=>lstatSync(join(ownerRoot.path,'tmp.noindex')),{code:'ENOENT'});
  }
 }catch(e){remember(e)}
 const record={schema:'launcher-next-cpu-build-execution-return/v1',task:proposal.task,nonce:proposal.nonce,started,finished:new Date().toISOString(),owner:ownerRoot??null,marker:markerPin??null,start:startPin,go:goSpec,recipe:self,terminal:terminal??null,supervisorClosed:closed,supervisorResult:supervisorResult??null,outerLog:logPin??null,logCapture:sink.snapshot(),logObserved,interrupted,errorOverflow,allFailureTextsRetained:!errorOverflow,errors,scriptReturnedWithoutError:errors.length===0&&closed&&terminal?.code===0&&!terminal.signal&&!!supervisorResult,provisionalUntilExternalObservedToolExitZeroAndMatchingPins:true,limits:{stagingPackageAppOrNativeRuntimeRun:false,wholeGoalComplete:false}};
 try{const saved=saveNew(returnName,JSON.stringify(record,null,2)+'\n');console.log(JSON.stringify({event:'cpu-build-launch-returned',scriptReturnedWithoutError:record.scriptReturnedWithoutError,record:saved,terminal:record.terminal,owner:ownerRoot?.path??null,errors}))}catch(e){remember(e);console.log(JSON.stringify({event:'cpu-build-execution-return-save-failed',error:e?.stack??String(e)}))}
 if(!record.scriptReturnedWithoutError||errors.length)process.exitCode=1;
}
