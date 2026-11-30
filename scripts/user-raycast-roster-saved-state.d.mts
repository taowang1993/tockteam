interface RosterIdentity {
  dev: string
  ino: string
  uid: string
  mode: number
}

interface RosterTotals {
  files: number
  directories: number
  bytes: number
  symlinks: number
}

type RosterEntry = RosterIdentity & { path: string; ctimeNs: string } & (
  { kind: 'directory' } | { kind: 'file'; bytes: number; sha256: string }
)

export interface RosterSnapshot {
  root: string
  canonical: string
  owner: RosterIdentity & { path: string; canonical: string }
  entries: RosterEntry[]
  totals: RosterTotals
  sha256: string
}

export function captureRosterFixture(root: string): RosterSnapshot
export function removeRosterFixture(root: string, expected: RosterSnapshot): RosterTotals & {
  removed: true
  verifiedIdentity: true
  verifiedContents: true
  inventorySha256: string
}
