import test from 'node:test';
import assert from 'node:assert/strict';
import { createRuntimeInventoryJoiner } from './launcher-package-runtime-inventory-join-01.mjs';

const DIGESTS = Object.freeze({
  "logicalRowsSha256": "b4f6a5beaef83c180440c98aa4e656f96020942da2b1fd2bf508127aecc3b13e",
  "logicalWireSha256": "3d97a3b070efa04df54d6f8d09ef3f3c1c626622d8914c092f081c7865f590be",
  "metadataWireSha256": "f75f8b410a08e860c4f15bc05027d8ae37b1aa38714233a70693dcd3c4f838f8",
  "metadataSha256": "5473ed932adc916677359639531b0c315e8185d66b924af2ea5605e42bf86947"
});
const COUNTS = Object.freeze({ entries: 11, files: 2, directories: 6, symlinks: 3, fileBytes: 121911749 });
const GROUPS = Object.freeze([
  Object.freeze({ runtimeRoot: 0, entries: 6, files: 1, directories: 3, symlinks: 2, fileBytes: 5 }),
  Object.freeze({ runtimeRoot: 1, entries: 4, files: 1, directories: 2, symlinks: 1, fileBytes: 121911744 }),
  Object.freeze({ runtimeRoot: null, entries: 1, files: 0, directories: 1, symlinks: 0, fileBytes: 0 }),
]);
const EXPECTED = Object.freeze({ counts: COUNTS, groups: GROUPS, ...DIGESTS });
const EMPTY_NAMES = '4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945';
const EMPTY_LINES = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';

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
function mustJoiner(expected = EXPECTED, limits) {
  const options = limits === undefined ? { expected } : { expected, limits };
  const joiner = createRuntimeInventoryJoiner(options);
  assert.ok(joiner && typeof joiner.push === 'function' && typeof joiner.close === 'function' && typeof joiner.finish === 'function', 'joiner exposes its three public operations');
  assert.ok(Object.isFrozen(joiner), 'joiner API is frozen');
  return joiner;
}
const CLOSES = [
  {
    "request": {
      "kind": "logical-directory",
      "path": ".stage/dsh-runtime/empty",
      "runtimeRoot": 0,
      "children": 0,
      "namesArraySha256": "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945",
      "physicalEnumerationPerformed": false
    },
    "metadata": [
      1,
      2,
      ".stage/dsh-runtime/empty",
      0,
      0,
      "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945",
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "890e58b0be454de3b97fd0a67728ce41941a2bc35612680f307d14b0764f6922"
    ],
    "returned": [
      3,
      2,
      0,
      "dsh-runtime/empty",
      0,
      0,
      "4f53cda18c2baa0c0354bb5f9a3ecbe5ed12ab4d8e11ba873c2f11161202b945",
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      "890e58b0be454de3b97fd0a67728ce41941a2bc35612680f307d14b0764f6922"
    ]
  },
  {
    "request": {
      "kind": "logical-directory",
      "path": ".stage/dsh-runtime/pkg",
      "runtimeRoot": 0,
      "children": 2,
      "namesArraySha256": "3f8c9af37d6ac7dc58a421b9e1c0d504b85054ba84f777a5055cf424929802ae",
      "physicalEnumerationPerformed": false
    },
    "metadata": [
      1,
      3,
      ".stage/dsh-runtime/pkg",
      2,
      28,
      "3f8c9af37d6ac7dc58a421b9e1c0d504b85054ba84f777a5055cf424929802ae",
      "482596cabda2461f8cc779ada0887ce14ac34c8b705173231d28e307ebd56fb7",
      "21fb4c041443425d4b650f66abff18fe657bcc8f1e60ef0d7efee739831aec0b",
      "7ae90254d5c88c44f746d6cb8b88b54e80d8b6c25f72fc75aec0227d86a8fff7"
    ],
    "returned": [
      3,
      3,
      0,
      "dsh-runtime/pkg",
      2,
      28,
      "3f8c9af37d6ac7dc58a421b9e1c0d504b85054ba84f777a5055cf424929802ae",
      "482596cabda2461f8cc779ada0887ce14ac34c8b705173231d28e307ebd56fb7",
      "21fb4c041443425d4b650f66abff18fe657bcc8f1e60ef0d7efee739831aec0b",
      "7ae90254d5c88c44f746d6cb8b88b54e80d8b6c25f72fc75aec0227d86a8fff7"
    ]
  },
  {
    "request": {
      "kind": "logical-directory",
      "path": ".stage/dsh-runtime",
      "runtimeRoot": 0,
      "children": 3,
      "namesArraySha256": "450585e104ff4d462e9aa5dd384128a2894f2acb0ff04cd2309c068d77a74901",
      "physicalEnumerationPerformed": false
    },
    "metadata": [
      1,
      1,
      ".stage/dsh-runtime",
      3,
      14,
      "450585e104ff4d462e9aa5dd384128a2894f2acb0ff04cd2309c068d77a74901",
      "8ea82c276a57567ac191b5e1ed9b91c14d187afbe01605e3f16d6cf86eaa5804",
      "7d3dcf67f11a0256a77b55573b5319c5571358daf154522490790e8cdcea3e11",
      "9f029342534d05f3c022d84f747ed597914449f418b5f65c9c342b133fd757cd"
    ],
    "returned": [
      3,
      1,
      0,
      "dsh-runtime",
      3,
      14,
      "450585e104ff4d462e9aa5dd384128a2894f2acb0ff04cd2309c068d77a74901",
      "8ea82c276a57567ac191b5e1ed9b91c14d187afbe01605e3f16d6cf86eaa5804",
      "7d3dcf67f11a0256a77b55573b5319c5571358daf154522490790e8cdcea3e11",
      "9f029342534d05f3c022d84f747ed597914449f418b5f65c9c342b133fd757cd"
    ]
  },
  {
    "request": {
      "kind": "logical-directory",
      "path": ".stage/node-runtime/bin",
      "runtimeRoot": 1,
      "children": 1,
      "namesArraySha256": "f3a60c587a13313f1669991d6dbf560c8deb18ac2b5602f05c121d3ed630c964",
      "physicalEnumerationPerformed": false
    },
    "metadata": [
      1,
      8,
      ".stage/node-runtime/bin",
      1,
      4,
      "f3a60c587a13313f1669991d6dbf560c8deb18ac2b5602f05c121d3ed630c964",
      "284a0c1498048ff8a1f7afc5a03b443d11113ea5703baeee9dcb4429b610c684",
      "51ce02991d710698a39fc479a3dfef0ff0f77e490128af3e8b83075365254645",
      "c2c98f8eeeeb9173aa96b48c5447cad5e7bbd7d7b08cbb5bfb4e81fed5d950a5"
    ],
    "returned": [
      3,
      8,
      1,
      "node-runtime/bin",
      1,
      4,
      "f3a60c587a13313f1669991d6dbf560c8deb18ac2b5602f05c121d3ed630c964",
      "284a0c1498048ff8a1f7afc5a03b443d11113ea5703baeee9dcb4429b610c684",
      "51ce02991d710698a39fc479a3dfef0ff0f77e490128af3e8b83075365254645",
      "c2c98f8eeeeb9173aa96b48c5447cad5e7bbd7d7b08cbb5bfb4e81fed5d950a5"
    ]
  },
  {
    "request": {
      "kind": "logical-directory",
      "path": ".stage/node-runtime",
      "runtimeRoot": 1,
      "children": 2,
      "namesArraySha256": "779cf97071132eb3374c6d4410455315adebea5db70fc4c41480445c6156155b",
      "physicalEnumerationPerformed": false
    },
    "metadata": [
      1,
      7,
      ".stage/node-runtime",
      2,
      5,
      "779cf97071132eb3374c6d4410455315adebea5db70fc4c41480445c6156155b",
      "4ccaf828680740c73fe7ca1c077aa1128bfdc532b3b1f2e962a1a55c8f5be49f",
      "ffcf0ada8e00878f5ad4af5de1a389645a576f5316fce0d46252ac1612a7ffcd",
      "4111ea261f5e01f713403b3efa764d2b45c328ca56a2227ed8cf3900767c4bdc"
    ],
    "returned": [
      3,
      7,
      1,
      "node-runtime",
      2,
      5,
      "779cf97071132eb3374c6d4410455315adebea5db70fc4c41480445c6156155b",
      "4ccaf828680740c73fe7ca1c077aa1128bfdc532b3b1f2e962a1a55c8f5be49f",
      "ffcf0ada8e00878f5ad4af5de1a389645a576f5316fce0d46252ac1612a7ffcd",
      "4111ea261f5e01f713403b3efa764d2b45c328ca56a2227ed8cf3900767c4bdc"
    ]
  },
  {
    "request": {
      "kind": "logical-directory",
      "path": ".stage",
      "runtimeRoot": null,
      "children": 2,
      "namesArraySha256": "d38f636ae710e975bdfce0d5598a91a0faf709f2dc71979f03dee6e1d576fe44",
      "physicalEnumerationPerformed": false
    },
    "metadata": [
      1,
      0,
      ".stage",
      2,
      23,
      "d38f636ae710e975bdfce0d5598a91a0faf709f2dc71979f03dee6e1d576fe44",
      "b8572cc6e0f2bb03400ed4fb3018039cc387512f662b69ddc46fe931cb1a5f9f",
      "54080549fe2b78922d9d032b648d9ed9d380cef72f14c5cf8d62eb3ba56f294f",
      "1febeabb8e7f92f126fa7125f14eaeec27c350c57c7dc0150cf9a44ff47fdce1"
    ],
    "returned": [
      3,
      0,
      null,
      "",
      2,
      23,
      "d38f636ae710e975bdfce0d5598a91a0faf709f2dc71979f03dee6e1d576fe44",
      "b8572cc6e0f2bb03400ed4fb3018039cc387512f662b69ddc46fe931cb1a5f9f",
      "54080549fe2b78922d9d032b648d9ed9d380cef72f14c5cf8d62eb3ba56f294f",
      "1febeabb8e7f92f126fa7125f14eaeec27c350c57c7dc0150cf9a44ff47fdce1"
    ]
  }
];
function drive(joiner, { mutateAfterFirstFile = false, firstRecord, finish = true } = {}) {
  const by = specs();
  const push = (i) => {
    const req = i === 0 && firstRecord ? firstRecord : request(by[i]);
    const candidate = joiner.push(req);
    assert.ok(Array.isArray(candidate) && Object.isFrozen(candidate), 'push returns a frozen compact candidate');
    if (i === 0) assert.equal(candidate[3], '');
    if (i === 1) assert.equal(candidate[3], 'dsh-runtime');
    if (i === 7) assert.equal(candidate[3], 'node-runtime');
    if (i === 4) assert.equal(candidate[3], 'dsh-runtime/pkg/café☃☃☃☃☃.txt');
    if (mutateAfterFirstFile && i === 4) {
      const before = JSON.stringify(candidate);
      assert.ok(Object.isFrozen(candidate[4]));
      req.record.row.path = 'caller-mutated';
      req.identityRecord[3] = 'caller-mutated';
      assert.equal(JSON.stringify(candidate), before);
      assert.throws(() => { candidate[4][0] = 'caller-mutated'; });
    }
    return candidate;
  };
  push(0); push(1); push(2); close(joiner, CLOSES[0]);
  push(3); push(4); push(5); close(joiner, CLOSES[1]);
  push(6); close(joiner, CLOSES[2]);
  push(7); push(8); push(9); close(joiner, CLOSES[3]);
  push(10); close(joiner, CLOSES[4]); close(joiner, CLOSES[5]);
  return finish ? joiner.finish() : joiner;
}
function close(joiner, expected) {
  const actual = joiner.close({ record: expected.request, metadataRecord: expected.metadata });
  assert.deepEqual(actual, expected.returned);
  assert.ok(Object.isFrozen(actual));
  return actual;
}
function assertDeepFrozen(value) {
  assert.ok(value && typeof value === 'object' && Object.isFrozen(value));
  for (const key of Object.keys(value)) if (value[key] && typeof value[key] === 'object') assertDeepFrozen(value[key]);
}
function freshEmpty() { return mustJoiner(); }

 test('joins the complete nested fixture, both roots, Unicode, literal links, and large metadata-only size', () => {
  const result = drive(mustJoiner());
  assert.deepEqual(result.counts, COUNTS);
  assert.deepEqual(result.groups, GROUPS);
  for (const [key, value] of Object.entries(DIGESTS)) assert.equal(result[key], value);
  assert.equal(result.directoryCloses, 6);
  assert.equal(result.logicalRecords, 17);
  assert.equal(result.metadataRecords, 20);
  assert.equal(result.metadataCandidateOnly, true);
  assert.equal(result.allExpectedOwnMetadataJoined, true);
  assert.equal(result.aliasesResolved, false);
  assert.equal(result.copyEligible, false);
  assert.equal(result.actualPackageOwnerGo, false);
  assert.equal(result.wholeGoalComplete, false);
  assertDeepFrozen(result);
});

test('enforces contiguous indices, active parents, sorted siblings, root placement, and poison after failure', () => {
  const badIndex = freshEmpty();
  assert.throws(() => badIndex.push(request(specs()[1])));
  assert.throws(() => badIndex.finish());
  const badParent = freshEmpty();
  badParent.push(request(specs()[0]));
  const wrong = request(specs()[1]); wrong.record.row.path = '.stage/dsh-runtime/orphan';
  assert.throws(() => badParent.push(wrong));
  assert.throws(() => badParent.close({}));
  const badOrder = freshEmpty();
  badOrder.push(request(specs()[0]));
  badOrder.push(request(specs()[1])); badOrder.push(request(specs()[2])); close(badOrder, CLOSES[0]);
  badOrder.push(request(specs()[3]));
  const laterName = request(specs()[4]); laterName.record.row.path = '.stage/dsh-runtime/pkg/zzz';
  badOrder.push(laterName);
  assert.throws(() => badOrder.push(request(specs()[5])));
  assert.throws(() => badOrder.push(request(specs()[6])));
  const rootAsFile = freshEmpty();
  rootAsFile.push(request(specs()[0]));
  const rootFile = request({ ...specs()[1], type: 'file', size: 1, sha256: 'c'.repeat(64), mode: 33188 });
  assert.throws(() => rootAsFile.push(rootFile));
});

test('checks every close-fold field against independently pinned directory summaries', () => {
  for (const field of ['kind', 'path', 'runtimeRoot', 'children', 'namesArraySha256', 'physicalEnumerationPerformed']) {
    const j = freshEmpty(); j.push(request(specs()[0])); j.push(request(specs()[1])); j.push(request(specs()[2]));
    const bad = { ...CLOSES[0].request, [field]: field === 'physicalEnumerationPerformed' ? true : field === 'kind' ? 'wrong-kind' : field === 'runtimeRoot' ? 1 : field === 'children' ? 1 : '0'.repeat(64) };
    assert.throws(() => j.close({ record: bad, metadataRecord: CLOSES[0].metadata }), `close record ${field}`);
  }
  for (const index of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
    const j = freshEmpty(); j.push(request(specs()[0])); j.push(request(specs()[1])); j.push(request(specs()[2]));
    const md = [...CLOSES[0].metadata]; md[index] = index === 0 ? 9 : index === 1 ? 99 : index === 2 ? '.stage/wrong' : index === 3 || index === 4 ? 1 : '0'.repeat(64);
    assert.throws(() => j.close({ record: CLOSES[0].request, metadataRecord: md }), `metadata tuple slot ${index}`);
  }
  const altered = freshEmpty();
  altered.push(request(specs()[0])); altered.push(request(specs()[1]));
  const empty = request(specs()[2]); empty.identityRecord[3] = '9999';
  altered.push(empty);
  assert.throws(() => altered.close({ record: CLOSES[0].request, metadataRecord: CLOSES[0].metadata }));
});

test('rejects digest, count, group, and JSON property-order disagreement', () => {
  for (const override of [
    { logicalRowsSha256: '0'.repeat(64) },
    { logicalWireSha256: '0'.repeat(64) },
    { metadataWireSha256: '0'.repeat(64) },
    { metadataSha256: '0'.repeat(64) },
    { counts: { ...COUNTS, entries: 12 } },
    { groups: [GROUPS[1], GROUPS[0], GROUPS[2]] },
    { counts: { ...COUNTS, entries: 12, files: 3, fileBytes: 121911750 }, groups: [{ ...GROUPS[0], entries: 7, files: 2, fileBytes: 6 }, GROUPS[1], GROUPS[2]] },
    { groups: [{ ...GROUPS[0], entries: 5, files: 0, fileBytes: 0 }, { ...GROUPS[1], entries: 5, files: 2, fileBytes: 121911749 }, GROUPS[2]] },
  ]) {
    assert.throws(() => drive(mustJoiner({ ...EXPECTED, ...override })));
  }
  const j = mustJoiner();
  const first = request(specs()[0]);
  first.record.row = { mode: 16877, directory: true, path: '.stage' };
  assert.throws(() => drive(j, { firstRecord: first }));
});

test('snapshots caller inputs and returns detached deeply frozen candidates and summary', () => {
  const expected = JSON.parse(JSON.stringify(EXPECTED));
  const limits = { maxDepth: 3, maxChildrenPerDirectory: 3, maxImmediateNameBytes: 28 };
  const j = mustJoiner(expected, limits);
  limits.maxDepth = 1;
  expected.groups[0].files = 0;
  expected.logicalRowsSha256 = '0'.repeat(64);
  expected.counts.entries = 999;
  const result = drive(j, { mutateAfterFirstFile: true });
  assert.equal(result.logicalRowsSha256, DIGESTS.logicalRowsSha256);
  assert.equal(result.counts.entries, 11);
  assertDeepFrozen(result);
  assert.equal(expected.logicalRowsSha256, '0'.repeat(64));
  assert.equal(expected.counts.entries, 999);
});

test('rejects exotic or malformed API data without invoking accessors or proxy traps', () => {
  let calls = 0;
  const getter = Object.defineProperty({ ...EXPECTED }, 'counts', { enumerable: true, get() { calls++; return COUNTS; } });
  assert.throws(() => createRuntimeInventoryJoiner({ expected: getter }));
  const trap = () => { calls++; throw new Error('trap ran'); };
  const proxied = new Proxy({}, { get: trap, ownKeys: trap, getPrototypeOf: trap, getOwnPropertyDescriptor: trap });
  assert.throws(() => createRuntimeInventoryJoiner(proxied));
  const j = freshEmpty();
  const req = request(specs()[0]);
  Object.defineProperty(req.record, 'runtimeRoot', { enumerable: true, get() { calls++; return null; } });
  assert.throws(() => j.push(req));
  assert.equal(calls, 0);
  for (const invalid of [
    Object.assign(request(specs()[0]), { extra: true }),
    (() => { const x = request(specs()[0]); x.record[Symbol('x')] = 1; return x; })(),
    (() => { const x = request(specs()[0]); x.identityRecord = [0, , ...x.identityRecord.slice(2)]; return x; })(),
    (() => { const x = request(specs()[0]); Object.setPrototypeOf(x.identityRecord, {}); return x; })(),
  ]) assert.throws(() => freshEmpty().push(invalid));
  const c = freshEmpty(); c.push(request(specs()[0])); c.push(request(specs()[1])); c.push(request(specs()[2]));
  const closeProxy = new Proxy(CLOSES[0].metadata, { get: trap, ownKeys: trap, getPrototypeOf: trap });
  assert.throws(() => c.close({ record: CLOSES[0].request, metadataRecord: closeProxy }));
  const closeGetter = freshEmpty(); closeGetter.push(request(specs()[0])); closeGetter.push(request(specs()[1])); closeGetter.push(request(specs()[2]));
  const badCloseRecord = Object.defineProperty({ ...CLOSES[0].request }, 'children', { enumerable: true, get() { calls++; return 0; } });
  assert.throws(() => closeGetter.close({ record: badCloseRecord, metadataRecord: CLOSES[0].metadata }));
  assert.throws(() => createRuntimeInventoryJoiner({ expected: new Proxy(EXPECTED, { ownKeys: trap, getPrototypeOf: trap, get: trap }) }));
  const sparseGroups = [...GROUPS]; delete sparseGroups[1];
  assert.throws(() => createRuntimeInventoryJoiner({ expected: { ...EXPECTED, groups: sparseGroups } }));
  const exoticGroups = [...GROUPS]; Object.setPrototypeOf(exoticGroups, null);
  assert.throws(() => createRuntimeInventoryJoiner({ expected: { ...EXPECTED, groups: exoticGroups } }));
  assert.throws(() => createRuntimeInventoryJoiner({ expected: EXPECTED, extra: true }));
  assert.equal(calls, 0);
});

test('applies tighter depth, child-count, and UTF-8 immediate-name limits', () => {
  const exact = mustJoiner(EXPECTED, { maxDepth: 3, maxChildrenPerDirectory: 3, maxImmediateNameBytes: 28 });
  assert.equal(drive(exact).logicalRecords, 17);
  for (const limits of [
    { maxDepth: 2, maxChildrenPerDirectory: 3, maxImmediateNameBytes: 28 },
    { maxDepth: 3, maxChildrenPerDirectory: 2, maxImmediateNameBytes: 28 },
    { maxDepth: 3, maxChildrenPerDirectory: 3, maxImmediateNameBytes: 27 },
  ]) assert.throws(() => drive(mustJoiner(EXPECTED, limits)));
  for (const limits of [
    { maxDepth: 19, maxChildrenPerDirectory: 3508, maxImmediateNameBytes: 56586 },
    { maxDepth: 18, maxChildrenPerDirectory: 3509, maxImmediateNameBytes: 56586 },
    { maxDepth: 18, maxChildrenPerDirectory: 3508, maxImmediateNameBytes: 56587 },
  ]) assert.throws(() => createRuntimeInventoryJoiner({ expected: EXPECTED, limits }));
});

test('requires complete closure, exact arity, and single-use lifecycle', () => {
  const j = freshEmpty();
  assert.throws(() => j.push());
  assert.throws(() => j.close({}));
  assert.throws(() => createRuntimeInventoryJoiner({ expected: EXPECTED }, 2));
  const pushArity = freshEmpty(); assert.throws(() => pushArity.push(request(specs()[0]), 2));
  const finishArity = freshEmpty(); assert.throws(() => finishArity.finish({}));
  const premature = freshEmpty();
  assert.throws(() => premature.finish());
  const unclosed = freshEmpty();
  for (const i of [0, 1, 2]) unclosed.push(request(specs()[i]));
  assert.throws(() => unclosed.finish());
  const done = mustJoiner(); drive(done);
  assert.throws(() => done.finish());
  assert.throws(() => done.push(request(specs()[0])));
  assert.throws(() => done.close({ record: CLOSES[5].request, metadataRecord: CLOSES[5].metadata }));
  const extra = mustJoiner(); drive(extra, { finish: false });
  assert.throws(() => extra.push(request(specs()[0])));
  assert.throws(() => extra.finish());
  const closeArity = freshEmpty(); closeArity.push(request(specs()[0])); closeArity.push(request(specs()[1])); closeArity.push(request(specs()[2]));
  assert.throws(() => closeArity.close({ record: CLOSES[0].request, metadataRecord: CLOSES[0].metadata }, 2));
});
