import { randomUUID } from 'node:crypto'
import { lstatSync, mkdirSync, opendirSync, renameSync, rmdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

const pause = new Int32Array(new SharedArrayBuffer(4))
const code = (error: unknown): string | undefined => (error as NodeJS.ErrnoException).code

function release(directory: string, marker: string): void {
  // A concurrent recovery can remove this exact marker first. Never unlink a successor.
  try { rmdirSync(join(directory, marker)) }
  catch (error) { if (code(error) === 'ENOENT') return; throw error }
  try { rmdirSync(directory) }
  catch (error) {
    if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(code(error) ?? '')) throw error
  }
}

function recover(directory: string): void {
  try {
    if (!lstatSync(directory).isDirectory()) throw new Error('Extension storage writer changed')
    const entries = opendirSync(directory)
    let marker
    try {
      marker = entries.readSync()
      if (!marker) return // An owner is releasing its claim.
      if (!marker.isDirectory() || entries.readSync()) throw new Error('Invalid extension storage writer')
    } finally { entries.closeSync() }
    const match = /^([1-9]\d{0,9})-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u.exec(marker.name)
    if (!match || Number(match[1]) > 0x7fffffff) throw new Error('Invalid extension storage writer')
    // Signal zero checks existence only. Permission errors are never proof of death.
    try { process.kill(Number(match[1]), 0) }
    catch (error) { if (code(error) === 'ESRCH') release(directory, marker.name) }
  } catch (error) { if (code(error) !== 'ENOENT') throw error }
}

/** Foreground and background children share JSON state. Publish a nonempty claim
 * atomically, so a killed writer can be identified without relying on file age. */
export function withStorageWriter<T>(path: string, mutate: () => T): T {
  if (!lstatSync(dirname(path)).isDirectory()) throw new Error('Extension storage folder changed')
  const marker = process.pid + '-' + randomUUID()
  const lock = path + '.writer'
  let directory = lock + '.' + marker
  mkdirSync(directory, { mode: 0o700 })
  try { mkdirSync(join(directory, marker), { mode: 0o700 }) }
  catch (error) { rmdirSync(directory); throw error }
  try {
    const deadline = performance.now() + 500
    while (true) {
      try {
        renameSync(directory, lock)
        directory = lock
        break
      }
      catch (error) {
        if (!['ENOTEMPTY', 'EEXIST', 'EPERM'].includes(code(error) ?? '')) throw error
        if (performance.now() >= deadline) throw new Error('Extension storage is busy')
        recover(lock)
        Atomics.wait(pause, 0, 0, 5)
      }
    }
    return mutate()
  } finally { release(directory, marker) }
}
