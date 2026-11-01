import { types } from 'node:util'

const NativePromise = Promise, promisePrototype = Promise.prototype, promiseThen = Promise.prototype.then
const nativeSpecies = Object.getOwnPropertyDescriptor(NativePromise, Symbol.species)?.get
const reflectApply = Reflect.apply
const ignore = () => {}

/** Only ordinary native Promises are observed. Altered shapes remain unsupported. */
export function createSnapshotPromiseObserver() {
  let rejection = Object.freeze({ observed: false })
  return Object.freeze({
    snapshot: () => rejection,
    observe(value) {
      if (!types.isPromise(value)) return 'not-a-promise'
      if (Object.getPrototypeOf(value) !== promisePrototype) return 'unsupported-shape'
      const constructor = Object.getOwnPropertyDescriptor(value, 'constructor') ?? Object.getOwnPropertyDescriptor(promisePrototype, 'constructor')
      const species = Object.getOwnPropertyDescriptor(NativePromise, Symbol.species)
      if (!constructor || !Object.hasOwn(constructor, 'value') || constructor.value !== NativePromise ||
          !species || species.get !== nativeSpecies || species.set !== undefined || Object.hasOwn(species, 'value')) return 'unsupported-shape'
      // Both reactions return undefined, so a fulfilled value is never re-assimilated.
      reflectApply(promiseThen, value, [ignore, reason => { rejection = Object.freeze({ observed: true, reason }) }])
      return 'observed-native-promise'
    },
  })
}
