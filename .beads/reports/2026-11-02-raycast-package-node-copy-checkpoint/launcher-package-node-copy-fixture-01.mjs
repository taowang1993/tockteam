import { constants } from 'node:fs'

const identityFields = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']

export const identity = stat => Object.fromEntries(identityFields.map(key => [key, String(stat[key])]))

export function nodeCopyFixture() {
  const uid = BigInt(process.getuid())
  const nodes = new Map()
  const fds = new Map()
  const closed = new Set()
  const events = []
  let nextIno = 1n
  let nextFd = 10
  let tick = 1n
  const fixtureUmask = 0o077

  function makeStat(mode, size = 0) {
    const timestamp = tick++
    return {
      dev: 1n,
      ino: nextIno++,
      uid,
      mode: BigInt(mode),
      size: BigInt(size),
      mtimeNs: timestamp,
      ctimeNs: timestamp,
      nlink: 1n,
      isDirectory() { return (Number(this.mode) & 0o170000) === 0o040000 },
      isFile() { return (Number(this.mode) & 0o170000) === 0o100000 },
      isSymbolicLink() { return (Number(this.mode) & 0o170000) === 0o120000 },
    }
  }

  function error(code, path) {
    const err = new Error(`${code}: ${path}`)
    err.code = code
    err.path = path
    return err
  }

  function node(path) {
    const value = nodes.get(path)
    if (!value) throw error('ENOENT', path)
    return value
  }

  function parentPath(path) {
    const index = path.lastIndexOf('/')
    return index <= 0 ? '/' : path.slice(0, index)
  }

  function bump(path) {
    const value = node(path).stat
    value.size++
    value.mtimeNs = tick++
    value.ctimeNs = tick++
    events.push(['bump', path])
  }

  function addDirectory(path, mode = 0o40755) {
    if (nodes.has(path)) throw error('EEXIST', path)
    const parent = node(parentPath(path))
    if (!parent.stat.isDirectory()) throw error('ENOTDIR', parentPath(path))
    const suppliedMode = Number(mode)
    nodes.set(path, { stat: makeStat(suppliedMode) })
    bump(parentPath(path))
    events.push(['fixture-mkdir', path, suppliedMode])
    return nodes.get(path)
  }

  function addFile(path, data, mode = 0o100644) {
    if (nodes.has(path)) throw error('EEXIST', path)
    const parent = node(parentPath(path))
    if (!parent.stat.isDirectory()) throw error('ENOTDIR', parentPath(path))
    const content = Buffer.from(data)
    nodes.set(path, { stat: makeStat(mode, content.length), content })
    bump(parentPath(path))
    events.push(['fixture-file', path, content.length])
    return nodes.get(path)
  }

  function addLink(path, target, mode = 0o120755) {
    if (nodes.has(path)) throw error('EEXIST', path)
    const parent = node(parentPath(path))
    if (!parent.stat.isDirectory()) throw error('ENOTDIR', parentPath(path))
    nodes.set(path, { stat: makeStat(mode, Buffer.byteLength(target)), target: String(target) })
    bump(parentPath(path))
    events.push(['fixture-link', path, target])
    return nodes.get(path)
  }

  const sourceBase = '/fixture/source'
  const destinationBase = '/fixture/destination'
  const sourceRoot = `${sourceBase}/tree`
  nodes.set('/fixture', { stat: makeStat(0o40755) })
  nodes.set(sourceBase, { stat: makeStat(0o40700) })
  nodes.set(destinationBase, { stat: makeStat(0o40700) })
  nodes.set(sourceRoot, { stat: makeStat(0o40555) })
  nodes.set(`${sourceRoot}/empty`, { stat: makeStat(0o40500) })

  function resolve(path) {
    // Validate every directory prefix so a symlink cannot be traversed as a directory.
    let prefix = ''
    const parts = path.split('/').filter(Boolean)
    for (let i = 0; i < parts.length - 1; i++) {
      prefix += `/${parts[i]}`
      const ancestor = node(prefix)
      if (ancestor.stat.isSymbolicLink()) throw error('ENOTDIR', prefix)
      if (!ancestor.stat.isDirectory()) throw error('ENOTDIR', prefix)
    }
    return path
  }

  function bumpParent(path) { bump(parentPath(path)) }

  const io = {
    realpathSync(path) {
      events.push(['realpath', path])
      resolve(path)
      node(path)
      return path
    },
    lstatSync(path) {
      events.push(['lstat', path])
      resolve(path)
      return { ...node(path).stat }
    },
    mkdirSync(path, options = {}) {
      events.push(['mkdir', path, options])
      if (nodes.has(path)) throw error('EEXIST', path)
      const parent = node(parentPath(path))
      if (!parent.stat.isDirectory()) throw error('ENOTDIR', parentPath(path))
      const requested = typeof options === 'number' ? options : (options.mode ?? 0o777)
      const mode = 0o40000 | ((Number(requested) & 0o777) & ~fixtureUmask)
      nodes.set(path, { stat: makeStat(mode) })
      bumpParent(path)
    },
    openSync(path, flags, mode) {
      events.push(['open', path, flags, mode])
      const existing = nodes.get(path)
      const creating = (flags & constants.O_CREAT) !== 0
      if (creating) {
        if ((flags & constants.O_EXCL) && existing) throw error('EEXIST', path)
        if (!existing) {
          const parent = node(parentPath(path))
          if (!parent.stat.isDirectory()) throw error('ENOTDIR', parentPath(path))
          const fileMode = 0o100000 | ((Number(mode ?? 0o666) & 0o777) & ~fixtureUmask)
          nodes.set(path, { stat: makeStat(fileMode), content: Buffer.alloc(0) })
          bumpParent(path)
        }
      }
      const opened = node(path)
      resolve(path)
      if (opened.stat.isSymbolicLink()) throw error('ELOOP', path)
      if (opened.stat.isDirectory() && (flags & constants.O_DIRECTORY) === 0) {
        // Node permits opening directories read-only on POSIX; retain that behavior.
      }
      if ((flags & constants.O_TRUNC) && opened.stat.isFile()) {
        opened.content = Buffer.alloc(0)
        opened.stat.size = 0n
        opened.stat.mtimeNs = tick++
        opened.stat.ctimeNs = tick++
      }
      const fd = nextFd++
      fds.set(fd, { path, node: opened, position: 0, flags })
      return fd
    },
    fstatSync(fd) {
      const descriptor = fds.get(fd)
      if (!descriptor) throw error('EBADF', String(fd))
      events.push(['fstat', fd])
      return { ...descriptor.node.stat }
    },
    fchmodSync(fd, mode) {
      const descriptor = fds.get(fd)
      if (!descriptor) throw error('EBADF', String(fd))
      const stat = descriptor.node.stat
      stat.mode = BigInt((Number(stat.mode) & 0o170000) | (Number(mode) & 0o777))
      stat.ctimeNs = tick++
      events.push(['fchmod', fd, mode])
    },
    fsyncSync(fd) {
      if (!fds.has(fd)) throw error('EBADF', String(fd))
      events.push(['fsync', fd])
    },
    closeSync(fd) {
      if (!fds.has(fd)) throw error('EBADF', String(fd))
      fds.delete(fd)
      closed.add(fd)
      events.push(['close', fd])
    },
    readSync(fd, buffer, offset, length, position = null) {
      const descriptor = fds.get(fd)
      if (!descriptor) throw error('EBADF', String(fd))
      const file = descriptor.node
      if (!file.stat.isFile()) throw error('EISDIR', descriptor.path)
      const at = position === null ? descriptor.position : Number(position)
      const count = Math.max(0, Math.min(length, file.content.length - at))
      file.content.copy(buffer, offset, at, at + count)
      if (position === null) descriptor.position += count
      events.push(['read', fd, at, length, count])
      return count
    },
    writeSync(fd, buffer, offset, length, position = null) {
      const descriptor = fds.get(fd)
      if (!descriptor) throw error('EBADF', String(fd))
      const file = descriptor.node
      if (!file.stat.isFile()) throw error('EISDIR', descriptor.path)
      const at = position === null ? descriptor.position : Number(position)
      const count = Math.min(length, 8191)
      const end = at + count
      if (end > file.content.length) {
        const grown = Buffer.alloc(end)
        file.content.copy(grown)
        file.content = grown
      }
      buffer.copy(file.content, at, offset, offset + count)
      if (position === null) descriptor.position = end
      file.stat.size = BigInt(file.content.length)
      file.stat.mtimeNs = tick++
      file.stat.ctimeNs = tick++
      events.push(['write', fd, at, length, count])
      return count
    },
    symlinkSync(target, path) {
      events.push(['symlink', path, target])
      if (nodes.has(path)) throw error('EEXIST', path)
      const parent = node(parentPath(path))
      if (!parent.stat.isDirectory()) throw error('ENOTDIR', parentPath(path))
      nodes.set(path, { stat: makeStat(0o120777, Buffer.byteLength(target)), target: String(target) })
      bumpParent(path)
    },
    readlinkSync(path, options = {}) {
      events.push(['readlink', path, options])
      resolve(path)
      const value = node(path)
      if (!value.stat.isSymbolicLink()) throw error('EINVAL', path)
      return options.encoding === 'buffer' ? Buffer.from(value.target) : value.target
    },
    lchmodSync(path, mode) {
      events.push(['lchmod', path, mode])
      const value = node(path)
      if (!value.stat.isSymbolicLink()) throw error('EINVAL', path)
      value.stat.mode = BigInt((Number(value.stat.mode) & 0o170000) | (Number(mode) & 0o777))
      value.stat.ctimeNs = tick++
    },
  }

  const options = {
    root: 'tree',
    sourceBase,
    destinationBase,
    sourceRootIdentity: identity(nodes.get(sourceRoot).stat),
    destinationBaseIdentity: identity(nodes.get(destinationBase).stat),
    guardSource() {},
    guardDestination() {},
    lookup() { return null },
  }

  return { options, io, nodes, fds, closed, events, bump, addDirectory, addFile, addLink }
}
