const LIMIT = 4096
const known = row => row && Number.isSafeInteger(row.pid) && row.pid > 1 && Number.isSafeInteger(row.parent)
  && Number.isSafeInteger(row.group) && Number.isSafeInteger(row.uid) && typeof row.birth === 'string' && row.birth.length > 0 && row.birth !== '-'
const same = (a, b) => known(a) && known(b) && a.pid === b.pid && a.parent === b.parent && a.group === b.group
  && a.uid === b.uid && a.birth === b.birth && (!a.session || !b.session || a.session === b.session)

/** Pure metadata custody. A historical row is never a seed for live signal authority. */
export function createOwnedBuildProcessCustody({ ownerPid, uid }) {
  const saved = new Map()
  let root
  const retain = row => {
    if (saved.size >= LIMIT && !saved.has(row.pid)) throw Error('Owned build actor history exceeded its bound')
    const pinned = Object.freeze({ ...row })
    saved.set(row.pid, pinned)
    return pinned
  }
  return Object.freeze({
    pinRoot(row) {
      if (root || !known(row) || row.parent !== ownerPid || row.uid !== uid || row.group !== row.pid) throw Error('Fresh build root identity is invalid')
      root = retain(row)
    },
    observed() { return [...saved.values()] },
    // Diagnostic membership only; callers must use observe().eligible for signal authority.
    matchesCaptured(row) { return same(saved.get(row.pid), row) },
    observe(rows, { rootLive, rootPid }) {
      if (!Array.isArray(rows) || rows.length > 32768) throw Error('Build process census exceeded its bound')
      const current = new Map(), children = new Map(), owned = new Map(), unresolved = new Map()
      for (const row of rows) {
        if (!Number.isSafeInteger(row.pid) || current.has(row.pid)) throw Error('Build process census has an invalid or duplicate PID')
        current.set(row.pid, row)
        const siblings = children.get(row.parent) ?? []
        siblings.push(row); children.set(row.parent, siblings)
      }
      const uncertain = (row, reason) => unresolved.set(row.pid, Object.freeze({ ...row, reason }))
      const actualRoot = root && current.get(root.pid)
      if (rootLive && root) {
        if (same(root, actualRoot)) owned.set(root.pid, { row: actualRoot, depth: 0 })
        else uncertain(actualRoot ?? root, 'The retained live root lacks its captured identity')
      }
      const queue = [...owned.values()]
      for (let index = 0; index < queue.length; index++) {
        const parent = queue[index]
        for (const row of children.get(parent.row.pid) ?? []) {
          if (owned.has(row.pid)) continue
          const previous = saved.get(row.pid)
          if (!known(row) || row.uid !== uid || previous && !same(previous, row)) {
            uncertain(row, 'A current descendant has unavailable or changed identity'); continue
          }
          if (!previous) retain(row)
          const entry = { row, depth: parent.depth + 1 }
          owned.set(row.pid, entry); queue.push(entry)
        }
      }
      const remaining = []
      for (const previous of saved.values()) {
        const row = current.get(previous.pid)
        if (!row || row.birth && row.birth !== '-' && row.birth !== previous.birth) continue
        remaining.push(Object.freeze({ ...row }))
        if (!same(previous, row) || !owned.has(row.pid)) uncertain(row, 'A captured actor is present without current live ancestry')
      }
      const eligible = [...owned.values()].filter(entry => entry.row.pid !== root?.pid)
        .sort((a, b) => b.depth - a.depth || a.row.pid - b.row.pid).map(entry => Object.freeze({ ...entry.row }))
      const originalGroup = root?.pid ?? rootPid
      const unknownGroup = originalGroup === undefined ? [] : rows.filter(row => row.group === originalGroup && !owned.has(row.pid)).map(row => Object.freeze({ ...row }))
      return Object.freeze({ eligible, remaining, unresolved: [...unresolved.values()], unknownGroup })
    },
  })
}
