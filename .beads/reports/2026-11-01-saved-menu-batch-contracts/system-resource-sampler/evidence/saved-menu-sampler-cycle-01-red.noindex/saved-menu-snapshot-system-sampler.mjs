import { statfsSync } from 'node:fs'
import { freemem, totalmem } from 'node:os'
import { isAbsolute, resolve } from 'node:path'
import { types } from 'node:util'

const runtime = process

// New sampler API scaffold; collection is not implemented in this baseline.
export function readSnapshotSystemResources(directory) {
  return Object.freeze({ values: Object.freeze({}), failures: Object.freeze([]) })
}
