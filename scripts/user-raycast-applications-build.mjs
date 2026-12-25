import { execFileSync } from 'node:child_process'
import { accessSync, chmodSync, constants, existsSync, mkdirSync, mkdtempSync, renameSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { stopOwnedChild, spawnOwnedChild as spawn, createOwnedChildCleanupGate } from './trusted-raycast-process.mjs'
import { createUserRaycastOwnedTemporary } from './user-raycast-owned-temporary.mjs'
const cleanupGate = createOwnedChildCleanupGate()

export function userRaycastMacToolchain() {
  const toolchains = [
    ['/Library/Developer/CommandLineTools/usr/bin/clang', '/Library/Developer/CommandLineTools/SDKs/MacOSX.sdk'],
    ['/Applications/Xcode.app/Contents/Developer/Toolchains/XcodeDefault.xctoolchain/usr/bin/clang', '/Applications/Xcode.app/Contents/Developer/Platforms/MacOSX.platform/Developer/SDKs/MacOSX.sdk'],
  ]
  const toolchain = toolchains.find(([compiler, sdk]) => {
    try { accessSync(compiler, constants.X_OK); return existsSync(sdk) } catch { return false }
  })
  if (!toolchain) throw new Error('Building macOS application reads requires an installed Apple command-line toolchain')
  return toolchain
}

export function publishUserRaycastMacBinary(binary, destination) {
  chmodSync(binary, 0o755)
  // The linker can leave the Intel slice unsigned. Seal both before publishing.
  execFileSync('/usr/bin/codesign', ['--force', '--sign', '-', '--timestamp=none', binary], { timeout: 30_000, stdio: 'pipe' })
  renameSync(binary, destination)
}

// A failed observer must prevent publication. Let the compiler driver reap its
// own workers before propagating that failure, even if the observer throws at
// spawn. Compiler errors and the original deadline still trigger immediate cleanup.
export async function waitForMacCompiler(child, completed, onProcess, timeoutMessage) {
  const observed = Promise.resolve().then(() => onProcess?.(child.pid, child))
    .then(() => undefined, error => ({ error }))
  let timer
  try {
    const [, failure] = await Promise.race([
      Promise.all([completed, observed]),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(timeoutMessage)), 60_000) }),
    ])
    if (failure) throw failure.error
  } finally { clearTimeout(timer) }
}

/** Build one first-party, read-only macOS helper; never compile selected extension code. */
export async function buildUserRaycastApplications(output, options = {}) {
  return cleanupGate.run(async retain => {
    if (!isAbsolute(output)) throw new Error('Application helper output must be absolute')
    if (process.platform !== 'darwin') return
    const [compiler, sdk] = userRaycastMacToolchain()
    mkdirSync(output, { recursive: true })
    const temporary = mkdtempSync(join(output, '.applications-build-'))
    const ownedTemporary = createUserRaycastOwnedTemporary(temporary)
    let child, retirement
    const retire = () => child ? retirement ??= stopOwnedChild(child, 250, true) : Promise.resolve()
    retain(async phase => {
      if (phase === 'retry') retirement = undefined
      await retire()
      ownedTemporary.remove()
    })
    ownedTemporary.pin()
    const binary = join(temporary, 'applications-helper')
    child = spawn(compiler, ['-arch', 'arm64', '-arch', 'x86_64', '-mmacosx-version-min=12.0', '-isysroot', sdk,
      '-O2', '-fobjc-arc', '-Wall', '-Wextra', '-framework', 'Foundation', '-framework', 'AppKit', '-framework', 'ApplicationServices', '-framework', 'CoreServices',
      fileURLToPath(new URL('../src/user-raycast-applications.m', import.meta.url)), '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, TMPDIR: temporary, CLANG_MODULE_CACHE_PATH: join(temporary, 'modules') },
    })
    const completed = new Promise((resolve, reject) => {
      let size = 0, diagnostics = ''
      const collect = chunk => {
        size += chunk.length
        if (size > 1024 * 1024) reject(new Error('Application helper compiler output exceeded its bound'))
        else diagnostics += chunk
      }
      child.stdout.on('data', collect); child.stderr.on('data', collect)
      child.once('error', reject)
      child.once('close', code => code === 0 ? resolve() : reject(new Error(`Application helper compiler failed (${code}): ${diagnostics}`)))
    })
    await waitForMacCompiler(child, completed, options.onProcess, 'Application helper compilation timed out')
    await retire()
    publishUserRaycastMacBinary(binary, join(output, 'applications-helper'))
  })
}
