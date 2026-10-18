import { createHash, randomUUID } from 'node:crypto'
import { closeSync, fsyncSync, lstatSync, openSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute } from 'node:path'
import { readTrustedRaycastFile } from './trusted-raycast-artifact-admission.ts'
import { canonicalSupportRoot, sameDirectory } from './user-raycast-owned-directory.ts'
import { snapshotUserRaycastAlertRequest, type UserRaycastAlertRequest } from './user-raycast-alert-contract.ts'
import type { UserRaycastAlertChoices } from './user-raycast-alert-presentation.ts'

type Answer = { digest: string; question: string; confirmed: boolean }
type Command = { command: string; epoch: string; answers: Answer[] }
const invalid = (): never => { throw Error('Confirmation choices are invalid or exceed their bound') }
const exact = (value: unknown, keys: string[]): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
  && [Object.prototype, null].includes(Object.getPrototypeOf(value)) && Reflect.ownKeys(value).length === keys.length && keys.every(key => {
    const property = Object.getOwnPropertyDescriptor(value, key)
    return property?.enumerable && Object.hasOwn(property, 'value')
  })
const digest = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const commandName = (value: unknown): value is string => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(value)
function snapshot(value: unknown): Command[] {
  if (!Array.isArray(value) || value.length > 128) return invalid()
  let answers = 0
  const result = value.map(entry => {
    if (!exact(entry, ['command', 'epoch', 'answers']) || !commandName(entry.command) || typeof entry.epoch !== 'string'
      || entry.epoch !== '' && !/^[a-f0-9-]{36}$/.test(entry.epoch) || !Array.isArray(entry.answers) || (answers += entry.answers.length) > 256) return invalid()
    const choices = entry.answers.map(answer => {
      if (!exact(answer, ['digest', 'question', 'confirmed']) || !digest(answer.digest) || !digest(answer.question) || typeof answer.confirmed !== 'boolean') return invalid()
      return { digest: answer.digest, question: answer.question, confirmed: answer.confirmed }
    })
    if (new Set(choices.map(answer => answer.digest + ':' + answer.question)).size !== choices.length) return invalid()
    return { command: entry.command, epoch: entry.epoch, answers: choices }
  })
  if (new Set(result.map(entry => entry.command)).size !== result.length) return invalid()
  return result
}

/** Private Host metadata. No public Cache/LocalStorage path or caller-selected file is accepted. */
export function createUserRaycastAlertChoices(path: string, extensionId: string) {
  if (!isAbsolute(path) || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(extensionId)) return invalid()
  const root = canonicalSupportRoot(dirname(path))
  const check = (): void => {
    const current = canonicalSupportRoot(dirname(path))
    if (current.path !== root.path || !sameDirectory(current.identity, root.identity) || current.ancestors.length !== root.ancestors.length
      || root.ancestors.some((before, i) => before.path !== current.ancestors[i]!.path || !sameDirectory(before, current.ancestors[i]!))) throw Error('Confirmation storage ancestry changed')
  }
  const identity = () => { try { const file = lstatSync(path, { bigint: true }); if (!file.isFile()) return invalid(); return file } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error } }
  const sameFile = (before: ReturnType<typeof identity>, after: ReturnType<typeof identity>): boolean => before === undefined ? after === undefined
    : after !== undefined && before.dev === after.dev && before.ino === after.ino && before.size === after.size && before.mtimeNs === after.mtimeNs && before.ctimeNs === after.ctimeNs
  const loadRaw = () => {
    check(); const before = identity()
    if (!before) return { commands: [] as Command[], before }
    const data: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(readTrustedRaycastFile(path, 65536)))
    if (!exact(data, ['version', 'extensionId', 'commands']) || data.version !== 1 || data.extensionId !== extensionId) return invalid()
    const commands = snapshot(data.commands)
    check(); if (!sameFile(before, identity())) throw Error('Confirmation choices changed')
    return { commands, before }
  }
  const load = (): ReturnType<typeof loadRaw> => { try { return loadRaw() } catch { throw Error('Confirmation choices are invalid or unavailable') } }
  const update = (change: (commands: Command[]) => Command[]): void => {
    const { commands, before } = load(), next = snapshot(change(commands))
    const bytes = JSON.stringify({ version: 1, extensionId, commands: next })
    if (Buffer.byteLength(bytes) > 65536) return invalid()
    check(); const temporary = `${path}.${randomUUID()}.tmp`
    try {
      const fd = openSync(temporary, 'wx', 0o600)
      try { writeFileSync(fd, bytes); fsyncSync(fd) } finally { closeSync(fd) }
      check(); if (!sameFile(before, identity())) throw Error('Confirmation choices changed before publication')
      renameSync(temporary, path)
    } finally { check(); rmSync(temporary, { force: true }) }
  }
  const hash = (request: UserRaycastAlertRequest): string => createHash('sha256').update(JSON.stringify(snapshotUserRaycastAlertRequest(request))).digest('hex')
  return {
    bind: (command: string, expectedDigest: string, current: () => void): UserRaycastAlertChoices => {
      if (!commandName(command) || !digest(expectedDigest)) return invalid()
      current(); const epoch = load().commands.find(entry => entry.command === command)?.epoch ?? ''
      const commandOf = (commands: Command[]): Command | undefined => {
        const entry = commands.find(value => value.command === command)
        if ((entry?.epoch ?? '') !== epoch) throw Error('Confirmation choices were reset')
        return entry
      }
      return Object.freeze({
        get: (request: UserRaycastAlertRequest): boolean | undefined => {
          const question = hash(request); current()
          return commandOf(load().commands)?.answers.find(answer => answer.digest === expectedDigest && answer.question === question)?.confirmed
        },
        set: (request: UserRaycastAlertRequest, confirmed: boolean): void => {
          const question = hash(request)
          if (typeof confirmed !== 'boolean' || !request.rememberUserChoice) return invalid()
          current(); update(commands => {
            const entry = commandOf(commands), next: Command = { command, epoch, answers: [...(entry?.answers ?? []).filter(answer => answer.digest !== expectedDigest || answer.question !== question), { digest: expectedDigest, question, confirmed }] }
            return [...commands.filter(value => value.command !== command), next]
          })
        },
      })
    },
    reset: (command: string, expectedDigest: string): void => {
      if (!commandName(command) || !digest(expectedDigest)) return invalid()
      update(commands => {
        const previous = commands.find(entry => entry.command === command)
        return [...commands.filter(entry => entry !== previous), { command, epoch: randomUUID(), answers: (previous?.answers ?? []).filter(answer => answer.digest !== expectedDigest) }]
      })
    },
  }
}
