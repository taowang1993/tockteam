import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import {
  closeSync,
  constants as fsConstants,
  fstatSync,
  lstatSync,
  openSync,
  readSync,
  opendirSync,
  realpathSync,
} from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIMIT = 65_536;
const SOURCE_HEAD = 'e70fc8741164f568fdafa8623f3b9046bbbcf77c';
const ROOT = dirname(fileURLToPath(import.meta.url));
const IDENTITY_FIELDS = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'];
const HASH_RE = /^[a-f0-9]{64}$/;
const RESOURCE_KEYS = [
  'availableMemory', 'constrainedMemory', 'freeMemory', 'totalMemory', 'rss',
  'heapTotal', 'heapUsed', 'external', 'arrayBuffers', 'diskFreeBytes',
];
const EXPECTED_RESOURCE_DIGEST = 'e4ad3738f2d82322e36f71c1e8134bc7de9afe56d4e9bef0000e8c8a4a5ae437';
const EXPECTED_RESOURCE_BYTES = 30_391;
const EXPECTED_OWNER = {
  bytes: 39_681,
  sha256: '32ef69748f6550d534388bdf1c78ef7943dfa7f30d7d0f34b57d1e2129d914fb',
};
const EXPECTED_PARENT = {
  bytes: 13_534,
  sha256: 'cac2ff9f0475a0777c455c542aab1160cbff864cf34216872ba2138f3c1fe259',
};
const EXPECTED_PARENT_SHA256 = EXPECTED_PARENT.sha256;
const EXPECTED_TERMINAL = {
  bytes: 3_642,
  sha256: '487938d73b6c74ef6c69ad99ed6446b2715a0cf733e3b8c21684d375b21f66c7',
};
const EXPECTED_ATTEMPT = {
  bytes: 1_234,
  sha256: '7c5f4fa09da08d8326d1ac19bf81a4a8b76bf600701c4c98cc8194483ce74dbf',
};
const EXPECTED_STDOUT = {
  bytes: 39_090,
  sha256: 'a5abbe26a419a4de029b6e1f5a5fec7fb5735b0e6478de99d2bc41bfe61d2a3a',
};
const EXPECTED_STDERR = {
  bytes: 0,
  sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
};
const EXPECTED_ANALYSIS = {
  bytes: 10_894,
  sha256: 'c4b2c24aacfd2ac5da30f0fdaff4817637c8e46f674d0ba61ef15c3c8bdb2e43',
};
const EXPECTED_FAILURE_HISTORY = {
  bytes: 22_556,
  sha256: '3cdc4a22715e5ef8e2d22694ec65d1849b79765329811808931fa60e110f4657',
};
const EXPECTED_SCOPE_HISTORY = {
  bytes: 14_106,
  sha256: 'bc6440b6bcf47d530f596f70ee1767ede74062b8e79c59d11a35715ec1e2e2a5',
};
const EXPECTED_HELPERS = new Map([
  ['saved-menu-snapshot-resources.mjs', {
    bytes: 4_479,
    sha256: 'c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28',
  }],
  ['saved-menu-snapshot-port-promises.mjs', {
    bytes: 1_444,
    sha256: 'c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d',
  }],
  ['saved-menu-full-setup-failure.mjs', {
    bytes: 2_013,
    sha256: '491fd9f27e73c3afee367ab1d60196a1897381892af0cb144b1276a8ac8dc1f2',
  }],
  ['saved-menu-full-variant-scope.mjs', {
    bytes: 1_831,
    sha256: '53d454d77a0d5fa37244bfdc70bfefe71a80b95599d251a3523928d9eb91bc98',
  }],
]);

assert.equal(process.argv.length, 2, 'invoke with the script only');
assert.equal(process.execArgv.length, 0, 'Node execution flags are not permitted');
assert.equal(typeof process.getuid, 'function', 'current-user ownership checks require a POSIX Node runtime');
assert.notEqual(fsConstants.O_NOFOLLOW, undefined, 'O_NOFOLLOW is required');
assert.notEqual(fsConstants.O_NONBLOCK, undefined, 'O_NONBLOCK is required');

const currentUid = String(process.getuid());
assert.equal(realpathSync(ROOT), ROOT, 'archive root must be canonical');

function decimalIdentity(stat) {
  const identity = {};
  for (const field of IDENTITY_FIELDS) {
    const value = String(stat[`${field}`]);
    assert.match(value, /^\d+$/, `stat ${field} must be a decimal string`);
    identity[field] = value;
  }
  return identity;
}

function assertIdentityShape(identity, label) {
  assert.ok(identity && typeof identity === 'object', `${label} identity is required`);
  assert.deepEqual(Object.keys(identity).sort(), [...IDENTITY_FIELDS].sort(), `${label} identity fields`);
  for (const field of IDENTITY_FIELDS) {
    assert.equal(typeof identity[field], 'string', `${label}.${field} must be a string`);
    assert.match(identity[field], /^\d+$/, `${label}.${field} must be decimal`);
  }
}

function validateDir(stat, label) {
  assert.ok(stat.isDirectory(), `${label} must be a directory`);
  assert.equal(String(stat.uid), currentUid, `${label} must be owned by the current user`);
  assert.equal(Number(stat.mode) & 0o777, 0o700, `${label} must have mode 0700`);
}

const directoryIdentities = new Map();
const rootStat = lstatSync(ROOT, { bigint: true });
assert.equal(rootStat.isSymbolicLink(), false, 'archive root must not be a symlink');
validateDir(rootStat, 'archive root');
directoryIdentities.set(ROOT, decimalIdentity(rootStat));

function safeRelativePath(value, label = 'path') {
  assert.equal(typeof value, 'string', `${label} must be a string`);
  assert.ok(value.length > 0 && !value.startsWith('/') && !value.includes('\\') && !value.includes('\0'), `${label} must be relative POSIX path`);
  const parts = value.split('/');
  assert.ok(parts.every((part) => part.length > 0 && part !== '.' && part !== '..' && /^[A-Za-z0-9._-]+$/.test(part)), `${label} has unsafe path segments`);
  return parts;
}

function resolveArchivePath(value) {
  const parts = safeRelativePath(value);
  const absolute = join(ROOT, ...parts);
  const fromRoot = relative(ROOT, absolute);
  assert.ok(fromRoot && !fromRoot.startsWith(`..${sep}`) && fromRoot !== '..', 'path escaped archive root');
  return absolute;
}

function checkParentDirectories(value) {
  let current = ROOT;
  const parts = safeRelativePath(value).slice(0, -1);
  for (const part of ['', ...parts]) {
    if (part) current = join(current, part);
    const stat = lstatSync(current, { bigint: true });
    assert.equal(stat.isSymbolicLink(), false);
    validateDir(stat, current);
    assert.ok(directoryIdentities.has(current), 'Unrecorded artifact parent');
    assert.deepEqual(decimalIdentity(stat), directoryIdentities.get(current), 'Artifact parent changed');
  }
}
function readBoundedRegular(value) {
  checkParentDirectories(value);
  const absolute = resolveArchivePath(value);
  const pathStat = lstatSync(absolute, { bigint: true });
  assert.equal(pathStat.isSymbolicLink(), false, `${value} must not be a symlink`);
  assert.ok(pathStat.isFile(), `${value} must be a regular file`);
  assert.equal(realpathSync(absolute), absolute, value + ' must be canonical');
  assert.equal(String(pathStat.uid), currentUid, `${value} must be owned by the current user`);
  assert.equal(Number(pathStat.mode) & 0o022, 0, `${value} may not be group/world writable`);
  assert.ok(pathStat.size <= BigInt(LIMIT), `${value} exceeds the retained read cap`);

  const fd = openSync(absolute, fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW | fsConstants.O_NONBLOCK);
  const errors = [];
  let result;
  try {
    const before = fstatSync(fd, { bigint: true });
    assert.ok(before.isFile(), `${value} descriptor must be a regular file`);
    assert.equal(String(before.uid), currentUid, `${value} descriptor owner`);
    assert.equal(Number(before.mode) & 0o022, 0, `${value} descriptor write mode`);
    assert.deepEqual(decimalIdentity(before), decimalIdentity(pathStat), `${value} changed between path check and open`);

    const chunks = [];
    const chunk = Buffer.allocUnsafe(8_192);
    let total = 0;
    while (total <= LIMIT) {
      const wanted = Math.min(chunk.length, LIMIT + 1 - total);
      const count = readSync(fd, chunk, 0, wanted, null);
      if (count === 0) break;
      chunks.push(Buffer.from(chunk.subarray(0, count)));
      total += count;
    }
    assert.ok(total <= LIMIT, `${value} exceeds the retained read cap`);
    const after = fstatSync(fd, { bigint: true });
    assert.deepEqual(decimalIdentity(before), decimalIdentity(after), `${value} changed while being read`);
    assert.equal(BigInt(total), before.size, `${value} byte count differs from descriptor size`);
    assert.equal(realpathSync(absolute), absolute, `${value} ceased to be canonical`);
    const finalPath = lstatSync(absolute, { bigint: true });
    assert.equal(finalPath.isSymbolicLink(), false, value + ' became a symlink');
    assert.deepEqual(decimalIdentity(finalPath), decimalIdentity(before), value + ' path changed while reading');
    checkParentDirectories(value);
    result = Buffer.concat(chunks, total);
  } catch (error) { errors.push(error); }
  try { closeSync(fd); } catch (error) { errors.push(error); }
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new AggregateError(errors, 'Artifact read and descriptor close failed');
  return result;
}

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function expectBytesAndHash(bytes, expected, label) {
  assert.equal(bytes.length, expected.bytes, `${label} byte count`);
  assert.equal(sha256(bytes), expected.sha256, `${label} SHA-256`);
}

function readJson(bytes, label) {
  return JSON.parse(bytes.toString('utf8'), (key, value) => {
    assert.notEqual(key, '__proto__', `${label} contains a forbidden JSON key`);
    return value;
  });
}

const manifestBytes = readBoundedRegular('manifest.json');
const manifest = readJson(manifestBytes, 'manifest.json');
assert.equal(manifest.schemaVersion, 1, 'manifest schemaVersion');
assert.equal(manifest.kind, 'full-recipe-setup-probe-bundle', 'manifest kind');
assert.equal(manifest.sourceHead, SOURCE_HEAD, 'manifest sourceHead');
assert.ok(Array.isArray(manifest.artifacts), 'manifest artifacts must be an array');

const artifactPaths = [];
const artifactRows = new Map();
let lastPath = null;
for (const artifact of manifest.artifacts) {
  assert.ok(artifact && typeof artifact === 'object', 'manifest artifact row');
  const parts = safeRelativePath(artifact.path, 'artifact path');
  assert.notEqual(artifact.path, 'manifest.json', 'manifest cannot contain itself');
  assert.notEqual(artifact.path, 'SHA256SUMS', 'manifest cannot contain SHA256SUMS');
  assert.equal(Number.isSafeInteger(artifact.bytes), true, `${artifact.path} byte count must be a safe integer`);
  assert.ok(artifact.bytes >= 0 && artifact.bytes <= LIMIT, `${artifact.path} exceeds the retained read cap`);
  assert.match(artifact.sha256, HASH_RE, `${artifact.path} SHA-256 format`);
  assert.ok(lastPath === null || lastPath < artifact.path, 'manifest artifact paths must be strictly sorted');
  assert.ok(parts.length <= 8, `${artifact.path} exceeds the path-depth cap`);
  assert.equal(artifactRows.has(artifact.path), false, `${artifact.path} is duplicated`);
  artifactRows.set(artifact.path, artifact);
  artifactPaths.push(artifact.path);
  lastPath = artifact.path;
}
assert.ok(artifactPaths.length <= 256, 'manifest artifact count exceeds the leaf cap');
assert.ok(artifactRows.has('verify.mjs'), 'archive must include this verifier as manifested data');

const rootLeaves = [];
let walkedEntries = 0;
function walkDirectory(absolute, relParts, depth) {
  assert.ok(depth <= 8, 'archive tree exceeds the depth cap');
  const stat = lstatSync(absolute, { bigint: true });
  assert.equal(stat.isSymbolicLink(), false, 'archive tree contains a symlink');
  validateDir(stat, absolute);
  if (directoryIdentities.has(absolute)) assert.deepEqual(decimalIdentity(stat), directoryIdentities.get(absolute));
  else directoryIdentities.set(absolute, decimalIdentity(stat));
  assert.equal(realpathSync(absolute), absolute, absolute + ' must be canonical');
  const directory = opendirSync(absolute, { bufferSize: 1 }), errors = [];
  let entries = 0;
  try {
    for (let entry = directory.readSync(); entry !== null; entry = directory.readSync()) {
      entries++; walkedEntries++;
      assert.ok(walkedEntries <= 2048, 'archive exceeds the bounded entry budget');
      assert.ok(entry.name.length > 0 && entry.name !== '.' && entry.name !== '..' && /^[A-Za-z0-9._-]+$/.test(entry.name), 'unsafe archive entry');
      const childParts = [...relParts, entry.name];
      assert.ok(childParts.length <= 8, 'archive tree exceeds the depth cap');
      const child = join(absolute, entry.name), childStat = lstatSync(child, { bigint: true });
      assert.equal(childStat.isSymbolicLink(), false, 'archive contains a symlink');
      assert.equal(realpathSync(child), child, 'archive entry must be canonical');
      if (childStat.isDirectory()) walkDirectory(child, childParts, depth + 1);
      else {
        assert.ok(childStat.isFile(), 'archive entry is a special file');
        assert.equal(String(childStat.uid), currentUid);
        assert.equal(Number(childStat.mode) & 0o022, 0);
        rootLeaves.push(childParts.join('/'));
        assert.ok(rootLeaves.length <= 256, 'archive exceeds the leaf cap');
      }
    }
    assert.ok(entries > 0, 'untracked empty artifact directory');
  } catch (error) { errors.push(error); }
  try { directory.closeSync(); } catch (error) { errors.push(error); }
  if (errors.length === 1) throw errors[0];
  if (errors.length > 1) throw new AggregateError(errors, 'Artifact walk and directory close failed');
  assert.deepEqual(decimalIdentity(lstatSync(absolute, { bigint: true })), directoryIdentities.get(absolute));
}
walkDirectory(ROOT, [], 0);
rootLeaves.sort();
const expectedLeaves = [...artifactPaths, 'manifest.json', 'SHA256SUMS'].sort();
assert.deepEqual(rootLeaves, expectedLeaves, 'archive leaf inventory must exactly match manifest and checksum rows');

const payloads = new Map();
for (const artifactPath of artifactPaths) {
  const bytes = readBoundedRegular(artifactPath);
  const row = artifactRows.get(artifactPath);
  assert.equal(bytes.length, row.bytes, `${artifactPath} byte count differs from manifest`);
  assert.equal(sha256(bytes), row.sha256, `${artifactPath} SHA-256 differs from manifest`);
  payloads.set(artifactPath, bytes);
}
const checksumBytes = readBoundedRegular('SHA256SUMS');
payloads.set('manifest.json', manifestBytes);
payloads.set('SHA256SUMS', checksumBytes);
const checksumPaths = [...artifactPaths, 'manifest.json'].sort();
const expectedChecksums = checksumPaths.map((value) => `${sha256(payloads.get(value))}  ${value}\n`).join('');
assert.equal(checksumBytes.toString('utf8'), expectedChecksums, 'SHA256SUMS must cover all artifacts and manifest in sorted order');

function payload(pathname) {
  const bytes = payloads.get(pathname);
  assert.ok(bytes, `missing manifested payload ${pathname}`);
  return bytes;
}

function jsonPayload(pathname) {
  return readJson(payload(pathname), pathname);
}

function assertFalseFlags(object, keys, label) {
  for (const key of keys) assert.equal(object[key], false, `${label}.${key} must remain false`);
}

function assertIdentityMetadata(identity, label) {
  assertIdentityShape(identity, label);
}

const evidence = jsonPayload('evidence.json');
assert.equal(evidence.schemaVersion, 1, 'evidence schemaVersion');
assert.equal(evidence.kind, 'full-recipe-setup-probe-evidence', 'evidence kind');
assert.equal(evidence.sourceHead, SOURCE_HEAD, 'evidence sourceHead');
assert.deepEqual(evidence.paths, {
  analysis: 'analysis.json',
  probeRoot: 'probe',
  failureHistory: 'pure/failure/history.json',
  scopeHistory: 'pure/scope/history.json',
}, 'evidence paths');
const evidenceCounts = {
  pureProfiles: 5,
  pureProofLeaves: 31,
  pureHistoricalTests: 8,
  pureHistoricalPass: 6,
  pureHistoricalFail: 2,
  latestFailureTests: 4,
  latestScopeTests: 1,
  originalPureProfileApiReturns: 20,
  originalActualWorkflowApiReturns: 4,
  frozenWorkSources: 26,
};
for (const [key, value] of Object.entries(evidenceCounts)) assert.equal(evidence.counts[key], value, `evidence.counts.${key}`);
assert.equal(evidence.outcome.probeSucceeded, false);
assert.equal(evidence.outcome.setupReady, false);
assert.equal(evidence.outcome.fullRecipeCompleted, false);
assert.equal(evidence.outcome.generatedVariantStageReached, false);
assert.equal(evidence.outcome.creatorRemovedBytes, 2_012_805_321);
assert.equal(evidence.outcome.actorQuiescent, true);
assert.equal(evidence.outcome.actualChildCloseObserved, true);
assert.equal(evidence.outcome.fullGoalComplete, false);
assert.deepEqual(evidence.resources, {
  records: 84,
  passed: 83,
  refused: 1,
  freeBytesAtRefusal: 465_174_528,
  minimumFreeBytes: 536_870_912,
  canonicalBytes: EXPECTED_RESOURCE_BYTES,
  sha256: EXPECTED_RESOURCE_DIGEST,
  liveResourceReadsByVerifier: 0,
});
assert.deepEqual(evidence.progress, {
  keyedInstallationStrides: [8, 16, 24, 32],
  requiredForCompletedRecipe: [8, 16, 24, 32, 40, 48, 56, 64],
  checkpointFiles: 8,
  rawFrames: 10,
  resourceChunks: [64, 20],
});
assert.deepEqual(evidence.cleanup, {
  receiptSha256: '83f524e3cb62db171096114ca948dde21df4a3c04155f4732db56a6093008d4a',
  files: 15_335,
  directories: 163,
  bytes: 2_012_805_321,
  symlinks: 0,
  healthyWitness: true,
  creatorRemovalReported: true,
  parentFixtureCleanupAuthority: false,
  retiredFixtureInspectedAfterRun: false,
  partialReceiptIsNotFullSetupReadiness: true,
});
assert.equal(evidence.noAutomaticRetry, true);
assert.equal(evidence.comparisonInstantiated, false);
assert.equal(evidence.digestCalls, 0);
assert.equal(evidence.measureCalls, 0);
assert.equal(evidence.nativeAddonAttempts, 0);
assert.equal(evidence.nativeAddonLoaded, false);
assert.equal(evidence.performanceMeasured, false);
assert.equal(evidence.fixtureSeedClockNotSeparatelyInstrumented, true);
assert.equal(evidence.completeRuntimeClosureClaimed, false);
assert.equal(evidence.packageOriginAuthenticationEstablished, false);
assert.equal(evidence.productHeadUnchanged, 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f');
assert.equal(evidence.fullGoalComplete, false);

const analysisBytes = payload('analysis.json');
expectBytesAndHash(analysisBytes, EXPECTED_ANALYSIS, 'analysis.json');
const analysis = readJson(analysisBytes, 'analysis.json');
assert.equal(analysis.schemaVersion, 1);
assert.equal(analysis.kind, 'full-recipe-setup-probe-finite-resource-refusal');
assert.equal(analysis.sourceHead, SOURCE_HEAD);
assert.equal(analysis.originalNativeApiReturnCount, 4);
assert.equal(analysis.evidenceVerified, true);
assert.equal(analysis.probeSucceeded, false);
assert.equal(analysis.classification, 'actual-resource-refusal-with-observed-creator-partial-cleanup');
assert.equal(analysis.resourceRowsReplayed, 84);
assert.equal(analysis.expectedRefusals, 1);
assert.equal(analysis.resourceReplayUsesSavedValuesOnly, true);
assert.equal(analysis.newHostResourceReads, 0);
assert.equal(analysis.frameCount, 10);
assert.equal(analysis.checkpointFull7CapturedAfterClose, true);
assert.equal(analysis.actorQuiescent, true);
assert.equal(analysis.actualChildCloseObserved, true);
assert.equal(analysis.parentDrainStatus, 'rejected');
assert.equal(analysis.allNativeCallbacksRetired, true);
assert.equal(analysis.temporaryRemoved, true);
assert.equal(analysis.creatorRemovedBytes, 2_012_805_321);
assert.equal(analysis.fixtureInspectedByAnalyzer, false);
assert.equal(analysis.parentFixtureCleanupAuthority, false);
assert.equal(analysis.partialReceiptIsNotFullSetupReadiness, true);
assert.equal(analysis.setupReady, false);
assert.equal(analysis.fullRecipeCompleted, false);
assert.equal(analysis.generatedVariantStageReached, false);
assert.equal(analysis.comparisonInstantiated, false);
assert.equal(analysis.parityComplete, false);
assert.equal(analysis.completedCases, 0);
assert.equal(analysis.digestCalls, 0);
assert.equal(analysis.measureCalls, 0);
assert.equal(analysis.nativeAddonAttempts, 0);
assert.equal(analysis.nativeAddonLoaded, false);
assert.equal(analysis.performanceMeasured, false);
assert.equal(analysis.fixtureSeedClockNotSeparatelyInstrumented, true);
assert.equal(analysis.sourceAndDependencyChecksPassedBeforeAndAfter, true);
assert.equal(analysis.noAutomaticRetry, true);
assert.equal(analysis.completeRuntimeClosureClaimed, false);
assert.equal(analysis.packageOriginAuthenticationEstablished, false);
assert.equal(analysis.fullGoalComplete, false);
assert.deepEqual(analysis.resourceEvidence, {
  records: 84,
  passed: 83,
  bytes: EXPECTED_RESOURCE_BYTES,
  sha256: EXPECTED_RESOURCE_DIGEST,
  firstFailed: {
    stage: 'setup-current',
    availableMemory: 25_270_894_592,
    constrainedMemory: 0,
    freeMemory: 465_174_528,
    totalMemory: 68_719_476_736,
    rss: 427_507_712,
    heapTotal: 169_295_872,
    heapUsed: 33_556_616,
    external: 34_476_757,
    arrayBuffers: 24_292_038,
    diskFreeBytes: 491_114_483_712,
    constrainedMemoryState: 'unknown-zero',
    promiseObservation: 'not-a-promise',
    passed: false,
    issues: 'Free memory below 512 MiB',
  },
});

const ownerBytes = payload('probe/owner.json');
expectBytesAndHash(ownerBytes, EXPECTED_OWNER, 'probe/owner.json');
const owner = readJson(ownerBytes, 'probe/owner.json');
const parentBytes = payload('probe/parent-result.json');
expectBytesAndHash(parentBytes, { bytes: EXPECTED_PARENT.bytes, sha256: EXPECTED_PARENT_SHA256 }, 'probe/parent-result.json');
const parent = readJson(parentBytes, 'probe/parent-result.json');
const terminalBytes = payload('probe/terminal.json');
expectBytesAndHash(terminalBytes, EXPECTED_TERMINAL, 'probe/terminal.json');
const terminal = readJson(terminalBytes, 'probe/terminal.json');
const attemptBytes = payload('probe/attempt-start.json');
expectBytesAndHash(attemptBytes, EXPECTED_ATTEMPT, 'probe/attempt-start.json');
const attempt = readJson(attemptBytes, 'probe/attempt-start.json');
const stdoutBytes = payload('probe/child-stdout.ndjson');
expectBytesAndHash(stdoutBytes, EXPECTED_STDOUT, 'probe/child-stdout.ndjson');
const stderrBytes = payload('probe/child-stderr.txt');
expectBytesAndHash(stderrBytes, EXPECTED_STDERR, 'probe/child-stderr.txt');

assert.equal(owner.schemaVersion, 1);
assert.equal(owner.kind, 'owned-full-recipe-setup-probe');
assert.equal(owner.sourceHead, SOURCE_HEAD);
assert.equal(owner.root, owner.rootPin.path);
assert.equal(Number.isSafeInteger(owner.rootPin.uid) && owner.rootPin.uid >= 0, true, 'historical owner UID is data');
assert.equal(owner.config.sourceHead, SOURCE_HEAD);
assert.equal(owner.config.rootName, 'saved-menu-full-setup-probe-01.noindex');
assert.equal(owner.config.maximumFreshChildren ?? owner.effectScope.maximumFreshChildren, 1);
assert.equal(owner.config.inputs.length, 26);
assert.equal(owner.copies.length, 26);
assert.equal(owner.parentFixtureCleanupAuthority, false);
assert.equal(owner.noAutomaticRetry, true);
assert.equal(owner.completeRuntimeClosureClaimed, false);
assert.equal(owner.packageOriginAuthenticationEstablished, false);
assert.equal(owner.probeInvokedByFreeze, false);
assert.equal(owner.fullGoalComplete, false);
assert.deepEqual(owner.limits, {
  setupMilliseconds: 2_700_000,
  overallMilliseconds: 3_600_000,
  maximumAttempts: 1,
  minimumAvailableBytes: 4_294_967_296,
  minimumFreeBytes: 536_870_912,
  minimumTotalBytes: 8_589_934_592,
  minimumNonzeroConstrainedBytes: 4_294_967_296,
  maximumRssBytes: 2_147_483_648,
  minimumDiskBytes: 12_884_901_888,
});
assert.equal(owner.dependencyCheckBeforeFreeze.completeRuntimeClosureClaimed, false);
assert.equal(owner.dependencyCheckBeforeFreeze.packageOriginAuthenticationEstablished, false);
assert.equal(owner.dependencyCheckBeforeFreeze.fileHashesAndFullIdentitiesMatched, true);
assert.equal(owner.dependencyCheckBeforeFreeze.aliasAndPackageDirectoryIdentitiesMatched, true);
assert.equal(owner.dependencyCheckBeforeFreeze.moduleFormatMatched, true);
assert.equal(owner.effectScope.setupAndCreatorDisposalOnly, true);
assert.equal(owner.effectScope.realHostResourceAdmission, true);
assert.equal(owner.effectScope.fixtureClockReads, true);
assert.equal(owner.effectScope.publicTypeScriptAndFullRecipeImports, true);
assert.equal(owner.effectScope.maximumFreshChildren, 1);
assert.equal(owner.effectScope.comparison, false);
assert.equal(owner.effectScope.nativeAddonLoads, false);
assert.equal(owner.effectScope.digestJobs, false);
assert.equal(owner.effectScope.measureCalls, false);
assert.equal(owner.effectScope.gui, false);
assert.equal(owner.effectScope.app, false);
assert.equal(owner.effectScope.account, false);
assert.equal(owner.effectScope.installedState, false);

const identity = parent.identity;
assert.deepEqual(Object.keys(identity), ['phase', 'childPid', 'parentPid', 'ownerSha256', 'rootDev', 'rootIno', 'rootUid', 'channelId']);
assert.equal(identity.phase, 'full-setup-probe');
assert.equal(identity.ownerSha256, EXPECTED_OWNER.sha256);
assert.equal(identity.rootDev, String(owner.rootPin.dev));
assert.equal(identity.rootIno, String(owner.rootPin.ino));
assert.equal(identity.rootUid, String(owner.rootPin.uid));
assert.equal(identity.childPid, parent.capturedPid);
assert.equal(identity.parentPid, parent.capturedActor.parentPid);
assert.equal(parent.capturedActor.pid, identity.childPid);
assert.equal(parent.capturedActor.parentPid, identity.parentPid);
assert.equal(parent.capturedActor.uid, Number(identity.rootUid));
assert.equal(parent.terminal.code, 9);
assert.equal(parent.terminal.signal, null);
assert.equal(parent.success, false);
assert.equal(parent.quiescent, true);
assert.equal(parent.forcedStop, false);
assert.equal(parent.released, true);
assert.equal(parent.exited, true);
assert.equal(parent.closed, true);
assert.equal(parent.temporaryCreated, true);
assert.equal(parent.temporaryRemoved, true);
assert.equal(parent.listenersRemoved, true);
assert.equal(parent.logDescriptorsClosed, true);
assert.deepEqual(parent.retainedLogDescriptors, []);
assert.equal(parent.releaseCallbackRetired, true);
assert.equal(parent.releaseCallbackCount, 1);
assert.equal(parent.releaseStatus, 'fulfilled');
assert.equal(parent.stopControlSent, false);
assert.equal(parent.stopCallbackRetired, true);
assert.equal(parent.stopCallbackCount, 0);
assert.equal(parent.stopStatus, 'not-created');
assert.equal(parent.parentDrainStatus, 'rejected');
assert.equal(parent.acknowledgementSends, 8);
assert.equal(parent.acknowledgementCallbacks, 8);
assert.equal(parent.deliveryCount, 8);
assert.equal(parent.deliveryObserversSettled, true);
assert.equal(parent.stdoutBytes, EXPECTED_STDOUT.bytes);
assert.equal(parent.stderrBytes, 0);
assert.equal(parent.stdoutTruncated, false);
assert.equal(parent.stderrTruncated, false);
assert.equal(parent.stdoutParsingFailed, false);
assert.equal(parent.resourceHistory, null);
assert.equal(parent.cleanupFailureCount, 0);
assert.equal(parent.cleanupFailureReportsTruncated, false);
assert.deepEqual(parent.cleanupFailureReports, []);
assert.equal(parent.performanceMeasured, false);
assert.equal(parent.fullGoalComplete, false);
assert.deepEqual(parent.seedProgress, [8, 16, 24, 32]);
assert.deepEqual(parent.resourceChunks, [{ chunkIndex: 0, records: 64 }, { chunkIndex: 1, records: 20 }]);

assert.equal(attempt.schemaVersion, 1);
assert.equal(attempt.sourceHead, SOURCE_HEAD);
assert.equal(attempt.maximumAttempts, 1);
assert.equal(attempt.setupAndCreatorDisposalOnly, true);
assert.equal(attempt.fullGoalComplete, false);
assert.deepEqual(attempt.before, owner.dependencyCheckBeforeFreeze);

assert.equal(terminal.schemaVersion, 1);
assert.equal(terminal.kind, 'owned-full-recipe-setup-probe-terminal');
assert.equal(terminal.sourceHead, SOURCE_HEAD);
assert.equal(terminal.actorInvoked, true);
assert.equal(terminal.actorReturned, true);
assert.equal(terminal.success, false);
assert.equal(terminal.quiescent, true);
assert.equal(terminal.actorSuccess, false);
assert.equal(terminal.childClosed, true);
assert.equal(terminal.setupSucceeded, false);
assert.equal(terminal.fixtureRemoved, true);
assert.equal(terminal.forcedStop, false);
assert.equal(terminal.sourceAndDependencyChecksPassedBeforeAndAfter, true);
assert.equal(terminal.comparisonInvoked, false);
assert.equal(terminal.digestJobsInvoked, false);
assert.equal(terminal.measureInvoked, false);
assert.equal(terminal.nativeAddonLoaded, false);
assert.equal(terminal.performanceMeasured, false);
assert.equal(terminal.fixtureSeedClockNotSeparatelyInstrumented, true);
assert.equal(terminal.parentFixtureCleanupAuthority, false);
assert.equal(terminal.noAutomaticRetry, true);
assert.equal(terminal.completeRuntimeClosureClaimed, false);
assert.equal(terminal.packageOriginAuthenticationEstablished, false);
assert.equal(terminal.fullGoalComplete, false);
expectBytesAndHash(ownerBytes, terminal.owner, 'terminal owner receipt');
expectBytesAndHash(attemptBytes, terminal.attempt, 'terminal attempt receipt');
expectBytesAndHash(parentBytes, terminal.actorReceipt, 'terminal actor receipt');
assertIdentityMetadata(terminal.owner.identity, 'terminal.owner');
assertIdentityMetadata(terminal.attempt.identity, 'terminal.attempt');
assertIdentityMetadata(terminal.actorReceipt.identity, 'terminal.actorReceipt');
assert.deepEqual(terminal.before, owner.dependencyCheckBeforeFreeze);
assert.deepEqual(terminal.after, terminal.before);

const terminalReturn = readJson(Buffer.from(analysis.originalNativeApiReturns.terminal.output), 'analysis terminal API return');
assert.equal(terminalReturn.root, owner.root);
assert.equal(terminalReturn.ownerSha256, identity.ownerSha256);
assert.equal(terminalReturn.success, terminal.success);
assert.equal(terminalReturn.actorInvoked, terminal.actorInvoked);
assert.equal(terminalReturn.actorReturned, terminal.actorReturned);
assert.equal(terminalReturn.quiescent, terminal.quiescent);
assert.equal(terminalReturn.childClosed, terminal.childClosed);
assert.equal(terminalReturn.setupSucceeded, terminal.setupSucceeded);
assert.equal(terminalReturn.fixtureRemoved, terminal.fixtureRemoved);
assert.equal(terminalReturn.noAutomaticRetry, terminal.noAutomaticRetry);
assert.equal(terminalReturn.fullGoalComplete, terminal.fullGoalComplete);
assert.equal(terminalReturn.terminal.bytes, terminalBytes.length);
assert.equal(terminalReturn.terminal.sha256, sha256(terminalBytes));
assert.deepEqual(terminalReturn.terminal.identity, analysis.terminal.identity);
assert.equal(terminalReturn.actorReceipt.bytes, parentBytes.length);
assert.equal(terminalReturn.actorReceipt.sha256, sha256(parentBytes));
assert.deepEqual(terminalReturn.actorReceipt.identity, analysis.parentResult.identity);

const rawOutput = stdoutBytes.toString('utf8');
assert.equal(rawOutput.endsWith('\n'), true, 'child stdout must end at a complete NDJSON record');
const events = rawOutput.trimEnd().split('\n').map((line, index) => readJson(Buffer.from(line), `stdout event ${index}`));
assert.equal(events.length, 10, 'stdout must contain exactly ten records');
const expectedEventTypes = [
  'full-setup-root-selected',
  'full-setup-seed-progress', 'full-setup-seed-progress', 'full-setup-seed-progress', 'full-setup-seed-progress',
  'full-setup-work-settled', 'full-setup-fixture-disposal',
  'full-setup-resource-chunk', 'full-setup-resource-chunk',
  'full-setup-probe-child-result',
];
assert.deepEqual(events.map((event) => event.event), expectedEventTypes);
for (const event of events) {
  assert.equal(event.phase, identity.phase);
  assert.equal(event.childPid, identity.childPid);
  assert.equal(event.parentPid, identity.parentPid);
  assert.equal(event.ownerSha256, identity.ownerSha256);
  assert.equal(event.channelId, identity.channelId);
}
assert.deepEqual(events[0], parent.rootLocator, 'raw root event must match parent receipt');
assert.deepEqual(events[5], parent.workSettled, 'raw work-settled event must match parent receipt');
assert.deepEqual(events[6], parent.fixtureDisposal, 'raw disposal event must match parent receipt');
assert.deepEqual(events[9], parent.childResult, 'raw child result must match parent receipt');
assert.deepEqual(events.slice(1, 5).map((event) => event.keyedInstallations), [8, 16, 24, 32]);
assert.equal(events[5].setupSucceeded, false);
assert.equal(events[5].workActive, false);
assert.equal(events[5].cleanupStarted, false);
assert.equal(events[5].progressDrainStarted, false);
assert.equal(events[5].seedProgressCount, 4);
assert.equal(events[6].progressDrainStarted, false);

const child = parent.childResult;
const fixtureRoot = parent.rootLocator.fixtureRoot;
assert.equal(parent.rootLocator.attempted, false);
assert.equal(parent.rootLocator.fixtureCreated, false);
assert.equal(parent.rootLocator.cleanupAuthority, false);
assert.equal(parent.workSettled.fixtureRoot, fixtureRoot);
assert.equal(events[6].fixtureState.root, fixtureRoot);
assert.equal(child.fixtureState.root, fixtureRoot);
assert.equal(events[6].disposalResult.root, fixtureRoot);
assert.equal(child.disposalResult.root, fixtureRoot);
const fixtureState = child.fixtureState;
assert.equal(fixtureState.ready, false);
assert.equal(fixtureState.failed, true);
assert.equal(fixtureState.attempted, true);
assert.equal(fixtureState.fixtureCreated, true);
assert.equal(fixtureState.sealed, true);
assert.equal(fixtureState.restored, true);
assert.equal(fixtureState.disposed, true);
assert.equal(fixtureState.removed, true);
assert.equal(fixtureState.completePriorReceipt, true);
assert.equal(fixtureState.receiptSource, 'witness-complete');
assert.equal(fixtureState.fullBuilderImportAttempted, true);
assert.equal(fixtureState.fullBuilderImported, true);
assert.deepEqual(fixtureState.receiptSummary, {
  sha256: '83f524e3cb62db171096114ca948dde21df4a3c04155f4732db56a6093008d4a',
  totals: { files: 15_335, directories: 163, bytes: 2_012_805_321, symlinks: 0 },
});
assert.equal(fixtureState.removedBytes, 2_012_805_321);
assert.equal(fixtureState.witness.failed, false);
assert.equal(fixtureState.witness.restored, true);
assert.equal(fixtureState.witness.openDescriptors, 0);
assert.equal(fixtureState.witness.openFileHandles, 0);
assert.equal(fixtureState.witness.pendingOperations, 0);
assert.equal(fixtureState.openMenus, 0);
assert.equal(events[6].disposalResult.bytes, fixtureState.removedBytes);
assert.equal(child.disposalResult.bytes, fixtureState.removedBytes);
assert.equal(child.disposalResult.removed, true);
assert.equal(child.disposalResult.fixtureCreated, true);
assert.equal(parent.fixtureDisposal.cleanupAuthority, false);
assert.equal(parent.fixtureDisposal.progressDrainStarted, false);
assert.deepEqual(parent.fixtureDisposal.cleanupFailureReports, []);
assert.equal(child.guardState.disposalCounterProofs.length, 1);
const disposalCounters = child.guardState.disposalCounterProofs[0];
assert.deepEqual(disposalCounters.before, { resourceReads: 84, clockReads: 10_499, ownerChecks: 10_498 });
assert.deepEqual(disposalCounters.after, disposalCounters.before);
assert.equal(disposalCounters.passed, true);
assert.equal(child.guardState.phase, 'disposed');
assert.equal(child.guardState.active, false);
assert.equal(child.guardState.failed, true);
assert.equal(child.guardState.disposed, true);
assert.equal(child.guardState.cleanupAttempted, true);
assert.equal(child.guardState.cleanupFailure, null);
assert.equal(child.guardState.parityComplete, false);
assert.equal(child.guardState.completedCases, 0);
assert.equal(child.guardState.resourceReaderIsSynthetic, false);
assert.equal(child.guardState.observationClockIsSynthetic, false);
assert.equal(child.guardState.actualHostResourcesRead, true);
assert.equal(child.guardState.resourceReads, 84);
assert.equal(child.guardState.clockReads, 10_499);
assert.equal(child.guardState.ownerChecks, 10_498);
assert.equal(child.unexpectedDigestCalls, 0);
assert.equal(child.unexpectedMeasureCalls, 0);
assert.equal(child.unexpectedAddonLoads, 0);
assert.equal(child.comparisonInvoked, false);
assert.equal(child.nativeAddonLoaded, false);
assert.equal(child.performanceMeasured, false);
assert.equal(child.fixtureSeedClockNotSeparatelyInstrumented, true);
assert.equal(child.fullGoalComplete, false);
assert.equal(parent.outcome.type, 'setup-interrupted');
assert.equal(parent.outcome.setupSucceeded, false);
assert.equal(parent.outcome.fixtureRemoved, true);
assert.equal(parent.outcome.coalescerDrainSettled, true);
assert.equal(parent.outcome.clientDrainSettled, true);
assert.equal(parent.outcome.clientDrainedSuccessfully, true);
assert.equal(parent.outcome.requestsAcknowledged, 8);
assert.equal(parent.outcome.progressCallbacks, 8);
assert.equal(parent.outcome.progressPending, 0);
assert.equal(parent.outcome.controlPending, 0);
assert.equal(parent.parentDrainFailure.reasonKind, 'native-error');
assert.equal(parent.parentDrainFailure.messageSource, 'own-message-data');
assert.equal(parent.parentDrainFailure.stackCaptured, false);
assert.equal(parent.parentDrainFailure.truncated, false);
assert.equal(Buffer.from(parent.parentDrainFailure.prefixBase64, 'base64').toString('utf8'), 'Setup worker reported an interrupted attempt');

assert.equal(child.coalescerDrainSettled, true);
assert.equal(child.clientDrainSettled, true);
assert.equal(child.clientDrainedSuccessfully, true);
assert.equal(child.progress.observations, 8);
assert.equal(child.progress.requestsStarted, 8);
assert.equal(child.progress.requestsCompleted, 8);
assert.equal(child.progress.coalesced, 0);
assert.equal(child.progress.inFlight, false);
assert.equal(child.progress.queued, false);
assert.equal(child.progress.draining, true);
assert.equal(child.progress.drained, true);
assert.equal(child.progress.failed, false);
assert.equal(child.clientSummary.requestsAcknowledged, 8);
assert.equal(child.clientSummary.lastCheckpointSequence, 7);
assert.equal(child.progressCallbacks, 8);
assert.equal(child.progressPending, 0);
assert.equal(child.controlCallbacks, 2);
assert.equal(child.controlPending, 0);
assert.equal(child.ipcListenerCleanupComplete, true);
assert.equal(child.disconnectObserved, false);
assert.equal(child.parentStopObserved, false);
assert.equal(child.transportFailed, false);
assert.equal(child.failureReport.codePrefix, 'SNAPSHOT_RESOURCE_REFUSED');
assert.equal(child.failureReport.reasonKind, 'native-error');
assert.equal(child.failureReport.stackCaptured, false);
assert.equal(child.seedProgressCount, 4);

const resourceChunks = events.filter((event) => event.event === 'full-setup-resource-chunk');
assert.deepEqual(resourceChunks.map((chunk) => [chunk.chunkIndex, chunk.records.length]), [[0, 64], [1, 20]]);
const resources = resourceChunks.flatMap((chunk) => chunk.records);
assert.equal(resources.length, 84);
const expectedResourceFailures = [];
for (let index = 0; index < resources.length; index += 1) {
  const row = resources[index];
  for (const key of RESOURCE_KEYS) assert.equal(Number.isSafeInteger(row[key]) && row[key] >= 0, true, `resource[${index}].${key}`);
  assert.equal(row.constrainedMemory, 0, `resource[${index}] constrained memory state`);
  assert.equal(row.constrainedMemoryState, 'unknown-zero', `resource[${index}] constrained memory state`);
  assert.equal(row.promiseObservation, 'not-a-promise', `resource[${index}] promise observation`);
  const issues = [];
  if (row.availableMemory < owner.limits.minimumAvailableBytes) issues.push('Available memory below 4 GiB');
  if (row.freeMemory < owner.limits.minimumFreeBytes) issues.push('Free memory below 512 MiB');
  if (row.totalMemory < owner.limits.minimumTotalBytes) issues.push('Total memory below 8 GiB');
  if (row.constrainedMemory !== 0 && row.constrainedMemory < owner.limits.minimumNonzeroConstrainedBytes) issues.push('Known process memory limit below 4 GiB');
  if (row.rss > owner.limits.maximumRssBytes) issues.push('Process RSS exceeds 2 GiB');
  if (row.diskFreeBytes < owner.limits.minimumDiskBytes) issues.push('Free disk below 12 GiB');
  const passed = issues.length === 0;
  assert.equal(row.passed, passed, `resource[${index}] pass state`);
  assert.equal(row.issues, issues.join('; '), `resource[${index}] issue summary`);
  if (!passed) expectedResourceFailures.push({ index, row });
}
assert.equal(expectedResourceFailures.length, 1);
assert.equal(expectedResourceFailures[0].index, 83);
assert.deepEqual(expectedResourceFailures[0].row, analysis.resourceEvidence.firstFailed);
assert.equal(resources[83].freeMemory, 465_174_528);
assert.equal(resources[83].availableMemory, 25_270_894_592);
assert.equal(resources[83].totalMemory, 68_719_476_736);
assert.equal(resources[83].rss, 427_507_712);
assert.equal(resources.filter((row) => row.passed).length, 83);
assert.equal(Buffer.byteLength(JSON.stringify(resources), 'utf8'), EXPECTED_RESOURCE_BYTES);
assert.equal(sha256(Buffer.from(JSON.stringify(resources))), EXPECTED_RESOURCE_DIGEST);
assert.deepEqual(child.resourceEvidence, analysis.resourceEvidence);
assert.deepEqual(child.guardState.resourceEvidence, child.resourceEvidence);
assert.equal(child.resourceEvidence.records, 84);
assert.equal(child.resourceEvidence.passed, 83);
assert.equal(parent.resourceChunks.reduce((sum, chunk) => sum + chunk.records, 0), child.resourceEvidence.records);

const analysisResourceExpected = {
  records: child.resourceEvidence.records,
  passed: child.resourceEvidence.passed,
  bytes: child.resourceEvidence.bytes,
  sha256: child.resourceEvidence.sha256,
  firstFailed: child.resourceEvidence.firstFailed,
};
assert.deepEqual(analysisResourceExpected, analysis.resourceEvidence);
assert.deepEqual(analysis.seedProgress, [8, 16, 24, 32]);
assert.equal(analysis.checkpointFiles.length, 8);
assert.equal(analysis.originalNativeApiReturns.terminal.exit_code, 9);
assert.equal(analysis.originalNativeApiReturns.initial.exit_code, undefined);
assert.equal(analysis.originalNativeApiReturns.polls.length, 2);
assert.equal(analysis.parentDrainStatus, parent.parentDrainStatus);
assert.equal(analysis.parentResult.sha256, EXPECTED_PARENT_SHA256);
assert.equal(analysis.owner.sha256, EXPECTED_OWNER.sha256);
assert.equal(analysis.terminal.sha256, EXPECTED_TERMINAL.sha256);
assert.equal(analysis.stdout.sha256, EXPECTED_STDOUT.sha256);
assert.equal(analysis.stderr.sha256, EXPECTED_STDERR.sha256);
for (const receipt of [analysis.owner, analysis.parentResult, analysis.terminal, analysis.stdout, analysis.stderr]) {
  assertIdentityMetadata(receipt.identity, `analysis receipt ${receipt.name ?? receipt.path}`);
}

expectBytesAndHash(ownerBytes, analysis.owner, 'analysis owner receipt');
expectBytesAndHash(parentBytes, analysis.parentResult, 'analysis parent-result receipt');
expectBytesAndHash(terminalBytes, analysis.terminal, 'analysis terminal receipt');
expectBytesAndHash(stdoutBytes, analysis.stdout, 'analysis stdout receipt');
expectBytesAndHash(stderrBytes, analysis.stderr, 'analysis stderr receipt');
assert.equal(analysis.stdout.closed, true);
assert.equal(analysis.stdout.verifiedContents, true);
assert.equal(analysis.stderr.closed, true);
assert.equal(analysis.stderr.verifiedContents, true);
assert.equal(analysis.dependenciesAfterAnalysis.completeRuntimeClosureClaimed, false);
assert.equal(analysis.dependenciesAfterAnalysis.packageOriginAuthenticationEstablished, false);
assert.deepEqual(analysis.dependenciesAfterAnalysis, terminal.after);

assert.equal(parent.checkpointReceipts.length, 8);
assert.equal(analysis.checkpointFiles.length, 8);
const checkpoints = [];
for (let sequence = 0; sequence < 8; sequence += 1) {
  const name = `snapshot-progress-${String(sequence).padStart(3, '0')}.json`;
  const rel = `probe/${name}`;
  const bytes = payload(rel);
  const checkpoint = readJson(bytes, rel);
  const receipt = parent.checkpointReceipts[sequence];
  const analysisReceipt = analysis.checkpointFiles[sequence];
  assert.equal(receipt.sequence, sequence);
  assert.equal(receipt.path.endsWith(`/${name}`), true);
  assert.equal(analysisReceipt.path.endsWith(`/${name}`), true);
  assert.equal(receipt.bytes, bytes.length);
  assert.equal(receipt.sha256, sha256(bytes));
  assert.equal(analysisReceipt.bytes, bytes.length);
  assert.equal(analysisReceipt.sha256, sha256(bytes));
  assert.equal(checkpoint.schemaVersion, 1);
  assert.equal(checkpoint.sequence, sequence);
  assert.equal(checkpoint.ownerSha256, identity.ownerSha256);
  assert.equal(checkpoint.metadata.workerRequestSequence, sequence);
  assert.equal(checkpoint.metadata.workerChannelId, identity.channelId);
  assert.equal(checkpoint.metadata.workerChildPid, identity.childPid);
  assert.equal(analysisReceipt.sequence, sequence);
  assert.equal(analysisReceipt.stage, checkpoint.stage);
  assertIdentityMetadata(analysisReceipt.identity, `analysis checkpoint ${sequence}`);

  const metadata = {};
  for (const key of Object.keys(checkpoint.metadata).filter((key) => ![
    'workerRequestSequence', 'workerRequestSha256', 'workerChannelId', 'workerChildPid',
  ].includes(key)).sort()) metadata[key] = checkpoint.metadata[key];
  const requestIdentity = {
    phase: identity.phase,
    childPid: identity.childPid,
    parentPid: identity.parentPid,
    ownerSha256: identity.ownerSha256,
    rootDev: identity.rootDev,
    rootIno: identity.rootIno,
    rootUid: identity.rootUid,
    channelId: identity.channelId,
  };
  const request = {
    schemaVersion: 1,
    type: 'snapshot-progress-request',
    ...requestIdentity,
    requestSequence: sequence,
    stage: checkpoint.stage.slice(7),
    metadata,
  };
  const computedRequestHash = sha256(Buffer.from(`${JSON.stringify(request)}\n`));
  assert.equal(checkpoint.metadata.workerRequestSha256, computedRequestHash, `checkpoint ${sequence} request hash`);
  assert.deepEqual(Object.keys(request), [
    'schemaVersion', 'type', 'phase', 'childPid', 'parentPid', 'ownerSha256',
    'rootDev', 'rootIno', 'rootUid', 'channelId', 'requestSequence', 'stage', 'metadata',
  ]);
  checkpoints.push({ checkpoint, bytes, name });
}

const sourceNames = new Set();
const sourceRows = new Map();
assert.equal(owner.copies.length, 26);
for (const copyRow of owner.copies) {
  const original = copyRow.original;
  const copy = copyRow.copy;
  assert.equal(typeof copy.name, 'string');
  assert.match(copy.name, /^[A-Za-z0-9._-]+\.mjs$/);
  assert.equal(sourceNames.has(copy.name), false, `${copy.name} duplicate source name`);
  sourceNames.add(copy.name);
  assert.equal(original.name, copy.name);
  assert.equal(original.bytes, copy.bytes);
  assert.equal(original.sha256, copy.sha256);
  assert.ok(Number.isSafeInteger(copy.bytes) && copy.bytes <= LIMIT);
  assert.match(copy.sha256, HASH_RE);
  assertIdentityMetadata(original.identity, `${copy.name} historical original`);
  assertIdentityMetadata(copy.identity, `${copy.name} captured copy`);
  const matchingInput = owner.config.inputs.find((entry) => entry.name === copy.name);
  assert.ok(matchingInput, `${copy.name} missing from owner.config.inputs`);
  assert.equal(matchingInput.bytes, copy.bytes);
  assert.equal(matchingInput.sha256, copy.sha256);
  const rel = `probe/sources/${copy.name}`;
  const bytes = payload(rel);
  expectBytesAndHash(bytes, copy, rel);
  sourceRows.set(copy.name, copy);
}
assert.equal(sourceNames.size, 26);
assert.equal(owner.config.inputs.length, sourceNames.size);
const expectedProbePaths = [
  'probe/EXTERNAL-SHA256SUMS',
  'probe/SHA256SUMS',
  'probe/attempt-start.json',
  'probe/child-stderr.txt',
  'probe/child-stdout.ndjson',
  'probe/owner.json',
  'probe/parent-result.json',
  'probe/terminal.json',
  ...Array.from({ length: 8 }, (_, sequence) => `probe/snapshot-progress-${String(sequence).padStart(3, '0')}.json`),
  ...[...sourceNames].map((name) => `probe/sources/${name}`),
].sort();
const actualProbePaths = artifactPaths.filter((path) => path.startsWith('probe/')).sort();
assert.deepEqual(actualProbePaths, expectedProbePaths, 'probe payload inventory must match fixed raw evidence and 26 captured sources');
for (const [name, expected] of EXPECTED_HELPERS) {
  const row = sourceRows.get(name);
  assert.ok(row, `${name} missing from captured source set`);
  assert.equal(row.bytes, expected.bytes, `${name} expected byte count`);
  assert.equal(row.sha256, expected.sha256, `${name} expected SHA-256`);
}

const analysisHistoryBytes = payload('pure/failure/history.json');
expectBytesAndHash(analysisHistoryBytes, EXPECTED_FAILURE_HISTORY, 'pure/failure/history.json');
const failureHistory = readJson(analysisHistoryBytes, 'pure/failure/history.json');
const scopeHistoryBytes = payload('pure/scope/history.json');
expectBytesAndHash(scopeHistoryBytes, EXPECTED_SCOPE_HISTORY, 'pure/scope/history.json');
const scopeHistory = readJson(scopeHistoryBytes, 'pure/scope/history.json');

function verifyTestOutput(output, expected, label) {
  assert.equal(typeof output, 'string', `${label} output`);
  for (const key of ['tests', 'pass', 'fail']) {
    const match = output.match(new RegExp(`^ℹ ${key} (\\d+)$`, 'm'));
    assert.ok(match, `${label} missing ℹ ${key} line`);
    assert.equal(Number(match[1]), expected[key], `${label} ${key} count`);
  }
  for (const key of ['cancelled', 'skipped', 'todo']) {
    const match = output.match(new RegExp(`^ℹ ${key} (\\d+)$`, 'm'));
    assert.ok(match, `${label} missing ℹ ${key} line`);
    assert.equal(Number(match[1]), 0, `${label} ${key} count`);
  }
  assert.equal(/warning/i.test(output), false, `${label} has a warning`);
}

function parseOutputJson(output, label) {
  return JSON.parse(output.trim(), (key, value) => {
    assert.notEqual(key, '__proto__', `${label} contains a forbidden JSON key`);
    return value;
  });
}

function validateProfileArtifacts(base, profileName, profile, proofRows, originalsMeta, inventoryMeta, expected, actual = profile.actual) {
  const targetDir = `${base}/${profileName}`;
  assert.equal(proofRows.length, expected.proofLeaves, `${profileName} proof leaf count`);
  const names = new Set();
  for (const proof of proofRows) {
    assert.ok(!names.has(proof.name), `${profileName}/${proof.name} duplicate proof`);
    names.add(proof.name);
    assert.ok(Number.isSafeInteger(proof.bytes) && proof.bytes <= LIMIT);
    assert.match(proof.sha256, HASH_RE);
    assertIdentityMetadata(proof.identity, `${profileName}/${proof.name} historical proof`);
    const bytes = payload(`${targetDir}/${proof.name}`);
    expectBytesAndHash(bytes, proof, `${targetDir}/${proof.name}`);
  }
  assert.deepEqual([...names].sort(), [...expected.names].sort(), `${profileName} proof names`);
  const expectedProofPaths = proofRows.map((proof) => `${targetDir}/${proof.name}`).sort();
  const actualProofPaths = artifactPaths.filter((path) => path.startsWith(`${targetDir}/`)).sort();
  assert.deepEqual(actualProofPaths, expectedProofPaths, `${profileName} archived proof inventory`);

  for (const [kind, meta] of [['originals', originalsMeta], ['inventory', inventoryMeta]]) {
    assert.ok(meta && typeof meta.name === 'string', `${profileName} ${kind} metadata row`);
    assert.ok(Number.isSafeInteger(meta.bytes) && meta.bytes <= LIMIT);
    assert.match(meta.sha256, HASH_RE);
    assertIdentityMetadata(meta.identity, `${profileName} ${kind} historical metadata`);
    const rel = `${base}/metadata/${profileName}-${kind}.json`;
    const bytes = payload(rel);
    expectBytesAndHash(bytes, meta, rel);
  }

  const execution = actual?.execution ?? actual?.test;
  assert.ok(execution, `${profileName} historical test execution`);
  assert.equal(execution.exit_code, expected.exit);
  verifyTestOutput(execution.output, expected, `${profileName} historical test`);
  assert.equal(profile.expected.tests, expected.tests);
  assert.equal(profile.expected.pass, expected.pass);
  assert.equal(profile.expected.fail, expected.fail);
  assert.equal(profile.expected.exit, expected.exit);
  for (const key of ['freeze', 'external', 'post']) {
    assert.equal(actual[key].exit_code, 0, `${profileName} ${key} API return`);
    assert.equal(/warning/i.test(actual[key].output), false, `${profileName} ${key} output warning`);
  }
  assert.equal(actual.freeze.original_token_count >= 0, true);
  assert.equal(actual.external.original_token_count >= 0, true);
  const freezeResult = parseOutputJson(actual.freeze.output, `${profileName} freeze`);
  assert.equal(freezeResult.files, expected.currentOriginals);
  assert.equal(freezeResult.leaves, expected.proofLeaves);
  assert.equal(freezeResult.testsInvoked, false);
  assert.equal(freezeResult.setupInvoked, false);
  assert.equal(freezeResult.fixtureCreated, false);
  assert.equal(freezeResult.fullBuilderImported, false);
  assert.equal(freezeResult.fullGoalComplete, false);
  const postResult = parseOutputJson(actual.post.output, `${profileName} post`);
  assert.equal(postResult.proofLeaves, expected.proofLeaves);
  assert.equal(postResult.tests, expected.tests);
  assert.equal(postResult.pass, expected.pass);
  assert.equal(postResult.fail, expected.fail);
  assert.equal(postResult.setupInvoked, false);
  assert.equal(postResult.fixtureCreated, false);
  assert.equal(postResult.fullGoalComplete, false);
  assert.equal(postResult.firstAssertionOnly, profileName === 'red');
  const frozenBytes = payload(targetDir + '/frozen.json');
  const frozen = readJson(frozenBytes, targetDir + '/frozen.json');
  expectBytesAndHash(frozenBytes, freezeResult.frozen, profileName + ' frozen receipt');
  assert.equal(frozen.root, profile.root);
  assert.equal(frozen.files.length, expected.currentOriginals);
  for (const captured of frozen.files) {
    const historical = proofRows.find(row => row.name === captured.name);
    assert.ok(historical);
    assert.equal(captured.bytes, historical.bytes);
    assert.equal(captured.sha256, historical.sha256);
    assert.deepEqual(captured.copyIdentity, historical.identity);
  }
  const originals = jsonPayload(base + '/metadata/' + profileName + '-originals.json');
  assert.deepEqual(originals, { freeze: actual.freeze, external: actual.external, execution });
  const inventory = jsonPayload(base + '/metadata/' + profileName + '-inventory.json');
  assert.equal(inventory.root, frozen.root);
  assert.deepEqual(inventory.proofRoot, frozen.proofRoot);
  assert.deepEqual(inventory.proofs, proofRows);
  const local = frozen.files.map(row => ({ name: row.name, sha256: row.sha256 }))
    .concat({ name: 'frozen.json', sha256: sha256(frozenBytes) }).sort((a,b) => a.name < b.name ? -1 : 1);
  assert.equal(payload(targetDir + '/SHA256SUMS').toString('utf8'),
    local.map(row => row.sha256 + '  ' + row.name).join('\n') + '\n');
  const external = [frozen.runtime, frozen.ledger, ...frozen.externalInputs].sort((a,b) => a.path < b.path ? -1 : 1);
  assert.equal(payload(targetDir + '/EXTERNAL-SHA256SUMS').toString('utf8'),
    external.map(row => row.sha256 + '  ' + row.path).join('\n') + '\n');
  assert.equal(actual.external.output,
    local.map(row => row.name + ': OK').concat(external.map(row => row.path + ': OK')).join('\n') + '\n');
}

assert.equal(failureHistory.schemaVersion, 1);
assert.equal(failureHistory.kind, 'pure-bounded-failure-summary-TDD');
assert.equal(failureHistory.sourceHead, SOURCE_HEAD);
assert.equal(failureHistory.samePrimary, true);
assert.equal(failureHistory.originalProfileApiReturns, 12);
assert.equal(failureHistory.proofLeaves, 19);
assert.equal(failureHistory.latestTests, 4);
assert.equal(failureHistory.latestPass, 4);
assert.equal(failureHistory.latestFail, 0);
assert.equal(failureHistory.historicalTests, 6);
assert.equal(failureHistory.historicalPass, 5);
assert.equal(failureHistory.historicalFail, 1);
assert.equal(failureHistory.redLaterAssertionsExecuted, false);
assert.equal(failureHistory.child02IssueStillRequiresWiring, true);
assert.equal(failureHistory.setupInvoked, false);
assert.equal(failureHistory.fixtureCreated, false);
assert.equal(failureHistory.fullBuilderImported, false);
assert.equal(failureHistory.hostResourcesRead, false);
assert.equal(failureHistory.fullGoalComplete, false);
assert.equal(failureHistory.currentSource.name, 'saved-menu-full-setup-failure.mjs');
assert.equal(failureHistory.currentSource.bytes, 2_013);
assert.equal(failureHistory.currentSource.sha256, EXPECTED_HELPERS.get('saved-menu-full-setup-failure.mjs').sha256);
assertIdentityMetadata(failureHistory.currentSource.identity, 'failure helper historical identity');
const failureProfiles = [
  ['red', failureHistory.profiles.red, { tests: 1, pass: 0, fail: 1, exit: 1, proofLeaves: 6, currentOriginals: 3,
    names: ['EXTERNAL-SHA256SUMS', 'SHA256SUMS', 'freeze-saved-menu-full-setup-failure-red-01.mjs', 'frozen.json', 'saved-menu-full-setup-failure.mjs', 'saved-menu-full-setup-failure.test.mjs'] }],
  ['green', failureHistory.profiles.green, { tests: 1, pass: 1, fail: 0, exit: 0, proofLeaves: 6, currentOriginals: 3,
    names: ['EXTERNAL-SHA256SUMS', 'SHA256SUMS', 'freeze-saved-menu-full-setup-failure-green-01.mjs', 'frozen.json', 'saved-menu-full-setup-failure.mjs', 'saved-menu-full-setup-failure.test.mjs'] }],
  ['boundaries', failureHistory.profiles.boundaries, { tests: 4, pass: 4, fail: 0, exit: 0, proofLeaves: 7, currentOriginals: 4,
    names: ['EXTERNAL-SHA256SUMS', 'SHA256SUMS', 'freeze-saved-menu-full-setup-failure-boundaries-01.mjs', 'frozen.json', 'saved-menu-full-setup-failure-boundaries-02.test.mjs', 'saved-menu-full-setup-failure.mjs', 'saved-menu-full-setup-failure.test.mjs'] }],
];
let failureProofCount = 0;
for (const [name, profile, expected] of failureProfiles) {
  assert.ok(profile, `failure profile ${name}`);
  const historyProofs = profile.proofs;
  validateProfileArtifacts('pure/failure', name, profile, historyProofs, profile.originals, profile.inventory, expected);
  assert.equal(profile.primary.sha256, '2bedb845e274ffe88da727770167c818cf2b3a43cd31eea4809959741910d0b0');
  assert.equal(profile.source.sha256, name === 'red' ? 'fc364c61bf0aa630feeec19435ecd9a53482d51ef8909b901199d9ccc319f6e1' : EXPECTED_HELPERS.get('saved-menu-full-setup-failure.mjs').sha256);
  assert.equal(profile.source.bytes, name === 'red' ? 373 : 2013);
  assertIdentityMetadata(profile.primary.originalIdentity, `${name} primary original`);
  assertIdentityMetadata(profile.primary.copyIdentity, `${name} primary historical copy`);
  assertIdentityMetadata(profile.source.originalIdentity, `${name} source original`);
  assertIdentityMetadata(profile.source.copyIdentity, `${name} source historical copy`);
  if (name === 'red') assert.equal(parseOutputJson(profile.actual.post.output, 'failure red post').firstAssertionOnly, true);
  failureProofCount += historyProofs.length;
}
assert.equal(failureProofCount, 19);
const expectedFailurePaths = [
  'pure/failure/history.json',
  ...failureProfiles.flatMap(([name, profile]) => [
    ...profile.proofs.map((proof) => `pure/failure/${name}/${proof.name}`),
    `pure/failure/metadata/${name}-originals.json`,
    `pure/failure/metadata/${name}-inventory.json`,
  ]),
].sort();
assert.deepEqual(artifactPaths.filter((path) => path.startsWith('pure/failure/')).sort(), expectedFailurePaths, 'failure proof inventory');

assert.equal(scopeHistory.schemaVersion, 1);
assert.equal(scopeHistory.kind, 'pure-full-variant-cache-scope-history');
assert.equal(scopeHistory.sourceHead, SOURCE_HEAD);
assert.equal(scopeHistory.originalNativeApiReturnCount, 8);
assert.equal(scopeHistory.proofLeaves, 12);
assert.equal(scopeHistory.unchangedPrimary.bytes, 2_543);
assert.equal(scopeHistory.unchangedPrimary.sha256, '49eadd25a573fc75c2eb7e847179b0af828602ee7171f39fe40b08b6de32b693');
assertIdentityMetadata(scopeHistory.unchangedPrimary.identity, 'scope unchanged primary historical identity');
assert.equal(scopeHistory.redIsContractProjectionOfOldWorkBoundary, true);
assert.equal(scopeHistory.firstRedAssertionOnly, true);
assert.equal(scopeHistory.actualOriginalEmitterFailureReproduced, false);
assert.equal(scopeHistory.emitterInvoked, false);
assert.equal(scopeHistory.setupInvoked, false);
assert.equal(scopeHistory.publicTypeScriptImported, false);
assert.equal(scopeHistory.fixtureCreated, false);
assert.equal(scopeHistory.hostResourcesRead, false);
assert.equal(scopeHistory.nativeAddonLoaded, false);
assert.equal(scopeHistory.performanceMeasured, false);
assert.equal(scopeHistory.fullGoalComplete, false);
assert.deepEqual(scopeHistory.currentScope, {
  name: 'saved-menu-full-variant-scope.mjs',
  path: scopeHistory.currentScope.path,
  bytes: 1_831,
  sha256: EXPECTED_HELPERS.get('saved-menu-full-variant-scope.mjs').sha256,
  identity: scopeHistory.currentScope.identity,
  previousSha256: '32f63ef9286e476230d43d104d6727964334d3a908356014da0b3de4bd943222',
  syntaxPassed: true,
  testsExecuted: false,
});
assertIdentityMetadata(scopeHistory.currentScope.identity, 'scope current helper historical identity');
assert.equal(scopeHistory.latest.tests, 1);
assert.equal(scopeHistory.latest.pass, 1);
assert.equal(scopeHistory.latest.fail, 0);
assert.equal(scopeHistory.latest.skipped, 0);
assert.equal(scopeHistory.latest.cancelled, 0);
assert.equal(scopeHistory.latest.todo, 0);
const scopeProfiles = [
  ['red', { tests: 1, pass: 0, fail: 1, exit: 1, proofLeaves: 6, currentOriginals: 3,
    firstAssertionOnly: true,
    names: ['EXTERNAL-SHA256SUMS', 'SHA256SUMS', 'freeze-saved-menu-full-variant-scope-red-01.mjs', 'frozen.json', 'saved-menu-full-variant-scope.mjs', 'saved-menu-full-variant-scope.test.mjs'] }],
  ['green', { tests: 1, pass: 1, fail: 0, exit: 0, proofLeaves: 6, currentOriginals: 3,
    names: ['EXTERNAL-SHA256SUMS', 'SHA256SUMS', 'freeze-saved-menu-full-variant-scope-green-01.mjs', 'frozen.json', 'saved-menu-full-variant-scope.mjs', 'saved-menu-full-variant-scope.test.mjs'] }],
];
let scopeProofCount = 0;
let scopeApiReturnCount = 0;
for (const [name, expected] of scopeProfiles) {
  const profile = scopeHistory.profiles.find((candidate) => candidate.name === name);
  assert.ok(profile, `scope profile ${name}`);
  validateProfileArtifacts('pure/scope', name, profile, profile.files, profile.originals, profile.postInventory, expected, scopeHistory.originalNativeApiReturns[name]);
  scopeProofCount += profile.files.length;
  const returns = scopeHistory.originalNativeApiReturns[name];
  assert.deepEqual(Object.keys(returns).sort(), ['external', 'freeze', 'post', 'test']);
  for (const [kind, result] of Object.entries(returns)) {
    assert.equal(result.exit_code, kind === 'test' ? expected.exit : 0, `${name} original ${kind} return`);
    scopeApiReturnCount += 1;
  }
  assert.equal(profile.expected.tests, expected.tests);
  assert.equal(profile.expected.pass, expected.pass);
  assert.equal(profile.expected.fail, expected.fail);
  assert.equal(profile.expected.exit, expected.exit);
}
assert.equal(scopeProofCount, 12);
assert.equal(scopeApiReturnCount, 8);
const expectedScopePaths = [
  'pure/scope/history.json',
  ...scopeProfiles.flatMap(([name]) => {
    const profile = scopeHistory.profiles.find((candidate) => candidate.name === name);
    return [
      ...profile.files.map((proof) => `pure/scope/${name}/${proof.name}`),
      `pure/scope/metadata/${name}-originals.json`,
      `pure/scope/metadata/${name}-inventory.json`,
    ];
  }),
].sort();
assert.deepEqual(artifactPaths.filter((path) => path.startsWith('pure/scope/')).sort(), expectedScopePaths, 'scope proof inventory');

const pureProfileCount = failureProfiles.length + scopeProfiles.length;
const pureProofLeaves = failureProofCount + scopeProofCount;
const historicalTestCount = failureHistory.historicalTests + scopeProfiles.reduce((sum, [, expected]) => sum + expected.tests, 0);
const historicalPassCount = failureHistory.historicalPass + scopeProfiles.reduce((sum, [, expected]) => sum + expected.pass, 0);
const historicalFailCount = failureHistory.historicalFail + scopeProfiles.reduce((sum, [, expected]) => sum + expected.fail, 0);
assert.equal(pureProfileCount, evidenceCounts.pureProfiles);
assert.equal(pureProofLeaves, evidenceCounts.pureProofLeaves);
assert.equal(historicalTestCount, evidenceCounts.pureHistoricalTests);
assert.equal(historicalPassCount, evidenceCounts.pureHistoricalPass);
assert.equal(historicalFailCount, evidenceCounts.pureHistoricalFail);
assert.equal(failureHistory.latestTests, evidenceCounts.latestFailureTests);
assert.equal(scopeHistory.latest.tests, evidenceCounts.latestScopeTests);
assert.equal(failureHistory.originalProfileApiReturns + scopeApiReturnCount, evidenceCounts.originalPureProfileApiReturns);
assert.equal(analysis.originalNativeApiReturnCount, evidenceCounts.originalActualWorkflowApiReturns);

for (const [path, identity] of directoryIdentities) {
  const current = lstatSync(path, { bigint: true });
  assert.equal(current.isSymbolicLink(), false);
  validateDir(current, path);
  assert.equal(realpathSync(path), path);
  assert.deepEqual(decimalIdentity(current), identity, 'Artifact directory changed during verification');
}
const summary = {
  artifacts: artifactPaths.length,
  pureProfiles: pureProfileCount,
  pureProofLeaves,
  resourceRecords: resources.length,
  resourcePassed: resources.filter((row) => row.passed).length,
  cleanupBytes: fixtureState.removedBytes,
  actorClose: parent.closed,
  evidenceVerified: true,
  probeSucceeded: false,
  fullGoalComplete: false,
};
process.stdout.write(`${JSON.stringify(summary)}\n`);
