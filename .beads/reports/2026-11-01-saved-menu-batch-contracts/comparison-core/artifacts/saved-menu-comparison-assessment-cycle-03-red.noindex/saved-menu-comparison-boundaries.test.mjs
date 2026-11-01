import assert from 'node:assert/strict'
import test from 'node:test'
import { assessSavedMenuComparison } from './saved-menu-comparison-assessment.mjs'

const comparatorNames = ['current-node', 'batched-node', 'batched-native-four']
const controlNames = ['matrixFinished', 'sourceIntegrity', 'fixtureIntegrity', 'resourcesPassed', 'actorsStopped', 'fixtureRemoved', 'resultSaved']

function makeRows({ baselineGap = [100, 100, 100], baselineWall = [100, 100, 100], nativeGap = [80, 80, 80], nativeWall = [90, 90, 90], nativeCalls = Array.from({ length: 3 }, () => Array(8).fill(1)) } = {}) {
  const rows = []
  for (let round = 0; round < 3; round++) {
    for (let order = 0; order < 3; order++) {
      const comparator = comparatorNames[(round + order) % 3]
      const position = comparatorNames.indexOf(comparator)
      rows.push({
        round,
        comparator,
        wallMs: position === 0 ? baselineWall[round] : position === 1 ? 95 : nativeWall[round],
        maxEventLoopGapMs: position === 0 ? baselineGap[round] : position === 1 ? 95 : nativeGap[round],
        restoredButtons: 64,
        closedControllers: 64,
        runtimeCalls: 0,
        nativeCallMs: position === 2 ? [...nativeCalls[round]] : [],
      })
    }
  }
  return rows
}

const makeControls = () => Object.fromEntries(controlNames.map(name => [name, true]))
const inputFor = (rows = makeRows(), controls = makeControls()) => ({ rows, controls })
const expected = materialGain => ({ evaluated: true, materialGain })
const notEvaluated = () => ({ evaluated: false, materialGain: null })

test('exact 80 percent gap and 90 percent wall medians pass with all three paired wins', () => {
  const result = assessSavedMenuComparison(inputFor())
  assert.deepEqual(result, expected(true))
  assert.equal(Object.isFrozen(result), true)
})

test('either median just above its threshold prevents a material gain', () => {
  for (const rows of [
    makeRows({ nativeGap: [80.001, 80.001, 80.001] }),
    makeRows({ nativeWall: [90.001, 90.001, 90.001] }),
  ]) assert.deepEqual(assessSavedMenuComparison(inputFor(rows)), expected(false))
})

test('each round must beat its current-node row on both measures even when medians pass', () => {
  for (const rows of [
    makeRows({ nativeGap: [70, 100, 70], nativeWall: [70, 70, 70] }),
    makeRows({ nativeGap: [70, 70, 70], nativeWall: [70, 100, 70] }),
  ]) assert.deepEqual(assessSavedMenuComparison(inputFor(rows)), expected(false))
})

test('the thresholds use the middle sample rather than the mean', () => {
  for (const rows of [
    makeRows({ nativeGap: [1, 90, 90] }),
    makeRows({ nativeWall: [1, 95, 95] }),
  ]) assert.deepEqual(assessSavedMenuComparison(inputFor(rows)), expected(false))
})

test('native call durations allow 50 milliseconds and block a material gain above it', () => {
  const atLimit = Array.from({ length: 3 }, () => Array(8).fill(50))
  assert.deepEqual(assessSavedMenuComparison(inputFor(makeRows({ nativeCalls: atLimit }))), expected(true))
  const overLimit = Array.from({ length: 3 }, () => Array(8).fill(1))
  overLimit[1][6] = 50.001
  assert.deepEqual(assessSavedMenuComparison(inputFor(makeRows({ nativeCalls: overLimit }))), expected(false))
})

test('every well-formed favorable prefix from zero through eight rows remains unevaluated', () => {
  const rows = makeRows()
  for (let length = 0; length < 9; length++) {
    const result = assessSavedMenuComparison(inputFor(rows.slice(0, length)))
    assert.deepEqual(result, notEvaluated(), `prefix length ${length}`)
    assert.equal(Object.isFrozen(result), true)
  }
})

test('the complete three-round comparator rotation and scalar round values are required', () => {
  const malformed = [
    ['wrong first comparator', rows => { rows[0].comparator = 'batched-node' }],
    ['wrong round position', rows => { rows[3].round = 0 }],
    ['duplicate comparator in a round', rows => { rows[1].comparator = rows[0].comparator }],
    ['noninteger round', rows => { rows[0].round = 0.5 }],
    ['out of range round', rows => { rows[8].round = 3 }],
    ['missing row field', rows => { delete rows[0].wallMs }],
    ['extra row field', rows => { rows[0].extra = 1 }],
    ['symbol row field', rows => { rows[0][Symbol('unexpected')] = 1 }],
    ['extra row', rows => { rows.push({ ...rows[8] }) }],
  ]
  for (const [label, mutate] of malformed) {
    const rows = makeRows()
    mutate(rows)
    assert.throws(() => assessSavedMenuComparison(inputFor(rows)), TypeError, label)
  }
})

test('measurement numbers reject coercion, nonfinite values, negatives, and boxed numbers', () => {
  let coercions = 0
  const coercible = { valueOf() { coercions++; return 1 } }
  const invalid = [-1, NaN, Infinity, -Infinity, '1', true, 1n, Symbol('number'), new Number(1), coercible, undefined]
  for (const [index, value] of invalid.entries()) {
    for (const field of ['wallMs', 'maxEventLoopGapMs']) {
      const rows = makeRows()
      rows[0][field] = value
      assert.throws(() => assessSavedMenuComparison(inputFor(rows)), TypeError, `${field} invalid case ${index}`)
    }
  }
  assert.equal(coercions, 0)
})

test('counts and native timing arrays use exact values and shapes', () => {
  const invalidRows = [
    ['restored count', rows => { rows[0].restoredButtons = 63 }],
    ['closed count', rows => { rows[0].closedControllers = 63 }],
    ['runtime calls', rows => { rows[0].runtimeCalls = 1 }],
    ['missing native timing', rows => { rows.find(row => row.comparator === 'batched-native-four').nativeCallMs.pop() }],
    ['extra native timing', rows => { rows.find(row => row.comparator === 'batched-native-four').nativeCallMs.push(1) }],
    ['native timings on ordinary row', rows => { rows.find(row => row.comparator === 'current-node').nativeCallMs = Array(8).fill(1) }],
    ['negative native timing', rows => { rows.find(row => row.comparator === 'batched-native-four').nativeCallMs[0] = -0.1 }],
    ['nonfinite native timing', rows => { rows.find(row => row.comparator === 'batched-native-four').nativeCallMs[0] = NaN }],
    ['string native timing', rows => { rows.find(row => row.comparator === 'batched-native-four').nativeCallMs[0] = '1' }],
    ['boxed native timing', rows => { rows.find(row => row.comparator === 'batched-native-four').nativeCallMs[0] = new Number(1) }],
  ]
  for (const [label, mutate] of invalidRows) {
    const rows = makeRows()
    mutate(rows)
    assert.throws(() => assessSavedMenuComparison(inputFor(rows)), TypeError, label)
  }
})

test('a valid false control withholds evaluation and control records have exact own fields', () => {
  const controls = makeControls()
  controls.resourcesPassed = false
  assert.deepEqual(assessSavedMenuComparison(inputFor(makeRows(), controls)), notEvaluated())

  const extra = makeControls()
  extra.extra = true
  assert.throws(() => assessSavedMenuComparison(inputFor(makeRows(), extra)), TypeError)
  const missing = makeControls()
  delete missing.resultSaved
  assert.throws(() => assessSavedMenuComparison(inputFor(makeRows(), missing)), TypeError)
  const nonboolean = makeControls()
  nonboolean.resourcesPassed = 1
  assert.throws(() => assessSavedMenuComparison(inputFor(makeRows(), nonboolean)), TypeError)
  const symbolField = makeControls()
  symbolField[Symbol('unexpected')] = true
  assert.throws(() => assessSavedMenuComparison(inputFor(makeRows(), symbolField)), TypeError)
})

test('plain and null-prototype records and dense null-prototype arrays are accepted', () => {
  const rows = makeRows().map(row => Object.assign(Object.create(null), row))
  Object.setPrototypeOf(rows, null)
  const controls = Object.assign(Object.create(null), makeControls())
  const input = Object.assign(Object.create(null), { rows, controls })
  assert.deepEqual(assessSavedMenuComparison(input), expected(true))
})

test('malformed input, row, and controls records reject without invoking getters or proxy traps', () => {
  let getterCalls = 0
  let proxyTraps = 0
  const proxy = value => new Proxy(value, {
    getPrototypeOf() { proxyTraps++; return Reflect.getPrototypeOf(value) },
    ownKeys() { proxyTraps++; return Reflect.ownKeys(value) },
    getOwnPropertyDescriptor(target, key) { proxyTraps++; return Reflect.getOwnPropertyDescriptor(target, key) },
    get() { proxyTraps++; return undefined },
  })
  const cases = [
    ['null input', () => null],
    ['extra input key', () => ({ ...inputFor(), unexpected: true })],
    ['symbol input key', () => { const input = inputFor(); input[Symbol('x')] = true; return input }],
    ['input accessor', () => { const input = inputFor(); Object.defineProperty(input, 'rows', { enumerable: true, get() { getterCalls++; return makeRows() } }); return input }],
    ['row accessor', () => { const rows = makeRows(); Object.defineProperty(rows[0], 'wallMs', { enumerable: true, configurable: true, get() { getterCalls++; return 100 } }); return inputFor(rows) }],
    ['controls accessor', () => { const controls = makeControls(); Object.defineProperty(controls, 'resultSaved', { enumerable: true, configurable: true, get() { getterCalls++; return true } }); return inputFor(makeRows(), controls) }],
    ['proxied input', () => proxy(inputFor())],
    ['proxied rows array', () => inputFor(proxy(makeRows()))],
    ['rows index accessor', () => { const rows = makeRows(); Object.defineProperty(rows, '0', { get() { getterCalls++; return makeRows()[0] } }); return inputFor(rows) }],
    ['extra rows key', () => { const rows = makeRows(); rows.extra = true; return inputFor(rows) }],
    ['symbol rows key', () => { const rows = makeRows(); rows[Symbol('x')] = true; return inputFor(rows) }],
    ['proxied native timings', () => { const rows = makeRows(); rows[2].nativeCallMs = proxy(rows[2].nativeCallMs); return inputFor(rows) }],
    ['native timing accessor', () => { const rows = makeRows(); Object.defineProperty(rows[2].nativeCallMs, '0', { get() { getterCalls++; return 1 } }); return inputFor(rows) }],
    ['sparse native timings', () => { const rows = makeRows(); delete rows[2].nativeCallMs[0]; return inputFor(rows) }],
    ['extra native timing key', () => { const rows = makeRows(); rows[2].nativeCallMs.extra = true; return inputFor(rows) }],
    ['symbol native timing key', () => { const rows = makeRows(); rows[2].nativeCallMs[Symbol('x')] = true; return inputFor(rows) }],
    ['proxied row', () => { const rows = makeRows(); rows[0] = proxy(rows[0]); return inputFor(rows) }],
    ['proxied controls', () => inputFor(makeRows(), proxy(makeControls()))],
    ['class input', () => { class Input { constructor() { Object.assign(this, inputFor()) } }; return new Input() }],
    ['sparse rows', () => { const rows = makeRows(); delete rows[4]; return inputFor(rows) }],
    ['buffer input', () => Buffer.from([1, 2])],
    ['typed rows', () => inputFor(new Uint8Array(9))],
    ['function input', () => function input() {}],
    ['class row', () => { const rows = makeRows(); class Row { constructor(value) { Object.assign(this, value) } }; rows[0] = new Row(rows[0]); return inputFor(rows) }],
    ['class controls', () => { class Controls { constructor() { Object.assign(this, makeControls()) } }; return inputFor(makeRows(), new Controls()) }],
  ]
  for (const [label, makeInput] of cases) assert.throws(() => assessSavedMenuComparison(makeInput()), TypeError, label)
  assert.equal(getterCalls, 0)
  assert.equal(proxyTraps, 0)
})

test('a valid unfavorable comparison stays evaluated and results are frozen independent copies', () => {
  const rows = makeRows({ nativeGap: [95, 95, 95], nativeWall: [95, 95, 95] })
  const controls = makeControls()
  const input = inputFor(rows, controls)
  const originalRows = rows.map(row => ({ ...row, nativeCallMs: [...row.nativeCallMs] }))
  const originalControls = { ...controls }
  const result = assessSavedMenuComparison(input)
  assert.deepEqual(result, expected(false))
  assert.equal(Object.isFrozen(result), true)
  assert.deepEqual(rows, originalRows)
  assert.deepEqual(controls, originalControls)
  rows[0].wallMs = 0
  controls.resultSaved = false
  assert.deepEqual(result, expected(false))
})
