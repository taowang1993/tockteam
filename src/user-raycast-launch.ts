import { snapshotUserRaycastArgumentDefinitions } from './user-raycast-contract.ts'

export type UserRaycastLaunchType = 'userInitiated' | 'background'
type JSONValue = null | boolean | number | string | readonly JSONValue[] | UserRaycastLaunchContext
export type UserRaycastLaunchContext = Readonly<{ [key: string]: JSONValue }>
export type UserRaycastLaunchInput = Readonly<{
  launchType?: UserRaycastLaunchType
  arguments?: Readonly<Record<string, string>>
  launchContext?: UserRaycastLaunchContext
  fallbackText?: string
}>
export type UserRaycastLaunchProps = Readonly<{
  launchType: UserRaycastLaunchType
  arguments: Readonly<Record<string, string>>
  launchContext?: UserRaycastLaunchContext
  fallbackText?: string
}>

const invalid = (): never => { throw new Error('Invalid command launch inputs') }
const text = (value: unknown, max = 16384): value is string => typeof value === 'string' && value.length <= max && value.isWellFormed() && Buffer.byteLength(value) <= max
function record(value: unknown): Array<[string, unknown]> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) return invalid()
  const keys = Reflect.ownKeys(value)
  if (keys.length > 512) return invalid()
  return keys.map(key => {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)!
    if (typeof key !== 'string' || !text(key, 4096) || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) return invalid()
    return [key, descriptor.value]
  })
}
function array(value: unknown, max: number): unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > max || Reflect.ownKeys(value).length !== value.length + 1) return invalid()
  return Array.from({ length: value.length }, (_, index) => {
    const descriptor = Object.getOwnPropertyDescriptor(value, index)
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return invalid()
    return descriptor.value
  })
}

/** JSON-only private metadata: no getters, toJSON calls, shared aliases or prototype setters. */
export function snapshotUserRaycastLaunchContext(value: unknown): UserRaycastLaunchContext {
  let nodes = 0, bytes = 0
  const consume = (amount: number): void => { bytes += amount; if (bytes > 32768) invalid() }
  const snapshot = (entry: unknown, depth = 0): JSONValue => {
    if (++nodes > 512 || depth > 16) return invalid()
    if (entry === null || typeof entry === 'boolean' || typeof entry === 'number' && Number.isFinite(entry) || text(entry, 32768)) {
      consume(Buffer.byteLength(JSON.stringify(entry))); return entry as null | boolean | number | string
    }
    if (Array.isArray(entry)) {
      const values = array(entry, 512)
      consume(2 + Math.max(0, values.length - 1))
      return Object.freeze(values.map(item => snapshot(item, depth + 1)))
    }
    const entries = record(entry)
    consume(2 + Math.max(0, entries.length - 1))
    return Object.freeze(Object.fromEntries(entries.map(([key, item]) => {
      consume(Buffer.byteLength(JSON.stringify(key)) + 1)
      return [key, snapshot(item, depth + 1)]
    })))
  }
  // Context itself is a record; arrays and primitives are only valid below it.
  record(value)
  return snapshot(value) as UserRaycastLaunchContext
}

/** Declarations come from the approved command snapshot, never caller-supplied metadata. */
export function prepareUserRaycastLaunch(command: unknown, input: unknown = {}): UserRaycastLaunchProps {
  const declaration = Object.fromEntries(record(command)), supplied = Object.fromEntries(record(input))
  if (!['view', 'no-view', 'menu-bar'].includes(declaration.mode as string)
    || Object.keys(supplied).some(key => !['arguments', 'launchType', 'launchContext', 'fallbackText'].includes(key))
    || supplied.launchType !== undefined && supplied.launchType !== 'userInitiated' && supplied.launchType !== 'background'
    || supplied.fallbackText !== undefined && !text(supplied.fallbackText)) return invalid()
  const argumentsIn = Object.fromEntries(record(supplied.arguments === undefined ? {} : supplied.arguments))
  if (Object.keys(argumentsIn).length > 3) return invalid()
  const definitions = snapshotUserRaycastArgumentDefinitions(declaration.arguments)
  if (!definitions) return invalid()
  const names = new Set(definitions.map(argument => argument.name)), values: Array<[string, string]> = []
  for (const argument of definitions) {
    const name = argument.name, value = Object.hasOwn(argumentsIn, name) ? argumentsIn[name] : ''
    if (!text(value)) return invalid()
    if (argument.required && !value.trim()) throw new Error(`Missing required command argument: ${name}`)
    if (argument.type === 'dropdown' && value !== '' && !argument.data!.some(option => option.value === value)) return invalid()
    values.push([name, value])
  }
  if (Object.keys(argumentsIn).some(name => !names.has(name))) return invalid()
  const props: UserRaycastLaunchProps = Object.freeze({
    launchType: declaration.mode === 'view' ? 'userInitiated' : supplied.launchType as UserRaycastLaunchType | undefined ?? 'userInitiated',
    arguments: Object.freeze(Object.fromEntries(values)),
    ...(supplied.launchContext === undefined ? {} : { launchContext: snapshotUserRaycastLaunchContext(supplied.launchContext) }),
    ...(supplied.fallbackText === undefined ? {} : { fallbackText: supplied.fallbackText as string }),
  })
  if (Buffer.byteLength(JSON.stringify(props)) > 65536) return invalid()
  return props
}
