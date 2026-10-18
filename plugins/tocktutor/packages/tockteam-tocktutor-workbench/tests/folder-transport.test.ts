import assert from 'node:assert/strict'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import NoteVaultRuntime, { Config } from 'tockbot-note-runtime'
import * as workbench from '../dist/index.js'
import { TockTutorWorkbenchGateway } from '../dist/host-read.js'

test('folder transport delegates only vault-bound safe creation and retains collisions', async () => {
  const root = await mkdtemp(join(tmpdir(), 'tocktutor-folder-transport-'))
  const context = new Context()
  try {
    await context.plugin(NoteVaultRuntime, Config({ vaultRoot: root, stateRoot: null } as never))
    await context.plugin(workbench)
    const runtime = context.get('noteVault'), gateway = context.get('tocktutorWorkbench')
    assert.ok(runtime instanceof NoteVaultRuntime && gateway instanceof TockTutorWorkbenchGateway)
    const state = runtime.state
    assert.equal(state.active, true)
    const expectedVault = { id: state.id!, generation: state.generation }, signal = new AbortController().signal
    for (const invalid of [null, [], { expectedVault, path: '../Escape' }, { expectedVault: null, path: 'Invalid' }, { expectedVault, path: '' }]) {
      await assert.rejects(gateway.createFolder(invalid as never, signal))
    }
    await assert.rejects(gateway.createFolder({ expectedVault: { ...expectedVault, generation: state.generation + 1 }, path: 'Stale' }, signal), { code: 'stale-vault' })
    await assert.rejects(gateway.createFolder({ expectedVault, path: 'Cancelled' }, AbortSignal.abort()), { name: 'AbortError' })
    assert.deepEqual(await readdir(root), [])
    assert.deepEqual(await gateway.createFolder({ expectedVault, path: '研究' }, signal), { generation: state.generation, path: '研究', status: 'created' })
    await assert.rejects(gateway.createFolder({ expectedVault, path: '研究' }, signal), { code: 'exists' })
    assert.deepEqual(await readdir(root), ['研究'])
  } finally { await context.fiber.dispose(); await rm(root, { recursive: true, force: true }) }
})
