import fs from 'node:fs';
import path from 'node:path';

const TUPLE_KEYS = ['dev', 'ino', 'mode', 'size', 'mtimeNs', 'ctimeNs'];

function statTuple(stat) {
  return TUPLE_KEYS.map((key) => stat[key]);
}

function expectedRows(root) {
  return fs.readdirSync(root).sort().map((name) => {
    const stat = fs.lstatSync(path.join(root, name), { bigint: true });
    return [name, ...statTuple(stat)];
  });
}

function assert(condition, message) {
  if (!condition) throw new Error(`directory enumeration check failed: ${message}`);
}

function sameRows(actual, expected) {
  if (!Array.isArray(actual) || actual.length !== expected.length) return false
  const ordered = [...actual].sort(([a], [b]) => a === b ? 0 : a < b ? -1 : 1)
  return ordered.every((row, index) =>
    Array.isArray(row) && row.length === 7 && row.every((value, column) => value === expected[index][column]));
}

function assertThrows(action, label) {
  let threw = false;
  try { action(); } catch { threw = true; }
  assert(threw, `${label} did not throw`);
}

export function checkDirectoryEnumeration(addon, stage) {
  assert(fs.realpathSync(stage) === stage && fs.lstatSync(stage).ino === 549339714, 'wrong private stage')
  const root = fs.mkdtempSync(path.join(stage, 'directory-controls-'));
  const rootInode = fs.lstatSync(root).ino;
  try {
    const files = {
      'plain.txt': 'plain',
      'run.sh': '#!/bin/sh\nexit 0\n',
      '雪-☃.txt': 'unicode',
    };
    for (const [name, contents] of Object.entries(files)) {
      fs.writeFileSync(path.join(root, name), contents, { mode: name === 'run.sh' ? 0o755 : 0o644 });
    }
    fs.mkdirSync(path.join(root, 'folder'));
    fs.symlinkSync('plain.txt', path.join(root, 'link-to-plain'));

    const parentStat = fs.lstatSync(root, { bigint: true });
    const revision = statTuple(parentStat);
    const expected = expectedRows(root);
    const relative = addon.readDirectoryRelative(root, revision, 1024);
    assert(sameRows(relative, expected), 'relative enumeration differs from exact lstat tuples');

    const bulk = addon.readDirectoryBulk(root, revision, 1024);
    assert(sameRows(bulk, expected), 'bulk enumeration differs from exact lstat tuples');

    assertThrows(() => addon.readDirectoryRelative(root, revision, 1), 'relative budget refusal');
    assertThrows(() => addon.readDirectoryBulk(root, revision, 1), 'bulk budget refusal');

    const staleRevision = statTuple(fs.lstatSync(root, { bigint: true }));
    fs.writeFileSync(path.join(root, 'added-after-snapshot'), 'new leaf');
    assertThrows(() => addon.readDirectoryRelative(root, staleRevision, 1024), 'relative stale parent revision');
    assertThrows(() => addon.readDirectoryBulk(root, staleRevision, 1024), 'bulk stale parent revision');

    return {
      entriesChecked: expected.length,
      relative: 'matched',
      bulk: bulk === undefined ? 'unavailable' : 'matched',
      refusalsChecked: 2,
      staleRevisionChecks: 2,
    };
  } finally {
    assert(fs.realpathSync(root) === root && fs.lstatSync(root).ino === rootInode, 'wrong fixture root')
    fs.rmSync(root, { recursive: true });
  }
}
