import assert from 'node:assert/strict';import{createHash}from'node:crypto';import{closeSync,constants,fstatSync,lstatSync,openSync,readSync,readdirSync,realpathSync}from'node:fs';import{join,basename}from'node:path';
const hash=b=>createHash('sha256').update(b).digest('hex'),keys=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'],identity=s=>Object.fromEntries(keys.map(k=>[k,String(s[k])]));
function read(path,maximum,sha,pin){const st=lstatSync(path,{bigint:true});assert.ok(st.isFile()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&(Number(st.mode)&0o022)===0);assert.equal(realpathSync(path),path);const before=identity(st);if(pin)assert.deepEqual(before,pin);assert.ok(st.size>=0n&&st.size<=BigInt(maximum));const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),errors=[];let value;try{assert.deepEqual(identity(fstatSync(fd,{bigint:true})),before);const buffer=Buffer.alloc(Math.min(65536,maximum+1)),parts=[];let total=0;while(true){const count=readSync(fd,buffer,0,Math.min(buffer.length,maximum+1-total),null);if(!count)break;total+=count;assert.ok(total<=maximum);parts.push(Buffer.from(buffer.subarray(0,count)));}value=Buffer.concat(parts,total);assert.equal(total,Number(st.size));assert.deepEqual(identity(fstatSync(fd,{bigint:true})),before);assert.deepEqual(identity(lstatSync(path,{bigint:true})),before);assert.equal(realpathSync(path),path);if(sha)assert.equal(hash(value),sha);}catch(e){errors.push(e)}try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Evidence read and close failed');return{bytes:value,identity:before};}
import{isAbsolute,resolve}from'node:path';
assert.equal(process.argv.length,3);const root=process.argv[2];assert.ok(isAbsolute(root)&&resolve(root)===root);assert.equal(realpathSync(root),root);
const directory=path=>{const s=lstatSync(path,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===BigInt(process.getuid())&&(Number(s.mode)&0o022)===0);assert.equal(realpathSync(path),path);return identity(s);};
const rootPin=directory(root),checksRead=read(join(root,'checks.json'),65536,'dffeedf521f0fe6322ca1ca3bfd62516cbba17943433e028cfc62f7dd1be70b6'),checks=JSON.parse(checksRead.bytes),sums=read(join(root,'SHA256SUMS'),65536,'8ea4a222c859942b0fc682ed10d98676d55262ee261bebc0dd3f694fce6a71fc');
assert.equal(checks.artifacts.length,27);assert.equal(checks.artifacts.reduce((n,r)=>n+r.bytes,0),210305);const artifacts=new Map(checks.artifacts.map(r=>[r.path,r]));assert.equal(artifacts.size,27);
for(const key of ['actualNativeAddonLoaded','actualHostClockRead','actualHostResourcesRead','largeFixtureCreated','performanceMeasured','materialGainEvaluated','largeLaunchApproved','requirementAuditComplete','fullGoalComplete'])assert.equal(checks[key],false);assert.equal(checks.requiresExternalExecutionOriginAuthentication,true);
const lines=sums.bytes.toString('utf8').trim().split('\n');assert.equal(lines.length,28);const seen=new Set();
for(const line of lines){const match=/^([a-f0-9]{64})  (.+)$/u.exec(line);assert.ok(match);const path=match[2];assert.ok(!path.startsWith('/')&&!path.includes('\\')&&path.split('/').every(x=>x&&x!=='.'&&x!=='..'));assert.equal(seen.has(path),false);seen.add(path);const f=read(join(root,path),65536,match[1]);if(path==='checks.json')assert.equal(match[1],hash(checksRead.bytes));else{const row=artifacts.get(path);assert.ok(row);assert.equal(f.bytes.length,row.bytes);assert.equal(hash(f.bytes),row.sha256);}}
assert.deepEqual([...seen].sort(),[...artifacts.keys(),'checks.json'].sort());
const leaves=[];function walk(path,prefix='',depth=0){assert.ok(depth<=8&&leaves.length<=29);const before=directory(path);for(const name of readdirSync(path)){const full=join(path,name),relative=prefix?prefix+'/'+name:name,s=lstatSync(full);assert.equal(s.isSymbolicLink(),false);if(s.isDirectory())walk(full,relative,depth+1);else{assert.equal(s.isFile(),true);leaves.push(relative);}}assert.deepEqual(directory(path),before);}walk(root);assert.deepEqual(leaves.sort(),[...seen,'SHA256SUMS'].sort());
const inventory=JSON.parse(read(join(root,'inventory.json'),65536).bytes),inputs=inventory.files;
assert.equal(inputs.length,20);assert.equal(inputs.reduce((n,r)=>n+r.bytes,0),101492);
for(const r of inputs){const a=artifacts.get('artifacts/'+r.relative);assert.ok(a);assert.equal(a.bytes,r.bytes);assert.equal(a.sha256,r.sha256);}
const origin=JSON.parse(read(join(root,'origin-verification.json'),65536).bytes);
assert.equal(origin.inventorySha256,hash(read(join(root,'inventory.json'),65536).bytes));
const receipt=origin.finalReadOnlyVerifierAttempt;assert.equal(receipt.chunk_id,'e29255');assert.equal(receipt.exit_code,0);assert.equal(Object.hasOwn(receipt,'session_id'),false);
const result=JSON.parse(receipt.output),pins=inputs.map(({relative,bytes,sha256})=>({relative,bytes,sha256})).sort((a,b)=>a.relative<b.relative?-1:a.relative>b.relative?1:0);
assert.equal(result.sourcePinsSha256,hash(Buffer.from(JSON.stringify(pins))));assert.equal(result.originalApiReturnsJoined,9);assert.equal(result.fixtureRootsAbsent.length,3);
const begin="const inventory=JSON.parse(inventoryRow.content), originals=",end=";\nconst fields=";
assert.equal(origin.verifierSource.split(begin).length,2);const from=origin.verifierSource.indexOf(begin)+begin.length,to=origin.verifierSource.indexOf(end,from);assert.ok(to>from);
const originals=JSON.parse(origin.verifierSource.slice(from,to));assert.equal(originals.length,9);
const work='/Users/taowang/Documents/Codex/2026-10-31/read/work/';
for(const[path,actual]of originals){assert.ok(path.startsWith(work));const relative=path.slice(work.length);assert.ok(inputs.some(r=>r.relative===relative));assert.equal(Object.hasOwn(actual,'session_id'),false);assert.ok(read(join(root,'artifacts',relative),65536).bytes.equals(Buffer.from(JSON.stringify(actual,null,2)+'\n')));}
const roots=['saved-menu-comparison-file-handle-hooks-cycle-01-red.noindex','saved-menu-comparison-file-handle-hooks-cycle-01-green.noindex','saved-menu-comparison-file-handle-hooks-boundaries-01.noindex'];
const expected=[['8a48ee',1,1,0,1],['c81313',0,1,1,0],['394d96',0,7,7,0]];
assert.deepEqual(inventory.roots.map(r=>basename(r.path)),roots);
for(let i=0;i<roots.length;i++){
 const prefix=join(root,'artifacts',roots[i]),r=JSON.parse(read(join(prefix,'exec-result.json'),65536).bytes),totals=[];
 assert.equal(Object.hasOwn(r,'session_id'),false);
 for(const k of ['tests','pass','fail','cancelled','skipped','todo']){const m=new RegExp('(?:^|\\n)ℹ '+k+' (\\d+)(?:\\n|$)','u').exec(r.output);assert.ok(m);totals.push(Number(m[1]));}
 assert.deepEqual([r.chunk_id,r.exit_code,...totals.slice(0,3)],expected[i]);assert.deepEqual(totals.slice(3),[0,0,0]);
 const frozenBytes=read(join(prefix,'frozen.json'),65536).bytes,frozen=JSON.parse(frozenBytes);
 for(const s of frozen.sources){const a=artifacts.get('artifacts/'+roots[i]+'/'+s.name);assert.ok(a);assert.equal(a.sha256,s.sha256);assert.equal(a.bytes,s.bytes);}
 for(const k of ['actualHostClockRead','actualHostResourcesRead','nativeAddonLoaded','largeFixtureCreated','performanceComparisonRun','fullGoalComplete'])assert.equal(frozen[k],false);
 const external=JSON.parse(read(join(prefix,'external-preflight-exec-result.json'),65536).bytes);assert.equal(external.exit_code,0);assert.equal(Object.hasOwn(external,'session_id'),false);assert.equal(external.output.trim().split('\n').filter(x=>/^.+: OK$/u.test(x)).length,i===2?7:6);
 const freeze=JSON.parse(read(join(prefix,'freeze-exec-result.json'),65536).bytes);assert.equal(freeze.exit_code,0);assert.equal(Object.hasOwn(freeze,'session_id'),false);const event=JSON.parse(freeze.output.trim().split('\n').at(-1));assert.equal(event.frozenSha256,hash(frozenBytes));
 const events=r.output.split('\n').filter(x=>x.startsWith('ℹ {')).map(x=>JSON.parse(x.slice(2))),cleanup=events.find(x=>x.event==='file-handle-hooks-fixture-cleanup');assert.deepEqual([cleanup.removed,cleanup.bytes],[true,38]);
}
const latest=JSON.parse(read(join(root,'artifacts',roots[2],'exec-result.json'),65536).bytes),events=latest.output.split('\n').filter(x=>x.startsWith('ℹ {')).map(x=>JSON.parse(x.slice(2))),contract=events.find(x=>x.event==='file-handle-hooks-contract');
assert.deepEqual([contract.calls,contract.closed,contract.fixtureBytes],[4,true,38]);
for(const n of roots.slice(1))assert.equal(artifacts.get('artifacts/'+n+'/saved-menu-fixture-file-handle-hooks.test.mjs').sha256,artifacts.get('artifacts/'+roots[0]+'/saved-menu-fixture-file-handle-hooks.test.mjs').sha256);
assert.equal(artifacts.get('artifacts/'+roots[1]+'/saved-menu-fixture-file-handle-hooks.mjs').sha256,artifacts.get('artifacts/'+roots[2]+'/saved-menu-fixture-file-handle-hooks.mjs').sha256);
assert.equal(checks.requiresSeparateCustodyValidation,true);
for(const k of ['fullBuilderImported','fullBuilderInvoked','completeMutationWitnessImplemented'])assert.equal(checks[k],false);
assert.equal(checks.fileHandleHooksInstalled,true);assert.equal(checks.perHandleCoverage.globalPrototypePatchedByManager,false);
assert.deepEqual(checks.historicalFindings,{privateTestDraftConfirmed:2,fixed:2,current:0,product:0});
assert.deepEqual(directory(root),rootPin);console.log(JSON.stringify({verifiedArtifacts:27,verifiedFiles:29,artifactBytes:210305,sourcePins:20,originalApiReturnsJoined:9,finalTests:7,finalPass:7,requiresExternalExecutionOriginAuthentication:true,requiresSeparateCustodyValidation:true,fullBuilderInvoked:false,completeMutationWitnessImplemented:false,performanceMeasured:false,fullGoalComplete:false}));
