import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { after, test, type TestContext } from 'node:test'
import { build, stop } from 'esbuild'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'
import { createUserRaycastBuildRecoveryOwner, type UserRaycastBuildRecoveryOwner } from '../src/user-raycast-build-recovery-owner.ts'

after(() => stop())
function fixture(t: TestContext) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-removal-failures-'))), owners: UserRaycastBuildRecoveryOwner[] = []
  t.after(async () => { for (const owner of owners) await owner.close(); rmSync(root, { recursive: true, force: true }) })
  const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary'), workerPath = join(root, 'build-recovery-worker.mjs')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'd'.repeat(64), command: 'run', title: 'Removal Failure Fixture' }); lease.release()
  mkdirSync(join(lease.workspace, 'nested'), { mode: 0o700 }); writeFileSync(join(lease.workspace, 'nested', 'data'), 'preserve fixture data')
  const children: ChildProcess[] = [], claim = store.claimRecovery(store.inspectRecovery(lease.id))
  const owner = () => {
    const selected = createUserRaycastBuildRecoveryOwner({ nodePath: process.execPath, workerPath, registryRoot, temporaryRoot, store,
      launch: (file, args, options) => { const child = spawn(file, args, options); children.push(child); return child },
    })
    owners.push(selected); return selected
  }
  const holding = (actorId: string) => join(temporaryRoot, `tockteam-raycast-quarantine-v1-${lease.id}-${actorId}`)
  return { root, registryRoot, temporaryRoot, workerPath, store, lease, claim, children, owner, holding }
}

async function instrument(f: ReturnType<typeof fixture>, body: string) {
  const shim = `import * as native from 'node:fs';\nimport { dirname, resolve } from 'node:path';\nexport * from 'node:fs';\nconst source = ${JSON.stringify(f.lease.workspace)};\n${body}\n`
  const built = await build({ entryPoints: [fileURLToPath(new URL('../src/user-raycast-build-recovery-worker.ts', import.meta.url))], bundle: true, write: false,
    platform: 'node', format: 'esm', target: 'node24', logLevel: 'silent', plugins: [{ name: 'private-first-party-fs-proof', setup(ctx) {
      ctx.onResolve({ filter: /^node:fs$/ }, args => args.namespace === 'private-fs-proof' ? { path: 'node:fs', external: true } : { path: 'fs', namespace: 'private-fs-proof' })
      ctx.onLoad({ filter: /^fs$/, namespace: 'private-fs-proof' }, () => ({ contents: shim, loader: 'js' }))
    } }] })
  writeFileSync(f.workerPath, built.outputFiles![0]!.contents, { flag: 'wx', mode: 0o600 })
}

test('every completed data directory is synced after its last unlink before its removal', async t => {
  const f = fixture(t), witness = join(f.root, 'missing-sync.json')
  await instrument(f, `
    let moved;
    const synced = new Set();
    const key = stat => String(stat.dev) + ':' + String(stat.ino);
    const invalidate = path => synced.delete(key(native.lstatSync(path, { bigint: true })));
    export const renameSync = (from, to) => {
      native.renameSync(from, to);
      if (from === source) moved = to;
      invalidate(dirname(from)); invalidate(dirname(to));
    };
    export const fsyncSync = fd => { native.fsyncSync(fd); synced.add(key(native.fstatSync(fd, { bigint: true }))); };
    export const unlinkSync = path => { native.unlinkSync(path); invalidate(dirname(resolve(path))); };
    export const rmdirSync = path => {
      const target = resolve(path);
      if (moved && (target === moved || target.startsWith(moved + '/')) && !synced.has(key(native.lstatSync(path, { bigint: true })))) {
        native.writeFileSync(${JSON.stringify(witness)}, JSON.stringify({ event: 'missing-directory-sync' }), { flag: 'wx', mode: 0o600 });
        throw Error('A completed data directory was not synced before rmdir');
      }
      native.rmdirSync(path); invalidate(dirname(target));
    };
  `)
  const result = await f.owner().remove(f.claim).catch(cause => {
    assert.equal(JSON.parse(readFileSync(witness, 'utf8')).event, 'missing-directory-sync')
    throw Error('A completed data directory was not synced before rmdir', { cause })
  })
  assert.equal(result.state, 'removed'); assert.equal(existsSync(f.lease.workspace), false)
  assert.equal(existsSync(f.holding(result.actorId)), false)
  assert.equal(f.children.length, 1); assert.equal(f.children[0]!.exitCode, 0)
  assert.equal(existsSync(witness), false)
  f.claim.assertRemoved(); f.claim.cancel()
})
