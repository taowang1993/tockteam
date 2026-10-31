import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, fchmodSync, fsyncSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const parent = join(repo, '.beads/reports/2026-11-01-saved-menu-batch-contracts')
const out = join(parent, 'small-contracts')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const verifierSHA = 'a910d9781f5586eb476b53ca4b02a7452356cbd167ecdae77d83485b87a701c6'
const ledgerPath = '.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json'
const ledgerSHA = '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257'
const sourceInputs = [
  ['src/user-raycast-install.ts','85dbef9d7b68cd779828157d3522bffc44e3dec023bdea07c9183f330f7ab010'],
  ['src/user-raycast-catalog.ts','6f5edc7f1d36ff2fd21b7384b842c1edae74ed0137cb6d5661393a6d2b754aa4'],
  ['src/user-raycast-desktop-menus.ts','2b639a8e1fda509a5526d4d0705d7dfe3f99d71044028db5bc87c20211ed5a69'],
  ['src/trusted-raycast-artifact-admission.ts','7138044ad8a726ded76601351169caac1ab246c7986ea012ac586dce95b504b5'],
  ['src/user-raycast-file-modes.ts','a64e9d5b51600db55dc929aabb4dfdc99c1417fa095c502527a9b7abf68549af'],
  ['scripts/user-raycast-roster-saved-state.mjs','0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0'],
  ['tests/fixtures/user-raycast-file-icon.ts','ba9a85c1cfd9d65ef8713106f4fd3f63db00e840856b885ca17943256c384a46'],
]
const roots = new Set([
  'saved-menu-batch-cycle-03-red.noindex','saved-menu-batch-cycle-03-green.noindex',
  'saved-menu-batch-small-coverage-01.noindex','saved-menu-batch-cycle-04-red.noindex',
  'saved-menu-batch-cycle-04-green.noindex','saved-menu-batch-small-coverage-02.noindex',
  'saved-menu-batch-small-coverage-03.noindex','saved-menu-batch-small-coverage-04.noindex',
])
const workExtras = new Set(['saved-menu-batch-typecheck-01.json','saved-menu-batch-typecheck-01-start.json',
  'saved-menu-batch-typecheck-01-end.json','saved-menu-batch-typecheck-02.json',
  'saved-menu-batch-live-fixture-probe.json','saved-menu-batch-small-contract-review.md'])
const designFiles = new Set(['.beads/plans/2026-11-01-bounded-saved-menu-snapshot-batches.md',
  '.beads/reports/2026-11-01-saved-menu-batch-preprototype/review.md',
  '.beads/reports/2026-11-01-saved-menu-batch-preprototype/decision.json'])

function read(path, expected) {
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.size <= 1024*1024)
  assert.equal(realpathSync(path), path)
  const bytes = readFileSync(path)
  if (expected !== undefined) assert.equal(sha(bytes), expected, `Changed input: ${path}`)
  return bytes
}
const safeRelative = path => typeof path === 'string' && path && !isAbsolute(path)
  && !path.includes('\\') && path.split('/').every(part=>part && part!=='.' && part!=='..')
const inventoryBytes = read(join(work,'saved-menu-batch-evidence-inventory.json'),'1f02160c327bc3e4ff23385d02caf373d8d0e673c8c375e3e578e25a35b65ffc')
const inventory = JSON.parse(inventoryBytes)
assert.equal(inventory.counts.files,116); assert.equal(inventory.counts.bytes,1462246)
assert.equal(inventory.files.length,116)
const packed = new Map()
function add(origin,path,expected,expectedBytes) {
  assert.ok(origin==='work'||origin==='repo'); assert.ok(safeRelative(path))
  const key=origin+'/'+path; assert.ok(!packed.has(key),'Duplicate packed key')
  const bytes=read(join(origin==='work'?work:repo,path),expected)
  if(expectedBytes!==undefined)assert.equal(bytes.length,expectedBytes)
  packed.set(key,{key,bytes:bytes.length,sha256:sha(bytes),base64:bytes.toString('base64')})
}
for(const item of inventory.files) {
  const path=item.relativePath
  assert.ok(safeRelative(path))
  if(item.origin==='work')assert.ok(roots.has(path.split('/')[0])||workExtras.has(path))
  else assert.ok(item.origin==='repo'&&(path.startsWith('.beads/reports/2026-11-01-saved-menu-batch-contracts/cycles-01-02/')||designFiles.has(path)))
  assert.ok(!path.split('/').some(part=>part.startsWith('tockteam-user-raycast-roster-')))
  add(item.origin,path,item.sha256,item.bytes)
}
assert.equal([...packed.values()].reduce((sum,item)=>sum+item.bytes,0),1462246)
add('work','saved-menu-batch-evidence-inventory.json',sha(inventoryBytes))
add('work','saved-menu-batch-small-contract-review-addendum.md','2b5e364c87a8ea9f76fcce31245dac3890f441b66649e744b493dbe27a9b5574')
for(const [path,expected]of sourceInputs)add('repo',path,expected)
add('repo',ledgerPath,ledgerSHA)
const ledger=JSON.parse(Buffer.from(packed.get('repo/'+ledgerPath).base64,'base64'))
assert.equal(Object.keys(ledger.verification).length,277)
const files=[...packed.values()].sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:0)
assert.equal(files.length,126)
const totalBytes=files.reduce((sum,item)=>sum+item.bytes,0)
assert.ok(totalBytes<=8*1024*1024)
const raw=Buffer.from(JSON.stringify({schema:1,files})+'\n')
assert.ok(raw.length<=8*1024*1024)
const gzip=gzipSync(raw,{level:9})
assert.ok(gzip.length<=1024*1024)
const index={schema:1,files:files.map(({key,bytes,sha256})=>({key,bytes,sha256})),totals:{files:files.length,bytes:totalBytes}}
const verifier=read(join(work,'verify-saved-menu-batch-contracts.mjs'),verifierSHA)
const archive=read(fileURLToPath(import.meta.url))
const final={tests:41,passed:41,failed:0,skipped:0,cancelled:0,nativeAddonLoaded:false,measuredSamples:0,
  performanceGainEvaluated:false,productSourceChanged:false,fullGoalComplete:false,largeLaunchAllowed:false,openSmallReviewFindings:0}
const report=`# Bounded Saved-Menu Batches: Small Contracts

The private batching prototype passes **41/41 focused checks**, with no skipped or canceled tests. The strict no-emit check passed for the exact same three private source copies. Parent and independent review applied simplification, security/hardening, and performance perspectives; current open small-contract findings: **0**.

This is correctness evidence for a private CPU/filesystem prototype. No native addon was loaded and no performance sample was collected. The recorded 735.324 ms saved-menu pause remains unresolved. Product source stays at e78fb59dd37f3c8fab007af59a57cff6dcfd633f; the existing 277-entry ledger is preserved exactly. The full 37 groups, 131 clauses, three exclusions, and approved controls remain incomplete.

## Behavior Checked

The prototype uses deterministic copies of the install, catalog, and desktop-menu modules. All other imports, including the executable-mode class, use the original modules. It preserves the original checked full-byte reader, candidate/selection comparison, fresh trust/state and membership/namespace checks. Local capture records bind creator, byte map, and job index for one synchronous call, then release maps and frame arrays in finally.

Final authentication groups at most eight unique installations. Ordered outcomes preserve the earlier caller-visible result, and every required validation finishes before publication. Checks cover a later batch failure; ordinary/executable/Unicode framing against the original digest function; malformed/reordered digest results; changed submitted slots; fresh bundle/selection/trust/state/command/launch/button/member data; namespace-error precedence; deduplication; close and newer-generation cancellation; accepted live rows; and a queued-microtask observation of publication without a yield. Every small fixture remains below 1 MiB and its tests verify exact receipt-based removal and controller closure. Command bodies and open/send/tracking callbacks are throwing guards.

## Confirmed Finding History

Four confirmed private-prototype findings were fixed; none affects the unchanged product source. All are P2 and currently closed in the frozen copy. Affected module paths below refer to work/saved-menu-batch-small-coverage-04.noindex/reviewed-src/ in the evidence pack.

1. **[P2] Preserve earlier outcomes when a later member fails — user-raycast-catalog.ts.** The initial catalog batch eagerly threw a later ownership error before consuming an earlier disabled result. Ordered per-installation outcomes restore the original result. The public restore regression failed, then passed with original and derived results both false.
2. **[P2] Reject proxy digest results before traps — user-raycast-install.ts.** The initial result validation could accept a proxied array and publish two buttons. The private install copy now rejects proxies and reads only checked own data values. The regression passes with zero traps and zero publication.
3. **[P2] Keep job ownership independent of the hasher argument — user-raycast-install.ts.** Erasing the submitted list and returning an empty array could invoke the ordinary digest fallback. The final copy retains its own jobs, checks the pre-call count and submitted slots, requires every digest, and releases retained frames. The observed regression and four structural variants pass with zero publication.
4. **[P2] Bind private target types and require each outcome — user-raycast-desktop-menus.ts.** The first strict check reported three diagnostics from the copied install class and a potentially missing outcome. The private menu target type now retains the original fields while binding its install to the private catalog; a missing outcome rejects. The strict check passes for the final source bytes.

## Verification History

Four genuine runtime RED/GREEN cycles are retained, including the initial identity-copy failure for the new batch behavior. Later coverage progressed through 4/4, 21/21, 38/38 and the final 41/41. An intervening 40/41 run used an invalid action identifier in the new live-menu fixture. The original validator rejected that value and accepted action-1; only the fixture and its error diagnostic changed before the final pass. That failure is preserved and is not a product regression or a fifth behavior RED.

The final command used the staged Node with --test --test-concurrency=4 --test-reporter=tap and the four exact frozen files in work/saved-menu-batch-small-coverage-04.noindex: saved-menu-batch-contract.test.mjs, saved-menu-batch-ordering.test.mjs, saved-menu-batch-results.test.mjs, and saved-menu-batch-framing.test.mjs. The no-emit command used the repository TypeScript compiler with work/saved-menu-batch-small-coverage-02.noindex/typecheck.json; those three source hashes are byte-identical to the final copy. NODE_OPTIONS, NODE_PATH and ELECTRON_RUN_AS_NODE were unset and compile caching disabled.

Exact final test command:

    /usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u ELECTRON_RUN_AS_NODE NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-concurrency=4 --test-reporter=tap /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-batch-small-coverage-04.noindex/saved-menu-batch-contract.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-batch-small-coverage-04.noindex/saved-menu-batch-ordering.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-batch-small-coverage-04.noindex/saved-menu-batch-results.test.mjs /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-batch-small-coverage-04.noindex/saved-menu-batch-framing.test.mjs

Exact no-emit command:

    /usr/bin/env -u NODE_OPTIONS -u NODE_PATH -u ELECTRON_RUN_AS_NODE NODE_DISABLE_COMPILE_CACHE=1 /Users/taowang/projects/tockteam/.stage/node-runtime/bin/node /Users/taowang/projects/tockteam/node_modules/typescript/bin/tsc --noEmit --project /Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-batch-small-coverage-02.noindex/typecheck.json

The archive holds 126 exact source/receipt/review files, including every failure, the two independent reviews, earlier committed cycles, and the unchanged ledger. The portable verifier reads saved bytes only; it does not rerun tests or import the prototype. The original three frozen copies of the first test retain their blank EOF line; the earlier commit records that exact whitespace exception.

## Next Gate

Prepare and review the setup driver, actor custody, resource/disk bounds, setup deadline, checkpoint policy, and interrupted-setup behavior before any large fixture or native measurement. The existing P2 launch condition remains: prove exact creator-owned cleanup or fail closed and preserve/report an unreceipted partial tree during source creation, catalog approval, state seeding and final cleanup. A separate launch review is required. These checks establish neither an end-to-end speedup nor product integration, native, visual, installed, provider, or full-goal acceptance.
`

assert.equal(realpathSync(parent),parent)
const parentStat=lstatSync(parent)
mkdirSync(out,{mode:0o700})
const outStat=lstatSync(out)
assert.equal(outStat.uid,process.getuid());assert.equal(outStat.mode&0o777,0o700)
function guard() {
  for(const [path,before]of [[parent,parentStat],[out,outStat]]) {
    const current=lstatSync(path)
    assert.ok(current.isDirectory()&&!current.isSymbolicLink()&&current.dev===before.dev&&current.ino===before.ino&&current.uid===before.uid)
    assert.equal(realpathSync(path),path)
  }
}
const artifacts=[]
function write(name,bytes) {
  guard();assert.equal(basename(name),name)
  const path=join(out,name),buffer=Buffer.isBuffer(bytes)?bytes:Buffer.from(bytes)
  const fd=openSync(path,'wx',0o600)
  try{fchmodSync(fd,0o600);writeFileSync(fd,buffer);fsyncSync(fd)}finally{closeSync(fd)}
  assert.ok(read(path).equals(buffer));guard()
  artifacts.push({path:name,bytes:buffer.length,sha256:sha(buffer)})
}
write('evidence.json.gz',gzip)
write('evidence-index.json',JSON.stringify(index,null,2)+'\n')
write('archive.mjs',archive)
write('verify-small-contracts.mjs',verifier)
write('report.md',report)
for(const [path,expected]of sourceInputs)read(join(repo,path),expected)
read(join(repo,ledgerPath),ledgerSHA)
const checks={schema:1,issue:'tockteam-qwzg.8.13.8.1.9.2',originalProductSourceHead:'e78fb59dd37f3c8fab007af59a57cff6dcfd633f',
  pack:{path:'evidence.json.gz',gzipBytes:gzip.length,gzipSha256:sha(gzip),rawBytes:raw.length,rawSha256:sha(raw),fileCount:files.length,rawLimitBytes:8*1024*1024},
  artifacts,sourcePins:sourceInputs.map(([path,sha256])=>({key:'repo/'+path,sha256})),final,
  inheritedLedger:{key:'repo/'+ledgerPath,sha256:ledgerSHA,verificationCount:277}}
write('checks.json',JSON.stringify(checks,null,2)+'\n')
guard()
console.log(JSON.stringify({directory:out,files:artifacts.length,packedFiles:files.length,packedFileBytes:totalBytes,
  rawBytes:raw.length,rawSha256:sha(raw),gzipBytes:gzip.length,gzipSha256:sha(gzip),checksSha256:artifacts.at(-1).sha256}))
