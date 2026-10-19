import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import { transform } from 'esbuild'

const source = await readFile(new URL('../src/host-actions.ts', import.meta.url), 'utf8')
const transformed = await transform(source, { format: 'esm', loader: 'ts', target: 'node24' })
let moduleSource = transformed.code
for (const dependency of [
  '@deepseek-ai/dsh-typert-protocol',
  '@tockteam/desktop/host',
  '@tockteam/tocktutor-workbench',
]) {
  moduleSource = moduleSource.replaceAll(JSON.stringify(dependency), JSON.stringify(import.meta.resolve(dependency)))
}
const moduleUrl = `data:text/javascript;base64,${Buffer.from(moduleSource).toString('base64')}`
const { TockTutorDesktopGateway } = await import(moduleUrl) as {
  TockTutorDesktopGateway: new (context: Context) => unknown
}

const vault = Object.freeze({ generation: 7, id: `vault:${'a'.repeat(64)}` })
const nextVault = Object.freeze({ generation: 8, id: `vault:${'b'.repeat(64)}` })
const identity = Object.freeze({
  operationId: 'operation-1',
  requestId: 'request-1',
  sessionId: 'session-1',
  vaultGeneration: vault.generation,
  vaultId: vault.id,
  windowId: 'window-1',
})

type VaultReference = { generation: number; id: string }
type Gateway = {
  revealEntry(authorization: string, path: string, expectedVault: VaultReference, signal: AbortSignal): Promise<{ status: string }>
}

async function loaded(): Promise<{
  context: Context
  gateway: Gateway
  reveals: Array<{ expectedVault: unknown; path: string }>
  holdNextReveal(): { entered: Promise<void>; release(): void }
  setVault(value: { active: true; generation: number; id: string }): void
}> {
  const context = new Context()
  const reveals: Array<{ expectedVault: unknown; path: string }> = []
  let state: { active: true; generation: number; id: string } = { active: true, ...vault }
  let nextRevealGate: { entered(): void; promise: Promise<void> } | undefined
  await context.plugin({
    name: 'native-reveal-replay-test',
    apply(ctx) {
      ctx.provide('noteVault', {
        get state() { return state },
        async synchronizeDesktopSelection() { return state },
        async revealEntry(request: { expectedVault: unknown; path: string }) {
          reveals.push(request)
          const gate = nextRevealGate
          if (gate !== undefined) {
            nextRevealGate = undefined
            gate.entered()
            await gate.promise
          }
        },
      } as never)
      ctx.provide('tockTeamDesktopCaller', {
        async claim() { return identity },
      } as never)
      ctx.provide('tockTeamDesktopMicrophone', {} as never)
      ctx.provide('tockTeamDesktopPicker', {} as never)
      ctx.provide('tockTeamDesktopPopOut', {} as never)
      ctx.provide('tockTeamDesktopPrintExport', {} as never)
    },
  })
  await context.plugin(TockTutorDesktopGateway)
  return {
    context,
    gateway: context.get('tocktutorDesktop') as Gateway,
    reveals,
    holdNextReveal() {
      let entered!: () => void
      let release!: () => void
      const enteredPromise = new Promise<void>(resolve => { entered = resolve })
      const promise = new Promise<void>(resolve => { release = resolve })
      nextRevealGate = { entered, promise }
      return { entered: enteredPromise, release }
    },
    setVault(value) { state = value },
  }
}

test('recovers an exact reveal retry after a lost response', async () => {
  const state = await loaded()
  try {
    const signal = new AbortController().signal
    assert.deepEqual(await state.gateway.revealEntry('same-authorization', 'Folder/Note.md', vault, signal), { status: 'revealed' })
    assert.deepEqual(await state.gateway.revealEntry('same-authorization', 'Folder/Note.md', vault, signal), { status: 'revealed' })
    assert.deepEqual(state.reveals, [{ expectedVault: vault, path: 'Folder/Note.md' }])
  } finally {
    await state.context.fiber.dispose()
  }
})

test('rejects a changed target when retrying a completed reveal authorization', async () => {
  const state = await loaded()
  try {
    const signal = new AbortController().signal
    await state.gateway.revealEntry('same-authorization', 'Folder/Note.md', vault, signal)
    await assert.rejects(
      state.gateway.revealEntry('same-authorization', 'Other/Note.md', vault, signal),
      /Desktop action changed during response recovery/u,
    )
    assert.deepEqual(state.reveals, [{ expectedVault: vault, path: 'Folder/Note.md' }])
  } finally {
    await state.context.fiber.dispose()
  }
})

test('does not reveal into a changed vault using the previous authorization', async () => {
  const state = await loaded()
  try {
    const signal = new AbortController().signal
    await state.gateway.revealEntry('same-authorization', 'Folder/Note.md', vault, signal)
    state.setVault({ active: true, ...nextVault })
    await assert.rejects(
      state.gateway.revealEntry('same-authorization', 'Folder/Note.md', nextVault, signal),
      /Desktop caller authorization is stale/u,
    )
    assert.deepEqual(state.reveals, [{ expectedVault: vault, path: 'Folder/Note.md' }])
  } finally {
    await state.context.fiber.dispose()
  }
})

test('rejects a changed target while the same authorization reveal is still in flight', async () => {
  const state = await loaded()
  const gate = state.holdNextReveal()
  const signal = new AbortController().signal
  const first = state.gateway.revealEntry('same-authorization', 'Folder/Note.md', vault, signal)
  try {
    await gate.entered
    await assert.rejects(
      state.gateway.revealEntry('same-authorization', 'Other/Note.md', vault, signal),
      /Desktop action changed during response recovery/u,
    )
    assert.deepEqual(state.reveals, [{ expectedVault: vault, path: 'Folder/Note.md' }])
  } finally {
    gate.release()
    await first
    await state.context.fiber.dispose()
  }
})

test('coalesces an exact same-authorization retry while reveal is still in flight', async () => {
  const state = await loaded()
  const gate = state.holdNextReveal()
  const signal = new AbortController().signal
  const first = state.gateway.revealEntry('same-authorization', 'Folder/Note.md', vault, signal)
  try {
    await gate.entered
    let retrySettled = false
    const retry = state.gateway.revealEntry('same-authorization', 'Folder/Note.md', vault, signal)
      .then(result => { retrySettled = true; return result })
    await new Promise(resolve => setTimeout(resolve, 0))
    assert.equal(retrySettled, false)
    assert.deepEqual(state.reveals, [{ expectedVault: vault, path: 'Folder/Note.md' }])
    gate.release()
    assert.deepEqual(await Promise.all([first, retry]), [{ status: 'revealed' }, { status: 'revealed' }])
    assert.deepEqual(state.reveals, [{ expectedVault: vault, path: 'Folder/Note.md' }])
  } finally {
    gate.release()
    await first
    await state.context.fiber.dispose()
  }
})

test('keeps the owner reservation until an abort-ignoring reveal settles and unload drains it', async () => {
  const state = await loaded()
  const gate = state.holdNextReveal()
  const controller = new AbortController()
  const lifetime = (state.gateway as unknown as { lifetime: { dispose(): Promise<void> } }).lifetime
  let firstSettled = false
  const first = state.gateway.revealEntry('same-authorization', 'Folder/Note.md', vault, controller.signal)
    .then(result => { firstSettled = true; return result })
  let disposalSettled = false
  let disposal: Promise<void> | undefined
  try {
    await gate.entered
    controller.abort(new Error('caller cancelled'))
    await new Promise(resolve => setTimeout(resolve, 0))
    assert.equal(firstSettled, false)
    await assert.rejects(
      state.gateway.revealEntry('same-authorization', 'Other/Note.md', vault, new AbortController().signal),
      /Desktop action changed during response recovery/u,
    )
    assert.deepEqual(state.reveals, [{ expectedVault: vault, path: 'Folder/Note.md' }])
    disposal = lifetime.dispose().then(() => { disposalSettled = true })
    await new Promise(resolve => setTimeout(resolve, 0))
    assert.equal(disposalSettled, false)
    gate.release()
    assert.deepEqual(await first, { status: 'revealed' })
    await disposal
    assert.equal(disposalSettled, true)
  } finally {
    gate.release()
    await Promise.allSettled([first, ...(disposal === undefined ? [] : [disposal])])
    await state.context.fiber.dispose()
  }
})
