import { types } from 'node:util'

const portNames = ['admit', 'work', 'stopActors', 'removeFixture', 'checkpoint']
const invoke = Reflect.apply

function capturePorts(input) {
  if (!input || typeof input !== 'object' || types.isProxy(input)) throw new TypeError('Require own lifecycle ports')
  const prototype = Object.getPrototypeOf(input)
  if (prototype !== null && prototype !== Object.prototype) throw new TypeError('Require plain lifecycle ports')
  const descriptors = Object.getOwnPropertyDescriptors(input)
  if (Reflect.ownKeys(descriptors).length !== portNames.length || Reflect.ownKeys(descriptors).some(key => !portNames.includes(key))) {
    throw new TypeError('Invalid lifecycle port fields')
  }
  const ports = Object.create(null)
  for (const name of portNames) {
    const descriptor = descriptors[name], fn = descriptor?.value
    if (!descriptor || !Object.hasOwn(descriptor, 'value') || typeof fn !== 'function' || types.isProxy(fn) || types.isGeneratorFunction(fn)) {
      throw new TypeError(`Require an own lifecycle function: ${name}`)
    }
    ports[name] = fn
  }
  return (name, ...args) => invoke(ports[name], input, args)
}

/** Order trusted first-party ports. Callers still prove custody and bound pending operations. */
export async function runSnapshotLifecycle(input) {
  const call = capturePorts(input), failures = []
  const state = { admitted: false, workStarted: false, workCompleted: false, actorsStopped: false,
    fixtureRemoved: false, checkpointFailed: false, terminalEvidenceWritten: false }
  const record = (stage, error) => {
    const failure = { stage }
    Object.defineProperty(failure, 'error', { value: error })
    failures.push(Object.freeze(failure))
  }
  const unconfirmed = stage => new Error(`Snapshot ${stage} was not confirmed`)
  const checkpoint = async stage => {
    if (state.checkpointFailed) return false
    // Partial evidence only. A record cannot certify its own acknowledged persistence.
    const metadata = Object.freeze({ ...state, failureCount: failures.length, successClaim: false })
    try {
      if (await call('checkpoint', stage, metadata) !== true) throw unconfirmed('checkpoint')
      return true
    } catch (error) { state.checkpointFailed = true; record(`${stage}-checkpoint`, error); return false }
  }
  let value, activeStage = 'admission'
  try {
    if (await call('admit') !== true) throw unconfirmed('admission')
    state.admitted = true
    if (await checkpoint('begin-work')) {
      activeStage = 'work'; state.workStarted = true
      value = await call('work')
      state.workCompleted = true
    }
  } catch (error) { record(activeStage, error) }

  // Cleanup is deliberately outside admission and checkpoint failure guards.
  try {
    if (await call('stopActors') !== true) throw unconfirmed('actor stop')
    state.actorsStopped = true
  } catch (error) { record('stop-actors', error) }
  if (state.actorsStopped) {
    await checkpoint('actors-stopped')
    try {
      if (await call('removeFixture') !== true) throw unconfirmed('fixture removal')
      state.fixtureRemoved = true
    } catch (error) { record('remove-fixture', error) }
    if (state.fixtureRemoved) await checkpoint('fixture-removed')
  }
  state.terminalEvidenceWritten = await checkpoint('terminal-evidence')
  const success = state.admitted && state.workCompleted && state.actorsStopped && state.fixtureRemoved && state.terminalEvidenceWritten && failures.length === 0
  const outcome = Object.freeze({ ...state, failureCount: failures.length, success })
  if (!success) {
    const errors = failures.map(failure => failure.error)
    const error = errors.length > 1 ? new AggregateError(errors, 'Snapshot lifecycle failed', { cause: errors[0] })
      : new Error('Snapshot lifecycle failed', { cause: errors[0] })
    Object.defineProperties(error, { outcome: { value: outcome, enumerable: true }, failures: { value: Object.freeze(failures) } })
    throw error
  }
  return Object.freeze({ value, outcome })
}
