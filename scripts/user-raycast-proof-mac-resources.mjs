import { execFileSync } from 'node:child_process'
import { totalmem } from 'node:os'
import { types } from 'node:util'

// Formula: https://github.com/libuv/libuv/blob/v1.52.1/src/unix/darwin.c
// Display: https://github.com/apple-oss-distributions/system_cmds/blob/main/vm_stat/vm_stat.c
/** Normalize vm_stat's single snapshot to the libuv 1.52 Darwin memory estimate. */
export function parseMacProofMemory(output) {
  if (typeof output !== 'string' || Buffer.byteLength(output) > 65536 || output.includes('\0')) throw new TypeError('Invalid macOS memory snapshot')
  const lines = output.split(/\r?\n/u)
  const header = lines.shift()?.match(/^Mach Virtual Memory Statistics: \(page size of (4096|16384) bytes\)$/u)
  if (!header) throw new TypeError('Invalid macOS memory page size')
  const pageSize = Number(header[1])
  const pages = {}
  for (const name of ['free', 'speculative', 'inactive', 'purgeable']) {
    const prefix = 'Pages ' + name + ':'
    const rows = lines.filter(line => line.startsWith(prefix))
    const count = rows.length === 1 && rows[0].slice(prefix.length).match(/^\s+([0-9]{1,20})\.\s*$/u)
    if (!count) throw new TypeError('Invalid macOS memory count: ' + name)
    pages[name] = BigInt(count[1])
  }
  const bytes = count => {
    const value = count * BigInt(pageSize)
    if (value > BigInt(Number.MAX_SAFE_INTEGER)) throw new RangeError('macOS memory exceeds the safe integer range')
    return Number(value)
  }
  // vm_stat subtracts speculative pages from its displayed free count. Restore
  // them once to match HOST_VM_INFO.free_count; never count file-backed pages.
  const free = pages.free + pages.speculative
  return Object.freeze({ source: 'macOS-vm-stat-libuv-1.52', pageSize,
    freeMemory: bytes(free), availableMemory: bytes(free + pages.inactive + pages.purgeable) })
}

/** A bounded, read-only OS query for proof harnesses. */
export function readMacProofMemory() {
  if (process.platform !== 'darwin') throw new Error('macOS memory sampling requires Darwin')
  const options = { encoding: 'utf8', timeout: 2000, maxBuffer: 65536, killSignal: 'SIGKILL' }
  const memory = parseMacProofMemory(execFileSync('/usr/bin/vm_stat', [], options))
  const pressure = execFileSync('/usr/sbin/sysctl', ['-n', 'kern.memorystatus_vm_pressure_level'], options)
  if (!/^[0-9]{1,10}\n?$/u.test(pressure)) throw new Error('Invalid macOS memory pressure query')
  return Object.freeze({ ...memory, totalMemory: totalmem(), pressureLevel: Number(pressure) })
}

/** Capture a pinned first-party native query; no child process runs per sample. */
export function createMacProofMemoryReader(readNativeMemory) {
  if (typeof readNativeMemory !== 'function' || types.isProxy(readNativeMemory) ||
      types.isAsyncFunction(readNativeMemory) || types.isGeneratorFunction(readNativeMemory)) {
    throw new TypeError('Require a synchronous native memory reader')
  }
  const fields = ['pageSize', 'freeMemory', 'availableMemory', 'totalMemory', 'pressureLevel']
  return () => {
    const raw = readNativeMemory()
    if (!raw || typeof raw !== 'object' || types.isProxy(raw) ||
        ![Object.prototype, null].includes(Object.getPrototypeOf(raw))) throw new TypeError('Invalid native memory record')
    const descriptors = Object.getOwnPropertyDescriptors(raw)
    if (Reflect.ownKeys(descriptors).length !== fields.length) throw new TypeError('Unexpected native memory fields')
    const value = {}
    for (const field of fields) {
      const descriptor = descriptors[field]
      if (!descriptor || !Object.hasOwn(descriptor, 'value') || !Number.isSafeInteger(descriptor.value) || descriptor.value < 0) {
        throw new TypeError('Invalid native memory field: ' + field)
      }
      value[field] = descriptor.value
    }
    if (![4096, 16384].includes(value.pageSize) || value.totalMemory === 0 ||
        value.freeMemory > value.availableMemory || value.availableMemory > value.totalMemory) throw new RangeError('Invalid native memory bounds')
    if (value.pressureLevel !== 1) throw new Error('macOS memory pressure is not normal: ' + value.pressureLevel)
    return Object.freeze({ source: 'macOS-host-vm-info-libuv-1.52', ...value })
  }
}
