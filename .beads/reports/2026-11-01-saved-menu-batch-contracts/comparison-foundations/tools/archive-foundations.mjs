import assert from 'node:assert/strict';import{createHash}from'node:crypto';import{closeSync,constants,fstatSync,lstatSync,openSync,readSync,readdirSync,realpathSync}from'node:fs';import{join,basename}from'node:path';
const hash=b=>createHash('sha256').update(b).digest('hex'),keys=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'],identity=s=>Object.fromEntries(keys.map(k=>[k,String(s[k])]));
function read(path,maximum,sha,pin){const st=lstatSync(path,{bigint:true});assert.ok(st.isFile()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&(Number(st.mode)&0o022)===0);assert.equal(realpathSync(path),path);const before=identity(st);if(pin)assert.deepEqual(before,pin);assert.ok(st.size>=0n&&st.size<=BigInt(maximum));const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),errors=[];let value;try{assert.deepEqual(identity(fstatSync(fd,{bigint:true})),before);const buffer=Buffer.alloc(Math.min(65536,maximum+1)),parts=[];let total=0;while(true){const count=readSync(fd,buffer,0,Math.min(buffer.length,maximum+1-total),null);if(!count)break;total+=count;assert.ok(total<=maximum);parts.push(Buffer.from(buffer.subarray(0,count)));}value=Buffer.concat(parts,total);assert.equal(total,Number(st.size));assert.deepEqual(identity(fstatSync(fd,{bigint:true})),before);assert.deepEqual(identity(lstatSync(path,{bigint:true})),before);assert.equal(realpathSync(path),path);if(sha)assert.equal(hash(value),sha);}catch(e){errors.push(e)}try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Evidence read and close failed');return{bytes:value,identity:before};}
import { execFileSync } from 'node:child_process';
import { mkdirSync, fsyncSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work';
const repo = '/Users/taowang/projects/tockteam';
const base = '.beads/reports/2026-11-01-saved-menu-batch-contracts/comparison-foundations';
const destination = join(repo, base), parent = dirname(destination);
const selfName = 'archive-saved-menu-comparison-foundations.mjs';
const selfSha = process.env.TOCKTEAM_COMPARISON_FOUNDATIONS_ARCHIVER_SHA256;
assert.match(selfSha ?? '', /^[a-f0-9]{64}$/u);
assert.equal(fileURLToPath(import.meta.url), join(work, selfName));
assert.equal(process.version, 'v24.20.0');
assert.equal(process.versions.modules, '137');
assert.equal(process.arch, 'arm64');
assert.equal(realpathSync(process.execPath), join(repo, '.stage/node-runtime/bin/node'));
assert.deepEqual(process.execArgv, []);
const self = read(join(work, selfName), 65536, selfSha);
const config = {
  "roots": [
    "saved-menu-comparison-observer-characterization-01.noindex",
    "saved-menu-comparison-sampling-cycle-01-red.noindex",
    "saved-menu-comparison-sampling-cycle-01-green.noindex",
    "saved-menu-comparison-sampling-cycle-02-red.noindex",
    "saved-menu-comparison-sampling-cycle-02-green.noindex",
    "saved-menu-comparison-sampling-cycle-03-red.noindex",
    "saved-menu-comparison-sampling-cycle-03-green.noindex",
    "saved-menu-comparison-sampling-public-api-01.noindex",
    "saved-menu-comparison-sampling-public-api-02.noindex",
    "saved-menu-comparison-sampling-public-api-03.noindex",
    "saved-menu-comparison-native-cycle-01-red.noindex",
    "saved-menu-comparison-native-cycle-01-green.noindex",
    "saved-menu-comparison-native-cycle-02-red.noindex",
    "saved-menu-comparison-native-cycle-02-green.noindex"
  ],
  "extras": [
    "saved-menu-comparison-observer-draft-01.test.mjs",
    "saved-menu-comparison-sampling-draft-01.test.mjs",
    "saved-menu-comparison-sampling-failures-draft-01.test.mjs",
    "saved-menu-comparison-sampling-boundaries-draft-01.test.mjs",
    "saved-menu-comparison-native-inputs-draft-01.test.mjs",
    "saved-menu-comparison-sampling-public-api-draft-01.test.mjs",
    "saved-menu-comparison-sampling-public-api-draft-02.test.mjs",
    "saved-menu-comparison-observer-review.md",
    "saved-menu-comparison-sampling-design-review.md",
    "saved-menu-comparison-sampling-review.md",
    "saved-menu-comparison-sampling-public-api-pre-review.md",
    "saved-menu-comparison-sampling-public-api-discovery-addendum.md",
    "parallel-hash.cc"
  ],
  "inventorySha256": "d2123003bdb0fbdce4358a0072484cc576008e6ec3c5303b360676b443f09ffb",
  "reportSha256": "510b4b6ddad7652abcade81ff40abea709cc50a225f175962b792cfd3b2f2494",
  "reviewSha256": "a3e3e678a130390fd6f5693fdaeef7fa11fa34b1b218aaa48af50a76de3f7b33"
};
const inventory = read(join(work, 'saved-menu-comparison-foundations-inventory-01.json'), 524288, config.inventorySha256);
assert.equal(inventory.bytes.length, 102121);
const m = JSON.parse(inventory.bytes);
assert.deepEqual(Object.keys(m).sort(), ['schemaVersion','scope','requiresExternalOriginAuthentication','roots','extras','executionReceipts','freezeReceipts','externalPreflights','totals'].sort());
assert.equal(m.schemaVersion, 1);
assert.equal(m.scope, 'Saved Comparison Foundations Evidence Inventory Only');
assert.equal(m.requiresExternalOriginAuthentication, true);
assert.deepEqual(m.roots.map(x => x.relative).sort(), [...config.roots].sort());
assert.deepEqual(m.extras.map(x => x.relative).sort(), [...config.extras].sort());
const expectedTotals = {rootCount:14,rootFileCount:98,extraFileCount:13,fileCount:111,bytes:557799,testTotals:{tests:71,pass:53,fail:18,cancelled:0,skipped:0,todo:0}};
assert.deepEqual(m.totals, expectedTotals);
const safe = relative => typeof relative === 'string' && relative && !relative.startsWith('/') && !relative.includes('\\') && relative.split('/').every(part => part && part !== '.' && part !== '..');
const sourceRows = [...m.roots.flatMap(root => root.entries), ...m.extras];
assert.equal(sourceRows.length, 111);
assert.equal(new Set(sourceRows.map(row => row.relative)).size, 111);
assert.equal(sourceRows.reduce((sum, row) => sum + row.bytes, 0), 557799);

function recheckRoots() {
  for (const root of m.roots) {
    assert.equal(root.path, join(work, root.relative));
    const st = lstatSync(root.path, {bigint:true});
    assert.ok(st.isDirectory() && !st.isSymbolicLink() && st.uid === BigInt(process.getuid()));
    assert.equal(Number(st.mode) & 0o777, 0o700);
    assert.equal(realpathSync(root.path), root.path);
    assert.deepEqual(identity(st), root.identity);
    assert.equal(root.entryCount, root.entries.length);
    assert.deepEqual(root.entryNames, readdirSync(root.path).sort());
    assert.deepEqual(root.entryNames, root.entries.map(row => basename(row.relative)).sort());
    assert.ok(root.entries.every(row => row.relative === root.relative + '/' + basename(row.relative)));
  }
}
recheckRoots();
const sources = [], names = new Set();
let artifactBytes = 0;
function add(relative, target, sha, maximum=65536, pin, expectedBytes) {
  assert.ok(safe(relative) && safe(target));
  assert.equal(names.has(target), false);
  const source = read(join(work, relative), maximum, sha, pin);
  if (expectedBytes !== undefined) assert.equal(source.bytes.length, expectedBytes);
  artifactBytes += source.bytes.length;
  assert.ok(artifactBytes < 2 * 1024 ** 2);
  names.add(target);
  sources.push({relative, target, maximum, ...source});
}
for (const row of sourceRows) {
  assert.deepEqual(Object.keys(row).sort(), ['path','relative','kind','bytes','sha256','identity'].sort());
  assert.ok(safe(row.relative));
  assert.equal(row.path, join(work, row.relative));
  assert.ok(Number.isSafeInteger(row.bytes) && row.bytes >= 0 && row.bytes <= 65536);
  assert.match(row.sha256, /^[a-f0-9]{64}$/u);
  assert.deepEqual(Object.keys(row.identity).sort(), [...keys].sort());
  add(row.relative, 'artifacts/' + row.relative, row.sha256, 65536, row.identity, row.bytes);
}
add('saved-menu-comparison-foundations-inventory-01.json', 'inventory.json', config.inventorySha256, 524288, inventory.identity, 102121);
add('saved-menu-comparison-foundations-report.md', 'report.md', config.reportSha256);
add('saved-menu-comparison-foundations-review.md', 'reviews/foundations-review.md', config.reviewSha256);
add(selfName, 'tools/archive-foundations.mjs', selfSha, 65536, self.identity, self.bytes.length);
assert.equal(sources.length, 115);
const sourceMap = new Map(sources.map(row => [row.relative, row]));
const finalCounts = [['40b02a',8],['d2918c',14],['25f630',11],['c3c76c',1]];
assert.equal(m.executionReceipts.length, 14);
assert.equal(m.freezeReceipts.length, 14);
assert.equal(m.externalPreflights.length, 4);
for (const [chunk, count] of finalCounts) {
  const receipt = m.executionReceipts.find(row => row.chunk_id === chunk);
  assert.ok(receipt);
  assert.deepEqual([receipt.exit_code,receipt.tap.tests,receipt.tap.pass,receipt.tap.fail,receipt.tap.cancelled,receipt.tap.skipped],[0,count,count,0,0,0]);
}
const publicRaw = JSON.parse(sourceMap.get('saved-menu-comparison-sampling-public-api-03.noindex/exec-result.json').bytes);
assert.deepEqual([publicRaw.chunk_id,publicRaw.exit_code],['c3c76c',0]);
const diagnostics = publicRaw.output.split('\n').filter(line => line.startsWith('# {')).map(line => JSON.parse(line.slice(2)));
const publicSummary = diagnostics.find(row => row.event === 'small-public-sampling-contract');
assert.deepEqual([publicSummary.attempts,publicSummary.successes,publicSummary.intentionalFailures,publicSummary.controllersClosed,publicSummary.distinctGenerations,publicSummary.fixtureBytes],[6,3,3,27,27,115460]);
assert.equal(diagnostics.find(row => row.event === 'small-sampling-fixture-cleanup').removed, true);

const git = args => execFileSync('/usr/bin/git', args, {cwd:repo,encoding:'utf8',timeout:5000,maxBuffer:1048576,
  env:{HOME:process.env.HOME,PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'}});
const head = '796b1701c85e285441c5e6375393c3fc1b4b861b';
assert.equal(git(['rev-parse','HEAD']).trim(), head);
assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']), '');
const ledgerSha = '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257';
read(join(repo,'.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json'),1048576,ledgerSha);
function recheckSources() {
  recheckRoots();
  for (const source of sources) assert.ok(read(join(work,source.relative),source.maximum,hash(source.bytes),source.identity).bytes.equals(source.bytes));
}
recheckSources();
assert.throws(() => lstatSync(destination), {code:'ENOENT'});
const stable = path => {
  const st = lstatSync(path,{bigint:true});
  assert.ok(st.isDirectory() && !st.isSymbolicLink() && st.uid === BigInt(process.getuid()) && (Number(st.mode)&0o022)===0);
  assert.equal(realpathSync(path),path);
  return Object.fromEntries(['dev','ino','uid','mode'].map(key => [key,String(st[key])]));
};
const parentPin = stable(parent);
mkdirSync(destination,{mode:0o700});
const directories = new Map([[destination,stable(destination)]]);
assert.equal(Number(directories.get(destination).mode)&0o777,0o700);
function guard() {
  assert.deepEqual(stable(parent),parentPin);
  assert.deepEqual(stable(destination),directories.get(destination));
}
function ensure(path) {
  if (path !== destination) ensure(dirname(path));
  guard();
  if (directories.has(path)) { assert.deepEqual(stable(path),directories.get(path)); return; }
  mkdirSync(path,{mode:0o700});
  const pin = stable(path); assert.equal(Number(pin.mode)&0o777,0o700);
  directories.set(path,pin);
}
function write(relative, bytes) {
  assert.ok(safe(relative));
  assert.ok(bytes.length <= 524288);
  const path = join(destination,relative);
  ensure(dirname(path));
  const fd = openSync(path,'wx',0o600), errors = [];
  let pin;
  try {writeFileSync(fd,bytes);fsyncSync(fd);pin=identity(fstatSync(fd,{bigint:true}));} catch(error) {errors.push(error);}
  try {closeSync(fd);} catch(error) {errors.push(error);}
  if(errors.length===1)throw errors[0];
  if(errors.length>1)throw new AggregateError(errors,'Archive write and close failed');
  assert.equal(Number(pin.mode)&0o777,0o600);
  assert.ok(read(path,Math.max(bytes.length,1),hash(bytes),pin).bytes.equals(bytes));
  guard();
}
const artifacts = [];
for (const source of sources) {
  write(source.target,source.bytes);
  artifacts.push({path:source.target,source:source.relative,bytes:source.bytes.length,sha256:hash(source.bytes)});
}
recheckSources();
const checks = {schemaVersion:1,scope:'Private observer, sampling, native-port and tiny public-API evidence only',
  sourceHead:head,productSourceCommit:'e78fb59dd37f3c8fab007af59a57cff6dcfd633f',compatibilityLedgerSha256:ledgerSha,
  inventory:{sha256:config.inventorySha256,bytes:102121,sourceTotals:m.totals},
  artifacts,counts:{artifacts:115,files:117,artifactBytes},finalChecksPassedSeparately:{observer:8,sampling:14,nativePort:11,publicApi:1},
  historicalReceiptTotals:m.totals.testTotals,receiptSummaries:{tests:m.executionReceipts,freeze:m.freezeReceipts,external:m.externalPreflights},
  actualSmallPublicApi:{attempts:6,successful:3,intentionalFailures:3,closedSimulatedControllers:27,discoveryProbesPerAttempt:10,finalIdsPerAttempt:9,fixtureBytes:115460,fixtureRemoved:true},
  historicalFindings:{testHarnessConfirmed:2,testHarnessFixed:2,current:0,product:0},
  flags:{requiresExternalExecutionOriginAuthentication:true,nativeAddonLoaded:false,nativePortIntegratedWithPublicApi:false,actualHostResourcesRead:false,actualBenchmarkClockRead:false,largeFixtureCreated:false,performanceMeasured:false,materialGainEvaluated:false,largeLaunchApproved:false,requirementAuditComplete:false,fullGoalComplete:false}};
const checksBytes = Buffer.from(JSON.stringify(checks,null,2)+'\n');
write('checks.json',checksBytes);
const sums = Buffer.from([...artifacts,{path:'checks.json',sha256:hash(checksBytes)}].sort((a,b)=>a.path.localeCompare(b.path,'en')).map(row=>row.sha256+'  '+row.path+'\n').join(''));
write('SHA256SUMS',sums);
const expected = [...artifacts.map(row=>row.path),'checks.json','SHA256SUMS'].sort(), leaves = [];
function walk(path,prefix='') {
  assert.deepEqual(stable(path),directories.get(path));
  for(const name of readdirSync(path)) {
    const child=join(path,name),relative=prefix?prefix+'/'+name:name,st=lstatSync(child);
    assert.equal(st.isSymbolicLink(),false);
    if(st.isDirectory())walk(child,relative);
    else {assert.ok(st.isFile()&&st.uid===process.getuid()&&(st.mode&0o777)===0o600);leaves.push(relative);}
  }
}
walk(destination);
assert.deepEqual(leaves.sort(),expected);
for(const row of [...artifacts,{path:'checks.json',bytes:checksBytes.length,sha256:hash(checksBytes)},{path:'SHA256SUMS',bytes:sums.length,sha256:hash(sums)}])assert.equal(read(join(destination,row.path),Math.max(row.bytes,1),row.sha256).bytes.length,row.bytes);
recheckSources();guard();
console.log(JSON.stringify({destination,artifacts:artifacts.length,files:leaves.length,artifactBytes,checksSha256:hash(checksBytes),sumsSha256:hash(sums),fullGoalComplete:false}));
