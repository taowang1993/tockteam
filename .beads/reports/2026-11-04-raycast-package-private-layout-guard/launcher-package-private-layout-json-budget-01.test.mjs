import assert from 'node:assert/strict';
import test from 'node:test';
import { createPrivateNodeModulesLayoutSkeleton } from './launcher-package-private-layout-01.mjs';

const root = (index = 0, overrides = {}) => ({
  index,
  relativeRoot: 'a@1.0.0/node_modules/a',
  name: 'a',
  version: '1.0.0',
  provenance: [['production', 0]],
  ...overrides,
});
const missingAlias = (overrides = {}) => ({
  id: 0,
  parentIndex: 0,
  dependency: 'optional-c',
  status: 'missing',
  relativeAliasPath: 'a@1.0.0/node_modules/optional-c',
  literalTarget: null,
  targetIndex: null,
  relativeTargetRoot: null,
  provenance: [['builder', 279]],
  ...overrides,
});
function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}
function presentAlias(literalTarget = '../../b@1.0.0/node_modules/b') {
  return {
    id: 0, parentIndex: 0, dependency: 'b', status: 'present',
    relativeAliasPath: 'a@1.0.0/node_modules/b', literalTarget,
    targetIndex: 1, relativeTargetRoot: 'b@1.0.0/node_modules/b',
    provenance: [['builder', 3]],
  };
}
function twoRootInput(alias) {
  return {
    roots: [
      root(0),
      root(1, { relativeRoot: 'b@1.0.0/node_modules/b', name: 'b', provenance: [['builder', 8]] }),
    ],
    aliases: [alias],
  };
}

test('keeps valid bounded layouts copy-ineligible and records missing declarations', () => {
  const cleanInput = deepFreeze({ roots: [root()], aliases: [] });
  const cleanBefore = JSON.stringify(cleanInput);
  const clean = createPrivateNodeModulesLayoutSkeleton(cleanInput);
  assert.equal(JSON.stringify(cleanInput), cleanBefore);
  assert.equal(clean.counts.roots, 1);
  assert.equal(clean.counts.presentAliases, 0);
  assert.equal(clean.counts.unresolvedAliases, 0);
  assert.equal(clean.flags.authenticatedInventory, false);
  assert.equal(clean.flags.copyEligible, false);
  assert.ok(clean.missingPrerequisites.includes('direct-selector-evidence'));
  assert.ok(clean.missingPrerequisites.includes('complete-selected-payload-seals'));

  const unresolvedInput = deepFreeze({ roots: [root()], aliases: [missingAlias()] });
  const unresolved = createPrivateNodeModulesLayoutSkeleton(unresolvedInput);
  assert.equal(unresolved.links.length, 0);
  assert.equal(unresolved.unresolvedAliases.length, 1);
  assert.equal(unresolved.unresolvedAliases[0].dependency, 'optional-c');
  assert.ok(unresolved.missingPrerequisites.includes('unresolved-declaration-aliases'));
  assert.equal(unresolved.flags.copyEligible, false);
});

test('rejects non-JSON records, sparse arrays, accessors, and invalid provenance', () => {
  assert.throws(() => createPrivateNodeModulesLayoutSkeleton(null), Error);
  assert.throws(() => createPrivateNodeModulesLayoutSkeleton({ roots: [root()], aliases: [], extra: true }), Error);
  assert.throws(() => createPrivateNodeModulesLayoutSkeleton({ roots: [{ index: 0, relativeRoot: 'a@1.0.0/node_modules/a', name: 'a', version: '1.0.0' }], aliases: [] }), Error);
  const sparseRoots = new Array(1);
  assert.throws(() => createPrivateNodeModulesLayoutSkeleton({ roots: sparseRoots, aliases: [] }), Error);

  let rootGetterCalls = 0;
  const accessorRoot = { index: 0, name: 'a', version: '1.0.0', provenance: [['production', 0]] };
  Object.defineProperty(accessorRoot, 'relativeRoot', { enumerable: true, get() { rootGetterCalls++; return 'a@1.0.0/node_modules/a'; } });
  assert.throws(() => createPrivateNodeModulesLayoutSkeleton({ roots: [accessorRoot], aliases: [] }), Error);
  assert.equal(rootGetterCalls, 0);

  let elementGetterCalls = 0;
  const accessorRoots = [];
  Object.defineProperty(accessorRoots, '0', { enumerable: true, configurable: true, get() { elementGetterCalls++; return root(); } });
  accessorRoots.length = 1;
  assert.throws(() => createPrivateNodeModulesLayoutSkeleton({ roots: accessorRoots, aliases: [] }), Error);
  assert.equal(elementGetterCalls, 0);

  assert.throws(() => createPrivateNodeModulesLayoutSkeleton({ roots: [root(0, { provenance: [['builder', -1]] })], aliases: [] }), Error);
});

test('enforces the aggregate encoded descriptor budget for individually bounded roots', () => {
  const roots = Array.from({ length: 500 }, (_, index) => ({
    index,
    relativeRoot: 'x'.repeat(2500) + index + '/node_modules/p' + index,
    name: 'p' + index,
    version: '1.0.0',
    provenance: [['builder', index]],
  }));
  assert.throws(
    () => createPrivateNodeModulesLayoutSkeleton({ roots, aliases: [] }),
    /encoded descriptor budget exceeded/,
  );
});

test('rejects backslash, NUL, and late dot or parent parts in literal targets', () => {
  for (const literalTarget of [
    '../../b@1.0.0\\node_modules/b',
    '../../b@1.0.0/node_modules/\0b',
    '../../b@1.0.0/node_modules/../b',
  ]) {
    assert.throws(
      () => createPrivateNodeModulesLayoutSkeleton(twoRootInput(presentAlias(literalTarget))),
      Error,
    );
  }
});
