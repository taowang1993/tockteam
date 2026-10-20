import assert from 'node:assert/strict'
import test from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import { NoteVaultError } from 'tockbot-note-runtime'
import {
  IMPORT_CHOOSER_DELEGATIONS,
  ImportExportReviewController,
  ImportExportReviewPanelView,
  type ReviewPanelRemote,
} from '../dist/review-panel.js'
import type {
  BackupPlanView,
  BackupPrepareRequest,
  CommitResult,
  InspectRequest,
  ReviewBindingRequest,
  ReviewPlanView,
} from '../src/types.ts'

const vault = { generation: 2, id: `vault:${'2'.repeat(64)}` }
const preview: ReviewPlanView = {
  collisionPolicy: 'preserve-existing',
  createdAt: 1,
  expiresAt: 10_000,
  items: [{ destination: 'A.md', digest: `sha256:${'a'.repeat(64)}`, id: 'item-1', kind: 'document', size: 3 }],
  operationId: 'operation-1',
  planDigest: `sha256:${'b'.repeat(64)}`,
  reviewToken: 'secret',
  schemaVersion: 1,
  skipped: [{ label: 'link', reason: 'symlink' }],
  source: { digest: `sha256:${'c'.repeat(64)}`, fingerprint: 'root', format: 'markdown-folder', label: 'Course', size: 3 },
  totalBytes: 3,
  vault,
  warnings: ['One source entry was skipped.'],
}

const ok = <Value,>(value: Value): RemoteResult<Value> => ({ ok: true, value })
const committedResult: CommitResult = {
  committed: [{ destination: 'A.md', digest: preview.items[0]!.digest, id: 'item-1' }],
  failed: [],
  operationId: preview.operationId,
  planDigest: preview.planDigest,
  recovery: { snapshots: [], status: 'not-needed', trash: [] },
  skipped: [],
  status: 'committed',
}

class FakeRemote implements ReviewPanelRemote {
  readonly calls: string[] = []
  commitFailures = 0
  readonly commitSignals: Array<AbortSignal | undefined> = []
  approveWait: Promise<RemoteResult<never>> | undefined
  commitWait: Promise<RemoteResult<never>> | undefined
  inspectFailureResult = false
  inspectFailures = 0
  readonly inspectRequests: InspectRequest[] = []
  readonly ['tocktutor-import-export'] = {
    inspect: async (request: InspectRequest): Promise<RemoteResult<ReviewPlanView>> => {
      this.calls.push('inspect')
      this.inspectRequests.push(request)
      if (this.inspectFailures > 0) {
        this.inspectFailures -= 1
        throw new Error('inspect response lost')
      }
      if (this.inspectFailureResult) {
        return { ok: false, error: new NoteVaultError('unsupported-type', 'Unsupported source.') }
      }
      return ok(preview)
    },
    'abandon-import': async (): Promise<RemoteResult<{ status: 'cancelled' }>> => {
      this.calls.push('abandon')
      return ok({ status: 'cancelled' })
    },
    'approve-import': async (): Promise<RemoteResult<{ status: 'approved' }>> => {
      this.calls.push('approve')
      if (this.approveWait !== undefined) return await this.approveWait
      return ok({ status: 'approved' })
    },
    'commit-import': async (_request: ReviewBindingRequest, signal?: AbortSignal): Promise<RemoteResult<never>> => {
      this.calls.push('commit')
      this.commitSignals.push(signal)
      if (this.commitFailures > 0) {
        this.commitFailures -= 1
        throw new Error('commit response lost')
      }
      return await this.commitWait ?? ok(committedResult as never)
    },
    'cancel-import': async (): Promise<RemoteResult<{ status: 'cancelled' }>> => {
      this.calls.push('cancel')
      return ok({ status: 'cancelled' })
    },
    'prepare-backup': async (_request: BackupPrepareRequest): Promise<RemoteResult<BackupPlanView>> => {
      this.calls.push('prepare')
      throw new Error('unused')
    },
    'abandon-backup': async (): Promise<RemoteResult<{ status: 'cancelled' }>> => {
      this.calls.push('abandon-backup')
      return ok({ status: 'cancelled' })
    },
    'approve-backup': async (): Promise<RemoteResult<never>> => { throw new Error('unused') },
    'commit-backup': async (): Promise<RemoteResult<never>> => { throw new Error('unused') },
    'cancel-backup': async (): Promise<RemoteResult<never>> => { throw new Error('unused') },
  }
}

test('drives inspect, explicit approval, progress, and one commit through strict Remote methods', async () => {
  const remote = new FakeRemote()
  const controller = new ImportExportReviewController(remote, {
    authorize: async () => ({ authorization: 'trusted-main' }),
  })
  await controller.startImport('markdown-folder')
  assert.equal(controller.getSnapshot().phase, 'review')
  const reviewed = controller.getSnapshot().preview
  assert.equal(reviewed !== null && 'source' in reviewed ? reviewed.source.label : null, 'Course')
  await controller.approveAndCommit()
  assert.equal(controller.getSnapshot().phase, 'complete')
  assert.deepEqual(remote.calls, ['inspect', 'approve', 'commit'])
})

test('retries a lost inspect response with the same opaque authorization', async () => {
  const remote = new FakeRemote()
  remote.inspectFailures = 1
  let authorizations = 0
  const controller = new ImportExportReviewController(remote, {
    authorize: async () => ({ authorization: `trusted-main-${String(++authorizations)}` }),
  })
  await controller.startImport('markdown-folder')
  assert.equal(controller.getSnapshot().phase, 'error')
  controller.setFormat('csv')
  assert.equal(controller.getSnapshot().format, 'markdown-folder')
  await controller.startBackup()
  assert.equal(remote.calls.length, 1)
  await controller.startImport('markdown-folder')
  assert.equal(controller.getSnapshot().phase, 'review')
  assert.equal(authorizations, 1)
  assert.deepEqual(remote.inspectRequests, [
    { authorization: 'trusted-main-1', format: 'markdown-folder' },
    { authorization: 'trusted-main-1', format: 'markdown-folder' },
  ])
})

test('abandons a no-preview plan when a lost response is disposed', async () => {
  const remote = new FakeRemote()
  remote.inspectFailures = 1
  const controller = new ImportExportReviewController(remote, {
    authorize: async () => ({ authorization: 'trusted-main' }),
  })
  await controller.startImport('markdown-folder')
  controller.dispose()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(remote.calls, ['inspect', 'abandon'])
})

test('clears opaque retry state after a terminal Host failure', async () => {
  const remote = new FakeRemote()
  remote.inspectFailureResult = true
  let authorizations = 0
  const controller = new ImportExportReviewController(remote, {
    authorize: async () => ({ authorization: `trusted-main-${String(++authorizations)}` }),
  })
  await controller.startImport('markdown-folder')
  controller.setFormat('csv')
  assert.equal(controller.getSnapshot().format, 'csv')
  await controller.startBackup()
  assert.equal(authorizations, 2)
  assert.deepEqual(remote.calls, ['inspect', 'prepare'])
})

test('cancelling a pending desktop authorization allows a different operation', async () => {
  const remote = new FakeRemote()
  remote['tocktutor-import-export']['prepare-backup'] = async () => {
    remote.calls.push('prepare')
    return ok({
      archiveDigest: `sha256:${'d'.repeat(64)}`,
      createdAt: 1,
      destinationLabel: 'backup.zip',
      entries: 1,
      expiresAt: 10_000,
      operationId: 'backup-operation',
      planDigest: `sha256:${'e'.repeat(64)}`,
      reviewToken: 'backup-secret',
      totalBytes: 3,
      vault,
    } as never)
  }
  let resolveAuthorization = (_result: { authorization: string }): void => {}
  let authorizationStarted = (): void => {}
  const started = new Promise<void>(resolve => { authorizationStarted = resolve })
  const pendingAuthorization = new Promise<{ authorization: string }>(resolve => { resolveAuthorization = resolve })
  const authorizations: string[] = []
  const controller = new ImportExportReviewController(remote, {
    async authorize(operation) {
      authorizations.push(operation)
      if (authorizations.length === 1) {
        authorizationStarted()
        return await pendingAuthorization
      }
      return { authorization: `trusted-${operation}` }
    },
  })

  const inspecting = controller.startImport('markdown-folder')
  await started
  await controller.cancel()
  resolveAuthorization({ authorization: 'trusted-import-source' })
  await inspecting
  await controller.startBackup()

  assert.equal(controller.getSnapshot().phase, 'review')
  assert.equal(controller.getSnapshot().preview?.operationId, 'backup-operation')
  assert.deepEqual(authorizations, ['import-source', 'backup'])
  assert.deepEqual(remote.calls, ['prepare'])
})

test('a late terminal response cannot clear a newer operation retry authorization', async () => {
  const deferred = <Value,>() => {
    let resolve = (_value: Value): void => {}
    let reject = (_reason?: unknown): void => {}
    const promise = new Promise<Value>((resolvePromise, rejectPromise) => {
      resolve = resolvePromise
      reject = rejectPromise
    })
    return { promise, reject, resolve }
  }

  const outcomes: Array<{ kind: 'import' | 'backup'; authorizations: string[]; retryAuthorizationPreserved: boolean }> = []
  for (const staleKind of ['import', 'backup'] as const) {
    const remote = new FakeRemote()
    const staleResponse = deferred<RemoteResult<never>>()
    const lostResponse = deferred<RemoteResult<never>>()
    let staleStarted = (): void => {}
    let currentStarted = (): void => {}
    const staleStartedPromise = new Promise<void>(resolve => { staleStarted = resolve })
    const currentStartedPromise = new Promise<void>(resolve => { currentStarted = resolve })
    const backupRequests: Array<{ authorization: string }> = []
    remote['tocktutor-import-export'].inspect = async (request) => {
      remote.calls.push('inspect')
      remote.inspectRequests.push(request)
      if (staleKind === 'import' && remote.inspectRequests.length === 1) {
        staleStarted()
        return await staleResponse.promise
      }
      if (staleKind === 'backup' && remote.inspectRequests.length === 1) {
        currentStarted()
        return await lostResponse.promise
      }
      return ok(preview)
    }
    remote['tocktutor-import-export']['prepare-backup'] = async (request: BackupPrepareRequest) => {
      remote.calls.push('prepare')
      backupRequests.push(request)
      if (staleKind === 'backup' && backupRequests.length === 1) {
        staleStarted()
        return await staleResponse.promise
      }
      if (staleKind === 'import' && backupRequests.length === 1) {
        currentStarted()
        return await lostResponse.promise
      }
      return ok({
        archiveDigest: `sha256:${'d'.repeat(64)}`,
        createdAt: 1,
        destinationLabel: 'backup.zip',
        entries: 1,
        expiresAt: 10_000,
        operationId: 'backup-operation',
        planDigest: `sha256:${'e'.repeat(64)}`,
        reviewToken: 'backup-secret',
        totalBytes: 3,
        vault,
      } as never)
    }
    const authorizations: string[] = []
    const controller = new ImportExportReviewController(remote, {
      async authorize(operation) {
        const authorization = `${operation}-${String(authorizations.length + 1)}`
        authorizations.push(authorization)
        return { authorization }
      },
    })

    const staleStart = staleKind === 'import'
      ? controller.startImport('markdown-folder')
      : controller.startBackup()
    await staleStartedPromise
    await controller.cancel()
    const currentStart = staleKind === 'import'
      ? controller.startBackup()
      : controller.startImport('markdown-folder')
    await currentStartedPromise

    staleResponse.resolve({
      ok: false,
      error: new NoteVaultError('unsupported-type', 'Unsupported source.'),
    })
    await staleStart
    lostResponse.reject(new Error('response lost'))
    await currentStart
    assert.equal(controller.getSnapshot().phase, 'error')

    if (staleKind === 'import') await controller.startBackup()
    else await controller.startImport('markdown-folder')

    assert.equal(controller.getSnapshot().phase, 'review')
    const retryAuthorizationPreserved = staleKind === 'import'
      ? backupRequests.length === 2 && backupRequests[0]?.authorization === backupRequests[1]?.authorization
      : remote.inspectRequests.length === 2
        && remote.inspectRequests[0]?.authorization === remote.inspectRequests[1]?.authorization
    outcomes.push({ authorizations, kind: staleKind, retryAuthorizationPreserved })
  }
  assert.deepEqual(outcomes, [
    { authorizations: ['import-source-1', 'backup-2'], kind: 'import', retryAuthorizationPreserved: true },
    { authorizations: ['backup-1', 'import-source-2'], kind: 'backup', retryAuthorizationPreserved: true },
  ])
})

test('retries a lost commit response without repeating approval', async () => {
  const remote = new FakeRemote()
  remote.commitFailures = 1
  const controller = new ImportExportReviewController(remote, {
    authorize: async () => ({ authorization: 'trusted-main' }),
  })
  await controller.startImport('markdown-folder')
  await controller.approveAndCommit()
  assert.equal(controller.getSnapshot().phase, 'error')
  assert.equal(controller.getSnapshot().preview?.operationId, preview.operationId)
  await controller.approveAndCommit()
  assert.equal(controller.getSnapshot().phase, 'complete')
  assert.deepEqual(controller.getSnapshot().result, committedResult)
  assert.deepEqual(remote.calls, ['inspect', 'approve', 'commit', 'commit'])
})

test('cancellation during approval preserves the authoritative commit result', async () => {
  const remote = new FakeRemote()
  let resolve = (_result: RemoteResult<never>): void => {}
  remote.approveWait = new Promise(result => { resolve = result })
  const controller = new ImportExportReviewController(remote, {
    authorize: async () => ({ authorization: 'trusted-main' }),
  })
  await controller.startImport('markdown-folder')
  const committing = controller.approveAndCommit()
  while (!remote.calls.includes('approve')) await Promise.resolve()
  const cancelling = controller.cancel()
  resolve(ok({ status: 'approved' } as never))
  await Promise.all([committing, cancelling])
  assert.equal(remote.commitSignals[0]?.aborted, false)
  assert.equal(controller.getSnapshot().phase, 'complete')
  assert.deepEqual(remote.calls, ['inspect', 'approve', 'commit'])
})

test('cancellation waits for an authoritative in-flight commit result', async () => {
  const remote = new FakeRemote()
  let resolve = (_result: RemoteResult<never>): void => {}
  remote.commitWait = new Promise(result => { resolve = result })
  const controller = new ImportExportReviewController(remote, {
    authorize: async () => ({ authorization: 'trusted-main' }),
  })
  await controller.startImport('markdown-folder')
  const committing = controller.approveAndCommit()
  while (!remote.calls.includes('commit')) await Promise.resolve()
  const cancelling = controller.cancel()
  assert.equal(remote.commitSignals[0]?.aborted, false)
  resolve(ok(committedResult as never))
  await Promise.all([committing, cancelling])
  assert.equal(controller.getSnapshot().phase, 'complete')
  assert.deepEqual(controller.getSnapshot().result, committedResult)
  assert.deepEqual(remote.calls, ['inspect', 'approve', 'commit'])
})

test('disposal does not abort or discard an authoritative commit result', async () => {
  const remote = new FakeRemote()
  let resolve = (_result: RemoteResult<never>): void => {}
  remote.commitWait = new Promise(result => { resolve = result })
  const controller = new ImportExportReviewController(remote, {
    authorize: async () => ({ authorization: 'trusted-main' }),
  })
  await controller.startImport('markdown-folder')
  const committing = controller.approveAndCommit()
  while (!remote.calls.includes('commit')) await Promise.resolve()
  controller.dispose()
  assert.equal(remote.commitSignals[0]?.aborted, false)
  resolve(ok(committedResult as never))
  await committing
  assert.equal(controller.getSnapshot().phase, 'complete')
  assert.deepEqual(controller.getSnapshot().result, committedResult)
  assert.deepEqual(remote.calls, ['inspect', 'approve', 'commit'])
})

test('disposal cancels a held reviewed plan before dropping local state', async () => {
  const remote = new FakeRemote()
  const controller = new ImportExportReviewController(remote, {
    authorize: async () => ({ authorization: 'trusted-main' }),
  })
  await controller.startImport('markdown-folder')
  controller.dispose()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(remote.calls, ['inspect', 'cancel'])
  assert.equal(controller.getSnapshot().phase, 'idle')
})

test('delegates explicit Craft, Notion, and Apple Notes choices to existing reviewed formats', async () => {
  assert.deepEqual(IMPORT_CHOOSER_DELEGATIONS, [
    { format: 'markdown-folder', id: 'craft-folder', label: 'Craft Markdown Folder' },
    { format: 'markdown-zip', id: 'craft-zip', label: 'Craft Markdown ZIP' },
    { format: 'html', id: 'notion-html', label: 'Notion HTML Export' },
    { format: 'markdown-folder', id: 'apple-notes-folder', label: 'Apple Notes Markdown Folder' },
    { format: 'markdown-zip', id: 'apple-notes-zip', label: 'Apple Notes Markdown ZIP' },
    { format: 'html', id: 'apple-notes-html', label: 'Apple Notes HTML Export' },
  ])
  for (const delegation of IMPORT_CHOOSER_DELEGATIONS) {
    const remote = new FakeRemote()
    const controller = new ImportExportReviewController(remote, {
      authorize: async () => ({ authorization: `trusted-${delegation.id}` }),
    })
    await controller.startImport(delegation.format)
    assert.deepEqual(remote.inspectRequests, [{ authorization: `trusted-${delegation.id}`, format: delegation.format }])
    assert.deepEqual(Object.keys(remote.inspectRequests[0]!).sort(), ['authorization', 'format'])
    controller.dispose()
  }
  const html = renderToStaticMarkup(createElement(ImportExportReviewPanelView, {
    onApprove() {},
    onCancel() {},
    onFormat() {},
    onStart() {},
    snapshot: { error: null, format: 'markdown-folder', kind: 'import', phase: 'idle', preview: null, result: null },
  }))
  for (const delegation of IMPORT_CHOOSER_DELEGATIONS) assert.match(html, new RegExp(delegation.label, 'u'))
  assert.doesNotMatch(html, /tocktutor-import-export-review[^"]*rounded-\[10px\]/u)
  assert.match(html, /border-transparent[^"]*hover:bg-\[var\(--tt-selected\)\]/u)
})

test('renders an accessible bounded review without tokens, paths, or unrestricted content', () => {
  const html = renderToStaticMarkup(createElement(ImportExportReviewPanelView, {
    onApprove() {},
    onCancel() {},
    onFormat() {},
    onStart() {},
    snapshot: {
      error: null,
      format: 'markdown-folder',
      kind: 'import',
      phase: 'review',
      preview,
      result: null,
    },
  }))
  assert.match(html, /Import, Backup, and Restore/u)
  assert.match(html, /Review 1 Planned Item/u)
  assert.match(html, /One source entry was skipped\./u)
  assert.match(html, /Approve and Commit/u)
  assert.doesNotMatch(html, /secret|# A|\/Users\//u)
})

test('renders bounded committed, skipped, failed, and recovery evidence', () => {
  const html = renderToStaticMarkup(createElement(ImportExportReviewPanelView, {
    onApprove() {},
    onCancel() {},
    onFormat() {},
    onStart() {},
    snapshot: {
      error: null,
      format: 'markdown-folder',
      kind: 'import',
      phase: 'complete',
      preview,
      result: {
        committed: [{ destination: 'A.md', digest: preview.items[0]!.digest, id: 'item-1' }],
        failed: [{ destination: 'C.md', reason: 'unavailable' }],
        operationId: preview.operationId,
        planDigest: preview.planDigest,
        recovery: { snapshots: [], status: 'not-needed', trash: [] },
        skipped: [{ destination: 'B.md', reason: 'exists' }],
        status: 'partial',
      },
    },
  }))
  assert.match(html, /1 committed, 1 skipped, and 1 failed/u)
  assert.match(html, /Committed: A\.md/u)
  assert.match(html, /Skipped: B\.md/u)
  assert.match(html, /Failed: C\.md/u)
  assert.match(html, /Recovery: not-needed/u)
})

test('disposal cancels active browser work and ignores late completion', async () => {
  let resolve: ((result: RemoteResult<ReviewPlanView>) => void) | undefined
  const remote = new FakeRemote()
  remote['tocktutor-import-export'].inspect = () => new Promise(result => { resolve = result })
  const controller = new ImportExportReviewController(remote, {
    authorize: async () => ({ authorization: 'trusted-main' }),
  })
  const pending = controller.startImport('markdown-folder')
  controller.dispose()
  resolve?.(ok({ ...preview, operationId: 'operation-late' }))
  await pending
  assert.equal(controller.getSnapshot().phase, 'idle')
})
