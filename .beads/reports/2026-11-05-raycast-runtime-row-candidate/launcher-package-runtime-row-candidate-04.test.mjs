import assert from 'node:assert/strict';
import test from 'node:test';
import { planRuntimeRowCandidate } from './launcher-package-runtime-row-candidate-01.mjs';

const FILE_MODE = 0o100644;
const DIRECTORY_MODE = 0o040755;
const LINK_MODE = 0o120777;
const SHA = 'a'.repeat(64);
const enc = new TextEncoder();

function makeRequest(kind, { index = 7, path: rowPath, runtimeRoot, bytes = 13,
  mode = kind === 'file' ? FILE_MODE : kind === 'directory' ? DIRECTORY_MODE : LINK_MODE,
  uid = '501', ino = '9001', mtime = '1700000000000000000', ctime = '1700000000000000001',
  sha256 = SHA, target = '../unresolved/target', identityIndex = index,
  linkIndex = index, linkTarget = target } = {}) {
  const row = kind === 'file'
    ? { path: rowPath, bytes, sha256, mode }
    : kind === 'directory'
      ? { path: rowPath, directory: true, mode }
      : { path: rowPath, symlink: target, mode };
  const identityRecord = [0, identityIndex, '16777234', ino, uid, String(mode), String(bytes), mtime, ctime];
  const request = { record: { kind: 'logical-row', stageRecordIndex: index, runtimeRoot, row }, identityRecord };
  if (kind === 'symlink') request.linkRecord = [2, linkIndex, linkTarget];
  return request;
}

function rejects(input) {
  assert.throws(() => planRuntimeRowCandidate(input));
}

test('file candidate carries historical SHA and seven-field identity metadata', () => {
  const input = makeRequest('file', { index: 17, path: '.stage/dsh-runtime/node_modules/pkg/index.js', runtimeRoot: 0, bytes: 23, ino: '91017', sha256: 'b'.repeat(64), mtime: '-1', ctime: '0' });
  const candidate = planRuntimeRowCandidate(input);
  assert.deepEqual(candidate, [0, 17, 0, 'dsh-runtime/node_modules/pkg/index.js', ['16777234', '91017', '501', '33188', '23', '-1', '0'], 'b'.repeat(64)]);
  assert.equal(candidate[5], 'b'.repeat(64));
});

test('directory candidates cover the structural stage and both selected roots', () => {
  const stage = planRuntimeRowCandidate(makeRequest('directory', { index: 3, path: '.stage', runtimeRoot: null, bytes: 0, ino: '92003' }));
  assert.deepEqual(stage, [1, 3, null, '', ['16777234', '92003', '501', '16877', '0', '1700000000000000000', '1700000000000000001']]);
  const dsh = planRuntimeRowCandidate(makeRequest('directory', { index: 4, path: '.stage/dsh-runtime', runtimeRoot: 0, bytes: 0, ino: '92004' }));
  assert.deepEqual(dsh, [1, 4, 0, 'dsh-runtime', ['16777234', '92004', '501', '16877', '0', '1700000000000000000', '1700000000000000001']]);
  const node = planRuntimeRowCandidate(makeRequest('directory', { index: 5, path: '.stage/node-runtime/lib', runtimeRoot: 1, bytes: 0, ino: '92005' }));
  assert.deepEqual(node, [1, 5, 1, 'node-runtime/lib', ['16777234', '92005', '501', '16877', '0', '1700000000000000000', '1700000000000000001']]);
});

test('symlink candidates preserve literal targets and require the matching alias witness', () => {
  for (const target of ['../outside/literal', '/absolute/literal']) {
    const candidate = planRuntimeRowCandidate(makeRequest('symlink', { index: 29, path: '.stage/node-runtime/bin/tool', runtimeRoot: 1, target, bytes: enc.encode(target).length, ino: '93029' }));
    assert.deepEqual(candidate, [2, 29, 1, 'node-runtime/bin/tool', ['16777234', '93029', '501', '41471', String(enc.encode(target).length), '1700000000000000000', '1700000000000000001'], target]);
  }
  const mismatchedAlias = makeRequest('symlink', { path: '.stage/dsh-runtime/link', runtimeRoot: 0, target: '../raw', bytes: 6, linkTarget: '/different' });
  rejects(mismatchedAlias);
  const extraLinkWitness = makeRequest('symlink', { path: '.stage/dsh-runtime/link', runtimeRoot: 0, target: '../raw', bytes: 6 }); extraLinkWitness.linkRecord.push('extra'); rejects(extraLinkWitness);
  const missingAlias = makeRequest('symlink', { path: '.stage/dsh-runtime/link', runtimeRoot: 0, target: '../raw', bytes: 6 });
  delete missingAlias.linkRecord;
  rejects(missingAlias);
});

test('mismatched index, mode, size, uid, and row type are rejected', () => {
  const base = () => makeRequest('file', { path: '.stage/dsh-runtime/file', runtimeRoot: 0, bytes: 13 });
  const wrongIndex = base(); wrongIndex.identityRecord[1] = 8; rejects(wrongIndex);
  const wrongMode = base(); wrongMode.identityRecord[5] = String(0o100600); rejects(wrongMode);
  const wrongSize = base(); wrongSize.identityRecord[6] = '12'; rejects(wrongSize);
  const wrongUid = base(); wrongUid.identityRecord[4] = '502'; rejects(wrongUid);
  const wrongType = base(); wrongType.record.row.mode = LINK_MODE; wrongType.identityRecord[5] = String(LINK_MODE); rejects(wrongType);
  rejects(makeRequest('file', { path: '.stage/dsh-runtime/writable', runtimeRoot: 0, mode: 0o100666 }));
  rejects(makeRequest('directory', { path: '.stage/node-runtime/writable', runtimeRoot: 1, mode: 0o040775 }));
  const wrongRoot = base(); wrongRoot.record.runtimeRoot = 1; rejects(wrongRoot);
  const unknownRoot = base(); unknownRoot.record.runtimeRoot = 2; rejects(unknownRoot);
  const badSha = base(); badSha.record.row.sha256 = 'A'.repeat(64); rejects(badSha);
  for (const bytes of [65536, 65537, 121911744, Number.MAX_SAFE_INTEGER]) {
    const largeFile = makeRequest('file', { path: '.stage/dsh-runtime/large', runtimeRoot: 0, bytes });
    assert.equal(planRuntimeRowCandidate(largeFile)[4][4], String(bytes));
  }
  for (const bytes of [Number.MAX_SAFE_INTEGER + 1, NaN, Infinity, -1, -0]) {
    rejects(makeRequest('file', { path: '.stage/dsh-runtime/invalid-size', runtimeRoot: 0, bytes }));
  }
  const longTimestamp = base(); longTimestamp.identityRecord[7] = '1'.repeat(65); rejects(longTimestamp);
  const extraIdentity = base(); extraIdentity.identityRecord.push('extra'); rejects(extraIdentity);
  const negativeZeroIndex = base(); negativeZeroIndex.record.stageRecordIndex = -0; rejects(negativeZeroIndex);
  const negativeZeroBytes = base(); negativeZeroBytes.record.row.bytes = -0; rejects(negativeZeroBytes);
  const negativeZeroMode = base(); negativeZeroMode.record.row.mode = -0; rejects(negativeZeroMode);
  const negativeZeroIdentity = base(); negativeZeroIdentity.identityRecord[7] = '-0'; rejects(negativeZeroIdentity);
});

test('lookalike roots, traversal, invalid UTF-8, NUL, and oversized paths or links reject', () => {
  for (const path of ['.stage-other/dsh-runtime/x', '.stage/dsh-runtimeX/x', '.stage/dsh-runtime/../x', '.stage/dsh-runtime/./a', '.stage/dsh-runtime/a//b', '.stage/dsh-runtime/a\0b', '.stage/dsh-runtime/\uD800']) {
    rejects(makeRequest('file', { path, runtimeRoot: 0 }));
  }
  const prefix = '.stage/dsh-runtime/';
  const maxPath = prefix + 'x'.repeat(335 - enc.encode(prefix).length - 3) + '火';
  assert.equal(enc.encode(maxPath).length, 335);
  assert.ok(maxPath.length < 335);
  assert.deepEqual(planRuntimeRowCandidate(makeRequest('file', { path: maxPath, runtimeRoot: 0 }))[3], maxPath.slice('.stage/'.length));
  const path336 = maxPath + 'x';
  assert.equal(enc.encode(path336).length, 336);
  assert.ok(path336.length < 335);
  rejects(makeRequest('file', { path: path336, runtimeRoot: 0 }));
  const maxTarget = '火'.repeat(65) + 'x';
  assert.equal(enc.encode(maxTarget).length, 196);
  assert.deepEqual(planRuntimeRowCandidate(makeRequest('symlink', { path: '.stage/dsh-runtime/link', runtimeRoot: 0, target: maxTarget, bytes: 196 }))[5], maxTarget);
  const link197 = maxTarget + 'x';
  assert.equal(enc.encode(link197).length, 197);
  rejects(makeRequest('symlink', { path: '.stage/dsh-runtime/link', runtimeRoot: 0, target: link197, bytes: 197 }));
  const nulTarget = '\0';
  rejects(makeRequest('symlink', { path: '.stage/dsh-runtime/link', runtimeRoot: 0, target: nulTarget, bytes: enc.encode(nulTarget).length }));
  const loneSurrogateTarget = '\uD800';
  rejects(makeRequest('symlink', { path: '.stage/dsh-runtime/link', runtimeRoot: 0, target: loneSurrogateTarget, bytes: enc.encode(loneSurrogateTarget).length }));
});

test('request, record, and row use own keys; output is detached and deeply frozen', () => {
  const input = makeRequest('file', { index: 41, path: '.stage/node-runtime/bin/tool', runtimeRoot: 1, bytes: 13, ino: '94041' });
  input.record = Object.fromEntries(Object.entries(input.record).reverse());
  input.record.row = Object.fromEntries(Object.entries(input.record.row).reverse());
  const expected = [0, 41, 1, 'node-runtime/bin/tool', ['16777234', '94041', '501', '33188', '13', '1700000000000000000', '1700000000000000001'], SHA];
  const reorderedRequest = Object.fromEntries(Object.entries(input).reverse());
  const beforeCall = structuredClone(reorderedRequest);
  const candidate = planRuntimeRowCandidate(reorderedRequest);
  assert.deepEqual(reorderedRequest, beforeCall);
  assert.deepEqual(candidate, expected);
  assert.equal(Object.isFrozen(candidate), true);
  assert.equal(Object.isFrozen(candidate[4]), true);
  input.record.row.path = '.stage/dsh-runtime/changed';
  input.identityRecord[3] = '1';
  assert.deepEqual(candidate, expected);
  const extraRequest = { ...makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 }), extra: true }; rejects(extraRequest);
  const extraRecord = makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 }); extraRecord.record.extra = true; rejects(extraRecord);
  const extraRow = makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 }); extraRow.record.row.extra = true; rejects(extraRow);
  const symbolRequest = makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 }); symbolRequest[Symbol('extra')] = true; rejects(symbolRequest);
  const symbolRow = makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 }); symbolRow.record.row[Symbol('extra')] = true; rejects(symbolRow);
  const extraArrayField = makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 }); extraArrayField.identityRecord.extra = true; rejects(extraArrayField);
  const unusualArray = makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 });
  Object.setPrototypeOf(unusualArray.identityRecord, null); rejects(unusualArray);
  const unusualLinkArray = makeRequest('symlink', { path: '.stage/dsh-runtime/link', runtimeRoot: 0, target: '../literal', bytes: 10 });
  Object.setPrototypeOf(unusualLinkArray.linkRecord, Object.create(Array.prototype)); rejects(unusualLinkArray);
  const unusualRecord = makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 });
  Object.setPrototypeOf(unusualRecord.record, {}); rejects(unusualRecord);
  const nullPrototype = makeRequest('file', { index: 42, path: '.stage/dsh-runtime/null-prototype', runtimeRoot: 0, ino: '94042' });
  nullPrototype.record.row = Object.assign(Object.create(null), nullPrototype.record.row);
  nullPrototype.record = Object.assign(Object.create(null), nullPrototype.record);
  const nullProtoRequest = Object.assign(Object.create(null), nullPrototype);
  assert.deepEqual(planRuntimeRowCandidate(nullProtoRequest), [0, 42, 0, 'dsh-runtime/null-prototype', ['16777234', '94042', '501', '33188', '13', '1700000000000000000', '1700000000000000001'], SHA]);
  const inherited = Object.create({ identityRecord: makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 }).identityRecord });
  inherited.record = makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 }).record; rejects(inherited);

  let getterCalls = 0;
  const topAccessor = makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 });
  Object.defineProperty(topAccessor, 'record', { enumerable: true, get() { getterCalls++; throw new Error('request getter ran'); } });
  rejects(topAccessor); assert.equal(getterCalls, 0);
  const recordAccessor = makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 });
  Object.defineProperty(recordAccessor.record, 'kind', { enumerable: true, get() { getterCalls++; throw new Error('record getter ran'); } });
  rejects(recordAccessor); assert.equal(getterCalls, 0);
  const rowAccessor = makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 });
  Object.defineProperty(rowAccessor.record.row, 'path', { enumerable: true, get() { getterCalls++; throw new Error('row getter ran'); } });
  rejects(rowAccessor); assert.equal(getterCalls, 0);
  const identityAccessor = makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 });
  Object.defineProperty(identityAccessor.identityRecord, '3', { enumerable: true, get() { getterCalls++; throw new Error('identity index getter ran'); } });
  rejects(identityAccessor); assert.equal(getterCalls, 0);
  const linkAccessor = makeRequest('symlink', { path: '.stage/dsh-runtime/link', runtimeRoot: 0, target: '../literal', bytes: 10 });
  Object.defineProperty(linkAccessor.linkRecord, '2', { enumerable: true, get() { getterCalls++; throw new Error('link index getter ran'); } });
  rejects(linkAccessor); assert.equal(getterCalls, 0);

  let proxyTraps = 0;
  const handler = {
    get() { proxyTraps++; throw new Error('proxy get trap ran'); },
    ownKeys() { proxyTraps++; throw new Error('proxy ownKeys trap ran'); },
    getPrototypeOf() { proxyTraps++; throw new Error('proxy prototype trap ran'); },
    getOwnPropertyDescriptor() { proxyTraps++; throw new Error('proxy descriptor trap ran'); },
    has() { proxyTraps++; throw new Error('proxy has trap ran'); }
  };
  const plain = () => makeRequest('file', { path: '.stage/dsh-runtime/x', runtimeRoot: 0 });
  rejects(new Proxy(plain(), handler)); assert.equal(proxyTraps, 0);
  const recordProxy = plain(); recordProxy.record = new Proxy(recordProxy.record, handler);
  rejects(recordProxy); assert.equal(proxyTraps, 0);
  const rowProxy = plain(); rowProxy.record.row = new Proxy(rowProxy.record.row, handler);
  rejects(rowProxy); assert.equal(proxyTraps, 0);
  const identityProxy = plain(); identityProxy.identityRecord = new Proxy(identityProxy.identityRecord, handler);
  rejects(identityProxy); assert.equal(proxyTraps, 0);
  const linkProxy = makeRequest('symlink', { path: '.stage/dsh-runtime/link', runtimeRoot: 0, target: '../literal', bytes: 10 });
  linkProxy.linkRecord = new Proxy(linkProxy.linkRecord, handler);
  rejects(linkProxy); assert.equal(proxyTraps, 0);
});
