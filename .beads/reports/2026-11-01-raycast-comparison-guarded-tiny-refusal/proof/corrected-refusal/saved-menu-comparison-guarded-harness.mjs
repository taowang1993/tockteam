import { types } from 'node:util'
import { createSnapshotDeadlines } from './saved-menu-snapshot-deadlines.mjs'
import { createSnapshotResourceBoundary } from './saved-menu-snapshot-resources.mjs'
import { createSnapshotPromiseObserver } from './saved-menu-snapshot-port-promises.mjs'

const names = ['current-node', 'batched-node', 'batched-native-four']
const stages = ['before-group', 'before-kernel', 'after-kernel', 'after-group']
const synchronous = fn => typeof fn === 'function' && !types.isProxy(fn) &&
  !types.isAsyncFunction(fn) && !types.isGeneratorFunction(fn)
const generatorPrototypes = [Object.getPrototypeOf(function* () {}), Object.getPrototypeOf(async function* () {})]
const lifecycleFunction = fn => typeof fn === 'function' && !types.isProxy(fn) && !types.isGeneratorFunction(fn) &&
  !generatorPrototypes.includes(Object.getPrototypeOf(fn))

function ownData(input, fields, exact = true) {
  if (!input || typeof input !== 'object' || types.isProxy(input) ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(input))) throw new TypeError('Plain own comparison data is required')
  const descriptors = Object.getOwnPropertyDescriptors(input), keys = Reflect.ownKeys(descriptors)
  if (exact && (keys.length !== fields.length || keys.some(key => !fields.includes(key)))) throw new TypeError('Unexpected comparison fields')
  return Object.fromEntries(fields.map(field => {
    const descriptor = descriptors[field]
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) throw new TypeError('Own comparison data values are required')
    return [field, descriptor.value]
  }))
}

/** Trusted first-party ports only. Disposal releases this adapter; it does not certify actor or fixture cleanup. */
export function createGuardedSavedMenuComparison(options) {
  const { createHarness, readResources, now, ensureCurrent } = ownData(options, ['createHarness', 'readResources', 'now', 'ensureCurrent'])
  if (![createHarness, readResources, now, ensureCurrent].every(synchronous)) throw new TypeError('Synchronous comparison guard ports are required')
  const promises = createSnapshotPromiseObserver(), resources = createSnapshotResourceBoundary({ readResources })
  let deadlines, initialDeadlineFailure, harness, phase = 'new', active = false, checking = false
  let failed = false, firstFailure, setupCurrentnessCalls = 0, parityComplete = false, completedCases = 0
  let cleanupAttempted = false, disposed = false, cleanupFailed = false, cleanupFailure = null, cleanupResult, currentCase
  const caseBoundaries = []
  const remember = error => { if (!failed) { failed = true; firstFailure = error }; return firstFailure }
  const usable = () => {
    if (failed) throw firstFailure
    if (cleanupAttempted || disposed) throw new Error('Guarded comparison disposal has started')
  }
  function guard(stage, sampleResources) {
    usable()
    if (checking) throw remember(new TypeError('Comparison guards cannot reenter'))
    checking = true
    try {
      const value = ensureCurrent()
      if (promises.observe(value) !== 'not-a-promise' || value !== undefined) throw new TypeError('Comparison currentness must return undefined synchronously')
      if (failed) throw firstFailure
      const observation = deadlines.check(stage)
      if (sampleResources) resources.check(stage)
      if (failed) throw firstFailure
      return observation
    } catch (error) { throw remember(error) }
    finally { checking = false }
  }
  const controlCurrent = () => {
    try {
      usable()
      if (!active || !['setup', 'parity', 'case'].includes(phase)) throw new Error('Currentness has no active comparison owner')
      if (phase === 'setup') {
        if (!Number.isSafeInteger(setupCurrentnessCalls + 1)) throw new Error('Setup observation count exceeds its bound')
        setupCurrentnessCalls++
      }
      guard(phase === 'setup' ? 'setup-current' : 'comparison-current', phase === 'setup' && setupCurrentnessCalls % 128 === 0)
      return undefined
    } catch (error) { throw remember(error) }
  }
  const sample = event => {
    try {
      usable()
      if (!active || !['parity', 'case'].includes(phase)) throw new Error('Sampling has no active comparison owner')
      const value = ownData(event, ['comparator', 'group', 'stage'])
      if (!names.includes(value.comparator) || !Number.isSafeInteger(value.group) || value.group < 0 || value.group > 7 ||
          !stages.includes(value.stage) || phase === 'case' && value.comparator !== currentCase.comparator) throw new TypeError('Invalid comparison sampling event')
      guard(value.comparator + '-g' + value.group + '-' + value.stage, true)
      return undefined
    } catch (error) { throw remember(error) }
  }
  const kernelClock = () => {
    usable()
    if (!active || !['parity', 'case'].includes(phase)) throw remember(new Error('A kernel clock has no active comparison owner'))
    if (checking) throw remember(new TypeError('Comparison guards cannot reenter'))
    checking = true
    try {
      const record = deadlines.check('kernel-clock')
      if (failed) throw firstFailure
      return record.observedNow
    } catch (error) { throw remember(error) }
    finally { checking = false }
  }
  const controls = Object.freeze({ sample, now: kernelClock, ensureCurrent: controlCurrent })
  async function work(expectedPhase, operation) {
    usable()
    if (active) throw new Error('Guarded comparison work is already active')
    if (phase !== expectedPhase) throw remember(new Error('Invalid guarded comparison phase'))
    active = true
    try { const value = await operation(); usable(); return value }
    catch (error) { throw remember(error) }
    finally { active = false; currentCase = undefined }
  }
  return Object.freeze({
    async setup() {
      return await work('new', async () => {
        phase = 'setup'
        try { deadlines = createSnapshotDeadlines({ now }) }
        catch (error) { initialDeadlineFailure = error?.record ?? null; throw error }
        guard('before-owner', true); guard('before-fixture', true)
        const candidate = createHarness(controls)
        if (promises.observe(candidate) !== 'not-a-promise') throw new TypeError('A comparison factory must finish synchronously')
        if (failed) throw firstFailure
        const methods = ownData(candidate, ['setup', 'runParity', 'runCase', 'dispose'], false)
        if (!Object.values(methods).every(lifecycleFunction)) throw new TypeError('Owned comparison lifecycle functions are required')
        // Retain the original receiver for first-party lifecycle methods.
        harness = Object.fromEntries(Object.entries(methods).map(([name, fn]) => [name, (...args) => Reflect.apply(fn, candidate, args)]))
        await harness.setup()
        guard('after-inventory', true)
        deadlines.completeSetup()
        phase = 'ready'
      })
    },
    async runParity() {
      return await work('ready', async () => {
        phase = 'parity'
        guard('before-parity', true)
        const result = await harness.runParity()
        guard('after-warmup', true)
        parityComplete = true; phase = 'comparison'
        return result
      })
    },
    async runCase(event) {
      return await work('comparison', async () => {
        const value = ownData(event, ['round', 'comparator']), index = completedCases
        if (!parityComplete || index >= 9 || value.round !== Math.floor(index / 3) ||
            value.comparator !== names[(Math.floor(index / 3) + index % 3) % 3]) throw new TypeError('The fixed comparison rotation is required')
        currentCase = Object.freeze(value); phase = 'case'
        const boundary = { ...value, workReturned: false, passedBoundary: false }
        caseBoundaries.push(boundary)
        guard('before-case', true)
        const result = await harness.runCase(currentCase)
        boundary.workReturned = true
        guard('after-case', true)
        boundary.passedBoundary = true
        completedCases++; phase = 'comparison'
        return result
      })
    },
    async dispose() {
      if (active) throw new Error('Cannot dispose active guarded comparison work')
      if (disposed) return cleanupResult
      if (cleanupAttempted) { if (cleanupFailed) throw cleanupFailure; throw new Error('Guarded comparison disposal is already active') }
      cleanupAttempted = true
      try {
        // No owner, clock, memory or work-admission guard may prevent cleanup.
        cleanupResult = harness ? await harness.dispose() : undefined
        disposed = true; phase = 'disposed'
        return cleanupResult
      } catch (error) { cleanupFailed = true; cleanupFailure = error; throw error }
    },
    snapshot: () => Object.freeze({ phase, active, setupCurrentnessCalls, completedCases, parityComplete, failed, firstFailure,
      cleanupAttempted, disposed, cleanupFailure, resources: resources.snapshots(),
      deadline: deadlines ? deadlines.lastObservation() : initialDeadlineFailure ?? null,
      caseBoundaries: Object.freeze(caseBoundaries.map(value => Object.freeze({ ...value }))),
      portRejection: promises.snapshot(), resourcePortRejection: resources.readerRejection(),
      deadlinePortRejection: deadlines ? deadlines.readerRejection() : null }),
  })
}
