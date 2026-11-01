import { types } from 'node:util'

const unsupportedPortPrototypes = [
  Object.getPrototypeOf(async function () {}),
  Object.getPrototypeOf(function* () {}),
  Object.getPrototypeOf(async function* () {}),
]

/** Constructor seam for the fixed full-recipe comparison. Setup is not implemented. */
export function createFullSavedMenuHarness(options) {
  if (!options || typeof options !== 'object' || types.isProxy(options) ||
      ![null, Object.prototype].includes(Object.getPrototypeOf(options))) {
    throw new TypeError('Plain full comparison options are required')
  }
  const descriptor = Object.getOwnPropertyDescriptor(options, 'digestJobs'), fn = descriptor?.value
  if (!descriptor || !Object.hasOwn(descriptor, 'value') || typeof fn !== 'function' || types.isProxy(fn) ||
      types.isAsyncFunction(fn) || types.isGeneratorFunction(fn) || unsupportedPortPrototypes.includes(Object.getPrototypeOf(fn))) {
    throw new TypeError('An own synchronous digest port is required')
  }
  return Object.freeze({ sourcePreparationOnly: true })
}
