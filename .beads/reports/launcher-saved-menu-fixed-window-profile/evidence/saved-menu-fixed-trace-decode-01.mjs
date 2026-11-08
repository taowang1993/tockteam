import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { mapSavedMenuTraceWindows } from './saved-menu-fixed-trace-windows-01.mjs'

const args = process.argv.slice(2)
assert.equal(args.length, 3, 'Expected signpost XML, time-profile XML, and the completed app receipt')
const [signpostsPath, samplesPath, receiptPath] = args
const receipt = readFileSync(receiptPath)
assert.ok(receipt.length <= 256 * 1024)
const app = JSON.parse(receipt)
assert.ok(app.checksPassed && app.cleanupPassed)
assert.deepEqual(app.remainingOwned, [])
assert.equal(app.sessions.length, 1)
const { pid: expectedPid, executable, result } = app.savedMenuRestore
assert.equal(expectedPid, app.sessions[0].rootPid)
assert.equal(result.profiler.targetPid, expectedPid)
assert.equal(result.profiler.retired, true)
assert.deepEqual(result.profiler.terminal, { code: 0, signal: null })
assert.deepEqual(result.metrics.map(row => row.mode), ['control', 'before', 'before', 'control'])

const repo = '/Users/taowang/projects/tockteam'
const saxPath = `${repo}/node_modules/.pnpm/sax@1.6.1/node_modules/sax/lib/sax.js`
const saxPackagePath = `${repo}/node_modules/.pnpm/sax@1.6.1/node_modules/sax/package.json`
const require = createRequire(import.meta.url)
const sax = require(saxPath)
const parserPackage = JSON.parse(readFileSync(saxPackagePath, 'utf8'))
assert.equal(parserPackage.version, '1.6.1')
const parserSha256 = createHash('sha256').update(readFileSync(saxPath)).digest('hex')

const inputLimitBytes = 16 * 1024 * 1024
const readXml = path => {
  const bytes = readFileSync(path)
  assert.ok(bytes.length <= inputLimitBytes, `XML input exceeds ${inputLimitBytes} bytes`)
  const rootStack = []
  let root
  const parser = sax.parser(true)
  parser.onerror = error => { throw error }
  parser.onopentag = tag => {
    const node = { name: tag.name, attrs: tag.attributes, text: '', children: [] }
    if (rootStack.length) rootStack.at(-1).children.push(node)
    else {
      assert.equal(root, undefined, 'XML must have one root element')
      root = node
    }
    rootStack.push(node)
  }
  parser.ontext = text => { if (rootStack.length) rootStack.at(-1).text += text }
  parser.oncdata = text => { if (rootStack.length) rootStack.at(-1).text += text }
  parser.onclosetag = () => { rootStack.pop() }
  parser.write(bytes.toString('utf8')).close()
  assert.ok(root && rootStack.length === 0, 'XML document must be complete')

  const ids = new Map()
  const indexIds = node => {
    const id = node.attrs.id
    if (id !== undefined) {
      assert.ok(!ids.has(id), `Duplicate XML id ${id}`)
      ids.set(id, node)
    }
    for (const child of node.children) indexIds(child)
  }
  indexIds(root)
  return { root, ids, bytes: bytes.length }
}

const resolveNode = (node, ids, seen = new Set()) => {
  const ref = node?.attrs.ref
  if (ref === undefined) return node
  assert.ok(!seen.has(ref), `Cyclic XML reference ${ref}`)
  const target = ids.get(ref)
  assert.ok(target, `Missing XML reference ${ref}`)
  const nextSeen = new Set(seen)
  nextSeen.add(ref)
  return resolveNode(target, ids, nextSeen)
}
const direct = (node, name, ids) => {
  const selected = node.children.find(child => child.name === name)
  assert.ok(selected, `Missing ${name} field in XML row`)
  return resolveNode(selected, ids)
}
const maybeDirect = (node, name, ids) => {
  const selected = node.children.find(child => child.name === name)
  return selected === undefined ? undefined : resolveNode(selected, ids)
}
const allNamed = (root, name) => {
  const found = []
  const walk = node => {
    if (node.name === name) found.push(node)
    for (const child of node.children) walk(child)
  }
  walk(root)
  return found
}
const canonicalXmlNode = (node, ids) => {
  const selected = resolveNode(node, ids)
  const attrs = Object.fromEntries(Object.entries(selected.attrs).filter(([key]) => key !== 'id' && key !== 'ref').sort(([left], [right]) => left.localeCompare(right)))
  return { name: selected.name, attrs, text: valueText(selected), children: selected.children.map(child => canonicalXmlNode(child, ids)) }
}
const valueText = node => node.text.trim()
const formatted = node => node.attrs.fmt ?? valueText(node)
const safeIntegerText = (node, label) => {
  const value = Number(valueText(node))
  assert.ok(Number.isSafeInteger(value) && value >= 0, `${label} must be a nonnegative safe integer`)
  return value
}
const frameNameLimit = 160
const frameInfo = (rawFrame, ids) => {
  const frame = resolveNode(rawFrame, ids)
  const binaryNode = maybeDirect(frame, 'binary', ids)
  const frameName = frame.attrs.name ?? valueText(frame) ?? '[unnamed frame]'
  return {
    name: frameName || '[unnamed frame]',
    binaryName: binaryNode?.attrs.name ?? '[unknown binary]',
    binaryPath: binaryNode?.attrs.path ?? null,
    binaryUuid: binaryNode?.attrs.UUID ?? null,
  }
}
const boundedText = (text, max = frameNameLimit) => text.length <= max ? { value: text, truncated: false }
  : { value: text.slice(0, max - 1) + '…', truncated: true }
const roundedMs = ns => Number((ns / 1_000_000).toFixed(3))

const signpostsDoc = readXml(signpostsPath)
const signpostRows = allNamed(signpostsDoc.root, 'row')
const rawTargetEvents = signpostRows.map(row => {
  const name = formatted(direct(row, 'signpost-name', signpostsDoc.ids))
  const subsystem = formatted(direct(row, 'subsystem', signpostsDoc.ids))
  if (name !== 'TockSavedMenuTail' || subsystem !== 'ai.deepseek.tockteam.proof') return undefined
  const timeNode = direct(row, 'event-time', signpostsDoc.ids)
  const threadNode = direct(row, 'thread', signpostsDoc.ids)
  const processNode = direct(row, 'process', signpostsDoc.ids)
  const eventNode = direct(row, 'event-type', signpostsDoc.ids)
  const identifierNode = direct(row, 'os-signpost-identifier', signpostsDoc.ids)
  const tid = safeIntegerText(direct(threadNode, 'tid', signpostsDoc.ids), 'Main thread TID')
  const pid = safeIntegerText(direct(processNode, 'pid', signpostsDoc.ids), 'Signpost process PID')
  return {
    key: JSON.stringify(canonicalXmlNode(row, signpostsDoc.ids)),
    event: {
      timeNs: safeIntegerText(timeNode, 'Signpost timestamp'),
      threadName: formatted(threadNode),
      tid,
      pid,
      event: formatted(eventNode),
      identifier: valueText(identifierNode),
      name,
      subsystem,
    },
  }
}).filter(Boolean)

const uniqueSignposts = new Map()
for (const record of rawTargetEvents) {
  if (!uniqueSignposts.has(record.key)) uniqueSignposts.set(record.key, record.event)
}
const signposts = [...uniqueSignposts.values()]
const windows = mapSavedMenuTraceWindows(signposts, result.metrics, expectedPid)
const mainTid = windows[0].tid
const samplesDoc = readXml(samplesPath)
const sampleRows = allNamed(samplesDoc.root, 'row')
const samples = []
const contains = (range, ns) => ns >= range.beginNs && ns <= range.endNs
for (const row of sampleRows) {
  const timeNs = safeIntegerText(direct(row, 'sample-time', samplesDoc.ids), 'Sample timestamp')
  if (!windows.some(window => contains(window.first, timeNs) || contains(window.late, timeNs))) continue
  const process = direct(row, 'process', samplesDoc.ids)
  if (safeIntegerText(direct(process, 'pid', samplesDoc.ids), 'Sample PID') !== expectedPid) continue
  const thread = direct(row, 'thread', samplesDoc.ids)
  if (safeIntegerText(direct(thread, 'tid', samplesDoc.ids), 'Sample TID') !== mainTid) continue
  assert.match(formatted(thread), /^Main Thread\b/u)
  const state = formatted(direct(row, 'thread-state', samplesDoc.ids))
  if (state !== 'Running') { samples.push({ timeNs, state }); continue }
  const weightNs = safeIntegerText(direct(row, 'weight', samplesDoc.ids), 'Sample weight')
  const stack = direct(row, 'tagged-backtrace', samplesDoc.ids)
  const frames = stack.children.filter(child => child.name === 'frame').map(frame => frameInfo(frame, samplesDoc.ids))
  assert.ok(frames.length > 0)
  samples.push({ timeNs, state, weightNs, frames })
}

const frameGroups = {
  appKitStatusItem: ({name, binaryName}) => binaryName === 'AppKit'
    && /^[-+]\[NS(?:SceneStatusItem|StatusItem(?:Scene)?|StatusBar(?:Button(?:Cell)?|Window)?)(?:\(| )/u.test(name),
  connectStatusItemScene: ({name, binaryName}) => binaryName === 'AppKit'
    && ['-[NSSceneStatusItem _connectScene:]', '-[NSStatusBar(NSInternal) _connectScene:]', '-[NSStatusItemScene initWithSession:connectionOptions:]'].includes(name),
  drawStatusItemReplica: ({name, binaryName}) => binaryName === 'AppKit' && name === '-[NSStatusItem _redrawReplicantSnapshot:sourceView:]',
  drawStatusButton: ({name, binaryName}) => binaryName === 'AppKit' && name === '-[NSStatusBarButtonCell drawWithFrame:inView:]',
  coreAnimationCommit: ({name, binaryName}) => binaryName === 'QuartzCore' && name === 'CA::Transaction::commit()',
  appKitConstraintLayout: ({name, binaryName}) => binaryName === 'AppKit' && name === '-[NSWindow(NSConstraintBasedLayoutInternal) layoutIfNeeded]',
  namedV8GarbageCollection: ({name}) => /\bv8::internal::(?:.*Collector|.*Scaveng|Heap::CollectGarbage|Heap::PerformGarbageCollection|.*MinorGC)/u.test(name),
}
const derived = ['statusItemAndCommit', 'commitWithoutStatusItem', 'neitherStatusItemNorCommit']
const increment = (row, weightNs) => { row.samples++; row.weightNs += weightNs }
const row = () => ({ samples: 0, weightNs: 0 })
const leafKey = frame => `${boundedText(frame.name).value} [${boundedText(frame.binaryName).value}]`
const summarize = range => {
  if (!range) return null
  const selected = samples.filter(sample => contains(range, sample.timeNs))
  const running = selected.filter(sample => sample.state === 'Running')
  const groups = Object.fromEntries([...Object.keys(frameGroups), ...derived].map(key => [key, row()]))
  const states = {}
  const leaf = new Map(), representative = {}
  let runningWeightNs = 0
  for (const sample of selected) states[sample.state] = (states[sample.state] ?? 0) + 1
  for (const { frames, weightNs } of running) {
    runningWeightNs += weightNs
    const present = Object.fromEntries(Object.entries(frameGroups).map(([key, matches]) => [key, frames.some(matches)]))
    const { appKitStatusItem, coreAnimationCommit } = present
    present.statusItemAndCommit = appKitStatusItem && coreAnimationCommit
    present.commitWithoutStatusItem = coreAnimationCommit && !appKitStatusItem
    present.neitherStatusItemNorCommit = !appKitStatusItem && !coreAnimationCommit
    for (const [key, matches] of Object.entries(present)) {
      if (!matches) continue
      increment(groups[key], weightNs)
      if (['appKitStatusItem','commitWithoutStatusItem','neitherStatusItemNorCommit','namedV8GarbageCollection'].includes(key)
        && !representative[key]) representative[key] = frames.slice(0, 64).map(leafKey)
    }
    const key = leafKey(frames[0])
    if (!leaf.has(key)) leaf.set(key, row())
    increment(leaf.get(key), weightNs)
  }
  assert.equal(groups.appKitStatusItem.samples + groups.commitWithoutStatusItem.samples + groups.neitherStatusItemNorCommit.samples, running.length)
  const topLeaves = [...leaf].sort((left, right) => right[1].weightNs - left[1].weightNs || left[0].localeCompare(right[0])).slice(0, 8)
    .map(([name, counts]) => ({ name, ...counts }))
  return { ...range, wallMs:roundedMs(range.endNs - range.beginNs), states, runningSamples:running.length,
    runningWeightMs:roundedMs(runningWeightNs), groups, topLeaves, representative }
}
const measured = windows.map(window => ({
  pass:window.pass, mode:window.mode, firstTickMs:window.firstTickMs, windowElapsedMs:window.windowElapsedMs,
  firstClockErrorMs:window.firstErrorMs, windowClockErrorMs:window.wholeErrorMs,
  beforeFirst:summarize(window.first), afterFirst:summarize(window.late), largestLater:summarize(window.largestLater),
}))
const control = measured.filter(window => window.mode === 'control' && window.largestLater)
  .sort((left, right) => right.largestLater.wallMs - left.largestLater.wallMs)
const fastStall = control.find(window => window.firstTickMs < 25 && window.largestLater.wallMs >= 75)
const primary = fastStall ?? control[0]
assert.ok(samples.some(sample => sample.state === 'Running'), 'Expected Running samples on the exact Main thread')
console.log(JSON.stringify({
  schema:'saved-menu-fixed-window-trace/v1',
  target:{pid:expectedPid, tid:mainTid, executable},
  parser:{package:`sax@${parserPackage.version}`, path:saxPath, sha256:parserSha256},
  inputs:{signpostsBytes:signpostsDoc.bytes, samplesBytes:samplesDoc.bytes},
  rawMatchingMarkers:rawTargetEvents.length, uniqueMatchingMarkers:signposts.length,
  allSampleRows:sampleRows.length, observedMainSamples:samples.length,
  selection:{primaryPass:primary?.pass ?? null, fastFirstThenStallReproduced:!!fastStall,
    firstTickMaxMs:25, laterGapMinMs:75, controlLaterGapAtLeast75Ms:control.some(pass => pass.largestLater.wallMs >= 75)},
  windowRule:'Sample states from the exact owned PID and Main TID. Named stack groups count each Running sample at most once per group.',
  measured,
}, null, 2))
