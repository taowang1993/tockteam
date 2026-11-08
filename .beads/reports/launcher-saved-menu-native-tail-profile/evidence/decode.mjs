import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const args = process.argv.slice(2)
assert.equal(args.length, 4, 'Usage: node saved-menu-tail-trace-decode-01.mjs signposts.xml samples.xml expected-pid js-wall-ms')
const [signpostsPath, samplesPath, pidText, wallText] = args
const expectedPid = Number(pidText), jsWallMs = Number(wallText)
assert.ok(Number.isSafeInteger(expectedPid) && expectedPid > 0, 'Expected PID must be a positive safe integer')
assert.ok(Number.isFinite(jsWallMs) && jsWallMs > 0, 'Measured JS wall time must be a positive number of milliseconds')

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
const frameKey = frame => JSON.stringify([frame.name, frame.binaryName, frame.binaryPath, frame.binaryUuid])
const moduleKey = frame => JSON.stringify([frame.binaryName, frame.binaryPath, frame.binaryUuid])
const boundedText = (text, max = frameNameLimit) => text.length <= max ? { value: text, truncated: false }
  : { value: text.slice(0, max - 1) + '…', truncated: true }
const roundedMs = ns => Number((ns / 1_000_000).toFixed(3))
const rank = values => [...values.values()].sort((left, right) => right.samples - left.samples || right.weightNs - left.weightNs
  || left.key.localeCompare(right.key))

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
assert.equal(signposts.length, 2, 'Expected exactly one unique begin and end after removing repeated exact rows')
const begins = signposts.filter(event => event.event === 'Begin')
const ends = signposts.filter(event => event.event === 'End')
assert.equal(begins.length, 1, 'Expected one unique TockSavedMenuTail Begin')
assert.equal(ends.length, 1, 'Expected one unique TockSavedMenuTail End')
const begin = begins[0], end = ends[0]
for (const event of [begin, end]) {
  assert.equal(event.pid, expectedPid, 'Signpost belongs to the expected owned process')
  assert.match(event.threadName, /^Main Thread\b/u, 'Signpost belongs to Main thread')
}
assert.equal(begin.pid, end.pid)
assert.equal(begin.tid, end.tid, 'Begin and End use the same Main TID')
assert.equal(begin.threadName, end.threadName, 'Begin and End use the same Main thread identity')
assert.equal(begin.identifier, end.identifier, 'Begin and End use the same signpost identifier')
assert.equal(begin.name, end.name)
assert.equal(begin.subsystem, end.subsystem)
assert.ok(end.timeNs > begin.timeNs, 'The monotonic signpost window has positive duration')
const windowNs = end.timeNs - begin.timeNs
const windowMs = windowNs / 1_000_000
const wallDifferenceMs = Math.abs(windowMs - jsWallMs)
assert.ok(wallDifferenceMs <= 5, `Signpost and JS wall windows differ by ${wallDifferenceMs.toFixed(6)} ms (limit 5 ms)`)

const samplesDoc = readXml(samplesPath)
const sampleRows = allNamed(samplesDoc.root, 'row')
const counts = { allRows: sampleRows.length, sameProcessAndMainTid: 0, inWindow: 0, runningInWindow: 0, nonRunningInWindow: 0 }
const selectedSamples = []
for (const row of sampleRows) {
  const timeNs = safeIntegerText(direct(row, 'sample-time', samplesDoc.ids), 'Sample timestamp')
  const thread = direct(row, 'thread', samplesDoc.ids)
  const process = direct(row, 'process', samplesDoc.ids)
  const tid = safeIntegerText(direct(thread, 'tid', samplesDoc.ids), 'Sample thread TID')
  const pid = safeIntegerText(direct(process, 'pid', samplesDoc.ids), 'Sample process PID')
  if (pid !== expectedPid || tid !== begin.tid) continue
  counts.sameProcessAndMainTid++
  assert.match(formatted(thread), /^Main Thread\b/u, 'Selected sample TID is labeled Main Thread')
  if (timeNs < begin.timeNs || timeNs > end.timeNs) continue
  counts.inWindow++
  const state = formatted(direct(row, 'thread-state', samplesDoc.ids))
  if (state !== 'Running') {
    counts.nonRunningInWindow++
    continue
  }
  counts.runningInWindow++
  const weightNs = safeIntegerText(direct(row, 'weight', samplesDoc.ids), 'Sample weight')
  const stackNode = maybeDirect(row, 'tagged-backtrace', samplesDoc.ids)
  assert.ok(stackNode, 'A selected Running sample must have a tagged backtrace')
  const frames = stackNode.children.filter(child => child.name === 'frame').map(frame => frameInfo(frame, samplesDoc.ids))
  assert.ok(frames.length > 0, 'A selected Running sample must contain at least one frame')
  selectedSamples.push({ timeNs, weightNs, frames })
}
assert.ok(selectedSamples.length > 0, 'Expected Running Main-thread samples inside the signpost window')

const leafAgg = new Map(), inclusiveFrameAgg = new Map(), moduleAgg = new Map(), stackAgg = new Map()
const add = (map, key, data, weightNs) => {
  let item = map.get(key)
  if (!item) {
    item = { key, samples: 0, weightNs, ...data }
    map.set(key, item)
  }
  item.samples++
  if (item.samples > 1) item.weightNs += weightNs
}
let totalWeightNs = 0
for (const sample of selectedSamples) {
  totalWeightNs += sample.weightNs
  const leaf = sample.frames[0]
  const leafId = frameKey(leaf)
  add(leafAgg, leafId, { frame: leaf }, sample.weightNs)

  const uniqueFrames = new Map(sample.frames.map(frame => [frameKey(frame), frame]))
  for (const [key, frame] of uniqueFrames) add(inclusiveFrameAgg, key, { frame }, sample.weightNs)
  const uniqueModules = new Map(sample.frames.map(frame => [moduleKey(frame), frame]))
  for (const [key, frame] of uniqueModules) add(moduleAgg, key, { binaryName: frame.binaryName, binaryPath: frame.binaryPath, binaryUuid: frame.binaryUuid }, sample.weightNs)

  const stackKey = JSON.stringify(sample.frames.map(frameKey))
  add(stackAgg, stackKey, { frames: sample.frames }, sample.weightNs)
}

const toFrameRecord = item => ({
  frame: boundedText(item.frame.name).value,
  binary: boundedText(item.frame.binaryName).value,
  binaryPath: item.frame.binaryPath ? boundedText(item.frame.binaryPath, 240).value : null,
  samples: item.samples,
  weightMs: roundedMs(item.weightNs),
})
const toModuleRecord = item => ({
  binary: boundedText(item.binaryName).value,
  binaryPath: item.binaryPath ? boundedText(item.binaryPath, 240).value : null,
  samples: item.samples,
  weightMs: roundedMs(item.weightNs),
})
const commonStacks = rank(stackAgg).slice(0, 3).map(item => {
  const frames = item.frames.slice(0, 64).map(frame => {
    const name = boundedText(frame.name), binary = boundedText(frame.binaryName)
    return `${name.value} [${binary.value}]`
  })
  return {
    samples: item.samples,
    weightMs: roundedMs(item.weightNs),
    depth: item.frames.length,
    pathLeafToRoot: frames.join(' ← '),
    omittedFrames: Math.max(0, item.frames.length - frames.length),
  }
})

const output = {
  schema: 'saved-menu-tail-trace-decode/v1',
  parser: { package: `sax@${parserPackage.version}`, path: saxPath, sha256: parserSha256 },
  inputs: { signpostsBytes: signpostsDoc.bytes, samplesBytes: samplesDoc.bytes },
  controlValidation: {
    expectedPid,
    beginPid: begin.pid,
    endPid: end.pid,
    mainThreadName: begin.threadName,
    mainTid: begin.tid,
    signpostName: begin.name,
    signpostSubsystem: begin.subsystem,
    rawMatchingRows: rawTargetEvents.length,
    uniqueMatchingRows: signposts.length,
    exactDuplicateRowsRemoved: rawTargetEvents.length - signposts.length,
    beginNs: begin.timeNs,
    endNs: end.timeNs,
    windowMs,
    measuredJsWallMs: jsWallMs,
    absoluteDifferenceMs: Number(wallDifferenceMs.toFixed(6)),
    withinFiveMs: wallDifferenceMs <= 5,
  },
  sampleFilter: {
    processPid: expectedPid,
    mainTid: begin.tid,
    state: 'Running',
    window: 'inclusive monotonic interval [beginNs, endNs]',
    counts,
    selectedSampleCount: selectedSamples.length,
    selectedWeightNs: totalWeightNs,
    selectedWeightMs: roundedMs(totalWeightNs),
  },
  profile: {
    topLeafFrames: rank(leafAgg).slice(0, 10).map(toFrameRecord),
    inclusiveBranchesUniquePerSample: rank(inclusiveFrameAgg).slice(0, 12).map(toFrameRecord),
    inclusiveModulesUniquePerSample: rank(moduleAgg).slice(0, 10).map(toModuleRecord),
    commonFullStackPaths: commonStacks,
  },
  outputLimits: { topLeafFrames: 10, inclusiveBranches: 12, inclusiveModules: 10, fullStackPaths: 3, maxFramesPerPath: 64, maxFrameNameChars: frameNameLimit },
}
console.log(JSON.stringify(output, null, 2))
