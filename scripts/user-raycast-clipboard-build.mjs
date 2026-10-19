import { spawn } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { userRaycastMacToolchain } from './user-raycast-applications-build.mjs'
import { stopOwnedChild } from './trusted-raycast-process.mjs'

/** Compile first-party source privately; never load a clipboard or download development headers. */
export async function buildUserRaycastMacClipboard(output, options = {}) {
  if (!isAbsolute(output)) throw Error('Mac Clipboard output must be absolute')
  if (process.platform !== 'darwin') return
  const [compiler, sdk] = userRaycastMacToolchain()
  const headers = [join(dirname(dirname(process.execPath)), 'include/node'), fileURLToPath(new URL('../.stage/node-runtime/include/node', import.meta.url))]
    .find(folder => ['node_api.h', 'node_api_types.h', 'js_native_api.h', 'js_native_api_types.h'].every(file => existsSync(join(folder, file))))
  if (!headers) throw Error('Building Mac Clipboard requires installed Node development headers; no automatic download')
  mkdirSync(output, { recursive: true })
  const temporary = mkdtempSync(join(output, '.clipboard-build-')), binary = join(temporary, 'clipboard-native.node')
  let child, timer
  try {
    child = spawn(compiler + '++', ['-arch', 'arm64', '-arch', 'x86_64', '-mmacosx-version-min=12.0', '-isysroot', sdk,
      '-std=c++17', '-O2', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-bundle', '-undefined', 'dynamic_lookup', '-I', headers,
      '-framework', 'Foundation', '-framework', 'AppKit', '-framework', 'ImageIO', '-framework', 'CoreGraphics', '-framework', 'ApplicationServices', '-framework', 'CoreServices', fileURLToPath(new URL('../src/user-raycast-clipboard-native.mm', import.meta.url)), '-o', binary], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, TMPDIR: temporary, CLANG_MODULE_CACHE_PATH: join(temporary, 'modules') },
    })
    const completed = new Promise((resolve, reject) => {
      let size = 0, diagnostics = ''
      const output = chunk => { size += chunk.length; if (size > 1024 * 1024) reject(Error('Clipboard compiler output exceeded its bound')); else diagnostics += chunk }
      child.stdout.on('data', output); child.stderr.on('data', output)
      child.once('error', reject)
      child.once('close', code => code === 0 ? resolve() : reject(Error(`Clipboard compiler failed (${code}): ${diagnostics}`)))
    })
    try {
      // Attach both rejection handlers before an observer can fail and trigger compiler cleanup.
      await Promise.race([Promise.all([completed, Promise.resolve().then(() => options.onProcess?.(child.pid))]),
        new Promise((_, reject) => { timer = setTimeout(() => reject(Error('Clipboard compilation timed out')), 60_000) })])
    } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
    chmodSync(binary, 0o755); renameSync(binary, join(output, 'clipboard-native.node'))
    copyFileSync(fileURLToPath(new URL('./user-raycast-clipboard-preparer.mjs', import.meta.url)), join(output, 'clipboard-preparer.mjs'))
  } finally { rmSync(temporary, { recursive: true, force: true }) }
}
