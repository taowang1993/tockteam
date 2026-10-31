import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { after, test, type TestContext } from 'node:test'
import { build, stop } from 'esbuild'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'
import { createUserRaycastBuildRecoveryOwner, type UserRaycastBuildRecoveryOwner } from '../src/user-raycast-build-recovery-owner.ts'

after(() => stop())

function fixture(t: TestContext) {
  const root = join(realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-removal-custody-'))))
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary'), workerPath = join(root, 'build-recovery-worker.mjs')
  let owner: UserRaycastBuildRecoveryOwner | undefined, probeCalls = 0
  const children: ChildProcess[] = [], closed = new WeakSet<ChildProcess>()
  t.after(async () => { await owner?.close(); rmSync(root, { recursive: true, force: true }) })
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'd'.repeat(64), command: 'run', title: 'Removal Custody Fixture' }); lease.release()
  mkdirSync(join(lease.workspace, 'nested'), { mode: 0o700 })
  writeFileSync(join(lease.workspace, 'nested', 'data'), 'preserve fixture data')
  const claim = store.claimRecovery(store.inspectRecovery(lease.id))
  const holding = (actorId: string) => join(temporaryRoot, `tockteam-raycast-quarantine-v1-${lease.id}-${actorId}`)
  const evidence = () => {
    const row = JSON.parse(readFileSync(join(registryRoot, `recovery-actor-${lease.id}`, 'intent.json'), 'utf8')) as { id: string }
    return row.id
  }
  const makeOwner = () => {
    if (owner) return owner
    owner = createUserRaycastBuildRecoveryOwner({ nodePath: process.execPath, workerPath, registryRoot, temporaryRoot, store,
      probe: () => { probeCalls++; throw Error('The released fixture has no recorded process identifiers') },
      launch: (file, args, options) => { const child = spawn(file, args, options); children.push(child); child.once('close', () => closed.add(child)); return child },
    })
    return owner
  }
  return { root, registryRoot, temporaryRoot, workerPath, store, lease, claim, children, closed, holding, evidence, owner: makeOwner, probeCalls: () => probeCalls }
}

/** Replaces node:fs only inside the private bundled worker; source paths are captured as strings without reading them. */
async function instrument(f: ReturnType<typeof fixture>, body: string) {
  const shim = `import * as native from 'node:fs';\nimport { dirname, resolve, join } from 'node:path';\nexport * from 'node:fs';\nconst source = ${JSON.stringify(f.lease.workspace)};\n${body}\n`
  const built = await build({ entryPoints: [fileURLToPath(new URL('../src/user-raycast-build-recovery-worker.ts', import.meta.url))], bundle: true, write: false,
    platform: 'node', format: 'esm', target: 'node24', logLevel: 'silent', plugins: [{ name: 'private-custody-fault-fixture', setup(ctx) {
      ctx.onResolve({ filter: /^node:fs$/ }, args => args.namespace === 'private-custody-fs' ? { path: 'node:fs', external: true } : { path: 'fs', namespace: 'private-custody-fs' })
      ctx.onLoad({ filter: /^fs$/, namespace: 'private-custody-fs' }, () => ({ contents: shim, loader: 'js' }))
    } }] })
  writeFileSync(f.workerPath, built.outputFiles![0]!.contents, { flag: 'wx', mode: 0o600 })
}

async function assertChildClosed(f: ReturnType<typeof fixture>) {
  assert.equal(f.children.length, 1)
  assert.equal(f.closed.has(f.children[0]!), true, 'The actual fixed worker child is closed before fixture teardown')
  assert.equal(f.probeCalls(), 0)
  const directory = join(f.registryRoot, 'recovery-actor-' + f.lease.id)
  const started = JSON.parse(readFileSync(join(directory, 'started.json'), 'utf8'))
  const stopped = JSON.parse(readFileSync(join(directory, 'stopped.json'), 'utf8'))
  assert.equal(started.id, f.evidence()); assert.equal(stopped.id, started.id)
  assert.equal(started.pid, f.children[0]!.pid); assert.equal(stopped.pid, started.pid)
  assert.equal(stopped.event, 'stopped')
}

test('EXDEV before the workspace rename preserves source data and leaves any holding residue empty', async t => {
  const f = fixture(t), witness = join(f.root, 'fault-witness.json')
  await instrument(f, `
    export const renameSync = (from, to) => {
      if (from === source) {
        native.writeFileSync(${JSON.stringify(witness)}, 'rename-before-move', { flag: 'wx', mode: 0o600 });
        throw Object.assign(Error('Fixture EXDEV before move'), { code: 'EXDEV' });
      }
      return native.renameSync(from, to);
    };
  `)
  await assert.rejects(f.owner().remove(f.claim))
  const actorId = f.evidence(), holding = f.holding(actorId)
  assert.equal(readFileSync(witness, 'utf8'), 'rename-before-move')
  assert.equal(readFileSync(join(f.lease.workspace, 'nested', 'data'), 'utf8'), 'preserve fixture data')
  assert.equal(existsSync(join(f.lease.workspace, '.tockteam-build-workspace.json')), true)
  if (existsSync(holding)) assert.deepEqual(readdirSync(holding), [], 'Pre-rename residue contains no moved workspace')
  assert.throws(() => f.claim.assertUnmoved(), /ownership changed or is unavailable/u, 'A leftover holding directory is an unknown partial result')
  await assertChildClosed(f)
})

test('a rename that moves the workspace and then throws is never rolled back', async t => {
  const f = fixture(t), witness = join(f.root, 'fault-witness.json')
  await instrument(f, `
    let moved;
    export const renameSync = (from, to) => {
      native.renameSync(from, to);
      if (from === source) {
        moved = to;
        native.writeFileSync(${JSON.stringify(witness)}, JSON.stringify({ moved }), { flag: 'wx', mode: 0o600 });
        throw Error('Fixture threw after completed workspace rename');
      }
    };
  `)
  await assert.rejects(f.owner().remove(f.claim))
  const actorId = f.evidence(), holding = f.holding(actorId), moved = join(holding, 'workspace')
  assert.equal(JSON.parse(readFileSync(witness, 'utf8')).moved, moved)
  assert.equal(existsSync(f.lease.workspace), false)
  assert.equal(readFileSync(join(moved, 'nested', 'data'), 'utf8'), 'preserve fixture data')
  assert.equal(existsSync(join(moved, '.tockteam-build-workspace.json')), true)
  assert.throws(() => f.claim.assertUnmoved(), /ownership changed or is unavailable/u)
  await assertChildClosed(f)
})

test('the first fsync failure after a completed rename preserves the moved tree without rollback', async t => {
  const f = fixture(t), witness = join(f.root, 'fault-witness.json')
  await instrument(f, `
    let moved;
    export const renameSync = (from, to) => { native.renameSync(from, to); if (from === source) moved = to; };
    export const fsyncSync = fd => {
      if (moved) {
        native.writeFileSync(${JSON.stringify(witness)}, moved, { flag: 'wx', mode: 0o600 });
        throw Error('Fixture fsync failed after rename');
      }
      return native.fsyncSync(fd);
    };
  `)
  await assert.rejects(f.owner().remove(f.claim))
  const moved = readFileSync(witness, 'utf8')
  assert.equal(existsSync(f.lease.workspace), false)
  assert.equal(readFileSync(join(moved, 'nested', 'data'), 'utf8'), 'preserve fixture data')
  assert.equal(existsSync(join(moved, '.tockteam-build-workspace.json')), true)
  assert.throws(() => f.claim.assertUnmoved(), /ownership changed or is unavailable/u)
  await assertChildClosed(f)
})

test('a replacement moved root after the first data unlink is not followed or removed', async t => {
  const f = fixture(t), witness = join(f.root, 'fault-witness.json'), displaced = join(f.root, 'displaced-workspace')
  const markerBytes = readFileSync(join(f.lease.workspace, '.tockteam-build-workspace.json'))
  await instrument(f, `
    let moved, swapped = false;
    export const renameSync = (from, to) => { native.renameSync(from, to); if (from === source) moved = to; };
    export const unlinkSync = path => {
      native.unlinkSync(path);
      if (moved && !swapped && String(path) === 'data') {
        swapped = true;
        native.renameSync(moved, ${JSON.stringify(displaced)});
        native.mkdirSync(moved, { mode: 0o700 });
        native.writeFileSync(join(moved, 'replacement-canary'), 'preserve replacement');
        native.writeFileSync(${JSON.stringify(witness)}, 'root-swapped-after-unlink', { flag: 'wx', mode: 0o600 });
      }
    };
  `)
  await assert.rejects(f.owner().remove(f.claim))
  assert.equal(readFileSync(witness, 'utf8'), 'root-swapped-after-unlink')
  const actorId = f.evidence(), holding = f.holding(actorId), replacement = join(holding, 'workspace')
  assert.equal(readFileSync(join(replacement, 'replacement-canary'), 'utf8'), 'preserve replacement')
  assert.deepEqual(readFileSync(join(displaced, '.tockteam-build-workspace.json')), markerBytes)
  await assertChildClosed(f)
})

test('a foreign-device leaf stat refuses preflight before holding or data mutation', async t => {
  const f = fixture(t), witness = join(f.root, 'fault-witness.json')
  await instrument(f, `
    let injected = false;
    export const lstatSync = (path, options) => {
      const selected = native.lstatSync(path, options);
      if (!injected && String(path) === 'data' && process.cwd().startsWith(source)) {
        injected = true;
        native.writeFileSync(${JSON.stringify(witness)}, 'foreign-device-stat', { flag: 'wx', mode: 0o600 });
        return new Proxy(selected, { get(target, key) { if (key === 'dev') return target.dev + 1n; return Reflect.get(target, key, target); } });
      }
      return selected;
    };
  `)
  await assert.rejects(f.owner().remove(f.claim))
  const actorId = f.evidence()
  assert.equal(readFileSync(witness, 'utf8'), 'foreign-device-stat')
  assert.equal(readFileSync(join(f.lease.workspace, 'nested', 'data'), 'utf8'), 'preserve fixture data')
  assert.equal(existsSync(f.holding(actorId)), false)
  f.claim.assertUnmoved()
  await assertChildClosed(f)
})

test('a leaf changed after its original lstat but before unlink is preserved in the moved tree', async t => {
  const f = fixture(t), witness = join(f.root, 'fault-witness.json')
  await instrument(f, `
    let moved, changed = false;
    export const renameSync = (from, to) => { native.renameSync(from, to); if (from === source) moved = to; };
    export const lstatSync = (path, options) => {
      const selected = native.lstatSync(path, options);
      if (moved && !changed && String(path) === 'data') {
        changed = true;
        return new Proxy(selected, { get(target, key) {
          if (key === 'size') {
            native.writeFileSync(join(moved, 'nested', 'data'), 'changed after captured lstat');
            native.writeFileSync(${JSON.stringify(witness)}, 'leaf-changed', { flag: 'wx', mode: 0o600 });
          }
          return Reflect.get(target, key, target);
        } });
      }
      return selected;
    };
  `)
  await assert.rejects(f.owner().remove(f.claim))
  const actorId = f.evidence(), moved = join(f.holding(actorId), 'workspace')
  assert.equal(readFileSync(witness, 'utf8'), 'leaf-changed')
  assert.equal(readFileSync(join(moved, 'nested', 'data'), 'utf8'), 'changed after captured lstat')
  assert.equal(existsSync(join(moved, '.tockteam-build-workspace.json')), true)
  await assertChildClosed(f)
})

test('an unsupported FIFO-like stat is refused during preflight without creating holding state', async t => {
  const f = fixture(t), witness = join(f.root, 'fault-witness.json')
  await instrument(f, `
    let injected = false;
    export const lstatSync = (path, options) => {
      const selected = native.lstatSync(path, options);
      if (!injected && String(path) === 'data' && process.cwd().startsWith(source)) {
        injected = true;
        native.writeFileSync(${JSON.stringify(witness)}, 'unsupported-file-kind', { flag: 'wx', mode: 0o600 });
        return new Proxy(selected, { get(target, key) {
          if (key === 'mode') return (target.mode & ~0o170000n) | 0o010000n;
          return Reflect.get(target, key, target);
        } });
      }
      return selected;
    };
  `)
  await assert.rejects(f.owner().remove(f.claim))
  const actorId = f.evidence()
  assert.equal(readFileSync(witness, 'utf8'), 'unsupported-file-kind')
  assert.equal(readFileSync(join(f.lease.workspace, 'nested', 'data'), 'utf8'), 'preserve fixture data')
  assert.equal(existsSync(f.holding(actorId)), false)
  f.claim.assertUnmoved()
  await assertChildClosed(f)
})
