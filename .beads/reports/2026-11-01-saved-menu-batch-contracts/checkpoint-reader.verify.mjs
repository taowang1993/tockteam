import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync } from 'node:fs';
import { basename, isAbsolute, join, resolve } from 'node:path';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const identityKeys = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'];
const identity = stat => Object.fromEntries(identityKeys.map(key => [key, String(stat[key])]));
const inventorySha256 = '5e3ea33fd61584088032774bde42b70c5bc02eeecabf8411b07036f4e7697e2b';
// Root pins these after the archive, checks, and sums are reviewed.
const archivePins = Object.freeze({
  checksSha256: '0eb062d26709e5ec767a512938cc01c133e266348ecfd204d2be30333ca44f14',
  sumsSha256: 'd57ce32c818bfd6860036d22df08261a3e721937a0785ff40c5c207378fa43b3',
  artifactBytes: 329588,
  originSha256: '82500f1a097df25f5929e8681dfc035b7dce62a1d7b00670167b5709672e79ea',
});

function read(path, maximum, sha256, pinnedIdentity) {
  assert.equal(realpathSync(path), path);
  const beforeStat = lstatSync(path, { bigint: true });
  assert.ok(beforeStat.isFile() && !beforeStat.isSymbolicLink());
  assert.equal(beforeStat.uid, BigInt(process.getuid()));
  assert.equal(Number(beforeStat.mode) & 0o022, 0);
  assert.ok(beforeStat.size >= 0n && beforeStat.size <= BigInt(maximum));
  const before = identity(beforeStat);
  if (pinnedIdentity) assert.deepEqual(before, pinnedIdentity);
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
  const errors = [];
  let bytes;
  try {
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), before);
    const buffer = Buffer.alloc(Math.min(65536, maximum + 1));
    const parts = [];
    let total = 0;
    while (true) {
      const count = readSync(fd, buffer, 0, Math.min(buffer.length, maximum + 1 - total), null);
      if (count === 0) break;
      total += count;
      assert.ok(total <= maximum, `file exceeds bound: ${path}`);
      parts.push(Buffer.from(buffer.subarray(0, count)));
    }
    bytes = Buffer.concat(parts, total);
    assert.equal(total, Number(beforeStat.size));
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), before);
    assert.deepEqual(identity(lstatSync(path, { bigint: true })), before);
    assert.equal(realpathSync(path), path);
    if (sha256) assert.equal(hash(bytes), sha256);
  } catch (error) {
    errors.push(error);
  }
  try { closeSync(fd); } catch (error) { errors.push(error); }
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new AggregateError(errors, `archive read/close failed: ${path}`);
  return { bytes, identity: before };
}

assert.equal(process.argv.length, 3);
const root = process.argv[2];
assert.ok(isAbsolute(root) && resolve(root) === root);
assert.equal(realpathSync(root), root);
function directory(path) {
  assert.equal(realpathSync(path), path);
  const stat = lstatSync(path, { bigint: true });
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink());
  assert.equal(stat.uid, BigInt(process.getuid()));
  assert.equal(Number(stat.mode) & 0o022, 0);
  return identity(stat);
}
const rootIdentity = directory(root);
const checksRead = read(join(root, 'checks.json'), 65536, archivePins.checksSha256);
const checks = JSON.parse(checksRead.bytes.toString('utf8'));
const sumsRead = read(join(root, 'SHA256SUMS'), 65536, archivePins.sumsSha256);
assert.equal(checks.artifacts.length, 46);
const artifacts = new Map(checks.artifacts.map(row => [row.path, row]));
assert.equal(artifacts.size, 46);
const artifactBytes = checks.artifacts.reduce((total, row) => total + row.bytes, 0);
assert.equal(artifactBytes, archivePins.artifactBytes);

for (const key of ['collectorMainInvoked', 'fullBuilderImported', 'fullBuilderInvoked', 'completeMutationWitnessImplemented', 'actualNativeAddonLoaded', 'actualHostClockRead', 'actualHostResourcesRead', 'largeFixtureCreated', 'performanceMeasured', 'materialGainEvaluated', 'largeLaunchApproved', 'requirementAuditComplete', 'fullGoalComplete']) {
  assert.equal(checks[key], false, `${key} must remain false`);
}
assert.equal(checks.requiresExternalExecutionOriginAuthentication, true);
assert.deepEqual(checks.checkpointReaderCoverage, {
  maximumBytes: 524288,
  writerProducedBytes: 82467,
  generalRetainedLimit: 65536,
  collectorMainInvoked: false,
});
assert.deepEqual(checks.historicalFindings, { privateToolingConfirmed: 1, fixed: 1, current: 0, product: 0 });

const sumLines = sumsRead.bytes.toString('utf8').trim().split('\n');
assert.equal(sumLines.length, 47);
const seen = new Set();
for (const line of sumLines) {
  const match = /^([a-f0-9]{64})  (.+)$/u.exec(line);
  assert.ok(match);
  const relative = match[2];
  assert.ok(!relative.startsWith('/') && !relative.includes('\\') && relative.split('/').every(part => part && part !== '.' && part !== '..'));
  assert.equal(seen.has(relative), false);
  seen.add(relative);
  const file = read(join(root, relative), 1048576, match[1]);
  if (relative === 'checks.json') assert.equal(match[1], hash(checksRead.bytes));
  else {
    const row = artifacts.get(relative);
    assert.ok(row, `unlisted sums path: ${relative}`);
    assert.equal(file.bytes.length, row.bytes);
    assert.equal(hash(file.bytes), row.sha256);
  }
}
assert.deepEqual([...seen].sort(), [...artifacts.keys(), 'checks.json'].sort());

const leaves = [];
function walk(path, prefix = '', depth = 0) {
  assert.ok(depth <= 8 && leaves.length <= 48);
  const before = directory(path);
  for (const name of readdirSync(path)) {
    const full = join(path, name);
    const relative = prefix ? `${prefix}/${name}` : name;
    const stat = lstatSync(full);
    assert.equal(stat.isSymbolicLink(), false);
    if (stat.isDirectory()) walk(full, relative, depth + 1);
    else { assert.equal(stat.isFile(), true); leaves.push(relative); }
  }
  assert.deepEqual(directory(path), before);
}
walk(root);
assert.deepEqual(leaves.sort(), [...seen, 'SHA256SUMS'].sort());

const inventoryRead = read(join(root, 'inventory.json'), 65536, inventorySha256);
const inventory = JSON.parse(inventoryRead.bytes.toString('utf8'));
assert.equal(inventory.files.length, 39);
assert.equal(inventory.totals.fileCount, 39);
assert.equal(inventory.totals.rootFileCount, 37);
assert.equal(inventory.totals.extraFileCount, 2);
assert.equal(inventory.totals.sourceBytes, 212670);
assert.deepEqual(inventory.roots.map(row => basename(row.path)), [
  'saved-menu-comparison-checkpoint-reader-cycle-01-red.noindex',
  'saved-menu-comparison-checkpoint-reader-cycle-01-green.noindex',
  'saved-menu-comparison-checkpoint-reader-boundaries-01.noindex',
]);
for (const row of inventory.files) {
  const archived = artifacts.get(`artifacts/${row.relative}`);
  assert.ok(archived, `missing archived input ${row.relative}`);
  assert.equal(archived.bytes, row.bytes);
  assert.equal(archived.sha256, row.sha256);
}
const requiredSupplemental = ['inventory.json', 'report.md', 'reviews/checkpoint-reader-review.md', 'reviews/progress-plane-review.md', 'origin-verification.json', 'tools/archive-checkpoint-reader.mjs', 'tools/evidence-io-helper.mjs'];
assert.deepEqual([...artifacts.keys()].sort(), [...inventory.files.map(row => `artifacts/${row.relative}`), ...requiredSupplemental].sort());

const originRow = artifacts.get('origin-verification.json');
assert.ok(originRow);
assert.equal(originRow.sha256, archivePins.originSha256);
const originBytes = read(join(root, 'origin-verification.json'), 65536, originRow.sha256).bytes;
const origin = JSON.parse(originBytes.toString('utf8'));
assert.equal(origin.inventorySha256, inventorySha256);
const originAttempt = origin.finalReadOnlyVerifierAttempt;
assert.equal(originAttempt.chunk_id, 'bb39e5');
assert.equal(originAttempt.exit_code, 0);
assert.equal(Object.hasOwn(originAttempt, 'session_id'), false);
const originResult = JSON.parse(originAttempt.output);
assert.equal(originResult.originalApiReturnsJoined, 9);
assert.equal(originResult.fixtureRootsAbsent.length, 6);
assert.equal(originResult.finalTests, 5);
assert.equal(originResult.fixtureCleanupBytes, 1296172);
assert.equal(originResult.sourcePinsSha256, '3382a0c7e7cb8657f255b94039e550646790644e31a212a7a548395e5a211742');
assert.equal(checks.inventory.sha256, inventorySha256);
assert.equal(checks.inventory.bytes, inventoryRead.bytes.length);
assert.equal(checks.inventory.pinsSha256, originResult.sourcePinsSha256);
assert.equal(checks.origin.originalApiReturnsJoined, 9);
assert.equal(checks.origin.fixtureRootsAbsent, 6);
assert.equal(checks.finalFocusedRun.chunk, '5c402c');
assert.deepEqual([checks.finalFocusedRun.tests, checks.finalFocusedRun.pass, checks.finalFocusedRun.fail], [5, 5, 0]);

const verifierSource = origin.verifierSource;
const begin = 'const inventory=JSON.parse(inventoryRow.content), originals=';
const end = ';\nconst expected=';
assert.equal(verifierSource.split(begin).length, 2);
const from = verifierSource.indexOf(begin) + begin.length;
const to = verifierSource.indexOf(end, from);
assert.ok(to > from);
const originals = JSON.parse(verifierSource.slice(from, to));
assert.equal(originals.length, 9);
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work/';
for (const [path, value] of originals) {
  assert.ok(path.startsWith(work));
  const relative = path.slice(work.length);
  assert.ok(inventory.files.some(row => row.relative === relative));
  assert.equal(Object.hasOwn(value, 'session_id'), false);
  const archived = read(join(root, 'artifacts', relative), 65536).bytes;
  assert.ok(archived.equals(Buffer.from(`${JSON.stringify(value, null, 2)}\n`)));
}

const receipts = [
  ['saved-menu-comparison-checkpoint-reader-cycle-01-red.noindex', 'e7026c', 1, 1, 0, 1, 11],
  ['saved-menu-comparison-checkpoint-reader-cycle-01-green.noindex', '51ef89', 0, 1, 1, 0, 11],
  ['saved-menu-comparison-checkpoint-reader-boundaries-01.noindex', '5c402c', 0, 5, 5, 0, 12],
];
for (const [name, chunk, exit, tests, pass, fail, checksumLines] of receipts) {
  const prefix = join(root, 'artifacts', name);
  const exec = JSON.parse(read(join(prefix, 'exec-result.json'), 65536).bytes.toString('utf8'));
  assert.deepEqual([exec.chunk_id, exec.exit_code, Object.hasOwn(exec, 'session_id')], [chunk, exit, false]);
  const totals = [];
  for (const field of ['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo']) {
    const match = new RegExp(`(?:^|\\n)ℹ ${field} (\\d+)(?:\\n|$)`, 'u').exec(exec.output);
    assert.ok(match);
    totals.push(Number(match[1]));
  }
  assert.deepEqual(totals, [tests, pass, fail, 0, 0, 0]);
  const frozenBytes = read(join(prefix, 'frozen.json'), 65536).bytes;
  const frozen = JSON.parse(frozenBytes.toString('utf8'));
  for (const key of ['actualHostClockRead', 'actualHostResourcesRead', 'nativeAddonLoaded', 'largeFixtureCreated', 'performanceComparisonRun', 'fullGoalComplete']) assert.equal(frozen[key], false);
  for (const source of frozen.sources) {
    const row = artifacts.get(`artifacts/${name}/${source.name}`);
    assert.ok(row);
    assert.deepEqual([row.bytes, row.sha256], [source.bytes, source.sha256]);
  }
  const external = JSON.parse(read(join(prefix, 'external-preflight-exec-result.json'), 65536).bytes.toString('utf8'));
  assert.equal(external.exit_code, 0);
  assert.equal(Object.hasOwn(external, 'session_id'), false);
  assert.equal(external.output.trim().split('\n').filter(line => /^.+: OK$/u.test(line)).length, checksumLines);
  const freeze = JSON.parse(read(join(prefix, 'freeze-exec-result.json'), 65536).bytes.toString('utf8'));
  assert.equal(freeze.exit_code, 0);
  const event = JSON.parse(freeze.output.trim().split('\n').at(-1));
  assert.equal(event.sourceCount, frozen.sources.length);
  assert.equal(event.frozenSha256, hash(frozenBytes));
}
const cleanup = inventory.fixtureCleanup;
assert.equal(cleanup.length, 6);
assert.equal(cleanup.reduce((total, row) => total + row.bytes, 0), 1296172);
assert.ok(cleanup.every(row => row.removed === true));
assert.deepEqual(cleanup.map(row => [basename(row.receipt.split('/').slice(0, -1).join('/')), row.event, row.label, row.bytes]), [
  ['saved-menu-comparison-checkpoint-reader-cycle-01-red.noindex', 'checkpoint-reader-fixture-cleanup', null, 82522],
  ['saved-menu-comparison-checkpoint-reader-cycle-01-green.noindex', 'checkpoint-reader-fixture-cleanup', null, 82522],
  ['saved-menu-comparison-checkpoint-reader-boundaries-01.noindex', 'checkpoint-reader-boundary-cleanup', 'exact-max', 524288],
  ['saved-menu-comparison-checkpoint-reader-boundaries-01.noindex', 'checkpoint-reader-boundary-cleanup', 'over-max', 524289],
  ['saved-menu-comparison-checkpoint-reader-boundaries-01.noindex', 'checkpoint-reader-boundary-cleanup', 'group-writable', 29],
  ['saved-menu-comparison-checkpoint-reader-boundaries-01.noindex', 'checkpoint-reader-fixture-cleanup', null, 82522],
]);
assert.deepEqual(directory(root), rootIdentity);
console.log(JSON.stringify({ verifiedArtifacts: 46, verifiedFiles: 48, inputFiles: 39, inputBytes: 212670, checkpointMaximumBytes: 524288, writerProducedBytes: 82467, collectorMainInvoked: false, originalApiReturnsJoined: 9, fixtureRootsAbsent: 6, finalBoundaryTests: 5, actualNativeAddonLoaded: false, performanceMeasured: false, fullGoalComplete: false }));
