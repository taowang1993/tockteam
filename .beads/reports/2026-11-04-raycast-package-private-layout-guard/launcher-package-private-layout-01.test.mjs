import assert from 'node:assert/strict';
import test from 'node:test';
import { createPrivateNodeModulesLayoutSkeleton } from './launcher-package-private-layout-01.mjs';

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) deepFreeze(child);
    Object.freeze(value);
  }
  return value;
}

test('builds a deterministic, copy-ineligible private layout candidate', () => {
  const roots = deepFreeze([
    { index: 1, relativeRoot: 'b@1.0.0/node_modules/b', name: 'b', version: '1.0.0', provenance: [['builder', 8]] },
    { index: 0, relativeRoot: 'a@1.0.0/node_modules/a', name: 'a', version: '1.0.0', provenance: [['production', 0], ['builder', 2]] },
  ]);
  const aliases = deepFreeze([
    { id: 0, parentIndex: 0, dependency: 'b', status: 'present', relativeAliasPath: 'a@1.0.0/node_modules/b', literalTarget: '../../b@1.0.0/node_modules/b', targetIndex: 1, relativeTargetRoot: 'b@1.0.0/node_modules/b', provenance: [['builder', 3], ['production', 2]] },
    { id: 1, parentIndex: 1, dependency: 'optional-c', status: 'missing', relativeAliasPath: 'b@1.0.0/node_modules/optional-c', literalTarget: null, targetIndex: null, relativeTargetRoot: null, provenance: [['builder', 279]] },
  ]);

  const layout = createPrivateNodeModulesLayoutSkeleton({ roots, aliases });

  assert.deepEqual(layout.mounts.map(({ destination }) => destination), [
    'node_modules/.pnpm/a@1.0.0/node_modules/a',
    'node_modules/.pnpm/b@1.0.0/node_modules/b',
  ]);
  assert.equal(layout.schema, 'private-node-modules-layout-skeleton/v1');

  assert.equal(layout.links.length, 1);
  assert.deepEqual(layout.links[0], {
    id: 0,
    destination: 'node_modules/.pnpm/a@1.0.0/node_modules/b',
    literalTarget: '../../b@1.0.0/node_modules/b',
    targetDestination: 'node_modules/.pnpm/b@1.0.0/node_modules/b',
    provenance: [['builder', 3], ['production', 2]],
  });
  assert.equal(layout.unresolvedAliases.length, 1);
  assert.equal(layout.unresolvedAliases[0].id, 1);
  assert.equal(layout.unresolvedAliases[0].dependency, 'optional-c');
  assert.equal(layout.unresolvedAliases[0].literalTarget, null);

  for (const structuralPath of [
    'node_modules',
    'node_modules/.pnpm',
    'node_modules/.pnpm/a@1.0.0/node_modules/a',
    'node_modules/.pnpm/b@1.0.0/node_modules/b',
    'node_modules/.pnpm/a@1.0.0/node_modules/b',
    'node_modules/.pnpm/b@1.0.0/node_modules/optional-c',
  ]) assert.ok(layout.structuralPaths.includes(structuralPath), structuralPath);

  assert.equal(layout.flags.authenticatedInventory, false);
  assert.equal(layout.flags.sourceIdentitiesAssigned, false);
  assert.equal(layout.flags.copyEligible, false);
  assert.equal(layout.flags.actualPackageOwnerGo, false);
  assert.equal(layout.flags.wholeGoalComplete, false);
  assert.equal(layout.counts.roots, 2);
  assert.equal(layout.counts.presentAliases, 1);
  assert.equal(layout.counts.unresolvedAliases, 1);
  assert.equal(layout.counts.sharedRoots, 1);
  assert.equal(layout.counts.sharedAliases, 1);
});
