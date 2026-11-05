import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { inspectPinnedAliasTerminalMetadata } from "./launcher-package-runtime-alias-terminal-metadata-01.mjs";

const WORK = "/Users/taowang/Documents/Codex/2026-10-31/read/work";
const RECORD_KEYS = [
  "aliasMetadataAndLiteralMatched",
  "terminalMetadataMatched",
  "literalBytes",
  "literalSha256",
  "leafLstatAttempts",
  "leafLstatCompletions",
  "readlinkAttempts",
  "readlinkCompletions",
  "guardAttempts",
  "guardCompletions",
  "regularFileBodyQueries",
  "metadataCandidateOnly",
  "copyEligible",
].sort();
const COUNTERS = [
  "leafLstatAttempts",
  "leafLstatCompletions",
  "readlinkAttempts",
  "readlinkCompletions",
  "guardAttempts",
  "guardCompletions",
  "literalBytes",
];

function identity(filePath) {
  const stat = fs.lstatSync(filePath, { bigint: true });
  return {
    dev: String(stat.dev),
    ino: String(stat.ino),
    uid: String(stat.uid),
    mode: String(stat.mode),
    size: String(stat.size),
    mtimeNs: String(stat.mtimeNs),
    ctimeNs: String(stat.ctimeNs),
  };
}

function makeFixture({ literalTarget = "terminal-file", terminalKind = "file", terminalMode = 0o600 } = {}) {
  const root = fs.mkdtempSync(path.join(WORK, "alias-terminal-metadata-fixture-"));
  fs.chmodSync(root, 0o700);
  const terminalName = terminalKind === "directory" ? "terminal-dir" : (path.isAbsolute(literalTarget) ? "terminal-file" : literalTarget);
  const terminalPath = path.join(root, terminalName);
  if (terminalKind === "directory") {
    fs.mkdirSync(terminalPath, { mode: 0o700 });
    fs.chmodSync(terminalPath, terminalMode);
  } else {
    fs.writeFileSync(terminalPath, "fixture metadata only\n", { flag: "wx", mode: terminalMode });
    fs.chmodSync(terminalPath, terminalMode);
  }
  const aliasPath = path.join(root, "alias");
  fs.symlinkSync(literalTarget, aliasPath);
  return {
    root,
    aliasPath,
    terminalPath,
    aliasIdentity: identity(aliasPath),
    terminalIdentity: identity(terminalPath),
    literalTarget,
    terminalKind,
  };
}

function requestFor(fixture, { guardSource, byteBudget } = {}) {
  const selectedGuard = guardSource ?? (() => {
    if (path.isAbsolute(fixture.literalTarget)) {
      assert.equal(fixture.terminalPath, path.join(fixture.root, "terminal-file"));
    } else {
      assert.equal(path.resolve(fixture.root, fixture.literalTarget), fixture.terminalPath);
    }
  });
  return {
    alias: {
      path: fixture.aliasPath,
      identity: { ...fixture.aliasIdentity },
      literalTarget: fixture.literalTarget,
    },
    terminal: {
      path: fixture.terminalPath,
      identity: { ...fixture.terminalIdentity },
      kind: fixture.terminalKind,
    },
    byteBudget: byteBudget === undefined ? Buffer.byteLength(fixture.literalTarget, "utf8") : byteBudget,
    guardSource: selectedGuard,
  };
}

function inspect(request) {
  const result = inspectPinnedAliasTerminalMetadata(request);
  assert.ok(result !== null && typeof result === "object", "inspector must return a result object");
  return result;
}

function expectFailure(request) {
  const result = inspect(request);
  assert.equal(result.ok, false);
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.progress));
  return result;
}

function expectSuccess(request, literalTarget) {
  const result = inspect(request);
  assert.equal(result.ok, true);
  assert.equal(result.error, undefined);
  assert.ok(Object.isFrozen(result));
  assert.ok(Object.isFrozen(result.record));
  assert.ok(Object.isFrozen(result.progress));
  assert.deepEqual(Object.keys(result.record).sort(), RECORD_KEYS);
  assert.deepEqual(result.record, {
    aliasMetadataAndLiteralMatched: true,
    terminalMetadataMatched: true,
    literalBytes: Buffer.byteLength(literalTarget, "utf8"),
    literalSha256: crypto.createHash("sha256").update(literalTarget, "utf8").digest("hex"),
    leafLstatAttempts: 4,
    leafLstatCompletions: 4,
    readlinkAttempts: 1,
    readlinkCompletions: 1,
    guardAttempts: 2,
    guardCompletions: 2,
    regularFileBodyQueries: 0,
    metadataCandidateOnly: true,
    copyEligible: false,
  });
  assert.deepEqual(result.progress, {
    leafLstatAttempts: 4,
    leafLstatCompletions: 4,
    readlinkAttempts: 1,
    readlinkCompletions: 1,
    guardAttempts: 2,
    guardCompletions: 2,
    literalBytes: Buffer.byteLength(literalTarget, "utf8"),
  });
  return result;
}

function clone(value) {
  const copied = JSON.parse(JSON.stringify(value));
  if (Object.hasOwn(value, "guardSource")) copied.guardSource = value.guardSource;
  return copied;
}

test("accepts pinned file and directory terminals, including metadata-only mode and literal UTF-8 bytes", () => {
  const literal = "terminal-雪\\leaf";
  const fileFixture = makeFixture({ literalTarget: literal, terminalMode: 0o000 });
  const fileRequest = requestFor(fileFixture);
  const before = clone(fileRequest);
  const fileResult = expectSuccess(fileRequest, literal);
  assert.equal(fileResult.record.literalBytes, Buffer.byteLength(literal, "utf8"));
  assert.equal(fileFixture.terminalIdentity.mode, String(fs.constants.S_IFREG | 0o000));
  assert.deepEqual(fileRequest, before);

  const directoryFixture = makeFixture({ terminalKind: "directory", literalTarget: "terminal-dir", terminalMode: 0o700 });
  const directoryResult = expectSuccess(requestFor(directoryFixture), "terminal-dir");
  assert.equal(directoryResult.record.terminalMetadataMatched, true);
});

test("rejects literal or source-identity mismatches and treats an absolute literal only as bytes", () => {
  const badLiteralFixture = makeFixture();
  const badLiteral = requestFor(badLiteralFixture);
  badLiteral.alias.literalTarget = "other-file---";
  const literalFailure = expectFailure(badLiteral);
  assert.equal(literalFailure.progress.readlinkAttempts, 1);
  assert.equal(literalFailure.progress.readlinkCompletions, 1);
  assert.equal(literalFailure.progress.literalBytes, 13);
  assert.equal(literalFailure.progress.guardAttempts, 1);

  const badIdentityFixture = makeFixture();
  const badIdentity = requestFor(badIdentityFixture);
  badIdentity.alias.identity.ino = String(BigInt(badIdentity.alias.identity.ino) + 1n);
  expectFailure(badIdentity);

  const absoluteLiteral = path.join(WORK, "outside-target-is-not-opened");
  const absoluteFixture = makeFixture({ literalTarget: absoluteLiteral });
  let guardCalls = 0;
  const guarded = requestFor(absoluteFixture, {
    guardSource: () => {
      guardCalls += 1;
      assert.equal(absoluteFixture.terminalPath, path.join(absoluteFixture.root, "terminal-file"));
    },
  });
  expectSuccess(guarded, absoluteLiteral);
  assert.equal(guardCalls, 2);
});

test("rejects changed terminal identity and terminal type", () => {
  const changedFile = makeFixture();
  const oldIdentityRequest = requestFor(changedFile);
  fs.writeFileSync(changedFile.terminalPath, "changed terminal size\n");
  const identityFailure = expectFailure(oldIdentityRequest);
  assert.equal(identityFailure.progress.leafLstatAttempts, 2);
  assert.equal(identityFailure.progress.leafLstatCompletions, 2);
  assert.equal(identityFailure.progress.readlinkAttempts, 0);
  assert.equal(identityFailure.progress.guardAttempts, 1);

  const changedType = makeFixture();
  const oldTypeRequest = requestFor(changedType);
  fs.unlinkSync(changedType.terminalPath);
  fs.mkdirSync(changedType.terminalPath, { mode: 0o700 });
  oldTypeRequest.terminal.kind = "file";
  const typeFailure = expectFailure(oldTypeRequest);
  assert.equal(typeFailure.progress.leafLstatAttempts, 2);
  assert.equal(typeFailure.progress.leafLstatCompletions, 2);
  assert.equal(typeFailure.progress.readlinkAttempts, 0);
});

test("snapshots request paths before the guard and rejects source or terminal drift", () => {
  const snapshotFixture = makeFixture();
  const decoyFixture = makeFixture({ literalTarget: "different-target" });
  const snapshotRequest = requestFor(snapshotFixture);
  let guardCalls = 0;
  snapshotRequest.guardSource = () => {
    guardCalls += 1;
    if (guardCalls === 1) {
      snapshotRequest.alias.path = decoyFixture.aliasPath;
      snapshotRequest.alias.identity = { ...decoyFixture.aliasIdentity };
      snapshotRequest.alias.literalTarget = decoyFixture.literalTarget;
      snapshotRequest.terminal.path = decoyFixture.terminalPath;
      snapshotRequest.terminal.identity = { ...decoyFixture.terminalIdentity };
    }
  };
  expectSuccess(snapshotRequest, snapshotFixture.literalTarget);
  assert.equal(guardCalls, 2);

  const driftFixture = makeFixture();
  const driftRequest = requestFor(driftFixture);
  let driftGuardCalls = 0;
  driftRequest.guardSource = () => {
    driftGuardCalls += 1;
    if (driftGuardCalls === 1) {
      fs.unlinkSync(driftFixture.aliasPath);
      fs.symlinkSync("replacement-target", driftFixture.aliasPath);
    }
  };
  const driftResult = expectFailure(driftRequest);
  assert.ok(driftResult.progress.leafLstatAttempts >= 1);
  assert.ok(driftResult.progress.leafLstatCompletions <= driftResult.progress.leafLstatAttempts);
  assert.equal(driftGuardCalls, 1);

  const terminalDriftFixture = makeFixture();
  const terminalDriftRequest = requestFor(terminalDriftFixture);
  let terminalDriftGuards = 0;
  terminalDriftRequest.guardSource = () => {
    terminalDriftGuards += 1;
    if (terminalDriftGuards === 1) fs.writeFileSync(terminalDriftFixture.terminalPath, "terminal changed during guard\n");
  };
  const terminalDriftResult = expectFailure(terminalDriftRequest);
  assert.ok(terminalDriftResult.progress.leafLstatAttempts >= 1);
  assert.equal(terminalDriftGuards, 1);
});

test("preserves a trusted pre-guard error before any leaf I/O", () => {
  const fixture = makeFixture();
  fs.unlinkSync(fixture.aliasPath);
  const sentinel = new Error("trusted guard stopped inspection");
  const result = expectFailure(requestFor(fixture, { guardSource: () => { throw sentinel; } }));
  assert.equal(result.error, sentinel);
  assert.deepEqual(result.progress, {
    leafLstatAttempts: 0,
    leafLstatCompletions: 0,
    readlinkAttempts: 0,
    readlinkCompletions: 0,
    guardAttempts: 1,
    guardCompletions: 0,
    literalBytes: 0,
  });
  assert.equal(Object.isFrozen(sentinel), false);
});

test("rejects malformed request records, unsafe paths, and byte-budget violations before guard callbacks", () => {
  let guardCalls = 0;
  const baseFixture = makeFixture();
  const baseRequest = requestFor(baseFixture, { guardSource: () => { guardCalls += 1; } });
  const malformed = [];

  const badPath = clone(baseRequest);
  badPath.alias.path = baseFixture.root + "/alias/../alias";
  malformed.push(badPath);

  const badIdentity = clone(baseRequest);
  badIdentity.alias.identity.extra = "unexpected";
  malformed.push(badIdentity);

  const badBudget = clone(baseRequest);
  badBudget.byteBudget = Buffer.byteLength(baseFixture.literalTarget, "utf8") - 1;
  malformed.push(badBudget);

  const overlongLiteral = clone(baseRequest);
  overlongLiteral.alias.literalTarget = "x".repeat(197);
  malformed.push(overlongLiteral);

  const unknownKey = clone(baseRequest);
  unknownKey.extra = true;
  malformed.push(unknownKey);

  const symbolKey = clone(baseRequest);
  symbolKey[Symbol("extra")] = true;
  malformed.push(symbolKey);

  let getterCalls = 0;
  const getterRequest = clone(baseRequest);
  Object.defineProperty(getterRequest.alias, "literalTarget", {
    enumerable: true,
    get() {
      getterCalls += 1;
      return baseFixture.literalTarget;
    },
  });
  malformed.push(getterRequest);

  let proxyTrapCalls = 0;
  malformed.push(new Proxy(clone(baseRequest), {
    ownKeys() { proxyTrapCalls += 1; throw new Error("proxy trap must not run"); },
    getOwnPropertyDescriptor() { proxyTrapCalls += 1; throw new Error("proxy trap must not run"); },
    getPrototypeOf() { proxyTrapCalls += 1; throw new Error("proxy trap must not run"); },
  }));

  for (const request of malformed) {
    const result = expectFailure(request);
    assert.deepEqual(result.progress, {
      leafLstatAttempts: 0,
      leafLstatCompletions: 0,
      readlinkAttempts: 0,
      readlinkCompletions: 0,
      guardAttempts: 0,
      guardCompletions: 0,
      literalBytes: 0,
    });
  }
  assert.equal(guardCalls, 0);
  assert.equal(proxyTrapCalls, 0);
  assert.equal(getterCalls, 0);
});
