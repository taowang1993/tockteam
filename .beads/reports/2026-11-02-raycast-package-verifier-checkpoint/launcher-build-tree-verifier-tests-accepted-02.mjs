export function registerTreeVerifierTests({ test, assert, createInventoryTreeVerifier }) {
  const DIR = 0o40700, FILE = 0o100600, LINK = 0o120777;
  const HA = 'a'.repeat(64), HB = 'b'.repeat(64);
  const ident = (mode, size, ino, uid = 501, version = 1) => ({
    dev: '9', ino: String(ino), uid: String(uid), mode: String(mode), size: String(size),
    mtimeNs: String(100000 + ino + version), ctimeNs: String(200000 + ino + version),
  });
  const opts = (patch = {}) => ({
    root: 'tree', uid: 501, expectedEntries: 4, expectedFiles: 1,
    expectedDirectories: 2, expectedSymlinks: 1, expectedFileBytes: 1, ...patch,
  });
  const fileOpts = (patch = {}) => opts({
    expectedEntries: 2, expectedFiles: 1, expectedDirectories: 1,
    expectedSymlinks: 0, expectedFileBytes: 1, ...patch,
  });
  const mixedRows = () => [
    { path: 'tree', directory: true, mode: DIR },
    { path: 'tree/a', bytes: 1, sha256: HA, mode: FILE },
    { path: 'tree/b', directory: true, mode: DIR },
    { path: 'tree/b/c', symlink: '../a', mode: LINK },
  ];
  const counts = { entries: 4, files: 1, directories: 2, symlinks: 1, fileBytes: 1 };
  const stats = (c, postReadVerified) => ({ ...c, postReadVerified });
  function equalStats(value, expected) {
    assert.deepStrictEqual(Object.fromEntries(Object.keys(expected).map(key => [key, value[key]])), expected);
    assert.match(value.metadataSha256, /^[a-f0-9]{64}$/);
  }
  const plain = value => JSON.parse(JSON.stringify(value));
  const feed = (v, rs) => { for (const row of rs) assert.strictEqual(v.consume(row), undefined); };

  function makeTree(config = {}) {
    const nodes = new Map(), calls = [];
    nodes.set('tree', {
      type: 'dir', id: ident(config.rootMode ?? DIR, 0, 1, config.rootUid ?? 501, config.rootVersion ?? 1),
      children: [...(config.rootNames ?? ['b', 'a'])],
    });
    nodes.set('tree/a', {
      type: config.fileType ?? 'file',
      id: ident(config.fileMode ?? FILE, config.fileBytes ?? 1, 2, config.fileUid ?? 501, config.fileVersion ?? 1),
      sha256: config.fileHash ?? HA,
    });
    nodes.set('tree/b', {
      type: 'dir', id: ident(config.bMode ?? DIR, 0, 3, config.bUid ?? 501, config.bVersion ?? 1),
      children: [...(config.bNames ?? ['c'])],
    });
    nodes.set('tree/b/c', {
      type: 'link', id: ident(config.linkMode ?? LINK, 0, 4), target: config.linkTarget ?? '../a',
    });
    const ports = {
      stat(path) {
        calls.push({ op: 'stat', path });
        if (config.beforeStat) config.beforeStat(path, nodes);
        const node = nodes.get(path);
        if (!node) throw new Error('unknown stat path: ' + path);
        return config.statResult ? config.statResult(path, node) : { ...node.id };
      },
      names(path, limit) {
        calls.push({ op: 'names', path, limit });
        if (config.beforeNames) config.beforeNames(path, nodes);
        const node = nodes.get(path);
        if (!node || node.type !== 'dir') throw new Error('not a directory: ' + path);
        return { names: [...node.children], complete: true };
      },
      readLink(path) {
        calls.push({ op: 'readLink', path });
        const node = nodes.get(path);
        if (!node || node.type !== 'link') throw new Error('not a symlink: ' + path);
        return node.target;
      },
      hashFile(path, exactBytes, expectedIdentity) {
        calls.push({ op: 'hashFile', path, exactBytes });
        if (config.onHash) config.onHash(path, exactBytes, expectedIdentity, nodes);
        const node = nodes.get(path);
        if (!node || node.type !== 'file') throw new Error('not a regular file: ' + path);
        return { sha256: config.hashResult ?? node.sha256, identity: config.hashIdentity ? { ...config.hashIdentity } : { ...node.id } };
      },
    };
    return { nodes, calls, ports };
  }

  test('validates mixed rows in sorted depth-first order and post-read', () => {
    const f = makeTree(), v = createInventoryTreeVerifier(f.ports, opts());
    feed(v, mixedRows());
    const done = v.finish();
    equalStats(done, stats(counts, false));
    assert.ok(Object.isFrozen(done));
    assert.strictEqual(v.finish(), done);
    const post = v.verifyPostRead();
    equalStats(post, stats(counts, true));
    assert.ok(Object.isFrozen(post));
    assert.strictEqual(v.verifyPostRead(), post);
    assert.deepStrictEqual(f.calls.filter(x => x.op === 'hashFile').map(x => x.path), ['tree/a']);
  });

  test('accepts an empty root directory with zero files and bytes', () => {
    const f = makeTree({ rootNames: [] });
    const v = createInventoryTreeVerifier(f.ports, opts({
      expectedEntries: 1, expectedFiles: 0, expectedDirectories: 1, expectedSymlinks: 0, expectedFileBytes: 0,
    }));
    v.consume({ path: 'tree', directory: true, mode: DIR });
    equalStats(v.finish(), stats({ entries: 1, files: 0, directories: 1, symlinks: 0, fileBytes: 0 }, false));
    equalStats(v.verifyPostRead(), stats({ entries: 1, files: 0, directories: 1, symlinks: 0, fileBytes: 0 }, true));
    assert.strictEqual(f.calls.some(x => x.op === 'hashFile'), false);
  });

  test('counts and hashes a zero-byte regular file', () => {
    const f = makeTree({ rootNames: ['a'], fileBytes: 0 });
    const v = createInventoryTreeVerifier(f.ports, fileOpts({ expectedFileBytes: 0 }));
    feed(v, [
      { path: 'tree', directory: true, mode: DIR },
      { path: 'tree/a', bytes: 0, sha256: HA, mode: FILE },
    ]);
    equalStats(v.finish(), stats({ entries: 2, files: 1, directories: 1, symlinks: 0, fileBytes: 0 }, false));
    assert.deepStrictEqual(f.calls.filter(x => x.op === 'hashFile'), [{ op: 'hashFile', path: 'tree/a', exactBytes: 0 }]);
  });

  test('sorts siblings by UTF-16 code units rather than locale or UTF-8 bytes', () => {
    const names = ['é', 'Z', '😀', 'Å', 'a', '\uE000'];
    const sorted = ['Z', 'a', 'Å', 'é', '😀', '\uE000'];
    const f = makeTree({ rootNames: [...names].reverse() });
    f.nodes.get('tree').children = [...names].reverse();
    for (let i = 0; i < names.length; i += 1) {
      f.nodes.set('tree/' + names[i], { type: 'file', id: ident(FILE, 0, 20 + i), sha256: HA });
    }
    const v = createInventoryTreeVerifier(f.ports, opts({
      expectedEntries: 1 + names.length, expectedFiles: names.length,
      expectedDirectories: 1, expectedSymlinks: 0, expectedFileBytes: 0,
    }));
    feed(v, [
      { path: 'tree', directory: true, mode: DIR },
      ...sorted.map(name => ({ path: 'tree/' + name, bytes: 0, sha256: HA, mode: FILE })),
    ]);
    assert.strictEqual(v.finish().files, names.length);
  });

  test('rejects a wrong root before statting that path', () => {
    const f = makeTree(), v = createInventoryTreeVerifier(f.ports, opts());
    assert.throws(() => v.consume({ path: 'other', directory: true, mode: DIR }));
    assert.strictEqual(f.calls.some(x => x.op === 'stat' && x.path === 'other'), false);
  });

  test('rejects absolute, traversal, and non-normalized paths before stat', () => {
    for (const path of ['/tree/a', 'tree/../a', 'tree//a', 'tree/./a']) {
      const f = makeTree(), v = createInventoryTreeVerifier(f.ports, opts());
      assert.throws(() => v.consume({ path, directory: true, mode: DIR }));
      assert.strictEqual(f.calls.some(x => x.op === 'stat' && x.path === path), false);
    }
  });

  test('rejects malformed row shapes before stat or hashing', () => {
    const bad = [
      null, {}, { path: 'tree/a', directory: true, mode: DIR },
      { path: 'tree/a', bytes: 1, sha256: 'bad', mode: FILE },
      { path: 'tree/a', symlink: '../a', mode: LINK },
      { path: 'tree/a', directory: true, bytes: 1, mode: DIR },
    ];
    for (const row of bad) {
      const f = makeTree(), v = createInventoryTreeVerifier(f.ports, opts());
      assert.throws(() => v.consume(row));
      assert.strictEqual(f.calls.some(x => x.op === 'stat' || x.op === 'hashFile'), false);
    }
  });

  test('rejects invalid counts, root, and UID options before port calls', () => {
    const invalid = [
      { expectedEntries: 0 }, { expectedEntries: 300001 }, { expectedFiles: -1 },
      { expectedDirectories: 0 }, { expectedSymlinks: -1 }, { expectedFileBytes: -1 },
      { expectedEntries: 4, expectedFiles: 1, expectedDirectories: 1, expectedSymlinks: 1 },
      { root: '../tree' }, { root: '/tree' }, { uid: -1 },
      { maxNameBytes: 0 }, { maxActiveNameBytes: 0 }, { maxDepth: 0 }, { maxPathBytes: 0 },
    ];
    for (const patch of invalid) {
      const f = makeTree();
      assert.throws(() => createInventoryTreeVerifier(f.ports, opts(patch)));
      assert.strictEqual(f.calls.length, 0);
    }
  });

  test('rejects an extra actual child at finish', () => {
    const f = makeTree({ rootNames: ['z', 'a'] });
    f.nodes.set('tree/z', { type: 'file', id: ident(FILE, 1, 8), sha256: HA });
    const v = createInventoryTreeVerifier(f.ports, fileOpts());
    assert.throws(() => {
      feed(v, [
        { path: 'tree', directory: true, mode: DIR },
        { path: 'tree/a', bytes: 1, sha256: HA, mode: FILE },
      ]);
      v.finish();
    });
    assert.strictEqual(f.calls.some(x => x.op === 'stat' && x.path === 'tree/z'), false);
    assert.strictEqual(f.calls.some(x => x.op === 'hashFile' && x.path === 'tree/z'), false);
  });

  test('rejects a declared child absent from names before statting that child', () => {
    const f = makeTree({ rootNames: [] }), v = createInventoryTreeVerifier(f.ports, fileOpts());
    v.consume({ path: 'tree', directory: true, mode: DIR });
    assert.throws(() => v.consume({ path: 'tree/a', bytes: 1, sha256: HA, mode: FILE }));
    assert.strictEqual(f.calls.some(x => x.op === 'stat' && x.path === 'tree/a'), false);
    assert.strictEqual(f.calls.some(x => x.op === 'hashFile'), false);
  });

  test('rejects an expected byte-total mismatch at finish', () => {
    const f = makeTree({ rootNames: ['a'] });
    const v = createInventoryTreeVerifier(f.ports, fileOpts({ expectedFileBytes: 2 }));
    feed(v, [
      { path: 'tree', directory: true, mode: DIR },
      { path: 'tree/a', bytes: 1, sha256: HA, mode: FILE },
    ]);
    assert.throws(() => v.finish());
  });

  test('rejects wrong entry type before hashing', () => {
    const f = makeTree({ rootNames: ['a'], fileType: 'dir', fileMode: DIR });
    const v = createInventoryTreeVerifier(f.ports, fileOpts());
    v.consume({ path: 'tree', directory: true, mode: DIR });
    assert.throws(() => v.consume({ path: 'tree/a', bytes: 1, sha256: HA, mode: FILE }));
    assert.strictEqual(f.calls.some(x => x.op === 'hashFile'), false);
  });

  test('rejects wrong mode before hashing', () => {
    const f = makeTree({ rootNames: ['a'], fileMode: 0o100644 });
    const v = createInventoryTreeVerifier(f.ports, fileOpts());
    v.consume({ path: 'tree', directory: true, mode: DIR });
    assert.throws(() => v.consume({ path: 'tree/a', bytes: 1, sha256: HA, mode: FILE }));
    assert.strictEqual(f.calls.some(x => x.op === 'hashFile'), false);
  });

  test('rejects wrong size before hashing', () => {
    const f = makeTree({ rootNames: ['a'], fileBytes: 2 });
    const v = createInventoryTreeVerifier(f.ports, fileOpts());
    v.consume({ path: 'tree', directory: true, mode: DIR });
    assert.throws(() => v.consume({ path: 'tree/a', bytes: 1, sha256: HA, mode: FILE }));
    assert.strictEqual(f.calls.some(x => x.op === 'hashFile'), false);
  });

  test('rejects wrong owner UID before hashing', () => {
    const f = makeTree({ rootNames: ['a'], fileUid: 502 });
    const v = createInventoryTreeVerifier(f.ports, fileOpts());
    v.consume({ path: 'tree', directory: true, mode: DIR });
    assert.throws(() => v.consume({ path: 'tree/a', bytes: 1, sha256: HA, mode: FILE }));
    assert.strictEqual(f.calls.some(x => x.op === 'hashFile'), false);
  });

  test('rejects a mismatched file digest', () => {
    const f = makeTree({ rootNames: ['a'] }), v = createInventoryTreeVerifier(f.ports, fileOpts());
    v.consume({ path: 'tree', directory: true, mode: DIR });
    assert.throws(() => v.consume({ path: 'tree/a', bytes: 1, sha256: HB, mode: FILE }));
    assert.strictEqual(f.calls.filter(x => x.op === 'hashFile').length, 1);
  });

  test('rejects a hash result with a different opened-file identity', () => {
    const f = makeTree({ rootNames: ['a'] });
    const ports = { ...f.ports, hashFile(path, exactBytes) {
      f.calls.push({ op: 'hashFile', path, exactBytes });
      return { sha256: HA, identity: ident(FILE, 1, 2, 501, 9) };
    }};
    const v = createInventoryTreeVerifier(ports, fileOpts());
    v.consume({ path: 'tree', directory: true, mode: DIR });
    assert.throws(() => v.consume({ path: 'tree/a', bytes: 1, sha256: HA, mode: FILE }));
  });

  test('checks symlink targets without hashing links', () => {
    const f = makeTree({ rootNames: ['c'] });
    f.nodes.set('tree/c', { type: 'link', id: ident(LINK, 0, 5), target: 'changed-target' });
    const v = createInventoryTreeVerifier(f.ports, fileOpts({
      expectedEntries: 2, expectedFiles: 0, expectedDirectories: 1,
      expectedSymlinks: 1, expectedFileBytes: 0,
    }));
    v.consume({ path: 'tree', directory: true, mode: DIR });
    assert.throws(() => v.consume({ path: 'tree/c', symlink: '../a', mode: LINK }));
    assert.strictEqual(f.calls.some(x => x.op === 'readLink' && x.path === 'tree/c'), true);
    assert.strictEqual(f.calls.some(x => x.op === 'hashFile'), false);
  });

  test('checks active ancestor identity before a leaf hash', () => {
    const f = makeTree({ rootNames: ['a'] }), v = createInventoryTreeVerifier(f.ports, fileOpts());
    v.consume({ path: 'tree', directory: true, mode: DIR });
    f.nodes.get('tree').id = ident(DIR, 0, 1, 501, 2);
    assert.throws(() => v.consume({ path: 'tree/a', bytes: 1, sha256: HA, mode: FILE }));
    assert.strictEqual(f.calls.some(x => x.op === 'hashFile'), false);
  });

  test('checks active ancestor identity after a leaf hash', () => {
    const f = makeTree({ rootNames: ['a'] });
    const ports = { ...f.ports, hashFile(path, exactBytes) {
      f.calls.push({ op: 'hashFile', path, exactBytes });
      f.nodes.get('tree').id = ident(DIR, 0, 1, 501, 2);
      return { sha256: HA, identity: { ...f.nodes.get(path).id } };
    }};
    const v = createInventoryTreeVerifier(ports, fileOpts());
    v.consume({ path: 'tree', directory: true, mode: DIR });
    assert.throws(() => v.consume({ path: 'tree/a', bytes: 1, sha256: HA, mode: FILE }));
  });

  test('snapshots full7 before a port mutates its returned stat object', () => {
    const f = makeTree({ rootNames: ['a'] });
    let lastFileStat;
    const ports = {
      ...f.ports,
      stat(path) {
        f.calls.push({ op: 'stat', path });
        const returned = { ...f.nodes.get(path).id };
        if (path === 'tree/a') lastFileStat = returned;
        return returned;
      },
      hashFile(path, exactBytes, expectedIdentity) {
        f.calls.push({ op: 'hashFile', path, exactBytes });
        assert.notStrictEqual(expectedIdentity, lastFileStat);
        assert.deepStrictEqual(expectedIdentity, ident(FILE, 1, 2));
        lastFileStat.ctimeNs = 'mutated-after-return';
        return { sha256: HA, identity: ident(FILE, 1, 2) };
      },
    };
    const v = createInventoryTreeVerifier(ports, fileOpts());
    feed(v, [
      { path: 'tree', directory: true, mode: DIR },
      { path: 'tree/a', bytes: 1, sha256: HA, mode: FILE },
    ]);
    equalStats(v.finish(), stats({ entries: 2, files: 1, directories: 1, symlinks: 0, fileBytes: 1 }, false));
  });

  test('rejects a changed symlink target during post-read', () => {
    const f = makeTree(), v = createInventoryTreeVerifier(f.ports, opts());
    feed(v, mixedRows()); v.finish();
    f.nodes.get('tree/b/c').target = 'changed';
    assert.throws(() => v.verifyPostRead());
  });

  test('rejects changed names before statting an added unknown child', () => {
    const f = makeTree(), v = createInventoryTreeVerifier(f.ports, opts());
    feed(v, mixedRows()); v.finish();
    f.nodes.get('tree').children.push('unknown');
    assert.throws(() => v.verifyPostRead());
    assert.strictEqual(f.calls.some(x => x.op === 'stat' && x.path === 'tree/unknown'), false);
    assert.strictEqual(f.calls.some(x => x.op === 'hashFile' && x.path === 'tree/unknown'), false);
  });

  test('rejects a changed child identity during post-read', () => {
    const f = makeTree(), v = createInventoryTreeVerifier(f.ports, opts());
    feed(v, mixedRows()); v.finish();
    f.nodes.get('tree/a').id = ident(FILE, 1, 2, 501, 3);
    assert.throws(() => v.verifyPostRead());
  });

  test('rejects a changed directory identity during post-read', () => {
    const f = makeTree(), v = createInventoryTreeVerifier(f.ports, opts());
    feed(v, mixedRows()); v.finish();
    f.nodes.get('tree/b').id = ident(DIR, 0, 3, 501, 4);
    assert.throws(() => v.verifyPostRead());
  });

  test('does not retain caller-owned rows after consume', () => {
    const f = makeTree(), v = createInventoryTreeVerifier(f.ports, opts());
    const input = mixedRows();
    for (const row of input) {
      v.consume(row);
      row.path = 'mutated/outside';
      if (row.sha256) row.sha256 = HB;
      if (row.symlink) row.symlink = 'changed';
    }
    equalStats(v.finish(), stats(counts, false));
    equalStats(v.verifyPostRead(), stats(counts, true));
  });

  test('finish and post-read are idempotent; consume after finish is sticky', () => {
    const f = makeTree(), v = createInventoryTreeVerifier(f.ports, opts());
    feed(v, mixedRows());
    const done = v.finish(), post = v.verifyPostRead();
    assert.strictEqual(v.finish(), done);
    assert.strictEqual(v.verifyPostRead(), post);
    let first;
    try { v.consume({ path: 'tree/x', directory: true, mode: DIR }); } catch (error) { first = error; }
    assert.ok(first);
    assert.throws(() => v.finish(), error => error === first);
    assert.throws(() => v.verifyPostRead(), error => error === first);
  });

  test('the first failure stays sticky across consume, finish, and post-read', () => {
    const f = makeTree(), v = createInventoryTreeVerifier(f.ports, opts());
    let first;
    try { v.consume({ path: 'outside', directory: true, mode: DIR }); } catch (error) { first = error; }
    assert.ok(first);
    assert.throws(() => v.consume({ path: 'tree', directory: true, mode: DIR }), error => error === first);
    assert.throws(() => v.finish(), error => error === first);
    assert.throws(() => v.verifyPostRead(), error => error === first);
  });

  test('post-read before finish fails and stays sticky', () => {
    const f = makeTree(), v = createInventoryTreeVerifier(f.ports, opts());
    let first;
    try { v.verifyPostRead(); } catch (error) { first = error; }
    assert.ok(first);
    assert.throws(() => v.finish(), error => error === first);
    assert.throws(() => v.consume({ path: 'tree', directory: true, mode: DIR }), error => error === first);
  });

  test('bounds individual name bytes before statting a child', () => {
    const f = makeTree({ rootNames: ['aa'] }), v = createInventoryTreeVerifier(f.ports, fileOpts({ maxNameBytes: 1 }));
    assert.throws(() => v.consume({ path: 'tree', directory: true, mode: DIR }));
    assert.strictEqual(f.calls.some(x => x.op === 'stat' && x.path === 'tree/aa'), false);
  });

  test('counts UTF-8 bytes in the active name-memory bound', () => {
    const f = makeTree({ rootNames: ['é'] }), v = createInventoryTreeVerifier(f.ports, fileOpts({ maxActiveNameBytes: 1 }));
    assert.throws(() => v.consume({ path: 'tree', directory: true, mode: DIR }));
    assert.strictEqual(f.calls.some(x => x.op === 'stat' && x.path === 'tree/é'), false);
  });

  test('bounds combined name storage across active directory cursors', () => {
    const f = makeTree({ rootNames: ['b','z'], bNames: ['aa','bb'] });
    const v = createInventoryTreeVerifier(f.ports, opts({
      expectedEntries: 5, expectedFiles: 3, expectedDirectories: 2, expectedSymlinks: 0, expectedFileBytes: 0,
      maxActiveNameBytes: 4,
    }));
    v.consume({ path: 'tree', directory: true, mode: DIR });
    assert.throws(() => v.consume({ path: 'tree/b', directory: true, mode: DIR }));
    assert.strictEqual(f.calls.some(x => x.op === 'stat' && x.path.startsWith('tree/b/')), false);
  });

  test('rejects duplicate or invalid names without opening them', () => {
    for (const names of [['a','a'], ['..'], ['a/b'], [''], ['\u0000'], ['\uD800']]) {
      const f = makeTree({ rootNames: names }), v = createInventoryTreeVerifier(f.ports, opts());
      assert.throws(() => v.consume({ path: 'tree', directory: true, mode: DIR }));
      assert.strictEqual(f.calls.some(x => x.op === 'hashFile'), false);
    }
  });

  test('rejects out-of-order expected rows before statting that candidate', () => {
    const f = makeTree(), v = createInventoryTreeVerifier(f.ports, opts());
    v.consume({ path: 'tree', directory: true, mode: DIR });
    assert.throws(() => v.consume({ path: 'tree/b', directory: true, mode: DIR }));
    assert.strictEqual(f.calls.some(x => x.op === 'stat' && x.path === 'tree/b'), false);
  });

  test('snapshots constructor options before later caller mutation', () => {
    const f = makeTree(), options = opts(), v = createInventoryTreeVerifier(f.ports, options);
    options.root = 'outside'; options.expectedFiles = 0; options.expectedEntries = 1;
    feed(v, mixedRows());
    equalStats(v.finish(), stats(counts, false));
    equalStats(v.verifyPostRead(), stats(counts, true));
  });

  test('rejects partial or ambiguous directory listings without an EOF seal', () => {
    for (const listing of [
      ['a'],
      { names: ['a'] },
      { names: ['a'], complete: false },
      { names: ['a'], complete: 1 },
    ]) {
      const f = makeTree({ rootNames: ['a'] });
      const ports = { ...f.ports, names() { return listing; } };
      const v = createInventoryTreeVerifier(ports, fileOpts());
      assert.throws(() => v.consume({ path: 'tree', directory: true, mode: DIR }));
      assert.strictEqual(f.calls.some(call => call.op === 'hashFile'), false);
    }
  });
}
