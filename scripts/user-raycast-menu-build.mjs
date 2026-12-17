import { execFile } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { userRaycastMacToolchain } from './user-raycast-applications-build.mjs'

const execFileAsync = promisify(execFile)
// One cold clang++ invocation compiles both architectures and links the bundle.
export const MAC_MENU_COMPILE_TIMEOUT_MS = 180_000

/** First-party in-process AppKit bridge. Compiling it never loads it or opens a native menu. */
export async function buildUserRaycastMacMenu(output) {
  if (process.platform !== 'darwin') return
  if (!isAbsolute(output)) throw new Error('Mac menu output must be absolute')
  const [compiler, sdk] = userRaycastMacToolchain()
  const headers = [join(dirname(dirname(process.execPath)), 'include/node'), fileURLToPath(new URL('../.stage/node-runtime/include/node', import.meta.url))]
    .find(folder => ['node_api.h', 'node_api_types.h', 'js_native_api.h', 'js_native_api_types.h'].every(file => existsSync(join(folder, file))))
  if (!headers) throw new Error('Building Mac menus requires the installed Node development headers; no headers are downloaded automatically')
  mkdirSync(output, { recursive: true })
  const temporary = mkdtempSync(join(output, '.menu-build-'))
  const binary = join(temporary, 'menu-native.node')
  try {
    await execFileAsync(compiler + '++', ['-arch', 'arm64', '-arch', 'x86_64', '-mmacosx-version-min=12.0', '-isysroot', sdk,
      '-std=c++17', '-O2', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-bundle', '-undefined', 'dynamic_lookup', '-I', headers,
      '-framework', 'Foundation', '-framework', 'AppKit', '-framework', 'CoreGraphics', '-framework', 'CoreText', '-framework', 'Carbon',
      fileURLToPath(new URL('../src/user-raycast-menu-native.mm', import.meta.url)), '-o', binary], {
      shell: false, timeout: MAC_MENU_COMPILE_TIMEOUT_MS, maxBuffer: 1024 * 1024,
      env: { ...process.env, TMPDIR: temporary, CLANG_MODULE_CACHE_PATH: join(temporary, 'modules') },
    })
    chmodSync(binary, 0o755); renameSync(binary, join(output, 'menu-native.node'))
  } finally { rmSync(temporary, { recursive: true, force: true }) }
}
