import test from "node:test";
import assert from "node:assert/strict";
import { assertRuntimeJoinedControlHeaders } from "./launcher-package-runtime-joined-control-headers-01.mjs";

const FALSE_FLAGS = [
  "aliasesResolved",
  "copyEligible",
  "packageExecutionAdmitted",
  "actualPackageOwnerGo",
  "wholeGoalComplete",
];

function pin(name) {
  const bytes = name.length + 1;
  return { name: `${name}.json`, path: `/fixture/${name}.json`, bytes, sha256: "b".repeat(64), identity: { dev: "1", ino: "2", uid: "501", mode: "33152", size: String(bytes), mtimeNs: "3", ctimeNs: "3" } };
}

function fixture() {
  const head = "256e3edd4204b6bd998db39b0b02102bbea75ecb";
  const counts = {"entries":292383,"files":232813,"directories":40739,"symlinks":18831,"fileBytes":2626608809};
  const groups = [{"runtimeRoot":0,"entries":285934,"files":227563,"directories":39544,"symlinks":18827,"fileBytes":2410985364},{"runtimeRoot":1,"entries":6448,"files":5250,"directories":1194,"symlinks":4,"fileBytes":215623445},{"runtimeRoot":null,"entries":1,"files":0,"directories":1,"symlinks":0,"fileBytes":0}];
  const topCatalogs = Array.from({ length: 5 }, (_, i) => ({ ...pin("plan-catalog-" + String(i).padStart(4, "0")), firstPageIndex: i * 32, pages: i === 4 ? 22 : 32 }));
  const output = {"events":333122,"wireBytes":115780387,"wireSha256":"18bc569daaa7fae3496845f1527e296904e20e01c290afbdb11145eab82be690","dataShards":3582,"indexPages":150,"indexCatalogs":5};

  const source = {
    root: "/repo",
    acceptedAtHistoricalHead: head,
    counts,
    groups,
    topCatalogs,
    result: pin("result"),
    summary: pin("summary"),
    inputs: pin("inputs"),
    events: output.events,
    wireBytes: output.wireBytes,
    wireSha256: output.wireSha256,
    shards: output.dataShards,
    indexes: output.indexPages,
    catalogs: output.indexCatalogs,
  };
  const scope = {
    source,
    modules: { rowNormalizer: pin("row-normalizer") },
  };
  const inputs = {
    schema: "runtime-full-own-stream-join-inputs/v1",
    head,
    scope: pin("scope"),
    code: pin("code"),
    expected: { counts, groups },
    modulePins: { rowNormalizer: scope.modules.rowNormalizer },
    aliasesResolved: false,
    copyEligible: false,
    packageExecutionAdmitted: false,
    actualPackageOwnerGo: false,
    wholeGoalComplete: false,
  };
  const summary = {
    schema: "runtime-full-own-stream-join-summary/v1",
    head,
    join: { counts, groups, allExpectedOwnMetadataJoined: true, metadataCandidateOnly: true },
    output,
    allIndexedOwnFilesReadOnce: true,
    originalPayloadBodyQueries: 0,
    metadataCandidateOnly: true,
    aliasesResolved: false,
    copyEligible: false,
    packageExecutionAdmitted: false,
    actualPackageOwnerGo: false,
    wholeGoalComplete: false,
  };
  const result = {
    schema: "runtime-full-own-stream-join-result/v1",
    head,
    scope: inputs.scope,
    code: inputs.code,
    root: source.root,
    inputManifest: source.inputs,
    summary: source.summary,
    topCatalogs: source.topCatalogs,
    output,
    allExpectedOwnMetadataJoined: true,
    unacceptedUntilCallerVerification: true,
    metadataCandidateOnly: true,
    aliasesResolved: false,
    copyEligible: false,
    packageExecutionAdmitted: false,
    actualPackageOwnerGo: false,
    wholeGoalComplete: false,
  };
  return { scope, result, summary, inputs };
}

function jsonCopy(value) {
  return JSON.parse(JSON.stringify(value));
}

test("accepts the declared cached-join manifest when inputs omit metadataCandidateOnly and leaves it unchanged", () => {
  const args = fixture();
  assert.equal(Object.hasOwn(args.inputs, "metadataCandidateOnly"), false);
  const before = jsonCopy(args);
  assert.equal(assertRuntimeJoinedControlHeaders(args), true);
  assert.deepEqual(args, before);
  const optionalTrue = fixture();
  optionalTrue.inputs.metadataCandidateOnly = true;
  assert.equal(assertRuntimeJoinedControlHeaders(optionalTrue), true);
});

test("rejects an incorrect input-manifest schema or historical head", () => {
  const badSchema = fixture();
  badSchema.inputs.schema = "runtime-full-own-stream-join-inputs/old";
  assert.throws(() => assertRuntimeJoinedControlHeaders(badSchema));

  for (const target of ["inputs", "result", "summary"]) {
    const badHead = fixture();
    badHead[target].head = "f".repeat(40);
    assert.throws(() => assertRuntimeJoinedControlHeaders(badHead));
  }
});

test("rejects mismatched scope, code, input-manifest, or summary associations", () => {
  const badScope = fixture();
  badScope.result.scope = pin("other-scope");
  assert.throws(() => assertRuntimeJoinedControlHeaders(badScope));

  const badCode = fixture();
  badCode.result.code = pin("other-code");
  assert.throws(() => assertRuntimeJoinedControlHeaders(badCode));

  const badInputScope = fixture();
  badInputScope.inputs.scope = pin("other-input-scope");
  assert.throws(() => assertRuntimeJoinedControlHeaders(badInputScope));

  const badInputCode = fixture();
  badInputCode.inputs.code = pin("other-input-code");
  assert.throws(() => assertRuntimeJoinedControlHeaders(badInputCode));

  const badInputsPin = fixture();
  badInputsPin.result.inputManifest = pin("other-inputs");
  assert.throws(() => assertRuntimeJoinedControlHeaders(badInputsPin));

  const badSummaryPin = fixture();
  badSummaryPin.result.summary = pin("other-summary");
  assert.throws(() => assertRuntimeJoinedControlHeaders(badSummaryPin));
});

test("rejects summary count and group mismatches and output wire or event mismatches", () => {
  const badCounts = fixture();
  badCounts.summary.join.counts = { ...badCounts.scope.source.counts, entries: 292384 };
  assert.throws(() => assertRuntimeJoinedControlHeaders(badCounts));

  const badGroups = fixture();
  badGroups.summary.join.groups = badGroups.scope.source.groups.slice(0, 2);
  assert.throws(() => assertRuntimeJoinedControlHeaders(badGroups));

  for (const target of ["result", "summary"]) {
    for (const field of ["events", "wireBytes", "wireSha256", "dataShards", "indexPages", "indexCatalogs"]) {
      const bad = fixture();
      const output = { ...bad[target].output };
      output[field] = field === "wireSha256" ? "e".repeat(64) : output[field] + 1;
      bad[target].output = output;
      assert.throws(() => assertRuntimeJoinedControlHeaders(bad), target + ".output." + field);
    }
  }
});

test("rejects row-normalizer pin and expected count or group mismatches", () => {
  const badNormalizer = fixture();
  badNormalizer.inputs.modulePins.rowNormalizer = pin("other-normalizer");
  assert.throws(() => assertRuntimeJoinedControlHeaders(badNormalizer));

  const badExpectedCounts = fixture();
  badExpectedCounts.inputs.expected.counts = { ...badExpectedCounts.scope.source.counts, files: 232814 };
  assert.throws(() => assertRuntimeJoinedControlHeaders(badExpectedCounts));

  const badExpectedGroups = fixture();
  badExpectedGroups.inputs.expected.groups = {};
  assert.throws(() => assertRuntimeJoinedControlHeaders(badExpectedGroups));
});

test("rejects every broader admission flag when true and rejects contradictory optional metadataCandidateOnly", () => {
  for (const key of FALSE_FLAGS) {
    for (const target of ["inputs", "result", "summary"]) {
      const bad = fixture();
      bad[target][key] = true;
      assert.throws(() => assertRuntimeJoinedControlHeaders(bad), `${target}.${key}`);
    }
  }

  const contradictoryMetadataFlag = fixture();
  contradictoryMetadataFlag.inputs.metadataCandidateOnly = false;
  assert.throws(() => assertRuntimeJoinedControlHeaders(contradictoryMetadataFlag));
  for (const [target, key] of [["result", "metadataCandidateOnly"], ["result", "allExpectedOwnMetadataJoined"], ["result", "unacceptedUntilCallerVerification"], ["summary", "metadataCandidateOnly"], ["summary", "allIndexedOwnFilesReadOnce"]]) {
    const bad = fixture();
    bad[target][key] = false;
    assert.throws(() => assertRuntimeJoinedControlHeaders(bad), target + "." + key);
  }
  for (const key of ["allExpectedOwnMetadataJoined", "metadataCandidateOnly"]) {
    const bad = fixture();
    bad.summary.join[key] = false;
    assert.throws(() => assertRuntimeJoinedControlHeaders(bad), "summary.join." + key);
  }
  const payloadQuery = fixture();
  payloadQuery.summary.originalPayloadBodyQueries = 1;
  assert.throws(() => assertRuntimeJoinedControlHeaders(payloadQuery));
});
