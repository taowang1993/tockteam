import assert from 'node:assert/strict';

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work';
const outputRoot = `${work}/launcher-package-runtime-join-plan-XXXXXX`;
const sourceOwnTotalBytes = 169241320;
const events = 333122;
const metadataRecords = 351953;
const maxEventBytes = 4096;
const shardBytes = 32768;
const shardWrapperBytes = 256;
const maxDataShards = 8192;
const indexPageRefs = 24;
const maxIndexPages = 342;
const catalogPageRefs = 32;
const maxCatalogPages = 11;
const controlCount = 3;
const controlBytes = 65536;
const maxOwnFiles = 8548;
const ownCapBytes = 176 * 1024 * 1024;
const unknown64 = '9'.repeat(64);
const identity = {
  dev: '16777234',
  ino: unknown64,
  uid: '501',
  mode: '33152',
  size: String(shardBytes),
  mtimeNs: unknown64,
  ctimeNs: unknown64,
};
const pin = (name, extra = {}) => ({
  name,
  path: `${outputRoot}/${name}`,
  bytes: shardBytes,
  sha256: 'f'.repeat(64),
  identity,
  ...extra,
});
const dataHeader = {
  schema: 'runtime-joined-candidate-shard/v1',
  firstEventIndex: events,
  events,
  rows: [],
  provisionalUntilCallerAcceptance: true,
};
const dataPin = pin('plan-8191.json', { firstEventIndex: events, events });
const indexHeader = {
  schema: 'runtime-joined-candidate-index/v1',
  firstShardIndex: maxDataShards,
  rows: Array(indexPageRefs).fill(dataPin),
  provisionalUntilCallerAcceptance: true,
};
const indexPin = pin('plan-index-0341.json', {
  firstShardIndex: maxDataShards,
  shards: indexPageRefs,
  firstEventIndex: events,
  events,
});
const catalogHeader = {
  schema: 'runtime-joined-candidate-index-catalog/v1',
  firstPageIndex: maxIndexPages,
  rows: Array(catalogPageRefs).fill(indexPin),
  provisionalUntilCallerAcceptance: true,
};
const catalogPin = pin('plan-catalog-0010.json', {
  firstPageIndex: maxIndexPages,
  pages: maxCatalogPages,
});
const byteLength = value => Buffer.byteLength(JSON.stringify(value));
const dataWrapperBytes = byteLength({ ...dataHeader, rows: [] });
const dataPinJsonBytes = byteLength(dataPin);
const indexPageBytes = byteLength(indexHeader);
const indexPinJsonBytes = byteLength(indexPin);
const catalogPageBytes = byteLength(catalogHeader);
const catalogPinJsonBytes = byteLength(catalogPin);
const topCatalogPinsJsonBytes = byteLength(Array(maxCatalogPages).fill(catalogPin));
const contentDrivenDataShards = Math.ceil(sourceOwnTotalBytes / shardBytes);
const calculatedOwnBytes = sourceOwnTotalBytes
  + maxDataShards * shardWrapperBytes
  + maxIndexPages * shardBytes
  + maxCatalogPages * shardBytes
  + controlCount * controlBytes;

assert.equal(Math.ceil(maxDataShards / indexPageRefs), maxIndexPages);
assert.equal(Math.ceil(maxIndexPages / catalogPageRefs), maxCatalogPages);
assert.equal(maxDataShards + maxIndexPages + maxCatalogPages + controlCount, maxOwnFiles);
assert.ok(dataWrapperBytes <= shardWrapperBytes);
assert.ok(maxEventBytes <= shardBytes);
assert.ok(indexPageBytes <= shardBytes);
assert.ok(catalogPageBytes <= shardBytes);
assert.ok(topCatalogPinsJsonBytes <= 65536);
assert.ok(calculatedOwnBytes <= ownCapBytes);

const result = {
  schema: 'runtime-inventory-full-stream-budget/v1',
  outputRoot,
  sourceOwnTotalBytes,
  events,
  metadataRecords,
  maxEventBytes,
  shardBytes,
  shardWrapperBytes,
  maxDataShards,
  indexPageRefs,
  maxIndexPages,
  catalogPageRefs,
  maxCatalogPages,
  controlCount,
  controlBytes,
  maxOwnFiles,
  ownCapBytes,
  calculated: {
    dataWrapperBytes,
    dataPinJsonBytes,
    indexPageBytes,
    indexPinJsonBytes,
    catalogPageBytes,
    catalogPinJsonBytes,
    topCatalogPinsJsonBytes,
    contentDrivenDataShards,
    ownBytes: calculatedOwnBytes,
    headroomBytes: ownCapBytes - calculatedOwnBytes,
    unknownF7LengthProof: {
      inodeDigits: 64,
      mtimeNsDigits: 64,
      ctimeNsDigits: 64,
      includedInPinSizeBounds: true,
    },
  },
  samplePins: { data: dataPin, index: indexPin, catalog: catalogPin },
  finalResultBoundNotYetEstablished: true,
  allDriverRecordsBounded: false,
  actualStreamJoinGo: false,
  filesystemOrSourceQueries: 0,
};
console.log(JSON.stringify(result));
