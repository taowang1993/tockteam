import { execFile } from 'node:child_process'
import { accessSync, chmodSync, constants, existsSync, mkdirSync, mkdtempSync, renameSync, rmSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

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

/** Build one first-party, read-only macOS helper; never compile selected extension code. */
export async function buildUserRaycastApplications(output) {
  if (process.platform !== 'darwin') return
  if (!isAbsolute(output)) throw new Error('Application helper output must be absolute')
  const [compiler, sdk] = userRaycastMacToolchain()
  mkdirSync(output, { recursive: true })
  const temporary = mkdtempSync(join(output, '.applications-build-'))
  const binary = join(temporary, 'applications-helper')
  try {
    await execFileAsync(compiler, ['-arch', 'arm64', '-arch', 'x86_64', '-mmacosx-version-min=12.0', '-isysroot', sdk,
      '-O2', '-fobjc-arc', '-Wall', '-framework', 'Foundation', '-framework', 'AppKit',
      fileURLToPath(new URL('../src/user-raycast-applications.m', import.meta.url)), '-o', binary], {
      shell: false, timeout: 60000, maxBuffer: 1024 * 1024,
      env: { ...process.env, TMPDIR: temporary, CLANG_MODULE_CACHE_PATH: join(temporary, 'modules') },
    })
    chmodSync(binary, 0o755)
    renameSync(binary, join(output, 'applications-helper'))
  } finally { rmSync(temporary, { recursive: true, force: true }) }
}
