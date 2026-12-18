// Diagnostic only. Kept in the observer bundle so the signed app and its source stay unchanged.
export function createMeter(now) {
  const parts = Object.create(null)
  const directories = new Set()
  let start, cursor, current, opens = 0
  function enter(name) {
    const t = now()
    if (current) current.ms += t - cursor
    cursor = t
    current = parts[name] ??= { ms: 0, calls: 0, opens: 0 }
    current.calls++
  }
  return {
    start() {
      if (start !== undefined) throw Error('Duplicate validation')
      enter('other')
      start = cursor
    },
    directory(path) {
      if (!current) return
      current.opens++
      opens++
      directories.add(path)
    },
    measure(name, work) {
      if (!current) return work()
      const outer = current
      enter(name)
      try { return work() }
      finally {
        const t = now()
        current.ms += t - cursor
        cursor = t
        current = outer
      }
    },
    stop() {
      if (!current) throw Error('Inactive validation')
      const end = now()
      current.ms += end - cursor
      current = undefined
      return { start, end, parts, opens, uniqueDirectories: directories.size }
    },
  }
}

export const sources = ['bundle-files', 'install', 'catalog', 'owned-directory', 'command-state']
  .map(s => 'user-raycast-' + s + '.ts')

// Bracket existing synchronous expressions. Refuse missing or ambiguous matches.
export function instrument(file, text) {
  function once(from, to) {
    if (text.split(from).length !== 2) throw Error('Expected one ' + from + ' in ' + file)
    text = text.replace(from, () => to)
  }
  function wrap(name, expression, prefix = '') {
    once(prefix + expression, prefix + "__tlV.measure('" + name + "', () => " + expression + ")")
  }
  if (file === 'user-raycast-bundle-files.ts') {
    wrap('bundles', 'completeBundleReads(read)', 'return cancelled ? directories.map(() => undefined) : ')
    wrap('native', 'verify()', 'const result = ')
    wrap('selection', 'readTrustedRaycastFileSnapshot(selectionFile.path, selectionLimit, selectionFile.stat)')
    wrap('bundleDirectories', 'directories.every(currentEntry)', 'if (!')
  } else if (file === 'user-raycast-install.ts') {
    wrap('install', 'install?.snapshotSavedMenu(() => bundles[index], walk)', '\n      return installs.map((install, index) => ')
    wrap('trust', 'this.readDecision()', 'this.inspectSavedMenuSnapshot(readBundle), decision = ')
    wrap('candidate', 'this.inspectSavedMenuSnapshot(readBundle)')
    wrap('state', 'this.snapshotMenuRecords(snapshot, walk)', 'const records = ')
  } else if (file === 'user-raycast-command-state.ts') {
    wrap('before', 'canonicalSupportRoot(dirname(path), walk)', 'try { root = ')
    wrap('after', 'canonicalSupportRoot(dirname(path), walk)', 'const current = ')
    wrap('stateFile', 'readTrustedRaycastFileSnapshot(path, byteLimit, identity)')
  } else if (file === 'user-raycast-catalog.ts') {
    wrap('catalog', 'this.admitMenu(member.id, snapshots[index], member.admission, readBase)')
    wrap('baseIdentity', 'directoryIdentity(this.root, base)', 'const base = value as Base; ')
    wrap('memberIdentity', 'directoryIdentity(directory, member)', 'const member = value as Member; ')
    wrap('visit', 'visit(member.id, snapshot)')
    wrap('memberPath', 'canonicalSupportRoot(directory, walk)', 'const directory = this.path(id); ')
    wrap('basePath', 'canonicalSupportRoot(this.root, walk)')
    wrap('memberFile', "json(join(directory, 'member.v1.json'))", 'const value = record(')
    wrap('baseFile', "json(this.path('catalog.v1.json'))", 'const value = record(')
  } else if (file === 'user-raycast-owned-directory.ts') {
    const open = 'const fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)'
    once(open, open + '\n  __tlV.directory(path)')
    wrap('nativeWalk', 'walk(absolute)', 'const identities = checked ? ')
    wrap('leaf', 'directoryIdentity(path, observedLeaf)')
    wrap('realpath', 'realpathSync(absolute)', 'const path = ')
  } else throw Error('Unexpected source file ' + file)
  return text
}
