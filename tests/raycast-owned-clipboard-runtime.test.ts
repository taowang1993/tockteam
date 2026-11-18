import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import test from 'node:test'
import { createContext, runInContext, type Context } from 'node:vm'
// @ts-expect-error This first-party .mjs fixture intentionally has no declaration file.
import { OWNED_CLIPBOARD_DOCUMENT_BASENAME, OWNED_CLIPBOARD_FINAL_TEXT, OWNED_CLIPBOARD_IMAGE_BASENAME, OWNED_CLIPBOARD_PROOF_CASES, OWNED_CLIPBOARD_PROOF_STARTUP_ARGUMENT } from '../scripts/raycast-owned-clipboard-proof-scene.mjs'
// @ts-expect-error This first-party .mjs runtime intentionally has no declaration file.
import { observeOwnedClipboard, runOwnedClipboardProof } from '../scripts/raycast-owned-clipboard-runtime.mjs'

const userData = '/private/tmp/raycast-packaged-desktop.noindex-q7gofR/user-data'
const assets = `${userData}/tmp/tockteam-user-raycast-a1B2c3/source/assets`
const privateText = 'Owned Current Action Clipboard Text'
const privateRichText = 'Owned Rich Clipboard Text'
const privateRichHtml = '<p>Owned <strong>Rich Clipboard Text</strong></p>'
const privateFileText = 'Owned Clipboard Proof Document.\nSynthetic first-party fixture.\n'
const privateError = 'must never be retained from an arbitrary native error'

type SafeRequest = {
  stepId: string
  kind: string
  sessionId: string
  revision: number
  eventId: string
  requestId: string
  matchesExpected: boolean
  targetPath?: string
}

type SafeReply = {
  requestId: string
  eventId: string
  revision: number
  succeeded: boolean
  messageEmpty: boolean
}

type SafeOutcome = {
  sessionId: string
  eventId: string
  revision: number
  succeeded: boolean
  messageEmpty: boolean
}

type ObserverSnapshot = {
  succeeded: boolean
  pid: number
  executable: string
  childPid: number | null
  requests: SafeRequest[]
  replies: SafeReply[]
  outcomes: SafeOutcome[]
  invalidRequestCount: number
  invalidReplyCount: number
  invalidOutcomeCount: number
  invalidFrameCount: number
  overflow: boolean
}

type WriteCall = { receiver: unknown; args: unknown[] }
type FakeWritable = {
  writable: boolean
  calls: WriteCall[]
  write: (this: FakeWritable, chunk: unknown, ...args: unknown[]) => boolean
}

class FakeChildProcess {
  readonly pid: number
  readonly spawnargs: string[]
  readonly stdout = new EventEmitter()
  readonly stdin: FakeWritable

  constructor(pid: number) {
    this.pid = pid
    this.spawnargs = [`/private/tmp/raycast-packaged-desktop.noindex-q7gofR/user-data/tmp/tockteam-user-raycast-a1B2c3/child.mjs`]
    const stdin: FakeWritable = {
      writable: true,
      calls: [],
      write(this: FakeWritable, chunk: unknown, ...args: unknown[]) {
        this.calls.push({ receiver: this, args: [chunk, ...args] })
        return false
      },
    }
    this.stdin = stdin
  }
}

type FakeMainProcess = {
  pid: number
  execPath: string
  argv: string[]
  getBuiltinModule: (name: string) => { ChildProcess: typeof FakeChildProcess }
  _getActiveHandles: () => FakeChildProcess[]
}

function makeFakeProcess(options: { startupArgument?: boolean; children?: FakeChildProcess[] } = {}) {
  const children = options.children ?? [new FakeChildProcess(741)]
  const main: FakeMainProcess = {
    pid: 17,
    execPath: '/prepared/TockTeam Desktop.app/Contents/MacOS/TockTeam Desktop',
    argv: options.startupArgument === false ? [] : ['/prepared/TockTeam Desktop.app', OWNED_CLIPBOARD_PROOF_STARTUP_ARGUMENT],
    getBuiltinModule(name: string) {
      assert.equal(name, 'child_process')
      return { ChildProcess: FakeChildProcess }
    },
    _getActiveHandles: () => children,
  }
  return { main, children }
}

type FakeVmContext = Context & { args: unknown[]; process: FakeMainProcess }
const observerContexts = new WeakMap<FakeMainProcess, FakeVmContext>()

function callObserver(main: FakeMainProcess, childPid?: number, root?: string): ObserverSnapshot {
  let context = observerContexts.get(main)
  if (!context) {
    context = createContext({ process: main, args: [], Buffer }) as FakeVmContext
    observerContexts.set(main, context)
  }
  context.args = childPid === undefined ? (root === undefined ? [] : [undefined, root]) : [childPid, root ?? userData]
  const code = `(${observeOwnedClipboard.toString()})(...args)`
  return runInContext(code, context) as ObserverSnapshot
}

function nativeFrame(index: number, targetUserData = userData, targetBasename?: string): Record<string, unknown> {
  const item = OWNED_CLIPBOARD_PROOF_CASES[index]
  const common = { type: 'native', extensionId: 'owned-clipboard-proof', sessionId: 'session-one', revision: index + 3, eventId: `event-${index + 1}`, requestId: `native-${index + 1}` }
  switch (index) {
    case 0: return { ...common, kind: 'copy', text: privateText }
    case 1: return { ...common, kind: 'copy', text: 'Owned Legacy Action Clipboard Text' }
    case 2: return { ...common, kind: 'clipboard', clipboard: { kind: 'copy', content: { text: '42' }, concealed: false } }
    case 3: return { ...common, kind: 'clipboard', clipboard: { kind: 'copy', content: { text: privateRichText, html: privateRichHtml }, concealed: true } }
    case 4: return { ...common, kind: 'clipboard', clipboard: { kind: 'copy', content: { file: `${targetUserData}/tmp/tockteam-user-raycast-a1B2c3/source/assets/${targetBasename ?? OWNED_CLIPBOARD_DOCUMENT_BASENAME}` }, concealed: false } }
    case 5: return { ...common, kind: 'clipboard', clipboard: { kind: 'copy', content: { file: `${targetUserData}/tmp/tockteam-user-raycast-a1B2c3/source/assets/${targetBasename ?? OWNED_CLIPBOARD_IMAGE_BASENAME}` }, concealed: false } }
    case 6: return { ...common, kind: 'clipboard', clipboard: { kind: 'clear' } }
    case 7: return { ...common, kind: 'copy', text: OWNED_CLIPBOARD_FINAL_TEXT }
    default: throw new Error('Unknown fixture case')
  }
}

function feedLine(child: FakeChildProcess, frame: Record<string, unknown>): void {
  child.stdout.emit('data', `${JSON.stringify(frame)}\n`)
}

function arm(main: FakeMainProcess, child: FakeChildProcess): ObserverSnapshot {
  return callObserver(main, child.pid)
}

function firstChild(children: FakeChildProcess[]): FakeChildProcess {
  const child = children[0]
  assert.ok(child)
  return child
}

test('passive observer sanitizes all eight native requests and preserves original stdin writes', () => {
  const { main, children } = makeFakeProcess()
  const child = firstChild(children)
  const started = arm(main, child)
  assert.equal(started.childPid, child.pid)

  feedLine(child, { type: 'native', extensionId: 'foreign-extension', kind: 'copy', text: 'foreign data' })
  for (let index = 0; index < OWNED_CLIPBOARD_PROOF_CASES.length; index += 1) {
    const line = `${JSON.stringify(nativeFrame(index))}\n`
    if (index === 0) {
      child.stdout.emit('data', line.slice(0, 17))
      child.stdout.emit('data', line.slice(17))
    } else child.stdout.emit('data', line)
    const request = nativeFrame(index)
    const callback = () => undefined
    const acknowledgement = JSON.stringify({ type: 'native-result', revision: request.revision, eventId: request.eventId, requestId: request.requestId, succeeded: true }) + '\n'
    const returned = child.stdin.write.call(child.stdin, acknowledgement, 'utf8', callback)
    assert.equal(returned, false)
    feedLine(child, { type: 'outcome', extensionId: 'owned-clipboard-proof', sessionId: 'session-one', revision: request.revision, eventId: request.eventId, succeeded: true, message: '' })
  }
  const clipboardReadResult = JSON.stringify({ type: 'clipboard-result', extensionId: 'owned-clipboard-proof', sessionId: 'session-one', revision: 8, requestId: 'read-1', succeeded: true, result: privateText }) + '\n'
  child.stdin.write.call(child.stdin, clipboardReadResult, 'utf8')
  const snapshot = callObserver(main)
  assert.equal(snapshot.requests.length, 8, JSON.stringify(snapshot))
  assert.equal(snapshot.replies.length, 8)
  assert.equal(snapshot.outcomes.length, 8)
  assert.equal(snapshot.invalidRequestCount, 0)
  assert.equal(snapshot.invalidReplyCount, 0)
  assert.equal(snapshot.invalidOutcomeCount, 0)
  assert.equal(snapshot.requests.map((row: SafeRequest) => row.stepId).join(','), OWNED_CLIPBOARD_PROOF_CASES.map((row: { id: string }) => row.id).join(','))
  assert.equal(snapshot.requests.every((row: SafeRequest) => row.matchesExpected), true)
  const textFileRequest = snapshot.requests[4]
  const imageFileRequest = snapshot.requests[5]
  assert.ok(textFileRequest)
  assert.ok(imageFileRequest)
  assert.equal(textFileRequest.targetPath, `${assets}/${OWNED_CLIPBOARD_DOCUMENT_BASENAME}`)
  assert.equal(imageFileRequest.targetPath, `${assets}/${OWNED_CLIPBOARD_IMAGE_BASENAME}`)
  assert.equal(snapshot.replies.every((row: SafeReply) => row.succeeded && row.messageEmpty), true)
  assert.equal(snapshot.outcomes.every((row: SafeOutcome) => row.succeeded && row.messageEmpty), true)
  assert.equal(child.stdin.calls.length, 9)
  const firstCall = child.stdin.calls[0]
  const readResultCall = child.stdin.calls[8]
  assert.ok(firstCall)
  assert.ok(readResultCall)
  assert.equal(firstCall.receiver, child.stdin)
  assert.equal(firstCall.args[0], JSON.stringify({ type: 'native-result', revision: 3, eventId: 'event-1', requestId: 'native-1', succeeded: true }) + '\n')
  assert.equal(firstCall.args[1], 'utf8')
  assert.equal(firstCall.args[2] instanceof Function, true)
  assert.equal(readResultCall.args[0], clipboardReadResult)
  const receipt = JSON.stringify(snapshot)
  for (const privateValue of [privateText, privateRichText, privateRichHtml, privateFileText, privateError, 'foreign data']) {
    assert.equal(receipt.includes(privateValue), false)
  }
  assert.equal(receipt.includes('content'), false)
})

test('observer rejects a missing startup flag, wrong child, and repeat arm', () => {
  const noFlag = makeFakeProcess({ startupArgument: false })
  assert.throws(() => arm(noFlag.main, firstChild(noFlag.children)), /owned proof startup argument/u)

  const wrongPid = makeFakeProcess()
  assert.throws(() => callObserver(wrongPid.main, 9999), /Original clipboard proof child/u)

  const duplicate = makeFakeProcess()
  const duplicateChild = firstChild(duplicate.children)
  arm(duplicate.main, duplicateChild)
  assert.throws(() => arm(duplicate.main, duplicateChild), /already armed/u)
  assert.throws(() => callObserver(duplicate.main, undefined, '/tmp/user-data'), /prepared private user-data root/u)
})

test('observer bounds records, refuses foreign asset roots, and never retains native error text', () => {
  const { main, children } = makeFakeProcess()
  const child = firstChild(children)
  arm(main, child)
  for (let index = 0; index < 5; index += 1) feedLine(child, nativeFrame(index, index === 4 ? '/private/tmp/raycast-packaged-desktop.noindex-other/user-data' : userData))
  child.stdin.write.call(child.stdin, JSON.stringify({ type: 'native-result', revision: 7, eventId: 'event-5', requestId: 'native-5', succeeded: false, message: privateError }) + '\n')
  for (let index = 5; index < 8; index += 1) feedLine(child, nativeFrame(index))
  feedLine(child, nativeFrame(7))
  child.stdout.emit('data', 'x'.repeat(262145))
  const snapshot = callObserver(main)
  assert.equal(snapshot.requests.length, 8, JSON.stringify(snapshot))
  assert.equal(snapshot.invalidRequestCount, 2)
  const foreignFileRequest = snapshot.requests[4]
  assert.ok(foreignFileRequest)
  assert.equal(foreignFileRequest.matchesExpected, false)
  assert.equal(foreignFileRequest.targetPath, undefined)
  assert.equal(snapshot.invalidReplyCount, 0)
  const failedReply = snapshot.replies[0]
  assert.ok(failedReply)
  assert.equal(failedReply.succeeded, false)
  assert.equal(failedReply.messageEmpty, false)
  assert.equal(snapshot.invalidOutcomeCount, 0)
  assert.equal(snapshot.overflow, true)
  assert.equal(JSON.stringify(snapshot).includes(privateError), false)
  assert.ok(JSON.stringify(snapshot).length < 12000)
})

type SimulatedStep = { request: SafeRequest; reply: SafeReply; outcome: SafeOutcome }

function simulatedStep(index: number): SimulatedStep {
  const frame = nativeFrame(index)
  const request: SafeRequest = {
    stepId: OWNED_CLIPBOARD_PROOF_CASES[index].id,
    kind: String(frame.kind),
    sessionId: 'simulated-session',
    revision: index + 4,
    eventId: `simulated-event-${index + 1}`,
    requestId: `native-${index + 1}`,
    matchesExpected: true,
  }
  if (index === 4) request.targetPath = `${assets}/${OWNED_CLIPBOARD_DOCUMENT_BASENAME}`
  if (index === 5) request.targetPath = `${assets}/${OWNED_CLIPBOARD_IMAGE_BASENAME}`
  const reply: SafeReply = { requestId: request.requestId, eventId: request.eventId, revision: request.revision, succeeded: true, messageEmpty: true }
  const outcome: SafeOutcome = { sessionId: request.sessionId, eventId: request.eventId, revision: request.revision, succeeded: true, messageEmpty: true }
  return { request, reply, outcome }
}

function simulatedReceipt(index: number, childPid: number): ObserverSnapshot {
  const steps = Array.from({ length: index + 1 }, (_unused, item) => simulatedStep(item))
  return {
    succeeded: true, pid: 17, executable: '/prepared/TockTeam Desktop.app/Contents/MacOS/TockTeam Desktop', childPid,
    requests: steps.map((step: SimulatedStep) => step.request),
    replies: steps.map((step: SimulatedStep) => step.reply),
    outcomes: steps.map((step: SimulatedStep) => step.outcome),
    invalidRequestCount: 0, invalidReplyCount: 0, invalidOutcomeCount: 0, invalidFrameCount: 0, overflow: false,
  }
}

function simulatedReceiptSingle(index: number, childPid: number): ObserverSnapshot {
  const step = simulatedStep(index)
  return {
    succeeded: true, pid: 17, executable: '/prepared/TockTeam Desktop.app/Contents/MacOS/TockTeam Desktop', childPid,
    requests: [step.request], replies: [step.reply], outcomes: [step.outcome],
    invalidRequestCount: 0, invalidReplyCount: 0, invalidOutcomeCount: 0, invalidFrameCount: 0, overflow: false,
  }
}

test('page proof selects each fixed row and records only simulated sanitized receipts', async () => {
  const childPid = 741
  const originalChild = `${childPid}:/private/tmp/raycast-packaged-desktop.noindex-q7gofR/user-data/tmp/tockteam-user-raycast-a1B2c3/child.mjs`
  let childActive = false
  let actionIndex = -1
  const screenshots: string[] = []
  const phases: string[] = []
  const locatorEvents: string[] = []
  const activeChildren = (): string[] => childActive ? [originalChild] : []
  const fixtureDigest = 'a'.repeat(64)
  const fixtures = {
    userData,
    install: { status: () => ({ digest: fixtureDigest, enabled: true }) },
    identity: { digest: fixtureDigest },
  }
  const search = {
    fill: async (value: string) => { locatorEvents.push(`fill:${value}`) },
    press: async (value: string) => { locatorEvents.push(`press:${value}`); if (value === 'Enter') childActive = true },
  }
  const page = {
    locator(selector: string) {
      locatorEvents.push(`locator:${selector}`)
      return {
        fill: search.fill,
        press: search.press,
        click: async () => {
          const row = /^\[data-item-id="([^"]+)"\]$/u.exec(selector)
          if (row) locatorEvents.push(`select:${row[1]}`)
        },
        waitFor: async () => { locatorEvents.push(`wait:${selector}`) },
      }
    },
    getByText(text: string, options: { exact: boolean }) {
      assert.equal(options.exact, true)
      return { waitFor: async (options: { state: string }) => { assert.equal(options.state, 'visible'); locatorEvents.push(`text:${text}`) } }
    },
    getByRole(role: string, options: { name: string; exact: boolean }) {
      assert.equal(options.exact, true)
      if (role === 'dialog') {
        return {
          getByRole: (_childRole: string, childOptions: { name: string; exact: boolean }) => ({
            click: async () => {
              const index = OWNED_CLIPBOARD_PROOF_CASES.findIndex((item: { actionTitle: string }) => item.actionTitle === childOptions.name)
              assert.ok(index >= 0)
              actionIndex = index
              locatorEvents.push(`action:${childOptions.name}`)
            },
          }),
        }
      }
      return {
        click: async () => {
          locatorEvents.push(`role:${role}:${options.name}`)
          if (options.name === 'Back to Search') childActive = false
        },
      }
    },
  }
  const evaluateMain = async (observer: typeof observeOwnedClipboard, args: unknown[], label: string): Promise<ObserverSnapshot> => {
    assert.equal(observer, observeOwnedClipboard)
    if (label === 'owned-clipboard-arm') {
      assert.deepEqual(args, [childPid, userData])
      return { ...simulatedReceiptSingle(0, childPid), childPid, requests: [], replies: [], outcomes: [] }
    }
    assert.match(label, /^owned-clipboard-read-[1-8]$/u)
    assert.deepEqual(args, [])
    return simulatedReceipt(actionIndex, childPid)
  }
  const result = await runOwnedClipboardProof(page, {
    fixtures,
    phase: (name: string) => phases.push(name),
    shot: async (name: string) => { screenshots.push(name) },
    activeChildren,
    evaluateMain,
    signal: { throwIfAborted: () => undefined },
  })
  assert.equal(result.steps.length, 8)
  assert.deepEqual(result.steps.map((step: { caseId: string }) => step.caseId), OWNED_CLIPBOARD_PROOF_CASES.map((item: { id: string }) => item.id))
  assert.deepEqual(screenshots, ['owned-clipboard-ready-dark.png', 'owned-clipboard-completed-dark.png'])
  assert.equal(activeChildren().length, 0)
  assert.equal(fixtures.install.status().enabled, true)
  assert.equal(result.clipboardValuesRecorded, false)
  assert.equal(result.clipboardReadValuesRecorded, false)
  assert.equal(result.imagePixelProof, false)
  assert.equal(result.independentOsClipboardObservation, false)
  const receipt = JSON.stringify(result)
  for (const privateValue of [privateText, privateRichText, privateRichHtml, privateFileText]) assert.equal(receipt.includes(privateValue), false)
  assert.equal(locatorEvents.includes('fill:Show Clipboard Proof'), true)
  assert.equal(locatorEvents.includes('press:Enter'), true)
  assert.equal(phases.length, 10)
})
