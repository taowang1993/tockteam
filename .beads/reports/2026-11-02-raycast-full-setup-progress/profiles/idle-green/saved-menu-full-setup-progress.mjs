import { types } from 'node:util'

const NativePromise = Promise, promisePrototype = Promise.prototype, promiseThen = Promise.prototype.then
const nativeSpecies = Object.getOwnPropertyDescriptor(NativePromise, Symbol.species)?.get
const apply = Reflect.apply
const generatorPrototypes = [Object.getPrototypeOf(function* () {}), Object.getPrototypeOf(async function* () {})]
const reserved = new Set(['workerRequestSequence', 'workerRequestSha256', 'workerChannelId', 'workerChildPid'])

function capture(options) {
  if (!options || typeof options !== 'object' || types.isProxy(options) ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(options))) throw new TypeError('Own setup progress options are required')
  const descriptors = Object.getOwnPropertyDescriptors(options)
  const keys = Reflect.ownKeys(descriptors)
  if (keys.length !== 1 || keys[0] !== 'request' || !Object.hasOwn(descriptors.request, 'value')) {
    throw new TypeError('One own setup progress request is required')
  }
  const request = descriptors.request.value
  if (typeof request !== 'function' || types.isProxy(request) || types.isAsyncFunction(request) ||
      types.isGeneratorFunction(request) || generatorPrototypes.includes(Object.getPrototypeOf(request))) {
    throw new TypeError('An ordinary synchronous setup progress request port is required')
  }
  return request
}
function metadataCopy(stage, input) {
  if (typeof stage !== 'string' || !/^[a-z0-9-]{1,73}$/u.test(stage)) throw new TypeError('Invalid setup progress stage')
  if (!input || typeof input !== 'object' || types.isProxy(input) ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(input))) throw new TypeError('Own setup progress metadata is required')
  const descriptors = Object.getOwnPropertyDescriptors(input), keys = Reflect.ownKeys(descriptors)
  if (keys.length > 44) throw new TypeError('Setup progress metadata exceeds its field bound')
  return Object.freeze(Object.fromEntries(keys.map(key => {
    const descriptor = descriptors[key]
    if (typeof key !== 'string' || !/^[A-Za-z][A-Za-z0-9]{0,63}$/u.test(key) || reserved.has(key) ||
        !Object.hasOwn(descriptor, 'value')) throw new TypeError('Invalid setup progress data field')
    const value = descriptor.value
    if (!(value === null || typeof value === 'boolean' || typeof value === 'string' && Buffer.byteLength(value) <= 4096 ||
          typeof value === 'number' && Number.isFinite(value) && Math.abs(value) <= Number.MAX_SAFE_INTEGER)) {
      throw new TypeError('Setup progress metadata requires bounded scalar values')
    }
    return [key, value]
  })))
}
function observeNative(value, fulfilled, rejected) {
  if (!types.isPromise(value) || Object.getPrototypeOf(value) !== promisePrototype) throw new TypeError('An ordinary native progress Promise is required')
  const constructor = Object.getOwnPropertyDescriptor(value, 'constructor') ?? Object.getOwnPropertyDescriptor(promisePrototype, 'constructor')
  const species = Object.getOwnPropertyDescriptor(NativePromise, Symbol.species)
  if (!constructor || !Object.hasOwn(constructor, 'value') || constructor.value !== NativePromise ||
      !species || species.get !== nativeSpecies || species.set !== undefined || Object.hasOwn(species, 'value')) {
    throw new TypeError('An ordinary native progress Promise shape is required')
  }
  apply(promiseThen, value, [fulfilled, rejected])
}

/** Pure request settlement only; native transport callbacks and actor retirement need separate proof. */
export function createFullSetupProgressCoalescer(options) {
  const request = capture(options)
  let observations = 0, requestsStarted = 0, requestsCompleted = 0
  let inFlight = false, draining = false, drained = false, failed = false, failure
  let drainPromise, resolveDrain, rejectDrain
  const snapshot = () => Object.freeze({ observations, requestsStarted, requestsCompleted, coalesced: 0,
    inFlight, queued: false, draining, drained, failed })
  const finish = () => {
    if (!drainPromise || inFlight || drained) return
    drained = true
    if (failed) rejectDrain(failure)
    else resolveDrain(undefined)
  }
  const fail = reason => { if (!failed) { failed = true; failure = reason }; finish() }
  const usable = () => { if (failed) throw failure }
  return Object.freeze({
    observe(stage, metadata) {
      usable()
      if (draining) throw new Error('Setup progress is draining')
      // The idle path is implemented first; retaining a newer observation is the next source slice.
      if (inFlight) throw new Error('Setup progress already has a pending request')
      try {
        const copy = metadataCopy(stage, metadata)
        if (!Number.isSafeInteger(observations + 1)) throw new Error('Setup observation count exceeds its bound')
        if (requestsStarted >= 64) throw new Error('Setup progress request count exceeds its bound')
        observations++; requestsStarted++; inFlight = true
        const value = apply(request, options, [stage, copy])
        observeNative(value, () => { inFlight = false; requestsCompleted++; finish() },
          reason => { inFlight = false; fail(reason) })
      } catch (reason) { inFlight = false; fail(reason); throw reason }
      return undefined
    },
    throwIfFailed: usable,
    drain() {
      if (drainPromise) return drainPromise
      draining = true
      drainPromise = new NativePromise((resolve, reject) => { resolveDrain = resolve; rejectDrain = reject })
      finish()
      return drainPromise
    },
    snapshot,
  })
}
