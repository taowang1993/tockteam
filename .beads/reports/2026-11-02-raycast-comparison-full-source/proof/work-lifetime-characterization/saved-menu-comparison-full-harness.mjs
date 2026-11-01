import { types } from 'node:util'
import { createGuardedTinyControlPorts } from './saved-menu-comparison-guarded-tiny-harness.mjs'
import { createSnapshotPromiseObserver } from './saved-menu-snapshot-port-promises.mjs'

const asyncPrototype = Object.getPrototypeOf(async function () {})
const generatorPrototypes = [
  Object.getPrototypeOf(function* () {}),
  Object.getPrototypeOf(async function* () {}),
]

function captureOptions(options) {
  if (!options || typeof options !== 'object' || types.isProxy(options) ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(options))) {
    throw new TypeError('Plain full comparison options are required')
  }
  const names = ['comparisonControls', 'digestJobs', 'measure']
  const descriptors = Object.getOwnPropertyDescriptors(options), keys = Reflect.ownKeys(descriptors)
  if (keys.length !== names.length || keys.some(key => !names.includes(key))) {
    throw new TypeError('Unexpected full comparison option fields')
  }
  return Object.freeze(Object.fromEntries(names.map(name => {
    const descriptor = descriptors[name]
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) throw new TypeError('Own full comparison data values are required')
    return [name, descriptor.value]
  })))
}

function ordinaryFunction(fn, allowAsync) {
  return typeof fn === 'function' && !types.isProxy(fn) && !types.isGeneratorFunction(fn) &&
    !generatorPrototypes.includes(Object.getPrototypeOf(fn)) &&
    (allowAsync || !types.isAsyncFunction(fn) && Object.getPrototypeOf(fn) !== asyncPrototype)
}

/** Captured comparison ports; each invocation requires active owned work. */
export function createFullSavedMenuWorkPorts(options, canCall) {
  const { comparisonControls, digestJobs, measure } = captureOptions(options)
  if (!ordinaryFunction(digestJobs, false)) throw new TypeError('An own synchronous digest port is required')
  if (!ordinaryFunction(measure, true)) throw new TypeError('An own ordinary measurement port is required')
  const controls = createGuardedTinyControlPorts(comparisonControls, canCall)
  const ownerPromises = createSnapshotPromiseObserver()
  const admitBackend = () => {
    const active = canCall()
    if (ownerPromises.observe(active) !== 'not-a-promise' || typeof active !== 'boolean') {
      throw new TypeError('The full comparison owner must return a boolean synchronously')
    }
    if (!active) throw new Error('Full comparison ports require active owned work')
  }
  let digestCalls = 0, measureCalls = 0
  return Object.freeze({
    sample: controls.sample,
    now: controls.now,
    ensureCurrent: controls.ensureCurrent,
    digestJobs(...args) { admitBackend(); digestCalls++; return Reflect.apply(digestJobs, options, args) },
    measure(...args) { admitBackend(); measureCalls++; return Reflect.apply(measure, options, args) },
    snapshot: () => Object.freeze({ digestCalls, measureCalls, control: controls.snapshot(), ownerRejection: ownerPromises.snapshot() }),
  })
}

/** Pure phase ownership; disposal runs outside work admission. */
export function createFullSavedMenuLifetime() {
  let phase = 'new', setupStarted = false, disposeAttempted = false, failed = false, disposal
  const active = () => phase === 'preparing' || phase === 'working'
  const operationRequired = operation => {
    if (!ordinaryFunction(operation, true)) throw new TypeError('An ordinary lifetime operation is required')
  }
  const run = (operation, runningPhase) => {
    phase = runningPhase
    return Promise.resolve().then(() => Reflect.apply(operation, undefined, [])).then(
      value => { phase = 'ready'; return value },
      reason => { failed = true; phase = 'failed'; throw reason },
    )
  }
  return Object.freeze({
    canCall: active,
    prepare(operation) {
      if (phase !== 'new') throw new Error('Full comparison preparation requires a fresh owner')
      operationRequired(operation)
      setupStarted = true
      return run(operation, 'preparing')
    },
    work(operation) {
      if (phase !== 'ready') throw new Error('Full comparison work requires ready owned work')
      operationRequired(operation)
      return run(operation, 'working')
    },
    dispose(operation) {
      if (disposeAttempted) {
        if (phase === 'disposing') throw new Error('Full comparison disposal is already in progress')
        return disposal
      }
      if (active()) throw new Error('Cannot dispose the full comparison while work is active')
      operationRequired(operation)
      disposeAttempted = true
      phase = 'disposing'
      disposal = Promise.resolve().then(() => Reflect.apply(operation, undefined, [])).then(
        value => { phase = 'disposed'; return value },
        reason => { failed = true; phase = 'dispose-failed'; throw reason },
      )
      return disposal
    },
    snapshot: () => Object.freeze({
      phase, workActive: active(), setupStarted, disposeAttempted,
      disposed: phase === 'disposed', failed,
    }),
  })
}

/** Preparation-only constructor; fresh disposal never starts setup. */
export function createFullSavedMenuHarness(options) {
  const lifetime = createFullSavedMenuLifetime()
  const ports = createFullSavedMenuWorkPorts(options, lifetime.canCall)
  return Object.freeze({
    sourcePreparationOnly: true,
    dispose: () => lifetime.dispose(() => Object.freeze({ fixtureCreated: false, removed: false })),
    snapshot: () => Object.freeze({ ...lifetime.snapshot(), fixtureCreated: false, ports: ports.snapshot() }),
  })
}

