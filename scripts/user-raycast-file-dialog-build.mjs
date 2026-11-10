import { chmodSync, existsSync, mkdirSync, mkdtempSync, renameSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { userRaycastMacToolchain } from './user-raycast-applications-build.mjs'
import { spawnOwnedChild, watchTrackedChild, createOwnedChildCleanupGate } from './trusted-raycast-process.mjs'
import { createUserRaycastOwnedTemporary } from './user-raycast-owned-temporary.mjs'

const cleanupGate = createOwnedChildCleanupGate()

/** Compile first-party source privately; never open a file dialog or download development headers. */
export async function buildUserRaycastMacFileDialog(output, options = {}) {
  return cleanupGate.run(async retain => {
    if (!isAbsolute(output)) throw Error('Mac File Dialog output must be absolute')
    if (process.platform !== 'darwin') return
    const [compiler, sdk] = userRaycastMacToolchain()
    const headers = [join(dirname(dirname(process.execPath)), 'include/node'), fileURLToPath(new URL('../.stage/node-runtime/include/node', import.meta.url))]
      .find(folder => ['node_api.h', 'node_api_types.h', 'js_native_api.h', 'js_native_api_types.h'].every(file => existsSync(join(folder, file))))
    if (!headers) throw Error('Building Mac File Dialog requires installed Node development headers; no automatic download')
    mkdirSync(output, { recursive: true })
    const temporary = mkdtempSync(join(output, '.file-dialog-build-'))
    const ownedTemporary = createUserRaycastOwnedTemporary(temporary)
    let stopCompiler, timer, retirement
    const retire = () => stopCompiler ? retirement ??= stopCompiler(250) : Promise.resolve()
    retain(async phase => {
      if (phase === 'retry') retirement = undefined
      await retire()
      ownedTemporary.remove()
    })
    ownedTemporary.pin()
    const binary = join(temporary, 'file-dialog-native.node')
    const child = spawnOwnedChild(compiler + '++', ['-arch', 'arm64', '-arch', 'x86_64', '-mmacosx-version-min=12.0', '-isysroot', sdk,
      '-std=c++17', '-O2', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-bundle', '-undefined', 'dynamic_lookup', '-I', headers,
      '-framework', 'Foundation', '-framework', 'AppKit', fileURLToPath(new URL('../src/user-raycast-file-dialog-native.mm', import.meta.url)), '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, TMPDIR: temporary, CLANG_MODULE_CACHE_PATH: join(temporary, 'modules') },
    })
    stopCompiler = watchTrackedChild(child)
    const completed = new Promise((resolve, reject) => {
      let size = 0, diagnostics = ''
      const output = chunk => { size += chunk.length; if (size > 1024 * 1024) reject(Error('File Dialog compiler output exceeded its bound')); else diagnostics += chunk }
      child.stdout.on('data', output); child.stderr.on('data', output)
      child.once('error', reject)
      child.once('close', code => code === 0 ? resolve() : reject(Error(`File Dialog compiler failed (${code}): ${diagnostics}`)))
    })
    try {
      // Attach both rejection handlers before an observer can fail and trigger compiler cleanup.
      await Promise.race([Promise.all([completed, Promise.resolve().then(() => options.onProcess?.(child.pid, child))]),
        new Promise((_, reject) => { timer = setTimeout(() => reject(Error('File Dialog compilation timed out')), 60_000) })])
    } finally { clearTimeout(timer) }
    await retire()
    chmodSync(binary, 0o755); renameSync(binary, join(output, 'file-dialog-native.node'))
  })
}
