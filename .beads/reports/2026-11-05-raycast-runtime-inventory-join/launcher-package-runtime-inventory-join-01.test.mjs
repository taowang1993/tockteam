import test from 'node:test';
import assert from 'node:assert/strict';
import { createRuntimeInventoryJoiner } from './launcher-package-runtime-inventory-join-01.mjs';

const DIGESTS = Object.freeze({
  logicalRowsSha256: '69b23b1ce0e8283be7af3aedcb8d1568f4d7f7cd60e1589805938b93ce4e9298',
  logicalWireSha256: '95c24da54360d6bcf1c34447eec94824a13823bf3a1c8d15329940d68212c5fd',
  metadataWireSha256: 'a0bba6abb046b62dfd8aa7e02473297071d9f01be742ab3a1a28be5b7bb393c0',
  metadataSha256: '0757b1ca41bc21b7b365ae7921ebbe048d46bbc45f2fb4c5ae2e18f6327bc290',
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
    { index: 4, path: '.stage/dsh-runtime/pkg/café.txt', root: 0, type: 'file', size: 5, sha256: 'a'.repeat(64), mode: 33188, ino: '1004' },
    { index: 5, path: '.stage/dsh-runtime/pkg/link', root: 0, type: 'link', target: '../outside/literal', size: 18, ino: '1005' },
    { index: 6, path: '.stage/dsh-runtime/z-link', root: 0, type: 'link', target: '../outside/z', size: 13, ino: '1006' },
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
  { request: { kind: 'logical-directory', path: '.stage/dsh-runtime/empty', runtimeRoot: 0, children: 0, namesArraySha256: EMPTY_NAMES, physicalEnumerationPerformed: false }, metadata: [1, 2, '.stage/dsh-runtime/empty', 0, 0, EMPTY_NAMES, EMPTY_LINES, EMPTY_LINES, 'a145f421c73b1ef363adf03e7c1b5b596a573a27126f34d941be6243cb0d00b5'], returned: [3, 2, 0, 'dsh-runtime/empty', 0, 0, EMPTY_NAMES, EMPTY_LINES, EMPTY_LINES, 'a145f421c73b1ef363adf03e7c1b5b596a573a27126f34d941be6243cb0d00b5'] },
  { request: { kind: 'logical-directory', path: '.stage/dsh-runtime/pkg', runtimeRoot: 0, children: 2, namesArraySha256: 'f012fc83d8c723e91cb28b6b744bdfe7de6e7adb38f2d64c8bd9b760177f0eac', physicalEnumerationPerformed: false }, metadata: [1, 3, '.stage/dsh-runtime/pkg', 2, 13, 'f012fc83d8c723e91cb28b6b744bdfe7de6e7adb38f2d64c8bd9b760177f0eac', '406814ddb2b8e6f8d88488d9ed1c5ea135f1dd02c54718333d1eb97f1d33f14d', '4222897d5086db610c39522e33e3d4470315e997c9b1a2bc1a04be5ffa1875aa', '976498d673561e49ca25d5bf4779e066d80e086b8b4edff465da110c8c2748e9'], returned: [3, 3, 0, 'dsh-runtime/pkg', 2, 13, 'f012fc83d8c723e91cb28b6b744bdfe7de6e7adb38f2d64c8bd9b760177f0eac', '406814ddb2b8e6f8d88488d9ed1c5ea135f1dd02c54718333d1eb97f1d33f14d', '4222897d5086db610c39522e33e3d4470315e997c9b1a2bc1a04be5ffa1875aa', '976498d673561e49ca25d5bf4779e066d80e086b8b4edff465da110c8c2748e9'] },
  { request: { kind: 'logical-directory', path: '.stage/dsh-runtime', runtimeRoot: 0, children: 3, namesArraySha256: '450585e104ff4d462e9aa5dd384128a2894f2acb0ff04cd2309c068d77a74901', physicalEnumerationPerformed: false }, metadata: [1, 1, '.stage/dsh-runtime', 3, 14, '450585e104ff4d462e9aa5dd384128a2894f2acb0ff04cd2309c068d77a74901', '8ea82c276a57567ac191b5e1ed9b91c14d187afbe01605e3f16d6cf86eaa5804', '7d3dcf67f11a0256a77b55573b5319c5571358daf154522490790e8cdcea3e11', 'bc294f6fefd251cead508253d53ef2218a1832b9c641a44f733f2d3ce44e369d'], returned: [3, 1, 0, 'dsh-runtime', 3, 14, '450585e104ff4d462e9aa5dd384128a2894f2acb0ff04cd2309c068d77a74901', '8ea82c276a57567ac191b5e1ed9b91c14d187afbe01605e3f16d6cf86eaa5804', '7d3dcf67f11a0256a77b55573b5319c5571358daf154522490790e8cdcea3e11', 'bc294f6fefd251cead508253d53ef2218a1832b9c641a44f733f2d3ce44e369d'] },
  { request: { kind: 'logical-directory', path: '.stage/node-runtime/bin', runtimeRoot: 1, children: 1, namesArraySha256: 'f3a60c587a13313f1669991d6dbf560c8deb18ac2b5602f05c121d3ed630c964', physicalEnumerationPerformed: false }, metadata: [1, 8, '.stage/node-runtime/bin', 1, 4, 'f3a60c587a13313f1669991d6dbf560c8deb18ac2b5602f05c121d3ed630c964', '284a0c1498048ff8a1f7afc5a03b443d11113ea5703baeee9dcb4429b610c684', '51ce02991d710698a39fc479a3dfef0ff0f77e490128af3e8b83075365254645', '17349bd08c459c9850edf7179dafa6ffba2714832d7790eae8e584f61a34da8b'], returned: [3, 8, 1, 'node-runtime/bin', 1, 4, 'f3a60c587a13313f1669991d6dbf560c8deb18ac2b5602f05c121d3ed630c964', '284a0c1498048ff8a1f7afc5a03b443d11113ea5703baeee9dcb4429b610c684', '51ce02991d710698a39fc479a3dfef0ff0f77e490128af3e8b83075365254645', '17349bd08c459c9850edf7179dafa6ffba2714832d7790eae8e584f61a34da8b'] },
  { request: { kind: 'logical-directory', path: '.stage/node-runtime', runtimeRoot: 1, children: 2, namesArraySha256: '779cf97071132eb3374c6d4410455315adebea5db70fc4c41480445c6156155b', physicalEnumerationPerformed: false }, metadata: [1, 7, '.stage/node-runtime', 2, 5, '779cf97071132eb3374c6d4410455315adebea5db70fc4c41480445c6156155b', '4ccaf828680740c73fe7ca1c077aa1128bfdc532b3b1f2e962a1a55c8f5be49f', 'ffcf0ada8e00878f5ad4af5de1a389645a576f5316fce0d46252ac1612a7ffcd', '794ddfddb28ccc8ff543d4a920020f2f7d6ed9e4b2d4c7369344bc91cadbf90d'], returned: [3, 7, 1, 'node-runtime', 2, 5, '779cf97071132eb3374c6d4410455315adebea5db70fc4c41480445c6156155b', '4ccaf828680740c73fe7ca1c077aa1128bfdc532b3b1f2e962a1a55c8f5be49f', 'ffcf0ada8e00878f5ad4af5de1a389645a576f5316fce0d46252ac1612a7ffcd', '794ddfddb28ccc8ff543d4a920020f2f7d6ed9e4b2d4c7369344bc91cadbf90d'] },
  { request: { kind: 'logical-directory', path: '.stage', runtimeRoot: null, children: 2, namesArraySha256: 'd38f636ae710e975bdfce0d5598a91a0faf709f2dc71979f03dee6e1d576fe44', physicalEnumerationPerformed: false }, metadata: [1, 0, '.stage', 2, 23, 'd38f636ae710e975bdfce0d5598a91a0faf709f2dc71979f03dee6e1d576fe44', 'b8572cc6e0f2bb03400ed4fb3018039cc387512f662b69ddc46fe931cb1a5f9f', '54080549fe2b78922d9d032b648d9ed9d380cef72f14c5cf8d62eb3ba56f294f', '1d6fbe012d98a1c63c15fd84efec7f7a6bf31f2af6629fd18ba5a3cb53f8dfba'], returned: [3, 0, null, '', 2, 23, 'd38f636ae710e975bdfce0d5598a91a0faf709f2dc71979f03dee6e1d576fe44', 'b8572cc6e0f2bb03400ed4fb3018039cc387512f662b69ddc46fe931cb1a5f9f', '54080549fe2b78922d9d032b648d9ed9d380cef72f14c5cf8d62eb3ba56f294f', '1d6fbe012d98a1c63c15fd84efec7f7a6bf31f2af6629fd18ba5a3cb53f8dfba'] },
];
function drive(joiner, { mutateAfterFirstFile = false, firstRecord } = {}) {
  const by = specs();
  const push = (i) => {
    const req = i === 0 && firstRecord ? firstRecord : request(by[i]);
    const candidate = joiner.push(req);
    assert.ok(Array.isArray(candidate) && Object.isFrozen(candidate), 'push returns a frozen compact candidate');
    if (i === 0) assert.equal(candidate[3], '');
    if (i === 1) assert.equal(candidate[3], 'dsh-runtime');
    if (i === 7) assert.equal(candidate[3], 'node-runtime');
    if (i === 4) assert.equal(candidate[3], 'dsh-runtime/pkg/café.txt');
    if (mutateAfterFirstFile && i === 4) {
      req.record.row.path = 'caller-mutated';
      req.identityRecord[3] = 'caller-mutated';
    }
    return candidate;
  };
  push(0); push(1); push(2); close(joiner, CLOSES[0]);
  push(3); push(4); push(5); close(joiner, CLOSES[1]);
  push(6); close(joiner, CLOSES[2]);
  push(7); push(8); push(9); close(joiner, CLOSES[3]);
  push(10); close(joiner, CLOSES[4]); close(joiner, CLOSES[5]);
  return joiner.finish();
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
  assert.equal(result.logicalRecords, 11);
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
  const wrong = request(specs()[1]); wrong.record.path = '.stage/orphan';
  assert.throws(() => badParent.push(wrong));
  assert.throws(() => badParent.close({}));
  const badOrder = freshEmpty();
  badOrder.push(request(specs()[0]));
  assert.throws(() => badOrder.push(request(specs()[7])));
  assert.throws(() => badOrder.push(request(specs()[1])));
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
  const j = mustJoiner(expected);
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
  const getter = Object.defineProperty({}, 'counts', { enumerable: true, get() { calls++; return COUNTS; } });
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
  assert.equal(calls, 0);
});

test('applies tighter depth, child-count, and UTF-8 immediate-name limits', () => {
  const exact = mustJoiner(EXPECTED, { maxDepth: 3, maxChildrenPerDirectory: 3, maxImmediateNameBytes: 23 });
  assert.equal(drive(exact).logicalRecords, 11);
  for (const limits of [
    { maxDepth: 2, maxChildrenPerDirectory: 3, maxImmediateNameBytes: 23 },
    { maxDepth: 3, maxChildrenPerDirectory: 2, maxImmediateNameBytes: 23 },
    { maxDepth: 3, maxChildrenPerDirectory: 3, maxImmediateNameBytes: 22 },
  ]) assert.throws(() => drive(mustJoiner(EXPECTED, limits)));
});

test('requires complete closure, exact arity, and single-use lifecycle', () => {
  const j = freshEmpty();
  assert.throws(() => j.push());
  const premature = freshEmpty();
  assert.throws(() => premature.finish());
  const unclosed = freshEmpty();
  for (const i of [0, 1, 2]) unclosed.push(request(specs()[i]));
  assert.throws(() => unclosed.finish());
  const done = mustJoiner(); drive(done);
  assert.throws(() => done.finish());
  assert.throws(() => done.push(request(specs()[0])));
  const closeArity = freshEmpty(); closeArity.push(request(specs()[0])); closeArity.push(request(specs()[1])); closeArity.push(request(specs()[2]));
  assert.throws(() => closeArity.close({ record: CLOSES[0].request, metadataRecord: CLOSES[0].metadata }, 2));
});
