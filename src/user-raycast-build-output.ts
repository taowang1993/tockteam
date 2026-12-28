import { lstatSync, opendirSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { digestFiles, readFiles, USER_RAYCAST_BUNDLE_LIMITS } from './user-raycast-bundle-files.ts'
import { checkLinearDigest, LINEAR_BUILD, matchesLinearManifest, readLinearManifest } from './user-raycast-linear-package.ts'
import { readTrustedRaycastFileSnapshot } from './trusted-raycast-artifact-admission.ts'
import { UserRaycastFiles } from './user-raycast-file-modes.ts'
import { validMenuIcon } from './user-raycast-menu.ts'

const MAX_RAW_COMMAND_BYTES = 64 * 1024 * 1024
const INLINE_SOURCE_MAP = Buffer.from('\n//# sourceMappingURL=data:application/json;base64,')

function withoutInlineSourceMap(bytes: Buffer): Buffer {
  const start = bytes.lastIndexOf(INLINE_SOURCE_MAP)
  if (start < 0 || !/^[A-Za-z0-9+/]+={0,2}(?:\r?\n)?$/.test(bytes.subarray(start + INLINE_SOURCE_MAP.length).toString('utf8'))) return bytes
  return Buffer.from(bytes.subarray(0, start + 1))
}

/** Recognize the SDK directory chosen by the user without executing its build or commands. */
export function readLinearBuildOutput(directory: string): UserRaycastFiles | undefined {
  const raw = readLinearManifest(directory, 'emitted')
  if (!raw) return
  const record = JSON.parse(raw.toString('utf8')) as { commands: { name: string }[] }
  const manifest = Buffer.from(JSON.stringify({ ...record, repository: LINEAR_BUILD.source }))
  return readUserRaycastBuildOutput(directory, record.commands.map(command => command.name), manifest)
}

/** Admit the supported layout, keeping SDK debug maps out of installable files. */
export function readUserRaycastBuildOutput(directory: string, commands: readonly string[], manifest: Buffer): UserRaycastFiles {
  if (!isAbsolute(directory) || !lstatSync(directory).isDirectory()) throw new Error('Extension build output is not a real directory')
  const linear = matchesLinearManifest(manifest, 'normalized')
  const expected = JSON.parse(manifest.toString('utf8')) as { name: string; icon?: unknown; commands: { mode?: unknown }[] }
  const allowed = new Set(['package.json', 'assets', ...commands.map(name => `${name}.js`)])
  if (!linear) {
    allowed.add('HELP.md')
    for (const command of commands) allowed.add(`${command}.js.map`)
  }
  const present = new Set<string>(), entries = opendirSync(directory)
  try {
    let entry
    while ((entry = entries.readSync())) {
      if (present.size >= 256 || !allowed.has(entry.name)) throw new Error('Extension build output has an unexpected path or exceeds its entry bound')
      const stat = lstatSync(join(directory, entry.name))
      if (entry.name === 'assets' ? !stat.isDirectory() : !stat.isFile()) throw new Error('Extension build output contains a link or special file')
      present.add(entry.name)
    }
  } finally { entries.closeSync() }
  const raw = readTrustedRaycastFileSnapshot(join(directory, 'package.json'), 128 * 1024)
  if (raw.mode & 0o7000) throw new Error('Extension build output contains a privileged manifest')
  if (linear && !matchesLinearManifest(raw.bytes, 'emitted')) throw new Error('Extension build manifest changed after review')
  const emitted: unknown = JSON.parse(raw.bytes.toString('utf8'))
  if (!emitted || typeof emitted !== 'object' || Array.isArray(emitted)) throw new Error('Extension build manifest is invalid')
  const record = emitted as Record<string, unknown>
  if (record.name !== expected.name || !Array.isArray(record.commands) || JSON.stringify(record.commands.map(command => command?.name)) !== JSON.stringify(commands)) throw new Error('Extension build manifest changed its identity or commands')
  const files = new UserRaycastFiles()
  const maxFiles = linear ? LINEAR_BUILD.files : USER_RAYCAST_BUNDLE_LIMITS.files - 1
  const maxBytes = linear ? LINEAR_BUILD.bytes : USER_RAYCAST_BUNDLE_LIMITS.bytes - 4096
  const maxRawBytes = linear ? LINEAR_BUILD.rawCommandBytes : MAX_RAW_COMMAND_BYTES
  let total = 0
  const add = (path: string, bytes: Buffer, executable = false): void => {
    if (files.size >= maxFiles || total + bytes.length > maxBytes) throw new Error('Extension build output exceeds its installable file or byte bound')
    total += bytes.length; files.set(path, bytes, executable)
  }
  if (manifest.length > 128 * 1024) throw new Error('Extension build manifest exceeds its size bound')
  add('package.json', manifest)
  if (present.has('assets')) {
    const assets = readFiles(join(directory, 'assets'), linear ? 'source' : 'built')
    for (const [path, bytes] of assets) add(`assets/${path}`, bytes, assets.isExecutable(path))
  }
  let rawCommandBytes = 0
  for (const command of commands) {
    const { bytes, mode } = readTrustedRaycastFileSnapshot(join(directory, `${command}.js`), Math.min(16 * 1024 * 1024 - 4096, maxRawBytes - rawCommandBytes))
    rawCommandBytes += bytes.length
    if (mode & 0o7000) throw new Error('Extension build output contains a privileged command')
    add(`${command}.js`, withoutInlineSourceMap(bytes), (mode & 0o100) !== 0)
  }
  if (expected.commands.some(command => command.mode === 'menu-bar') && typeof expected.icon === 'string' && /^[a-zA-Z0-9_.-]{1,128}\.png$/.test(expected.icon)) {
    const icon = files.get(`assets/${expected.icon}`)
    if (validMenuIcon(icon)) add('icon.png', icon!)
  }
  if (linear) checkLinearDigest(digestFiles(files), LINEAR_BUILD.digest)
  return files
}
