// @ts-expect-error Shared first-party process-group cleanup owns build descendants.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'
import { spawn } from 'node:child_process'
import { existsSync, lstatSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { digestFiles, readFiles } from './user-raycast-install.ts'
import { validMenuIcon } from './user-raycast-menu.ts'
import type { UserRaycastSourceCandidate } from './user-raycast-registry.ts'
import { createUserRaycastDirectory, UserRaycastFiles, writeUserRaycastFile, writeUserRaycastFiles } from './user-raycast-file-modes.ts'
import { readTrustedRaycastFile } from './trusted-raycast-artifact-admission.ts'
import { readUserRaycastBuildOutput } from './user-raycast-build-output.ts'
import { userRaycastSourceFolder } from './user-raycast-source-url.ts'

async function tool(file: string, args: string[], cwd: string, env: NodeJS.ProcessEnv, timeout: number, signal?: AbortSignal): Promise<void> {
  if (signal?.aborted) throw new Error('Extension build was canceled')
  const child = spawn(file, args, { cwd, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
  const limit = AbortSignal.any([signal ?? new AbortController().signal, AbortSignal.timeout(timeout)])
  let bytes = 0
  const result = new Promise<void>((resolve, reject) => {
    const output = (chunk: Buffer) => { bytes += chunk.length; if (bytes > 128 * 1024) reject(new Error('Build output exceeded its bound')) }
    child.stdout.on('data', output); child.stderr.on('data', output)
    child.once('error', error => reject(error))
    child.once('close', code => code === 0 ? resolve() : reject(new Error(`Build tool failed (${code ?? 'signal'})`)))
  })
  let detach = () => {}
  const cancel = new Promise<never>((_resolve, reject) => {
    const aborted = () => reject(new Error('Extension build was canceled or timed out'))
    if (limit.aborted) { aborted(); return }
    limit.addEventListener('abort', aborted, { once: true })
    detach = () => limit.removeEventListener('abort', aborted)
  })
  try { await Promise.race([result, cancel]) } finally { detach(); await stopOwnedChild(child, 250, true) }
}

/** Call only after explicit native approval. npm lifecycle scripts remain disabled. */
export async function buildUserRaycastSource(options: Readonly<{ source: string; candidate: UserRaycastSourceCandidate; workspace: string; nodePath: string; npmPath?: string; signal?: AbortSignal }>): Promise<string> {
  const { source, candidate, workspace, nodePath, npmPath = 'npm', signal } = options
  if (signal?.aborted) throw new Error('Extension build was canceled')
  if (!isAbsolute(workspace) || !lstatSync(workspace).isDirectory() || !isAbsolute(nodePath) || !lstatSync(nodePath).isFile() || ['source', 'built', 'output', 'home'].some(name => existsSync(join(workspace, name)))) throw new Error('Build workspace or Node runtime is unavailable')
  const files = readFiles(source, 'source')
  if (digestFiles(files) !== candidate.digest || candidate.license !== 'MIT' || !userRaycastSourceFolder(candidate.source, candidate.revision)) throw new Error('Public source changed before building')
  const manifest = JSON.parse(files.get('package.json')?.toString('utf8') ?? 'null') as Record<string, unknown> | null
  const lock = JSON.parse(files.get('package-lock.json')?.toString('utf8') ?? 'null') as Record<string, unknown> | null
  if (!manifest || typeof manifest.name !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(manifest.name) || manifest.name !== candidate.extensionId || !lock || lock.name !== manifest.name || manifest.license !== 'MIT' || manifest.title !== candidate.title || !Array.isArray(manifest.commands) || !manifest.commands.some(item => item?.name === candidate.command && item.mode === candidate.mode)) throw new Error('Public source manifest or lock changed before building')
  const commands: string[] = []
  for (const command of manifest.commands) {
    if (!command || typeof command !== 'object' || Array.isArray(command) || typeof command.name !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(command.name) || commands.includes(command.name) || commands.length >= 128 || !['.tsx', '.ts', '.jsx', '.js'].some(ext => files.has(`src/${command.name}${ext}`))) throw new Error('Public source declares an invalid, duplicate or missing command')
    commands.push(command.name)
  }
  const name = manifest.icon
  const icon = candidate.mode === 'menu-bar' && typeof name === 'string' && /^[a-zA-Z0-9_.-]{1,128}\.png$/.test(name) ? files.get(`assets/${name}`) : undefined
  if (candidate.mode === 'menu-bar' && !validMenuIcon(icon)) throw new Error('Menu icon is missing or unsupported')
  // Unsupported entrypoints must not trigger their own bundling or native helper builds.
  const { tools: _tools, ...commandManifest } = manifest
  if (commandManifest.ai && typeof commandManifest.ai === 'object' && !Array.isArray(commandManifest.ai)) {
    const { modelProvider: _provider, ...ai } = commandManifest.ai as Record<string, unknown>
    commandManifest.ai = ai
  }
  const buildFiles = new UserRaycastFiles()
  for (const [path, bytes] of files) buildFiles.set(path, path === 'package.json' ? Buffer.from(JSON.stringify(commandManifest)) : bytes, files.isExecutable(path))
  const sourceCopy = join(workspace, 'source'), built = join(workspace, 'built'), output = join(workspace, 'output'), home = join(workspace, 'home')
  writeUserRaycastFiles(sourceCopy, buildFiles)
  createUserRaycastDirectory(output); createUserRaycastDirectory(home)
  const userconfig = join(home, 'user.npmrc'), globalconfig = join(home, 'global.npmrc')
  writeUserRaycastFile(userconfig, ''); writeUserRaycastFile(globalconfig, '')
  const env: NodeJS.ProcessEnv = { HOME: home, TMPDIR: home, PATH: `${dirname(nodePath)}:${process.env.PATH ?? '/usr/bin:/bin'}`, npm_config_cache: join(home, 'cache'), npm_config_userconfig: userconfig, npm_config_globalconfig: globalconfig, npm_config_ignore_scripts: 'true', npm_config_audit: 'false', npm_config_fund: 'false', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' }
  await tool(npmPath, ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], sourceCopy, env, 180_000, signal)
  const sdkRoot = join(sourceCopy, 'node_modules/@raycast/api'), cli = join(sdkRoot, 'bin/run.js')
  const sdk = JSON.parse(readTrustedRaycastFile(join(sdkRoot, 'package.json'), 128 * 1024).toString('utf8')) as Record<string, unknown>
  if (sdk.name !== '@raycast/api' || typeof sdk.version !== 'string' || sdk.version.length > 64 || !/^\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.+-]+)?$/.test(sdk.version) || !sdk.bin || typeof sdk.bin !== 'object' || !['bin/run.js', './bin/run.js'].includes((sdk.bin as Record<string, unknown>).ray as string) || !lstatSync(cli).isFile()) throw new Error('The selected extension did not install a supported Raycast build tool')
  // Explicit output avoids Raycast's install directory/notification. macOS dev builds retain Swift
  // helpers and the SDK's explicit unsupported Rust stub, without cross-building Windows binaries.
  await tool(nodePath, [cli, 'build', '-e', 'dev', '-o', output], sourceCopy, env, 180_000, signal)
  if (signal?.aborted) throw new Error('Extension build was canceled')
  // The SDK emits CommonJS and removes the source package's module interpretation.
  const { type: _type, ...builtManifest } = commandManifest
  const result = readUserRaycastBuildOutput(output, commands, Buffer.from(JSON.stringify({ ...builtManifest, repository: candidate.source })))
  for (const path of files.keys()) if (path.startsWith('assets/') && !result.has(path)) throw new Error('Extension build omitted an approved asset')
  if (candidate.mode === 'menu-bar' && !validMenuIcon(result.get('icon.png'))) throw new Error('Built menu icon is missing or unsupported')
  writeUserRaycastFiles(built, result)
  readFiles(built)
  return built
}
