import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';

const PREFIX = 'node_modules/.pnpm/';
const NORMAL_FILE_CAP = 65536;
const DESCRIPTOR_BUDGET = 1048576;
const IDENTITY_KEYS = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'];
const FALSE_ADMISSION_FLAGS = [
  'authenticatedInventory',
  'sourceIdentitiesAssigned',
  'sourceSelectionPolicyApproved',
  'actualDependencyResolution',
  'dependencyGraphAdmitted',
  'toolExecutionAdmitted',
  'sourceProjectionAdmitted',
  'sourcePayloadProvenanceAttested',
  'productionClosureAdmitted',
  'copyOrMaterializationAdmitted',
  'copyEligible',
  'packageExecutionAdmitted',
  'actualPackageOwnerGo',
  'wholeGoalComplete',
];
const CANDIDATE_TRUE_FLAGS = [
  'allOriginalRootAndAliasFactsKeptByPinnedSourceReference',
  'priorObservationJoinAcceptanceIsNotCurrentSourceRevalidation',
  'structuralPathsIncludeTerminalDestinationsAndAreNotDirectoryInventory',
  'callerNormalizedNativeJsonBeforePureGuard',
  'mutableGuardOutputSerializedAndPinnedImmediately',
  'noTotalHeapBoundClaim',
  'candidatePendingActualCallerTerminal',
  'candidateOnly',
  'savedMetadataOnly',
  'observationsAtDifferentTimes',
];
const ROOT_CHECK_TRUE_FLAGS = [
  'all29SmallInputBodiesAndIdentitiesRechecked',
  'allOutputShardRowsReadbackMatched',
  'allExpectedRootAliasCountsAndSharedWitnessesMatched',
  'optionalMissingAliasPreservedWithoutException',
  'exactSourceRootIdentityAndSelectionPolicyStillMissing',
  'independentWholeDestinationInventoryStillRequired',
  'sourceCodeInvokedForNewPathTransformationOnly',
  'oldGraphsPayloadsOrRetiredActorsNotQueried',
  'candidatePendingActualCallerTerminal',
  'candidateOnly',
  'savedMetadataOnly',
  'observationsAtDifferentTimes',
];
const SHARD_TRUE_FLAGS = ['candidateOnly', 'savedMetadataOnly', 'observationsAtDifferentTimes'];

function flagValue(object, key) {
  if (object && object.flags && Object.prototype.hasOwnProperty.call(object.flags, key)) {
    return object.flags[key];
  }
  return object && object[key];
}

function assertFlags(object, truthyKeys, label) {
  for (const key of truthyKeys) assert.equal(flagValue(object, key), true, label + ' ' + key);
  for (const key of FALSE_ADMISSION_FLAGS) assert.equal(flagValue(object, key), false, label + ' ' + key);
}

function identityStrings(value, label) {
  let values;
  if (Array.isArray(value)) {
    values = value;
  } else {
    assert.ok(value && typeof value === 'object', label + ' identity must be an object or array');
    values = IDENTITY_KEYS.map(key => value[key]);
  }
  assert.equal(values.length, 7, label + ' identity field count');
  return values.map((entry, index) => {
    assert.ok(typeof entry === 'string' || (typeof entry === 'number' && Number.isSafeInteger(entry)),
      label + ' identity field ' + index + ' must be string or safe integer');
    const result = String(entry);
    assert.match(result, /^[0-9]+$/, label + ' identity field ' + index + ' decimal form');
    return result;
  });
}

function validatePin(pin, label) {
  assert.ok(pin && typeof pin === 'object', label + ' pin missing');
  assert.equal(typeof pin.name, 'string');
  assert.equal(typeof pin.path, 'string');
  assert.ok(pin.name.length > 0 && pin.path.startsWith('/'), label + ' path/name');
  assert.equal(path.basename(pin.path), pin.name, label + ' basename');
  assert.ok(Number.isSafeInteger(pin.bytes) && pin.bytes > 0 && pin.bytes <= NORMAL_FILE_CAP,
    label + ' normal file cap');
  assert.match(pin.sha256, /^[0-9a-f]{64}$/, label + ' sha256');
  const identity = identityStrings(pin.identity, label);
  assert.equal(identity[4], String(pin.bytes), label + ' identity size');
  return pin;
}

function comparePin(left, right, label) {
  validatePin(left, label + ' left');
  validatePin(right, label + ' right');
  for (const key of ['name', 'path', 'bytes', 'sha256']) {
    assert.equal(left[key], right[key], label + ' ' + key);
  }
  assert.deepEqual(identityStrings(left.identity, label + ' left'), identityStrings(right.identity, label + ' right'),
    label + ' identity');
}

function safeRelative(value, label, allowDotDot) {
  assert.equal(typeof value, 'string', label + ' must be a string');
  assert.ok(value.length > 0 && Buffer.byteLength(value) <= 4096, label + ' length');
  assert.ok(!value.startsWith('/') && !value.includes('\\') && !value.includes('\0'), label + ' relative form');
  const parts = value.split('/');
  assert.ok(parts.every(part => part.length > 0 && part !== '.' && (allowDotDot || part !== '..')),
    label + ' path segments');
  return value;
}

function assertDeclarations(value, label) {
  assert.ok(Array.isArray(value) && value.length > 0 && value.length <= 128, label + ' declaration list');
  for (const item of value) {
    assert.ok(item && typeof item === 'object' && !Array.isArray(item), label + ' declaration object');
    assert.equal(typeof item.kind, 'string');
    assert.equal(typeof item.specifier, 'string');
    assert.ok(item.kind.length > 0 && item.specifier.length > 0);
  }
}

function shaArray(rows) {
  const hash = crypto.createHash('sha256');
  let bytes = 2;
  hash.update('[');
  for (let index = 0; index < rows.length; index++) {
    if (index > 0) {
      hash.update(',');
      bytes++;
    }
    const encoded = JSON.stringify(rows[index]);
    assert.equal(typeof encoded, 'string', 'row must serialize as JSON');
    bytes += Buffer.byteLength(encoded);
    hash.update(encoded);
  }
  hash.update(']');
  return { rows: rows.length, bytes, sha256: hash.digest('hex') };
}

function assertSeal(actual, expected, label) {
  assert.ok(expected && typeof expected === 'object', label + ' seal missing');
  assert.equal(expected.rows, actual.rows, label + ' rows');
  assert.equal(expected.bytes, actual.bytes, label + ' bytes');
  assert.equal(expected.sha256, actual.sha256, label + ' sha256');
}

function collectPins(value, result) {
  if (Array.isArray(value)) {
    for (const item of value) collectPins(item, result);
    return;
  }
  if (!value || typeof value !== 'object') return;
  if (Object.prototype.hasOwnProperty.call(value, 'name') &&
      Object.prototype.hasOwnProperty.call(value, 'path') &&
      Object.prototype.hasOwnProperty.call(value, 'bytes') &&
      Object.prototype.hasOwnProperty.call(value, 'sha256') &&
      Object.prototype.hasOwnProperty.call(value, 'identity')) {
    result.push(value);
    return;
  }
  for (const item of Object.values(value)) collectPins(item, result);
}

function aliasKey(parentUnion, dependency, relativeAliasPath) {
  return JSON.stringify([parentUnion, dependency, relativeAliasPath]);
}

function literalDestination(destination, literalTarget) {
  assert.equal(typeof literalTarget, 'string');
  assert.ok(literalTarget.length > 0 && !literalTarget.startsWith('/') &&
    !literalTarget.includes('\\') && !literalTarget.includes('\0'), 'literal target must be relative');
  return path.posix.resolve('/' + path.posix.dirname(destination), literalTarget);
}

function verifyLayoutSkeleton(bundle) {
  assert.ok(bundle && typeof bundle === 'object', 'bundle required');
  const { candidate, rootCheck, raw, rootRows, builderRows, productionRows, outputShards, pins } = bundle;
  assert.ok(candidate && rootCheck && raw && pins, 'candidate, root-check, raw return, and pins required');
  assert.ok(Array.isArray(rootRows) && Array.isArray(builderRows) &&
    Array.isArray(productionRows) && Array.isArray(outputShards), 'native JSON arrays required');

  assert.equal(candidate.schema, 'private-layout-skeleton-candidate/v1');
  assert.equal(rootCheck.schema, 'private-layout-skeleton-root-check/v1');
  assert.equal(typeof candidate.head, 'string');
  assert.equal(candidate.head, candidate.inputs && candidate.inputs.head, 'candidate input head');
  assert.equal(candidate.normalRetainedFileCap, NORMAL_FILE_CAP);
  assert.equal(candidate.pureEncodedDescriptorBudget, DESCRIPTOR_BUDGET);
  assert.equal(candidate.inputFiles, 29);
  assert.ok(Number.isSafeInteger(candidate.maxInputFileBytes) &&
    candidate.maxInputFileBytes > 0 && candidate.maxInputFileBytes <= NORMAL_FILE_CAP);

  const inputPins = [];
  collectPins(candidate.inputs, inputPins);
  assert.equal(inputPins.length, 29, 'candidate input pin count');
  let maxInputBytes = 0;
  const inputNames = new Set();
  for (const pin of inputPins) {
    validatePin(pin, 'candidate input');
    assert.ok(!inputNames.has(pin.name), 'duplicate candidate input name');
    inputNames.add(pin.name);
    maxInputBytes = Math.max(maxInputBytes, pin.bytes);
  }
  assert.equal(candidate.maxInputFileBytes, maxInputBytes, 'candidate maximum input bytes');

  assert.equal(rootCheck.candidate !== undefined, true, 'root-check candidate pin');
  comparePin(rootCheck.candidate, pins.candidate, 'root-check candidate');
  if (candidate.pin !== undefined) comparePin(candidate.pin, pins.candidate, 'candidate self pin');
  if (rootCheck.pin !== undefined) comparePin(rootCheck.pin, pins.rootCheck, 'root-check self pin');

  validatePin(pins.candidate, 'candidate output');
  validatePin(pins.rootCheck, 'root-check output');
  validatePin(pins.raw, 'raw tool return');
  assert.equal(bundle.actualOuterStatus, 0, 'Root-observed outer status');
  assert.equal(bundle.outerStatusSource, 'Root-observed 198fd7');

  assert.equal(raw.status, 0, 'worker status');
  assert.equal(raw.signal, null, 'worker signal');
  assert.equal(raw.error, null, 'worker error');
  assert.equal(raw.stderr, '', 'worker stderr');
  assert.equal(raw.inheritedChildEnvironment, false);
  assert.equal(raw.nodeOptionsOrNodePathPassed, false);
  assert.equal(raw.externalCleanInvocationConditionEnforced, true);
  assert.deepEqual(raw.childEnvironmentExplicitlyPassed, {
    HOME: '/Users/taowang',
    PATH: '/usr/bin:/bin',
    LANG: 'C',
    LC_ALL: 'C',
    NODE_DISABLE_COMPILE_CACHE: '1',
  });
  assert.equal(typeof raw.stdout, 'string');
  assert.ok(Buffer.byteLength(raw.stdout) <= NORMAL_FILE_CAP, 'worker stdout cap');
  const rawStdout = JSON.parse(raw.stdout);
  comparePin(rawStdout.candidate, pins.candidate, 'raw candidate');
  comparePin(rawStdout.rootCheck !== undefined ? rawStdout.rootCheck : rawStdout.receipt,
    pins.rootCheck, 'raw root-check');

  assertFlags(candidate, CANDIDATE_TRUE_FLAGS, 'candidate');
  assertFlags(rootCheck, ROOT_CHECK_TRUE_FLAGS, 'root-check');
  assert.equal(candidate.sourceSelectionOrDirectSelectorsInferred, false);
  assert.equal(candidate.largeGraphsLockOrPayloadBodiesOpened, false);
  assert.equal(candidate.originalPnpmTreesOrRetiredPidsQueried, false);
  assert.equal(candidate.completedProducerOrTestsReplayed, false);
  assert.equal(rootCheck.completedProducerOrTestsReplayed, false);
  assert.equal(candidate.counts && candidate.counts.roots, 330);
  assert.deepEqual(candidate.counts, {
    roots: 330,
    presentAliases: 548,
    unresolvedAliases: 1,
    sharedRoots: 17,
    sharedAliases: 10,
  });
  assert.deepEqual(rootCheck.counts, candidate.counts);
  assert.deepEqual(rootCheck.shards, candidate.shards, 'root-check shard manifest');
  assert.deepEqual(rootCheck.normalizedInputSeals, candidate.normalizedInputSeals,
    'root-check normalized input seals');
  assert.deepEqual(rootCheck.outputSeals, candidate.outputSeals, 'root-check output seals');
  assert.equal(candidate.structuralPathRequirements, 1603);
  assert.equal(candidate.encodedDescriptorBytes, 328492);
  assert.ok(candidate.encodedDescriptorBytes <= DESCRIPTOR_BUDGET);
  assert.deepEqual(candidate.missingPrerequisites, [
    'outer-source-root-identity',
    'structural-directory-identities',
    'complete-selected-payload-seals',
    'reviewed-source-selection-policy',
    'direct-selector-evidence',
    'complete-destination-inventory',
    'unresolved-declaration-aliases',
  ]);
  assert.equal(candidate.candidatePendingActualCallerTerminal, true);
  assert.equal(rootCheck.candidatePendingActualCallerTerminal, true);

  assert.equal(rootRows.length, 330);
  assert.equal(builderRows.length, 402);
  assert.equal(productionRows.length, 157);
  assert.ok(rootRows.length <= 512 && builderRows.length + productionRows.length <= 1024,
    'pure input count bounds');

  const rootsByUnion = new Map();
  const builderNodeToUnion = new Map();
  const productionRowToUnion = new Map();
  let builderRootCount = 0;
  let productionRootCount = 0;
  let sharedRootCount = 0;
  for (let index = 0; index < rootRows.length; index++) {
    const row = rootRows[index];
    assert.ok(Array.isArray(row) && row.length === 12, 'root row shape');
    const [unionIndex, relativeRoot, name, version, productionRowIndex, builderNodeIndex,
      evidenceGroup, evidenceRoot, rootIdentity, manifestBytes, manifestSha256, manifestIdentity] = row;
    assert.equal(unionIndex, index, 'roots remain in union order');
    assert.ok(Number.isSafeInteger(unionIndex) && unionIndex >= 0 && unionIndex < 330);
    safeRelative(relativeRoot, 'root relative path', false);
    assert.equal(typeof name, 'string');
    assert.equal(typeof version, 'string');
    assert.ok(name.length > 0 && version.length > 0);
    assert.ok(Number.isSafeInteger(manifestBytes) && manifestBytes >= 0);
    assert.match(manifestSha256, /^[0-9a-f]{64}$/);
    assert.ok(Number.isSafeInteger(evidenceGroup) && evidenceGroup >= 0, 'evidence group index');
    assert.ok(Number.isSafeInteger(evidenceRoot) && evidenceRoot >= 0, 'evidence root index');
    assert.equal(identityStrings(rootIdentity, 'root identity').length, 7);
    assert.equal(identityStrings(manifestIdentity, 'manifest identity').length, 7);
    assert.ok(productionRowIndex === null ||
      (Number.isSafeInteger(productionRowIndex) && productionRowIndex >= 0), 'production row identity');
    assert.ok(builderNodeIndex === null ||
      (Number.isSafeInteger(builderNodeIndex) && builderNodeIndex >= 0), 'builder node identity');
    const provenance = [];
    if (productionRowIndex !== null) {
      assert.ok(!productionRowToUnion.has(productionRowIndex), 'duplicate production root index');
      productionRowToUnion.set(productionRowIndex, unionIndex);
      productionRootCount++;
      provenance.push(['production', productionRowIndex]);
    }
    if (builderNodeIndex !== null) {
      assert.ok(!builderNodeToUnion.has(builderNodeIndex), 'duplicate builder root index');
      builderNodeToUnion.set(builderNodeIndex, unionIndex);
      builderRootCount++;
      provenance.push(['builder', builderNodeIndex]);
    }
    if (productionRowIndex !== null && builderNodeIndex !== null) sharedRootCount++;
    assert.ok(!rootsByUnion.has(unionIndex), 'duplicate union index');
    rootsByUnion.set(unionIndex, {
      unionIndex, relativeRoot, name, version, productionRowIndex, builderNodeIndex,
      rootIdentity: identityStrings(rootIdentity, 'root identity'), provenance,
    });
  }
  assert.equal(rootsByUnion.size, 330);
  assert.equal(builderRootCount, 262);
  assert.equal(productionRootCount, 85);
  assert.equal(sharedRootCount, 17);
  assert.equal(sharedRootCount, candidate.counts.sharedRoots);
  for (let index = 0; index < 330; index++) assert.ok(rootsByUnion.has(index), 'missing union root');

  const expectedMounts = [...rootsByUnion.values()].map(root => ({
    index: root.unionIndex,
    name: root.name,
    version: root.version,
    destination: PREFIX + root.relativeRoot,
    provenance: root.provenance,
  })).sort((left, right) =>
    left.destination < right.destination ? -1 : left.destination > right.destination ? 1 : 0);
  assert.equal(new Set(expectedMounts.map(row => row.destination)).size, expectedMounts.length,
    'mount destinations unique');

  const builderByAlias = new Map();
  const expectedAliases = [];
  const builderIds = new Set();
  let missingBuilderCount = 0;
  for (let index = 0; index < builderRows.length; index++) {
    const row = builderRows[index];
    assert.ok(Array.isArray(row) && row.length === 13, 'builder alias row shape');
    const [edgeIndex, parentBuilder, parentUnion, dependency, declarations, status,
      relativeAliasPath, aliasIdentityObject, literalTarget, targetBuilder, targetUnion,
      relativeTargetRoot, targetRootIdentityObject] = row;
    assert.equal(edgeIndex, index, 'builder edge order');
    assert.ok(Number.isSafeInteger(edgeIndex) && edgeIndex >= 0 && edgeIndex < 402);
    assert.ok(Number.isSafeInteger(parentBuilder) && parentBuilder >= 0);
    assert.ok(rootsByUnion.has(parentUnion), 'builder parent union root');
    const parentRoot = rootsByUnion.get(parentUnion);
    assert.equal(parentRoot.builderNodeIndex, parentBuilder, 'builder parent root mapping');
    assert.equal(typeof dependency, 'string');
    assert.ok(dependency.length > 0);
    assertDeclarations(declarations, 'builder declarations');
    safeRelative(relativeAliasPath, 'builder relative alias path', false);
    assert.equal(relativeAliasPath,
      parentRoot.relativeRoot.split('/')[0] + '/node_modules/' + dependency,
      'builder alias location');
    const key = aliasKey(parentUnion, dependency, relativeAliasPath);
    assert.ok(!builderByAlias.has(key), 'duplicate builder physical alias');
    builderIds.add(edgeIndex);

    if (status === 'present') {
      assert.ok(aliasIdentityObject !== null, 'present alias identity');
      const aliasIdentity = identityStrings(aliasIdentityObject, 'builder alias identity');
      assert.equal(typeof literalTarget, 'string');
      assert.ok(targetUnion !== null && rootsByUnion.has(targetUnion), 'present target union');
      const targetRoot = rootsByUnion.get(targetUnion);
      assert.ok(targetBuilder === null ||
        (Number.isSafeInteger(targetBuilder) && targetRoot.builderNodeIndex === targetBuilder),
        'builder target node mapping');
      assert.equal(relativeTargetRoot, targetRoot.relativeRoot, 'builder target path');
      assert.deepEqual(identityStrings(targetRootIdentityObject, 'builder target root identity'),
        targetRoot.rootIdentity, 'builder target identity');
      const destination = PREFIX + relativeAliasPath;
      assert.equal(literalDestination(destination, literalTarget),
        '/' + PREFIX + relativeTargetRoot, 'builder literal target destination');
      const expected = {
        kind: 'present',
        id: edgeIndex,
        parentUnion,
        dependency,
        relativeAliasPath,
        aliasIdentity,
        literalTarget,
        targetUnion,
        relativeTargetRoot,
        targetRootIdentity: targetRoot.rootIdentity,
        declarations,
        provenance: [['builder', edgeIndex]],
      };
      expectedAliases.push(expected);
      builderByAlias.set(key, { row, expected });
    } else {
      assert.equal(status, 'missing', 'builder alias status');
      assert.equal(aliasIdentityObject, null, 'missing alias has no identity');
      assert.equal(literalTarget, null);
      assert.equal(targetBuilder, null);
      assert.equal(targetUnion, null);
      assert.equal(relativeTargetRoot, null);
      assert.equal(targetRootIdentityObject, null);
      missingBuilderCount++;
      const expected = {
        kind: 'missing',
        id: edgeIndex,
        parentUnion,
        dependency,
        relativeAliasPath,
        aliasIdentity: null,
        literalTarget: null,
        targetUnion: null,
        relativeTargetRoot: null,
        targetRootIdentity: null,
        declarations,
        provenance: [['builder', edgeIndex]],
      };
      expectedAliases.push(expected);
      builderByAlias.set(key, { row, expected });
    }
  }
  assert.equal(builderIds.size, 402);
  assert.equal(missingBuilderCount, 1);
  assert.equal(builderRows[279][5], 'missing');
  for (let index = 0; index < 402; index++) assert.ok(builderIds.has(index), 'missing builder edge');

  let appendedId = 402;
  let sharedAliasCount = 0;
  let nullManifestDeclarationRows = 0;
  const productionIds = new Set();
  const productionAliasKeys = new Set();
  for (const row of productionRows) {
    assert.ok(Array.isArray(row) && row.length === 16, 'production alias row shape');
    const [edgeIndex, kindCode, dependency, rawLockReference, parentSource, targetSource,
      dataset, rowIndex, relativeAliasPath, aliasIdentityCsv, literalTarget,
      relativeTargetRoot, declarations, matchCount, parentUnion, targetUnion] = row;
    assert.ok(Number.isSafeInteger(edgeIndex) && edgeIndex >= 0, 'production edge index');
    assert.ok(!productionIds.has(edgeIndex), 'duplicate production edge index');
    productionIds.add(edgeIndex);
    assert.ok(kindCode === 0 || kindCode === 1, 'production kind code');
    assert.equal(typeof rawLockReference, 'string');
    assert.ok(Number.isSafeInteger(rowIndex) && rowIndex >= 0, 'production row index');
    assert.ok(rootsByUnion.has(parentUnion), 'production parent root');
    assert.ok(Number.isSafeInteger(matchCount) && matchCount >= 1, 'production match count');
    if (declarations === null) {
      nullManifestDeclarationRows++;
      assert.equal(edgeIndex, 21, 'only the recorded optional probe has no manifest declaration');
      assert.equal(kindCode, 1);
      assert.equal(dependency, 'supports-color');
      assert.equal(dataset, 2);
      assert.equal(rowIndex, 9);
      assert.equal(rootsByUnion.get(parentUnion)?.name, 'debug');
      assert.equal(rootsByUnion.get(targetUnion)?.name, 'supports-color');
    } else {
      assertDeclarations(declarations, 'production declarations');
    }
    assert.equal(targetUnion === null, false, 'all production aliases are present');
    assert.ok(rootsByUnion.has(targetUnion), 'production target root');
    const parentRoot = rootsByUnion.get(parentUnion);
    const targetRoot = rootsByUnion.get(targetUnion);
    safeRelative(relativeAliasPath, 'production relative alias path', false);
    assert.equal(relativeAliasPath,
      parentRoot.relativeRoot.split('/')[0] + '/node_modules/' + dependency,
      'production alias location');
    assert.equal(typeof dependency, 'string');
    assert.equal(typeof aliasIdentityCsv, 'string');
    const aliasIdentity = aliasIdentityCsv.split(',');
    assert.equal(aliasIdentity.length, 7, 'production alias identity field count');
    for (const value of aliasIdentity) assert.match(value, /^[0-9]+$/, 'production alias identity field');
    assert.equal(typeof literalTarget, 'string');
    safeRelative(relativeTargetRoot, 'production target relative root', false);
    assert.equal(relativeTargetRoot, targetRoot.relativeRoot, 'production target path');
    const key = aliasKey(parentUnion, dependency, relativeAliasPath);
    assert.ok(!productionAliasKeys.has(key), 'duplicate production physical alias');
    productionAliasKeys.add(key);

    const builder = builderByAlias.get(key);
    if (builder) {
      sharedAliasCount++;
      const builderRow = builder.row;
      assert.equal(builderRow[5], 'present', 'shared alias status');
      assert.deepEqual(identityStrings(builderRow[7], 'shared builder alias identity'),
        aliasIdentity, 'shared alias identity');
      assert.equal(builderRow[8], literalTarget, 'shared literal target');
      assert.equal(builderRow[10], targetUnion, 'shared target union');
      assert.equal(builderRow[11], relativeTargetRoot, 'shared target root');
      assert.deepEqual(builderRow[4], declarations, 'shared declarations');
      assert.deepEqual(identityStrings(builderRow[12], 'shared target identity'),
        targetRoot.rootIdentity, 'shared target identity');
      builder.expected.provenance.push(['production', edgeIndex]);
    } else {
      const destination = PREFIX + relativeAliasPath;
      assert.equal(literalDestination(destination, literalTarget),
        '/' + PREFIX + relativeTargetRoot, 'production literal target destination');
      expectedAliases.push({
        kind: 'present',
        id: appendedId,
        parentUnion,
        dependency,
        relativeAliasPath,
        aliasIdentity,
        literalTarget,
        targetUnion,
        relativeTargetRoot,
        targetRootIdentity: targetRoot.rootIdentity,
        declarations,
        provenance: [['production', edgeIndex]],
      });
      appendedId++;
    }
  }
  assert.equal(sharedAliasCount, 10);
  assert.equal(sharedAliasCount, candidate.counts.sharedAliases);
  assert.equal(appendedId, 549);
  assert.equal(expectedAliases.length, 549);
  assert.equal(productionAliasKeys.size, 157);
  assert.equal(productionRowToUnion.size, 85);
  assert.equal(nullManifestDeclarationRows, 1);

  const ids = new Set(expectedAliases.map(alias => alias.id));
  assert.equal(ids.size, 549);
  for (let index = 0; index < 549; index++) assert.ok(ids.has(index), 'missing alias id');

  const expectedLinks = expectedAliases.filter(alias => alias.kind === 'present').map(alias => ({
    id: alias.id,
    destination: PREFIX + alias.relativeAliasPath,
    literalTarget: alias.literalTarget,
    targetDestination: PREFIX + alias.relativeTargetRoot,
    provenance: alias.provenance,
  })).sort((left, right) =>
    left.destination < right.destination ? -1 : left.destination > right.destination ? 1 : 0);
  const expectedUnresolved = expectedAliases.filter(alias => alias.kind === 'missing').map(alias => ({
    id: alias.id,
    dependency: alias.dependency,
    destination: PREFIX + alias.relativeAliasPath,
    literalTarget: null,
    provenance: alias.provenance,
  })).sort((left, right) =>
    left.destination < right.destination ? -1 : left.destination > right.destination ? 1 : 0);
  assert.equal(expectedLinks.length, 548);
  assert.equal(expectedUnresolved.length, 1);
  assert.equal(expectedUnresolved[0].id, 279);
  assert.equal(expectedUnresolved[0].dependency, '@electron/windows-sign');

  const missingBuilder = builderRows[279];
  const unresolvedDeclaration = candidate.unresolvedDeclarations;
  assert.ok(Array.isArray(unresolvedDeclaration) && unresolvedDeclaration.length === 1);
  const unresolved = unresolvedDeclaration[0];
  assert.equal(unresolved.edgeIndex, 279);
  assert.equal(unresolved.parentBuilderIndex, missingBuilder[1]);
  assert.equal(unresolved.parentUnionIndex, missingBuilder[2]);
  assert.equal(unresolved.dependency, '@electron/windows-sign');
  assert.deepEqual(unresolved.declarations, [{ kind: 'optionalDependencies', specifier: '^1.1.2' }]);
  assert.deepEqual(missingBuilder[4], unresolved.declarations);
  assert.equal(unresolved.platformExemption === undefined ? false : unresolved.platformExemption, false);
  assert.ok(unresolved.alias && typeof unresolved.alias.path === 'string');
  assert.equal(unresolved.alias.absent, true);
  const unresolvedRoot = rootsByUnion.get(missingBuilder[2]);
  assert.ok(unresolved.parent.endsWith('/' + PREFIX + unresolvedRoot.relativeRoot),
    'unresolved parent path suffix');
  assert.ok(unresolved.alias.path.endsWith('/' + PREFIX + missingBuilder[6]),
    'unresolved alias path suffix');

  const structuralSet = new Set();
  for (const row of [...expectedMounts, ...expectedLinks, ...expectedUnresolved]) {
    const parts = row.destination.split('/');
    assert.ok(parts[0] === 'node_modules');
    for (let index = 1; index <= parts.length; index++) {
      structuralSet.add(parts.slice(0, index).join('/'));
    }
  }
  const expectedStructural = [...structuralSet].sort();
  assert.equal(expectedStructural.length, 1603);

  const expectedByKind = {
    mounts: expectedMounts,
    links: expectedLinks,
    unresolvedAliases: expectedUnresolved,
    structuralPaths: expectedStructural,
  };
  const actualByKind = {
    mounts: [],
    links: [],
    unresolvedAliases: [],
    structuralPaths: [],
  };
  const nextIndex = { mounts: 0, links: 0, unresolvedAliases: 0, structuralPaths: 0 };
  const expectedBodyKeys = [
    'schema', 'kind', 'firstOutputRowIndex', 'lastOutputRowIndex', 'rows',
    'candidateOnly', 'savedMetadataOnly', 'observationsAtDifferentTimes',
    ...FALSE_ADMISSION_FLAGS,
  ].sort();

  assert.equal(candidate.shards.length, 29);
  assert.equal(rootCheck.shards.length, 29);
  assert.equal(outputShards.length, 29);
  for (let index = 0; index < outputShards.length; index++) {
    const item = outputShards[index];
    const descriptor = item.descriptor;
    const body = item.body;
    const manifest = candidate.shards[index];
    assert.ok(item && descriptor && body, 'output shard bundle item');
    assert.deepEqual(descriptor, manifest, 'candidate shard descriptor ' + index);
    assert.deepEqual(rootCheck.shards[index], manifest, 'root-check shard descriptor ' + index);
    comparePin(item.pin, descriptor.pin, 'output shard item pin');
    validatePin(descriptor.pin, 'output shard manifest pin');
    assert.equal(descriptor.firstOutputRowIndex, nextIndex[descriptor.kind],
      'shard order ' + descriptor.kind);
    assert.ok(Object.prototype.hasOwnProperty.call(expectedByKind, descriptor.kind), 'shard kind');
    assert.ok(Number.isSafeInteger(descriptor.rows) && descriptor.rows > 0);
    assert.equal(descriptor.lastOutputRowIndex, descriptor.firstOutputRowIndex + descriptor.rows - 1);
    assert.equal(body.schema, 'private-layout-skeleton-shard/v1');
    assert.equal(body.kind, descriptor.kind);
    assert.equal(body.firstOutputRowIndex, descriptor.firstOutputRowIndex);
    assert.equal(body.lastOutputRowIndex, descriptor.lastOutputRowIndex);
    assert.ok(Array.isArray(body.rows));
    assert.equal(body.rows.length, descriptor.rows);
    assert.deepEqual(Object.keys(body).sort(), expectedBodyKeys, 'shard header and flags');
    assertFlags(body, SHARD_TRUE_FLAGS, 'shard');
    assert.ok(Buffer.byteLength(JSON.stringify(body)) <= NORMAL_FILE_CAP, 'shard normal file cap');
    for (const row of body.rows) {
      assert.ok(Buffer.byteLength(JSON.stringify(row)) <= NORMAL_FILE_CAP, 'row cap');
    }
    nextIndex[descriptor.kind] += descriptor.rows;
    actualByKind[descriptor.kind].push(...body.rows);
  }

  for (const kind of Object.keys(expectedByKind)) {
    assert.deepEqual(actualByKind[kind], expectedByKind[kind], kind + ' rebuilt rows');
    const actualSeal = shaArray(actualByKind[kind]);
    assertSeal(actualSeal, candidate.outputSeals[kind], 'candidate ' + kind);
    assertSeal(actualSeal, rootCheck.outputSeals[kind], 'root-check ' + kind);
    assert.equal(nextIndex[kind], expectedByKind[kind].length, kind + ' total');
  }

  const normalizedRoots = rootRows.map(row => ({
    index: row[0],
    relativeRoot: row[1],
    name: row[2],
    version: row[3],
    provenance: [
      ...(row[4] === null ? [] : [['production', row[4]]]),
      ...(row[5] === null ? [] : [['builder', row[5]]]),
    ],
  }));
  const normalizedAliases = expectedAliases.slice().sort((left, right) => left.id - right.id).map(alias => ({
    id: alias.id,
    parentIndex: alias.parentUnion,
    dependency: alias.dependency,
    status: alias.kind,
    relativeAliasPath: alias.relativeAliasPath,
    literalTarget: alias.literalTarget,
    targetIndex: alias.targetUnion,
    relativeTargetRoot: alias.relativeTargetRoot,
    provenance: alias.provenance,
  }));
  const rootsSeal = shaArray(normalizedRoots);
  const aliasesSeal = shaArray(normalizedAliases);
  assertSeal(rootsSeal, candidate.normalizedInputSeals.roots, 'candidate normalized roots');
  assertSeal(aliasesSeal, candidate.normalizedInputSeals.aliases, 'candidate normalized aliases');
  assertSeal(rootsSeal, rootCheck.normalizedInputSeals.roots, 'root-check normalized roots');
  assertSeal(aliasesSeal, rootCheck.normalizedInputSeals.aliases, 'root-check normalized aliases');

  let encodedDescriptorBytes = 0;
  for (const rows of Object.values(actualByKind)) {
    for (const row of rows) encodedDescriptorBytes += Buffer.byteLength(JSON.stringify(row)) + 1;
  }
  assert.equal(encodedDescriptorBytes, 328492, 'recomputed encoded descriptor budget');
  assert.equal(candidate.encodedDescriptorBytes, encodedDescriptorBytes);
  assert.ok(encodedDescriptorBytes <= DESCRIPTOR_BUDGET);
  assert.equal(candidate.counts.roots, expectedMounts.length);
  assert.equal(candidate.counts.presentAliases, expectedLinks.length);
  assert.equal(candidate.counts.unresolvedAliases, expectedUnresolved.length);
  assert.equal(candidate.structuralPathRequirements, expectedStructural.length);

  return {
    result: 'PASS',
    mismatchCount: 0,
    checks: {
      roots: rootRows.length,
      builderEdges: builderRows.length,
      productionEdges: productionRows.length,
      sharedRoots: sharedRootCount,
      sharedAliases: sharedAliasCount,
      nullManifestDeclarationRows,
      mounts: expectedMounts.length,
      links: expectedLinks.length,
      unresolvedAliases: expectedUnresolved.length,
      structuralPaths: expectedStructural.length,
      outputShards: outputShards.length,
      encodedDescriptorBytes,
    },
    seals: {
      normalizedRoots: rootsSeal,
      normalizedAliases: aliasesSeal,
      mounts: shaArray(expectedMounts),
      links: shaArray(expectedLinks),
      unresolvedAliases: shaArray(expectedUnresolved),
      structuralPaths: shaArray(expectedStructural),
    },
    scope: {
      suppliedPinsAuthenticatedByThisFunction: false,
      callerMustAuthenticatePinsAndProvideBoundedNativeJson: true,
      rootOwnedInputIoRequired: true,
      savedMetadataConsistencyOnly: true,
      actualSourceInventoryAdmitted: false,
      sourceProjectionAdmitted: false,
      copyEligible: false,
      packageExecutionAdmitted: false,
      actualPackageOwnerGo: false,
      wholeGoalComplete: false,
    },
  };
}

export { verifyLayoutSkeleton };
