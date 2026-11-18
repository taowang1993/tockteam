import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { after, test } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import {
  OWNED_CLIPBOARD_DOCUMENT_BASENAME,
  OWNED_CLIPBOARD_DOCUMENT_TEXT,
  OWNED_CLIPBOARD_IMAGE_BASENAME,
  OWNED_CLIPBOARD_IMAGE_PNG,
  OWNED_CLIPBOARD_IMAGE_SHA256,
  OWNED_CLIPBOARD_PROOF_CASES,
  prepareOwnedClipboardProof,
// @ts-expect-error First-party owned fixture generator.
} from '../scripts/raycast-owned-clipboard-proof-scene.mjs'
import type { UserRaycastClipboardRequest } from '../src/user-raycast-clipboard.ts'
import type { UserRaycastClipboardWrite } from '../src/user-raycast-clipboard-write.ts'
import { UserRaycastManager, type UserRaycastMessage, type UserRaycastOwner } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type ViewNode = { type: string; props: Record<string, unknown>; children: Array<ViewNode | string> }
type ProofCase = Readonly<{ id: string; rowTitle: string; actionTitle: string; readyStatus: string; successStatus: string; kind: string }>
type ClipboardContent = Readonly<{ text: string; html?: string; file?: string }> | null
type Effect = Readonly<{ kind: 'copyText'; text: string }> | Readonly<{ kind: 'write'; request: UserRaycastClipboardWrite }>
const proofCases = OWNED_CLIPBOARD_PROOF_CASES as readonly ProofCase[]
const nodes = (node: ViewNode): ViewNode[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
const skinsSeed = '{"activeId":null,"fallbackTheme":"dark"}'
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')

after(async () => { await stop() })

test('the owned clipboard proof executes all eight cases through one real child session with fake providers', async t => {
  const spawned = observeSpawnedChildren(t)
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-owned-clipboard-child-')))
  const fixture = join(root, 'fixture'), userData = join(root, 'user-data'), runtime = join(root, 'runtime')
  const owner: UserRaycastOwner = Object.freeze({ webContentsId: 7301 })
  const messages: UserRaycastMessage[] = [], errors: string[] = [], effects: Effect[] = [], reads: UserRaycastClipboardRequest[] = [], fallback: string[] = []
  const retirements = new Set<CapturedChildRetirement>()
  let manager: UserRaycastManager | undefined
  let sessionAssetsPath: string | undefined
  let sessionProviders = 0
  let clipboard: ClipboardContent = null
  t.after(async () => {
    await manager?.close()
    for (const receipt of retirements) receipt.assertRetired()
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false, 'The exact private fixture/runtime root must be removed')
  })
  mkdirSync(fixture, { mode: 0o700 }); mkdirSync(userData, { mode: 0o700 })
  writeFileSync(join(userData, 'skins.json'), skinsSeed, { flag: 'wx', mode: 0o600 })
  const prepared = prepareOwnedClipboardProof(fixture, userData)
  manager = new UserRaycastManager({
    install: prepared.install,
    runtime,
    nodePath: process.execPath,
    artifact,
    onMessage: (_actualOwner, message) => { messages.push(message) },
    onError: (_actualOwner, error) => { errors.push(error.message) },
    onSession: () => { if (manager?.childPid) retirements.add(spawned.capture(manager.childPid)) },
    clipboardForSession: (actualOwner, mode, candidate, assetsPath) => {
      sessionProviders++
      assert.deepEqual(actualOwner, owner)
      assert.equal(mode, 'view')
      assert.equal(candidate.extensionId, prepared.identity.extensionId)
      assert.equal(candidate.command, prepared.identity.command)
      assert.equal(candidate.digest, prepared.identity.digest)
      assert.equal(candidate.mode, undefined)
      sessionAssetsPath = assetsPath
      const copiedDocumentPath = join(assetsPath, OWNED_CLIPBOARD_DOCUMENT_BASENAME as string)
      const copiedImagePath = join(assetsPath, OWNED_CLIPBOARD_IMAGE_BASENAME as string)
      assert.notEqual(assetsPath, join(prepared.install.runtimeDir()!, 'assets'))
      assert.equal(readFileSync(copiedDocumentPath, 'utf8'), OWNED_CLIPBOARD_DOCUMENT_TEXT)
      assert.equal(createHash('sha256').update(readFileSync(copiedImagePath)).digest('hex'), OWNED_CLIPBOARD_IMAGE_SHA256)
      assert.deepEqual([...readFileSync(copiedImagePath)], [...(OWNED_CLIPBOARD_IMAGE_PNG as Buffer)])
      return {
        read: (readOwner: UserRaycastOwner, request: UserRaycastClipboardRequest, current: () => boolean, signal: AbortSignal) => {
          assert.deepEqual(readOwner, owner); assert.equal(current(), true); assert.equal(signal.aborted, false)
          reads.push(request)
          if (request.kind === 'text') return clipboard?.text ?? null
          assert.ok(clipboard, 'Content reads must follow a successful fake write')
          return { ...clipboard }
        },
        copyText: (copyOwner: UserRaycastOwner, text: string, current: () => boolean) => {
          assert.deepEqual(copyOwner, owner); assert.equal(current(), true)
          effects.push({ kind: 'copyText', text })
          clipboard = { text }
        },
        write: (writeOwner: UserRaycastOwner, request: UserRaycastClipboardWrite, current: () => boolean) => {
          assert.deepEqual(writeOwner, owner); assert.equal(current(), true)
          effects.push({ kind: 'write', request })
          if (request.kind === 'clear') { clipboard = null; return }
          const { text, html, file } = request.content
          if (file !== undefined) {
            assert.ok(file === copiedDocumentPath || file === copiedImagePath, 'The child must copy only its session snapshot assets')
            const bytes = readFileSync(file)
            if (file === copiedDocumentPath) {
              assert.equal(bytes.toString('utf8'), OWNED_CLIPBOARD_DOCUMENT_TEXT)
            } else {
              assert.equal(createHash('sha256').update(bytes).digest('hex'), OWNED_CLIPBOARD_IMAGE_SHA256)
            }
            clipboard = { text: file, file }
          } else clipboard = { text: text ?? '', ...(html === undefined ? {} : { html }) }
        },
      }
    },
    clipboardRead: () => { fallback.push('read'); return 'Baseline Must Not Be Used' },
    copyText: () => { fallback.push('copy') },
    writeClipboard: () => { fallback.push('write') },
  })

  assert.deepEqual(proofCases.map(({ id, rowTitle, actionTitle, readyStatus, successStatus }) => [id, rowTitle, actionTitle, readyStatus, successStatus]), [
    ['current-action-copy', 'Current Action Copy', 'Copy Current Text', 'Current Action Copy Ready', 'Current Action Copy Succeeded'],
    ['legacy-action-copy', 'Legacy Action Copy', 'Copy Legacy Text', 'Legacy Action Copy Ready', 'Legacy Action Copy Succeeded'],
    ['direct-number-copy', 'Direct Number Copy', 'Copy Number Directly', 'Direct Number Copy Ready', 'Direct Number Copy Succeeded'],
    ['rich-text-copy', 'Rich Text Copy', 'Copy Rich Text', 'Rich Text Copy Ready', 'Rich Text Copy Succeeded'],
    ['owned-text-file-copy', 'Owned Text File Copy', 'Copy Owned Text File', 'Owned Text File Copy Ready', 'Owned Text File Copy Succeeded'],
    ['owned-image-file-copy', 'Owned Image File Copy', 'Copy Owned Image File', 'Owned Image File Copy Ready', 'Owned Image File Copy Succeeded'],
    ['clipboard-clear', 'Clipboard Clear', 'Clear Clipboard', 'Clipboard Clear Ready', 'Clipboard Clear Succeeded'],
    ['final-text-copy', 'Final Text Copy', 'Copy Completion Text', 'Final Text Copy Ready', 'Final Text Copy Succeeded'],
  ])
  assert.equal(proofCases.length, 8)
  await buildUserRaycast(runtime)
  await manager.start(owner)

  const viewMessages = () => messages.filter(message => message.type === 'ready' || message.type === 'patch')
  const latest = () => viewMessages().at(-1)!
  const viewNodes = (message: UserRaycastMessage) => nodes(message.root as ViewNode)
  const statusFor = (message: UserRaycastMessage, id: string) => viewNodes(message).find(node => node.type === 'raycast-list-item' && node.props.id === id)?.props.subtitle
  const wait = async (check: () => boolean) => {
    const deadline = performance.now() + 5000
    while (!check() && errors.length === 0 && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
    assert.deepEqual(errors, [])
    assert.ok(check(), `Expected child state; observed ${JSON.stringify(messages)}`)
  }

  const initial = latest(), originalSession = initial.sessionId
  assert.equal(initial.type, 'ready')
  assert.equal(initial.extensionId, prepared.identity.extensionId)
  assert.equal(viewNodes(initial).filter(node => node.type === 'raycast-list-item').length, 9)
  for (const item of proofCases) assert.equal(statusFor(initial, item.id), item.readyStatus)

  const expectedEffects: Effect[] = [
    { kind: 'copyText', text: 'Owned Current Action Clipboard Text' },
    { kind: 'copyText', text: 'Owned Legacy Action Clipboard Text' },
    { kind: 'write', request: { kind: 'copy', content: { text: '42' }, concealed: false } },
    { kind: 'write', request: { kind: 'copy', content: { text: 'Owned Rich Clipboard Text', html: '<p>Owned <strong>Rich Clipboard Text</strong></p>' }, concealed: true } },
    { kind: 'write', request: { kind: 'copy', content: { file: join(sessionAssetsPath!, OWNED_CLIPBOARD_DOCUMENT_BASENAME as string) }, concealed: false } },
    { kind: 'write', request: { kind: 'copy', content: { file: join(sessionAssetsPath!, OWNED_CLIPBOARD_IMAGE_BASENAME as string) }, concealed: false } },
    { kind: 'write', request: { kind: 'clear' } },
    { kind: 'copyText', text: 'TockLauncher Clipboard Check Complete' },
  ]
  const expectedReads: UserRaycastClipboardRequest[] = [
    { kind: 'text' }, { kind: 'text' }, { kind: 'text' }, { kind: 'content' },
    { kind: 'content' }, { kind: 'content' }, { kind: 'text' }, { kind: 'text' },
  ]

  for (const [index, item] of proofCases.entries()) {
    const frame = latest()
    assert.equal(frame.sessionId, originalSession, 'Every action stays in the admitted original session')
    const actionNodes = viewNodes(frame).filter(node => node.type === 'raycast-action' && node.props.title === item.actionTitle)
    assert.equal(actionNodes.length, 1, `Expected one public action for ${item.id}`)
    const eventId = actionNodes[0]!.props.actionEventId
    assert.equal(typeof eventId, 'string')
    const before = messages.length, effectCount = effects.length
    manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: eventId as string, kind: 'action' })
    await wait(() => messages.slice(before).some(message => message.type === 'outcome' && message.sessionId === originalSession
      && message.eventId === eventId && message.revision === frame.revision))
    const outcome = messages.slice(before).find(message => message.type === 'outcome' && message.sessionId === originalSession
      && message.eventId === eventId && message.revision === frame.revision)!
    assert.equal(outcome.succeeded, true, `${item.id}: ${outcome.message ?? 'child action should succeed'}`)
    assert.equal(effects.length, effectCount + 1, `Exactly one native clipboard write is admitted for ${item.id}`)
    assert.deepEqual(effects.at(-1), expectedEffects[index])
    await wait(() => viewMessages().some(message => message.sessionId === originalSession && message.type === 'patch'
      && statusFor(message, item.id) === item.successStatus))
    assert.equal(latest().sessionId, originalSession)
    assert.equal(statusFor(latest(), item.id), item.successStatus)
    assert.deepEqual(reads, expectedReads.slice(0, index + 1))
  }

  assert.equal(sessionProviders, 1)
  assert.ok(sessionAssetsPath)
  assert.deepEqual(effects, expectedEffects)
  assert.deepEqual(reads, expectedReads)
  assert.deepEqual(fallback, [], 'No generic clipboard provider may be used as a baseline fallback')
  assert.deepEqual(errors, [])
  assert.equal(statusFor(latest(), 'owned-clipboard-proof-status'), 'TockLauncher Clipboard Check Complete')
  assert.deepEqual(clipboard, { text: 'TockLauncher Clipboard Check Complete' })
  assert.equal(readFileSync(join(sessionAssetsPath, OWNED_CLIPBOARD_DOCUMENT_BASENAME), 'utf8'), OWNED_CLIPBOARD_DOCUMENT_TEXT)
  assert.equal(createHash('sha256').update(readFileSync(join(sessionAssetsPath, OWNED_CLIPBOARD_IMAGE_BASENAME))).digest('hex'), OWNED_CLIPBOARD_IMAGE_SHA256)
  assert.ok(manager.childPid)
  t.diagnostic(`Owned clipboard child session ${originalSession} completed all ${proofCases.length} actions; fake effects=${effects.length}, readbacks=${reads.length}`)
})
