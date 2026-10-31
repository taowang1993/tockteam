import { lstatSync, realpathSync, rmSync } from 'node:fs'

const same = (a, b) => a.dev === b.dev && a.ino === b.ino && a.uid === b.uid && a.mode === b.mode
  && a.birthtimeNs === b.birthtimeNs
const valid = stat => stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (stat.mode & 0o777n) === 0o700n

/** Pin only a newly created private root. A later replacement never becomes cleanup authority. */
export function createUserRaycastOwnedTemporary(root) {
  let attempted = false, removed = false, identity, canonical
  return Object.freeze({
    pin: () => {
      if (attempted) throw Error('Temporary root ownership was already checked')
      attempted = true
      const first = lstatSync(root, { bigint: true }), target = realpathSync(root), second = lstatSync(root, { bigint: true })
      if (!valid(first) || !valid(second) || !same(first, second)) throw Error('Temporary root ownership changed')
      identity = second; canonical = target
    },
    remove: () => {
      if (removed) return
      if (!identity) throw Error('Temporary root ownership was not confirmed')
      let current
      try { current = lstatSync(root, { bigint: true }) } catch (error) { throw Error('Temporary root ownership changed', { cause: error }) }
      if (!valid(current) || !same(identity, current) || realpathSync(root) !== canonical) throw Error('Temporary root ownership changed')
      const last = lstatSync(root, { bigint: true })
      if (!valid(last) || !same(identity, last)) throw Error('Temporary root ownership changed')
      // The caller confirms actor retirement before this final, synchronous ownership check.
      rmSync(root, { recursive: true, force: false })
      removed = true
    },
  })
}
