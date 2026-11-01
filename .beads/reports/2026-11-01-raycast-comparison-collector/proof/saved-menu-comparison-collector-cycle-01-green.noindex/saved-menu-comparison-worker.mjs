import { types } from 'node:util'
import { runSavedMenuComparisonCases } from './saved-menu-comparison-dispatch.mjs'
import { encodeComparisonWorkerRow } from './saved-menu-comparison-checkpoints.mjs'

const fields = ['expectedButtons', 'runParity', 'runCase', 'request']
const generatorPrototypes = [Object.getPrototypeOf(function* () {}), Object.getPrototypeOf(async function* () {})]
function capturePorts(input) {
  if (!input || typeof input !== 'object' || types.isProxy(input)) throw new TypeError('Require own comparison worker ports')
  const prototype = Object.getPrototypeOf(input)
  if (prototype !== null && prototype !== Object.prototype) throw new TypeError('Require plain comparison worker ports')
  const keys = Reflect.ownKeys(input)
  if (keys.length !== fields.length || keys.some(key => !fields.includes(key))) throw new TypeError('Invalid comparison worker fields')
  const captured = Object.create(null)
  for (const field of fields) {
    const descriptor = Object.getOwnPropertyDescriptor(input, field)
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) throw new TypeError('Require own comparison worker data')
    captured[field] = descriptor.value
  }
  const expectedButtons = captured.expectedButtons
  if (!Number.isSafeInteger(expectedButtons) || expectedButtons < 1 || expectedButtons > 64) throw new TypeError('Invalid comparison worker button count')
  for (const field of ['runParity', 'runCase', 'request']) {
    const port = captured[field]
    if (typeof port !== 'function' || types.isProxy(port) || types.isGeneratorFunction(port) ||
        generatorPrototypes.includes(Object.getPrototypeOf(port))) throw new TypeError('Require trusted comparison worker functions')
  }
  return captured
}

/** Trusted harness-row/client-request ports only. Completion never claims actor or fixture cleanup. */
export async function runComparisonWorkerEvidence(options) {
  const { expectedButtons, runParity, runCase, request } = capturePorts(options)
  await runParity()
  let rowJson
  await runSavedMenuComparisonCases({
    async runCase(value) {
      rowJson = encodeComparisonWorkerRow({ row: await runCase(value), round: value.round, comparator: value.comparator, expectedButtons })
    },
    async onCase({ stage, round, comparator }) {
      await request(stage, Object.freeze(stage === 'after-case' ? { round, comparator, rowJson } : { round, comparator }))
    },
  })
  await request('finished', Object.freeze({ completedCases: 9 }))
  return Object.freeze({ completedCases: 9, workerFinished: true })
}
