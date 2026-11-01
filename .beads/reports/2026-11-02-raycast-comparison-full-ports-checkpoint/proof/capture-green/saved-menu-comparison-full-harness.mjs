import { types } from 'node:util'
import { createGuardedTinyControlPorts } from './saved-menu-comparison-guarded-tiny-harness.mjs'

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

/** Pure port capture. Backend lifetime admission is not implemented yet. */
export function createFullSavedMenuWorkPorts(options, canCall) {
  const { comparisonControls, digestJobs, measure } = captureOptions(options)
  if (!ordinaryFunction(digestJobs, false)) throw new TypeError('An own synchronous digest port is required')
  if (!ordinaryFunction(measure, true)) throw new TypeError('An own ordinary measurement port is required')
  const controls = createGuardedTinyControlPorts(comparisonControls, canCall)
  let digestCalls = 0, measureCalls = 0
  return Object.freeze({
    sample: controls.sample,
    now: controls.now,
    ensureCurrent: controls.ensureCurrent,
    digestJobs(...args) { digestCalls++; return Reflect.apply(digestJobs, options, args) },
    measure(...args) { measureCalls++; return Reflect.apply(measure, options, args) },
    snapshot: () => Object.freeze({ digestCalls, measureCalls, control: controls.snapshot() }),
  })
}

/** Constructor seam for the fixed full-recipe comparison. Setup is not implemented. */
export function createFullSavedMenuHarness(options) {
  let workActive = false, disposeAttempted = false
  const ports = createFullSavedMenuWorkPorts(options, () => workActive && !disposeAttempted)
  return Object.freeze({
    sourcePreparationOnly: true,
    snapshot: () => Object.freeze({ workActive, disposeAttempted, ports: ports.snapshot() }),
  })
}
