import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import AgentRegistry, { type Agent } from '@deepseek-ai/dsh-agent'
import LlmRuntime, { LlmAdapter, type GenerateOptions, type LlmResolvedModelInfo, type StreamChunk } from '@deepseek-ai/dsh-llm'
import { ToolCallId } from '@deepseek-ai/dsh-llm'
import { SettingsProvider, type SettingsNamespace } from '@deepseek-ai/dsh-settings'
import Storage from '@deepseek-ai/dsh-storage'
import * as StorageDomain from '@deepseek-ai/dsh-storage-domain'
import * as StorageJson from '@deepseek-ai/dsh-storage-json'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import NoteVaultRuntime, { Config as RuntimeConfig } from 'tockbot-note-runtime'
import SubprocessRuntime, {
  type SubprocessHandle,
  type SubprocessSpawnSpec,
  type SubprocessTerminalHandle,
  type SubprocessTerminalSpawnSpec,
} from '@deepseek-ai/dsh-subprocess'
import NoteAssistant, {
  ASSISTANT_SETTINGS_NAMESPACE,
  type AssistantSettings,
} from '../src/index.ts'
import {
  buildAssistantPrompt,
  boundToolText,
  type AssistantPromptInput,
} from '../src/context.ts'
import { PennivoChildManager } from '../src/pennivo-child.ts'
import { AssistantProposalStateStore } from '../src/proposal-state.ts'
import { ProposalQueue } from '../src/proposals.ts'

class QuickAnswerAdapter extends LlmAdapter {
  private calls = 0

  listModels(): Promise<readonly []> {
    return Promise.resolve([])
  }

  resolveModel(provider: string, model: string): Promise<LlmResolvedModelInfo> {
    return Promise.resolve({ provider, id: model, name: model })
  }

  async *stream(_options: GenerateOptions): AsyncIterable<StreamChunk> {
    this.calls += 1
    yield {
      type: 'text-delta',
      index: 0,
      text: this.calls === 1
        ? '{"queries":["vehicle"]}'
        : '{"answer":"Use the vehicle checklist.","citations":["qa-1"]}',
    }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
}

class MemorySubprocess extends SubprocessRuntime {
  resolveExecutable(command: string): Promise<string> {
    return Promise.resolve(command)
  }

  spawn(_spec: SubprocessSpawnSpec): SubprocessHandle {
    throw new Error('unexpected child spawn')
  }

  spawnTerminal(_spec: SubprocessTerminalSpawnSpec): Promise<SubprocessTerminalHandle> {
    return Promise.reject(new Error('unexpected terminal spawn'))
  }
}

class MemorySettings extends SettingsProvider {
  doc: Record<string, unknown> = {}

  get writable(): boolean {
    return true
  }

  protected load(): Promise<Record<string, unknown>> {
    return Promise.resolve(structuredClone(this.doc))
  }

  protected persist(ns: SettingsNamespace, section: Record<string, unknown>): Promise<void> {
    this.doc = { ...this.doc, [ns]: structuredClone(section) }
    return Promise.resolve()
  }
}

const defaults: AssistantSettings = {
  provider: 'deepseek-official',
  model: 'deepseek-v4-flash',
  writePermission: 'read-only',
  aiSearch: 'on-demand',
}

async function installStorage(ctx: Context, root: string): Promise<void> {
  await ctx.plugin(Storage)
  await ctx.plugin(StorageJson, { root })
  await ctx.plugin(StorageDomain, { backend: 'json' })
}

async function boot(activeVault = false, includeLlm = false): Promise<{ ctx: Context; assistant: NoteAssistant; assistantFiber: Context['fiber']; root: string; vaultRoot: string | null }> {
  const root = await mkdtemp(join(tmpdir(), 'assistant-settings-'))
  const vaultRoot = activeVault ? join(root, 'vault') : null
  if (vaultRoot !== null) {
    await mkdir(join(vaultRoot, 'Inbox'), { recursive: true })
    await writeFile(join(vaultRoot, 'Inbox', 'capture.md'), '# Capture\n\nShip the review flow.\n')
  }
  const ctx = new Context()
  await ctx.plugin(AgentRegistry)
  if (includeLlm) await ctx.plugin(LlmRuntime)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await installStorage(ctx, join(root, 'storage'))
  await ctx.plugin(NoteVaultRuntime, RuntimeConfig({ stateRoot: null, vaultRoot } as never))
  await ctx.plugin(MemorySettings)
  await ctx.plugin(MemorySubprocess)
  const assistantFiber = ctx.plugin(NoteAssistant, defaults)
  await assistantFiber
  return { ctx, assistant: ctx.noteAssistant, assistantFiber, root, vaultRoot }
}

test('Quick Answer verifies semantic Related candidates against the current generation', async () => {
  const { ctx, assistant, assistantFiber, root, vaultRoot } = await boot(true, true)
  assert.ok(vaultRoot)
  await writeFile(join(vaultRoot, 'Mobility.md'), '# Mobility\nVehicle checklist.\n')
  ctx.llm.registerAdapter(['fake'], new QuickAnswerAdapter())
  try {
    await assistant.saveSettings({ ...defaults, provider: 'fake', model: 'model' })
    const state = ctx.noteVault.state
    assert.equal(state.active, true)
    if (!state.active) throw new Error('expected active vault')
    const related = await assistant.searchIntelligence({
      mode: 'related',
      query: 'car',
      vaultGeneration: state.generation,
    }, new AbortController().signal)
    assert.equal(related.status, 'applied')
    const match = related.matches[0]
    assert.ok(match)
    const revision = match.revision
    if (typeof revision !== 'string') throw new Error('expected a candidate revision')
    const answered = await assistant.quickAnswer({
      mode: 'related',
      query: 'car',
      vaultGeneration: state.generation,
      candidates: [{ id: 'qa-1', revision, line: match.line, ...(match.lineEnd === undefined ? {} : { lineEnd: match.lineEnd }), path: match.path, preview: match.preview }],
    }, new AbortController().signal)
    assert.deepEqual(answered, {
      status: 'completed',
      answer: 'Use the vehicle checklist.',
      citations: [{ id: 'qa-1', line: match.line, lineEnd: match.lineEnd ?? match.line, path: match.path }],
    })
    const automatic = await assistant.quickAnswer({
      mode: 'query',
      query: 'car',
      vaultGeneration: state.generation,
      candidates: [{ id: 'qa-1', revision, line: match.line, ...(match.lineEnd === undefined ? {} : { lineEnd: match.lineEnd }), path: match.path, preview: match.preview }],
    }, new AbortController().signal)
    assert.equal(automatic.status, 'no-evidence')
    const staleRevision = await assistant.quickAnswer({
      mode: 'related',
      query: 'car',
      vaultGeneration: state.generation,
      candidates: [{ id: 'qa-1', revision: 'stale-revision', line: match.line, ...(match.lineEnd === undefined ? {} : { lineEnd: match.lineEnd }), path: match.path, preview: match.preview }],
    }, new AbortController().signal)
    assert.equal(staleRevision.status, 'no-evidence')
    const unknown = await assistant.quickAnswer({
      mode: 'related',
      query: 'car',
      vaultGeneration: state.generation,
      candidates: [{ id: 'qa-1', revision: 'unknown-revision', line: 1, path: 'Unknown.md', preview: 'not in search results' }],
    }, new AbortController().signal)
    assert.equal(unknown.status, 'no-evidence')
  } finally {
    await assistantFiber.dispose()
    await ctx.fiber.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('settings are bounded, persisted through DSH settings, and unregistered on unload', async () => {
  const { ctx, assistant, assistantFiber, root } = await boot()
  try {
    assert.deepEqual(assistant.currentSettings(), defaults)
    await assistant.saveSettings({
      provider: 'gateway/acme',
      model: 'acme:model-v2',
      writePermission: 'propose',
      aiSearch: 'automatic',
    })
    assert.deepEqual(assistant.currentSettings(), {
      provider: 'gateway/acme',
      model: 'acme:model-v2',
      writePermission: 'propose',
      aiSearch: 'automatic',
    })
    assert.equal(ctx.settings.describe().some(entry => entry.ns === ASSISTANT_SETTINGS_NAMESPACE), true)

    await assert.rejects(
      assistant.saveSettings({ ...defaults, provider: 'x'.repeat(129) }),
      /provider/i,
    )
    await assert.rejects(
      assistant.saveSettings({ ...defaults, model: `unsafe\nmodel` }),
      /model/i,
    )
    await assert.rejects(
      assistant.saveSettings({ ...defaults, writePermission: 'write' as never }),
      /writePermission/i,
    )

    await assistantFiber.dispose()
    assert.equal(ctx.get('settings')?.describe().some(entry => entry.ns === ASSISTANT_SETTINGS_NAMESPACE), false)
  } finally {
    await ctx.fiber.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('ordinary DSH agents stage durable reviewed Notes writes through the shared queue', async () => {
  const { ctx, assistant, assistantFiber, root, vaultRoot } = await boot(true)
  assert.ok(vaultRoot)
  const agent = { id: 'agent-main-notes-12345678', ctx, options: {}, session: { id: 'session-main-notes-12345678' }, status: 'running' } as unknown as Agent
  try {
    assert.equal(ctx.tools.schemas(agent).some(tool => tool.name === 'notes_stage_write'), false)
    await assistant.saveSettings({ ...defaults, writePermission: 'propose' })
    assert.deepEqual(ctx.tools.schemas(agent).filter(tool => tool.name.startsWith('notes_')).map(tool => tool.name).sort(), [
      'notes_organize_capture',
      'notes_stage_write',
    ])
    const staged = await ctx.tools.execute({
      agent,
      arguments: { path: 'Proposed.md', content: '# Proposed\n', operation: 'create' },
      callId: ToolCallId('call-main-stage-12345678'),
      name: 'notes_stage_write',
      signal: new AbortController().signal,
    })
    const organized = await ctx.tools.execute({
      agent,
      arguments: { path: 'Inbox/capture.md' },
      callId: ToolCallId('call-main-organize-12345678'),
      name: 'notes_organize_capture',
      signal: new AbortController().signal,
    })
    assert.equal(staged.isError, false)
    assert.equal(organized.isError, false)
    await assert.rejects(readFile(join(vaultRoot, 'Proposed.md'), 'utf8'))
    const pending = await assistant.listProposals()
    assert.equal(pending.length, 2)

    await assistantFiber.dispose()
    assert.equal(ctx.tools.schemas(agent).some(tool => tool.name === 'notes_stage_write'), false)
    const restartedFiber = ctx.plugin(NoteAssistant, defaults)
    await restartedFiber
    const restarted = ctx.noteAssistant
    const restored = await restarted.listProposals()
    assert.equal(restored.length, 2, JSON.stringify(await restarted.proposalAudit()))
    const create = restored.find(proposal => proposal.destination === 'Proposed.md')
    const organize = restored.find(proposal => proposal.destination.startsWith('Organized/'))
    assert.ok(create)
    assert.ok(organize)
    assert.equal((await restarted.approveProposal(create.proposalId, new AbortController().signal)).status, 'created')
    assert.equal(await readFile(join(vaultRoot, 'Proposed.md'), 'utf8'), '# Proposed\n')
    await restarted.rejectProposal(organize.proposalId, 'Keep the capture unchanged.')
    await assert.rejects(readFile(join(vaultRoot, organize.destination), 'utf8'))
  } finally {
    await ctx.fiber.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

for (const compensationFails of [false, true]) {
test(`failed proposal persistence leaves no approvable stage or poisoned queue (compensation fails: ${compensationFails})`, async t => {
  const { ctx, assistant, assistantFiber, root } = await boot(true)
  const agent = { id: 'agent-main-notes-12345678', ctx, options: {}, session: { id: 'session-main-notes-12345678' }, status: 'running' } as unknown as Agent
  const entered = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  let writes = 0
  const save = AssistantProposalStateStore.prototype.saveSerialized
  const stage = (path: string) => ctx.tools.execute({
    agent,
    arguments: { path, content: '# Proposal\n', operation: 'create' },
    callId: ToolCallId(`call-${path.replace(/\W/gu, '')}-12345678`),
    name: 'notes_stage_write',
    signal: new AbortController().signal,
  })
  try {
    await assistant.saveSettings({ ...defaults, writePermission: 'propose' })
    assert.equal((await stage('Accepted.md')).isError, false)
    t.mock.method(AssistantProposalStateStore.prototype, 'saveSerialized', async function (this: AssistantProposalStateStore, ...args: Parameters<typeof save>) {
      writes++
      if (writes === 1) {
        entered.resolve()
        await release.promise
        if (compensationFails) await save.apply(this, args)
        throw new Error('Proposal storage unavailable')
      }
      if (writes === 2 && compensationFails) throw new Error('Proposal compensation unavailable')
      return save.apply(this, args)
    })
    const failed = stage('Failed.md')
    await entered.promise
    const later = stage('Later.md')
    const listing = assistant.listProposals()
    release.resolve()
    assert.equal((await failed).isError, true)
    assert.equal((await later).isError, false)
    assert.equal((await listing).some(proposal => proposal.destination === 'Failed.md'), false)
    assert.deepEqual((await assistant.listProposals()).map(proposal => proposal.destination).sort(), ['Accepted.md', 'Later.md'])
    await assistantFiber.dispose()
    await ctx.plugin(NoteAssistant, defaults)
    assert.deepEqual((await ctx.noteAssistant.listProposals()).map(proposal => proposal.destination).sort(), ['Accepted.md', 'Later.md'])
  } finally {
    release.resolve()
    t.mock.restoreAll()
    await ctx.fiber.dispose()
    await rm(root, { recursive: true, force: true })
  }
})
}

for (const publication of ['before', 'after'] as const) {
  test(`a failed ${publication}-publication stage withdraws its persisted review record`, async t => {
    const { ctx, assistant, root } = await boot(true)
    const agent = { id: 'agent-main-notes-12345678', ctx, options: {}, session: { id: 'session-main-notes-12345678' }, status: 'running' } as unknown as Agent
    try {
      await assistant.saveSettings({ ...defaults, writePermission: 'propose' })
      const save = AssistantProposalStateStore.prototype.saveSerialized
      let fail = true
      t.mock.method(AssistantProposalStateStore.prototype, 'saveSerialized', async function (this: AssistantProposalStateStore, ...args: Parameters<typeof save>) {
        if (!fail) return save.apply(this, args)
        fail = false
        if (publication === 'after') await save.apply(this, args)
        throw new Error('Proposal publication was interrupted')
      })
      const result = await ctx.tools.execute({
        agent,
        arguments: { path: 'Failed.md', content: '# Proposal\n', operation: 'create' },
        callId: ToolCallId('call-interrupted-stage-12345678'),
        name: 'notes_stage_write',
        signal: new AbortController().signal,
      })
      assert.equal(result.isError, true)
      // Read persisted state before list/unload has a chance to repair it.
      const stored = JSON.parse(await readFile(join(root, 'storage', 'tocktutor_assistant.json'), 'utf8'))
      assert.deepEqual(ProposalQueue.hydrate(stored.global.queue).list(), [])
    } finally {
      t.mock.restoreAll()
      await ctx.fiber.dispose()
      await rm(root, { recursive: true, force: true })
    }
  })
}

test('ordinary staging rejects a permission revoke-and-restore during its source read', async () => {
  const { ctx, assistant, root } = await boot(true)
  const agent = { id: 'agent-main-notes-12345678', ctx, options: {}, session: { id: 'session-main-notes-12345678' }, status: 'running' } as unknown as Agent
  let release!: () => void
  let entered!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const reading = new Promise<void>(resolve => { entered = resolve })
  const open = ctx.noteVault.openDocument.bind(ctx.noteVault)
  ctx.noteVault.openDocument = async (...args) => { const result = await open(...args); entered(); await gate; return result }
  try {
    await assistant.saveSettings({ ...defaults, writePermission: 'propose' })
    const pending = ctx.tools.execute({ agent, arguments: { path: 'Inbox/capture.md' }, callId: ToolCallId('call-main-organize-12345678'), name: 'notes_organize_capture', signal: new AbortController().signal })
    await reading
    await assistant.saveSettings({ ...defaults, writePermission: 'read-only' })
    await assistant.saveSettings({ ...defaults, writePermission: 'propose' })
    release()
    assert.equal((await pending).isError, true)
    assert.deepEqual(await assistant.listProposals(), [])
  } finally {
    release()
    await ctx.fiber.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

for (const tool of ['notes_organize_capture', 'notes_stage_write'] as const) {
  test(`ordinary ${tool} staging cannot publish a proposal after assistant unload begins`, async t => {
    const { ctx, assistant, assistantFiber, root, vaultRoot } = await boot(true)
    assert.ok(vaultRoot)
    const original = await readFile(join(vaultRoot, 'Inbox/capture.md'), 'utf8')
    const agent = { id: 'agent-main-notes-12345678', ctx, options: {}, session: { id: 'session-main-notes-12345678' }, status: 'running' } as unknown as Agent
    const sourceGate = Promise.withResolvers<void>()
    const sourceRead = Promise.withResolvers<void>()
    const disposalGate = Promise.withResolvers<void>()
    const disposalStarted = Promise.withResolvers<void>()
    const open = ctx.noteVault.openDocument.bind(ctx.noteVault)
    ctx.noteVault.openDocument = async (...args) => {
      const result = await open(...args)
      sourceRead.resolve()
      await sourceGate.promise
      return result
    }
    const disposeChild = PennivoChildManager.prototype.dispose
    t.mock.method(PennivoChildManager.prototype, 'dispose', async function (this: PennivoChildManager) {
      disposalStarted.resolve()
      await disposalGate.promise
      await disposeChild.call(this)
    })
    let unloading: Promise<void> | undefined
    let pending: ReturnType<typeof ctx.tools.execute> | undefined
    try {
      await assistant.saveSettings({ ...defaults, writePermission: 'propose' })
      pending = ctx.tools.execute({
        agent,
        arguments: tool === 'notes_organize_capture'
          ? { path: 'Inbox/capture.md' }
          : { path: 'Inbox/capture.md', content: '# Proposed update\n', operation: 'update' },
        callId: ToolCallId('call-main-organize-unload-12345678'),
        name: tool,
        signal: new AbortController().signal,
      })
      await sourceRead.promise
      unloading = assistantFiber.dispose()
      await disposalStarted.promise
      sourceGate.resolve()
      assert.equal((await pending).isError, true, 'unloading withdraws proposal staging authority')
      disposalGate.resolve()
      await unloading
      await ctx.plugin(NoteAssistant, defaults)
      assert.deepEqual(await ctx.noteAssistant.listProposals(), [])
      assert.deepEqual(await ctx.noteAssistant.proposalAudit(), [])
      assert.equal(await readFile(join(vaultRoot, 'Inbox/capture.md'), 'utf8'), original)
    } finally {
      sourceGate.resolve()
      disposalGate.resolve()
      await pending?.catch(() => undefined)
      await unloading
      await ctx.fiber.dispose()
      await rm(root, { recursive: true, force: true })
    }
  })
}

test('public proposal staging cannot bypass live turn acquisition', async () => {
  const { ctx, assistant, root } = await boot()
  try {
    await ctx.settings.replace(ASSISTANT_SETTINGS_NAMESPACE, {
      provider: defaults.provider,
      model: defaults.model,
      writePermission: 'propose',
    })
    await new Promise(resolve => setTimeout(resolve, 0))
    await assert.rejects(assistant.stageProposal({
      vaultId: 'vault-settings-12345678',
      vaultGeneration: 1,
      destination: 'Settings.md',
      operation: 'create',
      expectedTarget: { exists: false },
      content: '# Settings',
      childInstanceId: 'child-settings-12345678',
      turnId: 'turn-settings-12345678',
      requestId: 'request-settings-12345678',
      provider: defaults.provider,
      model: defaults.model,
      writePermission: 'propose',
      permissionEpoch: 1,
    }), /turn/i)
    assert.deepEqual(await assistant.listProposals(), [])
    assert.deepEqual(await assistant.proposalAudit(), [])
  } finally {
    await ctx.fiber.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('invalid persisted settings fail plugin activation closed', async () => {
  class InvalidSettings extends MemorySettings {
    doc = {
      [ASSISTANT_SETTINGS_NAMESPACE]: {
        provider: 'unsafe provider',
        model: 'model',
        writePermission: 'propose',
      },
    }
  }
  const root = await mkdtemp(join(tmpdir(), 'assistant-invalid-settings-'))
  const ctx = new Context()
  ctx.baseUrl = import.meta.url
  await ctx.plugin(AgentRegistry)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await installStorage(ctx, join(root, 'storage'))
  await ctx.plugin(NoteVaultRuntime, RuntimeConfig({ stateRoot: null, vaultRoot: null } as never))
  await ctx.plugin(InvalidSettings)
  await ctx.plugin(MemorySubprocess)
  try {
    await assert.rejects(async () => { await ctx.plugin(NoteAssistant, defaults) }, /provider/i)
    assert.equal(ctx.get('noteAssistant'), undefined)
    assert.equal(ctx.get('settings')?.describe().some(entry => entry.ns === ASSISTANT_SETTINGS_NAMESPACE), false)
  } finally {
    await ctx.fiber.dispose()
    await rm(root, { recursive: true, force: true })
  }
})

test('prompt assembly keeps the current message and newest bounded context', () => {
  const input: AssistantPromptInput = {
    message: 'CURRENT-MESSAGE',
    history: Array.from({ length: 12 }, (_, index) => ({
      role: index % 2 === 0 ? 'user' : 'assistant',
      content: `${index === 11 ? 'NEWEST-HISTORY ' : ''}${'h'.repeat(4_000)}`,
    })),
    attachments: Array.from({ length: 8 }, (_, index) => ({
      relativePath: `Attachments/spec-${index}.pdf`,
      markdown: `${index === 0 ? 'FIRST-ATTACHMENT ' : ''}![[Attachments/spec-${index}.pdf]]${'a'.repeat(2_000)}`,
    })),
  }

  const prompt = buildAssistantPrompt(input)

  assert.match(prompt.user, /Current User Message:\nCURRENT-MESSAGE/)
  assert.match(prompt.user, /NEWEST-HISTORY/)
  assert.match(prompt.user, /FIRST-ATTACHMENT/)
  assert.ok(prompt.user.length <= 33_000)
  assert.match(prompt.system, /relative note paths/i)
})

test('prompt and tool text redact credentials and absolute paths', () => {
  const prompt = buildAssistantPrompt({
    message: 'Read /srv/private.md with API_KEY="secret-value" and Bearer token-value',
    history: [{ role: 'assistant', content: 'Windows path C:\\Users\\alice\\private.md' }],
    attachments: [{ relativePath: 'Notes/Safe.md', markdown: '![[Notes/Safe.md]]' }],
  })
  const combined = `${prompt.system}\n${prompt.user}`

  assert.doesNotMatch(combined, /srv\/private|C:\\Users|secret-value|token-value/)
  assert.match(combined, /\[REDACTED\]/)
  assert.doesNotMatch(boundToolText('/private/tmp/vault/Note.md TOKEN=abc123', 80), /private\/tmp|abc123/)
  const assigned = boundToolText(
    'OPENAI_API_KEY=top-secret path=/Users/alice/private AWS_ACCESS_TOKEN:another-secret {"password":"json-password-secret"}',
    200,
  )
  assert.doesNotMatch(assigned, /top-secret|Users\/alice|another-secret|json-password-secret/u)
  assert.match(assigned, /OPENAI_API_KEY=\[REDACTED\]/u)
  assert.match(assigned, /path=\[REDACTED\]/u)
})

test('prompt assembly rejects malformed or excessive context containers', () => {
  assert.throws(() => buildAssistantPrompt({
    message: 'hello',
    history: Array.from({ length: 13 }, () => ({ role: 'user', content: 'x' })),
  }), /history/i)
  assert.throws(() => buildAssistantPrompt({
    message: 'hello',
    attachments: [{ relativePath: '../secret.md', markdown: '![[secret]]' }],
  }), /relativePath/i)
  assert.throws(() => buildAssistantPrompt({
    message: 'hello',
    attachments: Array.from({ length: 33 }, (_, index) => ({
      relativePath: `safe-${index}.md`,
      markdown: 'safe',
    })),
  }), /attachments/i)
  assert.throws(() => boundToolText('x', 0), /limit/i)
})
