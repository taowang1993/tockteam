import type { UserRaycastBuildActivity } from './user-raycast-build-workspaces.ts'

export type UserRaycastBuildRecoveryState = 'ready' | 'busy' | 'unknown'

type Probe = (query: Readonly<{ pid: number; group: boolean }>) => 'absent' | 'present' | 'unknown' | Promise<'absent' | 'present' | 'unknown'>
const validPid = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) >= 1 && (value as number) <= 2_147_483_647
const validToolId = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{32}$/u.test(value)

/** Host-only adapter. Signal zero checks presence; it never stops or adopts a recorded process. */
export function createUserRaycastBuildPresenceProbe(probe: (pid: number, signal: 0) => boolean = process.kill): (query: Readonly<{ pid: number; group: boolean }>) => 'absent' | 'present' | 'unknown' {
  if (typeof probe !== 'function') throw Error('Invalid build process presence probe')
  return query => {
    try {
      if (!query || typeof query !== 'object' || Object.getPrototypeOf(query) !== Object.prototype || Reflect.ownKeys(query).length !== 2) return 'unknown'
      const pid = Object.getOwnPropertyDescriptor(query, 'pid'), group = Object.getOwnPropertyDescriptor(query, 'group')
      if (!pid?.enumerable || !Object.hasOwn(pid, 'value') || !validPid(pid.value)
        || !group?.enumerable || !Object.hasOwn(group, 'value') || typeof group.value !== 'boolean') return 'unknown'
      try { return probe(group.value ? -pid.value : pid.value, 0) === true ? 'present' : 'unknown' }
      catch (error) {
        // Only the OS adapter's own data field can establish absence. Refusal or malformed errors stay uncertain.
        return error && typeof error === 'object' && Object.getOwnPropertyDescriptor(error, 'code')?.value === 'ESRCH' ? 'absent' : 'unknown'
      }
    } catch { return 'unknown' }
  }
}

/** Reports conservative status for recorded numeric identifiers; this never grants cleanup authority. */
export async function classifyUserRaycastBuildRecovery(options: Readonly<{
  ownerPid: number
  activity: UserRaycastBuildActivity
  probe: Probe
  signal?: AbortSignal | undefined
}>): Promise<UserRaycastBuildRecoveryState> {
  try {
    const { ownerPid, activity: value, probe, signal } = options
    if (!validPid(ownerPid) || typeof probe !== 'function' || signal?.aborted || !value || typeof value !== 'object') return 'unknown'
    const state = value.state, rows = value.tools
    if ((state !== 'active' && state !== 'released') || !Array.isArray(rows)) return 'unknown'
    const count = rows.length
    if (!Number.isInteger(count) || count < 0 || count > 2) return 'unknown'

    const seen = new Set<string>()
    const tools: Array<{ phase: 'not-started' | 'running' | 'stopped'; pid?: number; group?: number }> = []
    for (let index = 0; index < count; index++) {
      if (!Object.hasOwn(rows, index)) return 'unknown'
      const tool = rows[index]
      if (!tool || typeof tool !== 'object') return 'unknown'
      const { id, stage, phase } = tool
      if (!validToolId(id) || seen.has(id) || (stage !== 'install' && stage !== 'build')) return 'unknown'
      seen.add(id)
      if (phase === 'pending') return 'unknown'
      if (phase === 'not-started') {
        if (Object.hasOwn(tool, 'pid') || Object.hasOwn(tool, 'group')) return 'unknown'
        tools.push({ phase: 'not-started' })
      } else if (phase === 'running' || phase === 'stopped') {
        const { pid, group } = tool
        if (!validPid(pid) || group !== pid) return 'unknown'
        tools.push({ phase, pid, group })
      } else return 'unknown'
    }
    if (rows.length !== count || state === 'released' && tools.some(tool => tool.phase !== 'stopped' && tool.phase !== 'not-started')) return 'unknown'

    const check = async (pid: number, group: boolean): Promise<UserRaycastBuildRecoveryState> => {
      if (signal?.aborted) return 'unknown'
      let detach = () => {}
      try {
        const aborted = signal ? new Promise<'unknown'>(resolve => {
          const abort = () => resolve('unknown')
          signal.addEventListener('abort', abort, { once: true })
          detach = () => signal.removeEventListener('abort', abort)
          if (signal.aborted) abort()
        }) : undefined
        const reading = Promise.resolve().then(() => signal?.aborted ? 'unknown' : probe(Object.freeze({ pid, group }))).catch(() => 'unknown')
        const result = await (aborted ? Promise.race([reading, aborted]) : reading)
        if (signal?.aborted) return 'unknown'
        return result === 'present' ? 'busy' : result === 'absent' ? 'ready' : 'unknown'
      } finally { detach() }
    }
    if (state === 'active') {
      const owner = await check(ownerPid, false)
      if (owner !== 'ready') return owner
    }
    for (const tool of tools) {
      if (tool.phase === 'not-started') continue
      const process = await check(tool.pid!, false)
      if (process !== 'ready') return process
      const group = await check(tool.group!, true)
      if (group !== 'ready') return group
    }
    return 'ready'
  } catch { return 'unknown' }
}
