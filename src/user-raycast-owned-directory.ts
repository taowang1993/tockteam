import { closeSync, constants, fstatSync, lstatSync, openSync, realpathSync, type Stats } from 'node:fs'
import { join, parse, resolve, sep } from 'node:path'

type DirectoryIdentity = Readonly<{ dev: number; ino: number }>
export const sameDirectory = (left: DirectoryIdentity, right: DirectoryIdentity): boolean => left.dev === right.dev && left.ino === right.ino
function openDirectoryIdentity(path: string, expected?: DirectoryIdentity, observed?: Stats): DirectoryIdentity {
  if (!Number.isInteger(constants.O_DIRECTORY) || !Number.isInteger(constants.O_NOFOLLOW)) throw new Error('No-follow directories are unsupported')
  const before = observed ?? lstatSync(path)
  if (!before.isDirectory() || expected && !sameDirectory(before, expected)) throw new Error('Support path must be an unchanged real directory')
  const fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)
  try {
    const opened = fstatSync(fd), after = lstatSync(path)
    if (!opened.isDirectory() || !after.isDirectory() || !sameDirectory(before, opened) || !sameDirectory(opened, after)) throw new Error('Support directory changed during admission')
    return Object.freeze({ dev: opened.dev, ino: opened.ino })
  } finally { closeSync(fd) }
}
export function directoryIdentity(path: string, expected?: DirectoryIdentity): DirectoryIdentity {
  return openDirectoryIdentity(path, expected)
}
export function canonicalSupportRoot(root: string): Readonly<{ path: string; identity: DirectoryIdentity; ancestors: ReadonlyArray<Readonly<DirectoryIdentity & { path: string }>> }> {
  const absolute = resolve(root), base = parse(absolute).root, parts = absolute.slice(base.length).split(sep).filter(Boolean)
  if (Buffer.byteLength(absolute) > 4096 || parts.length > 64) throw new Error('Support root exceeds its path bound')
  const ancestors: Array<Readonly<DirectoryIdentity & { path: string }>> = []
  const retain = (path: string, identity: DirectoryIdentity): void => { ancestors.push(Object.freeze({ path, dev: identity.dev, ino: identity.ino })) }
  let ancestor = base
  retain(ancestor, directoryIdentity(ancestor))
  for (const part of parts) {
    ancestor = join(ancestor, part)
    const entry = lstatSync(ancestor)
    if (entry.isSymbolicLink()) {
      // macOS exposes its private temporary roots through these system aliases only.
      if (process.platform !== 'darwin' || !['/var', '/tmp'].includes(ancestor) || realpathSync(ancestor) !== `/private${ancestor}`) throw new Error('Support root contains an ancestor link')
      retain(ancestor, entry)
      const target = realpathSync(ancestor); retain(target, directoryIdentity(target))
    } else {
      // Bind the opened directory to the same observation that established its type.
      retain(ancestor, openDirectoryIdentity(ancestor, undefined, entry))
    }
  }
  const observedLeaf = ancestors.at(-1)!
  const path = realpathSync(absolute)
  if (path !== absolute) {
    const canonicalBase = parse(path).root, canonicalParts = path.slice(canonicalBase.length).split(sep).filter(Boolean)
    if (Buffer.byteLength(path) > 4096 || canonicalParts.length > 64) throw new Error('Support root exceeds its path bound')
    let physical = canonicalBase
    retain(physical, directoryIdentity(physical))
    for (const part of canonicalParts) { physical = join(physical, part); retain(physical, directoryIdentity(physical)) }
    if (!sameDirectory(observedLeaf, ancestors.at(-1)!)) throw new Error('Support directory changed during admission')
  }
  // Bind the final open to the leaf already recorded in the ancestry.
  return Object.freeze({ path, identity: directoryIdentity(path, observedLeaf), ancestors: Object.freeze(ancestors) })
}
