import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work';
const root = `${work}/launcher-package-runtime-join-plan-XXXXXX`;
const controlInputs = {
  driver: { name: 'launcher-package-runtime-full-stream-driver-01.mjs', path: work + '/launcher-package-runtime-full-stream-driver-01.mjs', bytes: 27301, sha256: 'b0572d3e4b84c897aa40cac1aa8e9e16108b5b873fbc134a59569d2fab324396', identity: { dev: '16777234', ino: '522077211', uid: '501', mode: '33152', size: '27301', mtimeNs: '1793849210991767098', ctimeNs: '1793849210991767098' } },
  scope: { name: 'launcher-package-runtime-full-stream-scope-01.json', path: work + '/launcher-package-runtime-full-stream-scope-01.json', bytes: 6132, sha256: 'fe355fd5fc7dc908ffaec5db311d15ffcf37b5b070baff07495f4108b51cec3e', identity: { dev: '16777234', ino: '522077210', uid: '501', mode: '33152', size: '6132', mtimeNs: '1793848375928921535', ctimeNs: '1793848375928921535' } },
  reference: { name: 'launcher-package-runtime-copy-accepted-input-references-01.json', path: work + '/launcher-package-runtime-copy-accepted-input-references-01.json', bytes: 57155, sha256: 'b1d22d146fa966e490974bca515582297cf064138a3042c6a74e76f3fe7b5c35', identity: { dev: '16777234', ino: '522069616', uid: '501', mode: '33152', size: '57155', mtimeNs: '1793840228615751305', ctimeNs: '1793840228615751305' } },
  budget: { name: 'launcher-package-runtime-full-stream-budget-01.json', path: work + '/launcher-package-runtime-full-stream-budget-01.json', bytes: 4509, sha256: '444b93ba1d1b1dbc9b2cea5eda94ee7cc7fa103c3e8dcf306bfd3f602825237a', identity: { dev: '16777234', ino: '522076974', uid: '501', mode: '33152', size: '4509', mtimeNs: '1793847658299758902', ctimeNs: '1793847658299758902' } },
  budgetModel: { name: 'launcher-package-runtime-full-stream-budget-model-01.mjs', path: work + '/launcher-package-runtime-full-stream-budget-model-01.mjs', bytes: 4122, sha256: '65623c30b28ed1b0f83e19b14a1c9e5671e9819bee075098cf909235a400cfec', identity: { dev: '16777234', ino: '522076967', uid: '501', mode: '33152', size: '4122', mtimeNs: '1793847638036733155', ctimeNs: '1793847638036850446' } },
  joiner: { name: 'launcher-package-runtime-inventory-join-01.mjs', path: work + '/launcher-package-runtime-inventory-join-01.mjs', bytes: 13481, sha256: 'f4c1fd0a45b16087b1f7844b89f65825b8d06de1bf6f71aeba858afb56fb7b2f', identity: { dev: '16777234', ino: '522075020', uid: '501', mode: '33152', size: '13481', mtimeNs: '1793846414304808611', ctimeNs: '1793846414304808611' } },
  rowNormalizer: { name: 'launcher-package-runtime-row-candidate-01.mjs', path: work + '/launcher-package-runtime-row-candidate-01.mjs', bytes: 6015, sha256: '24900a1882524a3550c231217f675dbda16ae25043998e3b0d5941c55d320dbe', identity: { dev: '16777234', ino: '522070443', uid: '501', mode: '33152', size: '6015', mtimeNs: '1793842079119568933', ctimeNs: '1793842079119568933' } },
};
const max = {
  retainedFileBytes: 65536,
  ownNameBytes: 524288,
  ownFiles: 8548,
  ownBytes: 184549376,
  sourcePathBytes: 2097152,
  events: 333122,
  outputWireBytes: 169241320,
  dataShards: 8192,
  indexPages: 342,
  indexCatalogs: 11,
  outputNameChars: 80,
};
const long64 = '9'.repeat(64);
const rootIdentity = {
  dev: '16777234', ino: long64, uid: '501', mode: '16832', size: long64,
  mtimeNs: long64, ctimeNs: long64,
};
const fileIdentity = {
  dev: '16777234', ino: long64, uid: '501', mode: '33152', size: '65536',
  mtimeNs: long64, ctimeNs: long64,
};
const longName = `${'x'.repeat(75)}.json`;
const maxPin = () => ({
  name: longName,
  path: `${root}/${longName}`,
  bytes: 65536,
  sha256: 'f'.repeat(64),
  identity: fileIdentity,
});
const pin = (name, bytes, path, identity) => ({
  name, path, bytes, sha256: 'f'.repeat(64), identity,
});
const sourceStats = {
  metadata: { files: 1538, bytes: 49770544, pages: 32, shards: 1503, records: 351953 },
  logical: { files: 3695, bytes: 119470776, pages: 76, shards: 3615, records: 333122 },
};
const expected = {
  counts: { entries: 292383, files: 232813, directories: 40739, symlinks: 18831, fileBytes: 2626608809 },
  groups: [
    { runtimeRoot: 0, entries: 285934, files: 227563, directories: 39544, symlinks: 18827, fileBytes: 2410985364 },
    { runtimeRoot: 1, entries: 6448, files: 5250, directories: 1194, symlinks: 4, fileBytes: 215623445 },
    { runtimeRoot: null, entries: 1, files: 0, directories: 1, symlinks: 0, fileBytes: 0 },
  ],
  logicalRowsSha256: 'e1fc50d903a27eebc86803533fa2e7033a1a65bd0f647b5ccc6927bb35e5a485',
  logicalWireSha256: 'f23c40c157c0a0e14e706c2e5d24c0ec4cd2248a70ea7445115942396633be74',
  metadataWireSha256: '80b275e78be9865e4c30509ee966b052008e72333cc216d03550f6bfbdf8e4f4',
  metadataSha256: 'e38d99dba81374aa2a5b7e14752ba232af9bfa7eb022de16d9adc5740606f9e6',
};
const streams = {
  metadata: { indexSchema: 'runtime-current-metadata-index/v1', shardSchema: 'runtime-current-metadata-shard/v1', pages: 32, shards: 1503, records: 351953 },
  logical: { indexSchema: 'historical-runtime-logical-index/v1', shardSchema: 'historical-runtime-logical-shard/v1', pages: 76, shards: 3615, records: 333122 },
};
const knownSourceRoots = {
  metadata: {
    path: `${work}/launcher-package-runtime-current-metadata-EMWwMF`,
    identity: { dev: '16777234', ino: '522039238', uid: '501', mode: '16832', size: '49280', mtimeNs: '1793808479317160365', ctimeNs: '1793808479317160365' },
  },
  logical: {
    path: `${work}/launcher-package-runtime-logical-projection-UxcPop`,
    identity: { dev: '16777234', ino: '522029773', uid: '501', mode: '16832', size: '118304', mtimeNs: '1793803991780462438', ctimeNs: '1793803991780462438' },
  },
};
const controls = {
  started: 'launcher-package-runtime-full-stream-started-01.json',
  inputs: 'inputs.json',
  summary: 'summary.json',
  result: 'result.json',
  returned: 'launcher-package-runtime-full-stream-returned-01.json',
  failure: 'launcher-package-runtime-full-stream-failure-01.json',
};
const maxPins = {
  scope: maxPin(), code: maxPin(), review: maxPin(), envelope: maxPin(), reference: maxPin(),
  budget: maxPin(), budgetModel: maxPin(), joiner: maxPin(), rowNormalizer: maxPin(),
  started: maxPin(), inputManifest: maxPin(), summary: maxPin(), result: maxPin(), returned: maxPin(),
};
const scope = {
  head: '256e3edd4204b6bd998db39b0b02102bbea75ecb',
  expected,
  streams,
  bounds: {
    normalRetainedFileBytes: 65536, sourceShardBytes: 32768, sourceIndexBytes: 32768,
    maxEventBytes: 4096, shardBytes: 32768, shardWrapperBytes: 256,
    maxDataShards: 8192, indexRefsPerPage: 24, maxIndexPages: 342,
    catalogRefsPerPage: 32, maxCatalogPages: 11, maxOwnFiles: 8548,
    maxOwnBytes: 184549376, maxOutputWireBytes: 169241320, maxSourceFiles: 5233,
    maxSourcePathBytes: 2097152, maxOutputNameBytes: 524288, deadlineMs: 180000,
  },
};
const output = {
  events: 333122, wireBytes: 169241320, wireSha256: 'e'.repeat(64),
  dataShards: 8192, indexPages: 342, indexCatalogs: 11,
};
const falseFlags = {
  atomicSnapshotAttested: false, currentStageTreeAuthenticated: false,
  sourcePayloadProvenanceAttested: false, sourceProjectionAdmitted: false,
  wholeInventoryAdmitted: false, physicalClosureAdmitted: false,
  destinationInventoryAdmitted: false, aliasesResolved: false, copyEligible: false,
  packageExecutionAdmitted: false, actualPackageOwnerGo: false, wholeGoalComplete: false,
};
const joined = {
  schema: 'runtime-inventory-join-summary/v1',
  counts: expected.counts, groups: expected.groups,
  logicalRowsSha256: expected.logicalRowsSha256,
  logicalWireSha256: expected.logicalWireSha256,
  metadataWireSha256: expected.metadataWireSha256,
  metadataSha256: expected.metadataSha256,
  directoryCloses: 40739, logicalRecords: 333122, metadataRecords: 351953,
  maxDepthSeen: 18, metadataCandidateOnly: true, allExpectedOwnMetadataJoined: true,
  aliasesResolved: false, copyEligible: false, packageExecutionAdmitted: false, actualPackageOwnerGo: false, wholeGoalComplete: false,
};
const rootPin = pin('root', 65536, root, rootIdentity);
const planPin = (name, extra) => ({
  name, path: `${root}/${name}`, bytes: 32768, sha256: 'f'.repeat(64),
  identity: { ...fileIdentity, size: '32768' }, ...extra,
});
const topCatalogs = Array.from({ length: 11 }, (_, index) => planPin(
  `plan-catalog-${String(index).padStart(4, '0')}.json`,
  { firstPageIndex: index * 32, pages: index === 10 ? 22 : 32 },
));
const namesBeforeResultSha256 = 'a'.repeat(64);
const started = {
  schema: 'runtime-full-own-stream-started/v1', scope: maxPins.scope, code: maxPins.code,
  review: maxPins.review, head: scope.head, ownMetadataOnly: true, producerStarted: true,
  actualPackageOwnerGo: false,
};
const inputs = {
  schema: 'runtime-full-own-stream-join-inputs/v1', head: scope.head,
  scope: maxPins.scope, code: maxPins.code, review: maxPins.review, envelope: maxPins.envelope,
  started: maxPins.started, reference: maxPins.reference, budget: maxPins.budget,
  modulePins: { joiner: maxPins.joiner, rowNormalizer: maxPins.rowNormalizer }, expected,
  sourceRoots: knownSourceRoots, sourceShapes: streams, ownMetadataOnly: true,
  normalRetainedFileBytes: 65536, provisionalUntilCallerAcceptance: true, ...falseFlags,
};
const summary = {
  schema: 'runtime-full-own-stream-join-summary/v1', head: scope.head, join: joined, sourceStats,
  output, allIndexedOwnFilesReadOnce: true, originalPayloadBodyQueries: 0,
  provisionalUntilCallerAcceptance: true, metadataCandidateOnly: true, ...falseFlags,
};
const result = {
  schema: 'runtime-full-own-stream-join-result/v1', head: scope.head,
  scope: maxPins.scope, code: maxPins.code, reference: maxPins.reference,
  inputManifest: maxPins.inputManifest, summary: maxPins.summary, root,
  rootIdentityBeforeResult: rootIdentity, topCatalogs, sourceStats, output,
  ownFilesBeforeResult: max.ownFiles - 1, ownBytesBeforeResult: max.ownBytes - 65536,
  namesBeforeResultSha256, allExpectedOwnMetadataJoined: true,
  unacceptedUntilCallerVerification: true, metadataCandidateOnly: true, ...falseFlags,
};
result.ownBytesBeforeResult = max.ownBytes - Buffer.byteLength(JSON.stringify(result) + '\n');
const returned = {
  schema: 'runtime-full-own-stream-join-return/v1', scope: maxPins.scope,
  code: maxPins.code, started: maxPins.started, head: scope.head, root, rootIdentity,
  result: maxPins.result, summary: maxPins.summary,
  ownFiles: max.ownFiles, ownBytes: max.ownBytes,
  exactNamesSha256: 'b'.repeat(64), events: 333122, sourceStats,
  allExpectedOwnMetadataJoined: true, callerAcceptancePending: true,
  metadataCandidateOnly: true, ...falseFlags,
};
const nuls = '\0'.repeat(4096);
const failure = {
  schema: 'runtime-full-own-stream-join-failure/v1', scope: maxPins.scope,
  code: maxPins.code, started: maxPins.started, head: scope.head, root,
  rootIdentityLastKnown: rootIdentity, resultIfCreated: maxPins.result,
  sourceFailed: true, sourceStats,
  progress: {
    sourcePathBytes: 2097152, ownFiles: 8548, ownBytes: 184549376,
    ownNameBytes: 524288, events: 333122, wireBytes: 169241320,
    dataShards: 8192, indexPages: 342, indexCatalogs: 11,
    lastInput: { group: 'metadata', name: 'x'.repeat(80) },
  },
  error: { name: nuls.slice(0, 80), message: nuls.slice(0, 1024), code: nuls.slice(0, 128), stack: nuls },
  partialOutputUnaccepted: true, originalPayloadBodyQueries: 0,
  metadataCandidateOnly: true, ...falseFlags,
};
const lineBytes = value => Buffer.byteLength(JSON.stringify(value) + '\n');
const controlRecordBounds = {
  started: lineBytes(started), inputs: lineBytes(inputs), summary: lineBytes(summary),
  result: lineBytes(result), returned: lineBytes(returned), failure: lineBytes(failure),
};
for (const [key, bytes] of Object.entries(controlRecordBounds)) {
  assert.ok(Number.isSafeInteger(bytes) && bytes >= 0 && bytes <= 65536, `${key} control fits normal cap`);
}
assert.deepEqual(Object.keys(controlRecordBounds), ['started', 'inputs', 'summary', 'result', 'returned', 'failure']);

const dataHeader = { schema: 'runtime-joined-candidate-shard/v1', firstEventIndex: 333122, events: 333122, rows: [], provisionalUntilCallerAcceptance: true };
const dataWrapperBytes = lineBytes(dataHeader);
const dataPin = planPin('plan-8191.json', { firstEventIndex: 333122, events: 333122 });
const indexPageBytes = lineBytes({ schema: 'runtime-joined-candidate-index/v1', firstShardIndex: 8192, rows: Array(24).fill(dataPin), provisionalUntilCallerAcceptance: true });
const indexPin = planPin('plan-index-0341.json', { firstShardIndex: 8192, shards: 24, firstEventIndex: 333122, events: 333122 });
const catalogPageBytes = lineBytes({ schema: 'runtime-joined-candidate-index-catalog/v1', firstPageIndex: 342, rows: Array(32).fill(indexPin), provisionalUntilCallerAcceptance: true });
const catalogPin = planPin('plan-catalog-0010.json', { firstPageIndex: 342, pages: 32 });
const topCatalogPinsJsonBytes = Buffer.byteLength(JSON.stringify(topCatalogs));
const minimumNonFinalBatchWireBytes = 32768 - 256 - 4096;
const maximumDataShardsFromFlushRule = Math.floor(169241320 / minimumNonFinalBatchWireBytes) + 1;
const calculatedOwnBytes = 169241320 + 8192 * 256 + 342 * 32768 + 11 * 32768 + 3 * 65536;
assert.ok(dataWrapperBytes <= 256);
assert.ok(indexPageBytes <= 32768);
assert.ok(catalogPageBytes <= 32768);
assert.ok(topCatalogPinsJsonBytes <= 65536);
assert.ok(maximumDataShardsFromFlushRule < 8192);
assert.equal(calculatedOwnBytes, 183102184);
assert.ok(calculatedOwnBytes <= 184549376);

const resultModel = {
  schema: 'runtime-inventory-full-stream-control-bounds/v1',
  controlInputs,
  sourceStats,
  controlRecordBounds,
  controlRecordEvidence: Object.fromEntries(Object.entries({ started, inputs, summary, result, returned, failure }).map(([name, value]) => [name, { bytes: lineBytes(value), sha256: createHash('sha256').update(JSON.stringify(value) + '\n').digest('hex'), keys: Object.keys(value) }])),
  sampleShardBounds: {
    dataWrapperBytes, indexPageBytes, catalogPageBytes, topCatalogPinsJsonBytes,
    dataPinJsonBytes: lineBytes(dataPin), indexPinJsonBytes: lineBytes(indexPin), catalogPinJsonBytes: lineBytes(catalogPin),
  },
  progressMaxima: max,
  shardCountBound: {
    sourceOwnTotalBytes: 169241320,
    maxEventBytes: 4096,
    shardBytes: 32768,
    shardWrapperBytes: 256,
    minimumNonFinalBatchWireBytes,
    maximumDataShardsFromFlushRule,
    indexPages: 342,
    indexCatalogs: 11,
  },
  storage: {
    formula: '169241320 + 8192*256 + 342*32768 + 11*32768 + 3*65536',
    ownFiles: 8548,
    ownBytes: calculatedOwnBytes,
    capBytes: 184549376,
    headroomBytes: 184549376 - calculatedOwnBytes,
  },
  f7BoundAssumptions: {
    unknownInodeAndTimeFieldsAre64DigitStrings: true,
    filePinSizeStringMaxDigits: 5,
    outputRootIdentitySizeDigits: 64,
    maxOutputNameAsciiChars: 80,
  },
  allSixControlRecordBoundsEstablished: true,
  finalResultBoundNotYetEstablished: false,
  allDriverRecordsBounded: true,
  driverNotExecuted: true,
  actualStreamJoinGo: false,
  originalSourceOrPayloadQueries: 0,
};
console.log(JSON.stringify(resultModel));
