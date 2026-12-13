import assert from 'node:assert/strict'
import { constants, copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

// The child-process tests need the same Node as the package, without a second
// download or a full DSH deployment. Only populate a fresh runner workspace.
assert.equal(process.versions.node, '24.20.0')
const executable = join('.stage', 'node-runtime', process.platform === 'win32' ? 'node.exe' : 'bin/node')
mkdirSync(dirname(executable), { recursive: true })
copyFileSync(process.execPath, executable, constants.COPYFILE_EXCL)
mkdirSync('.cache', { recursive: true, mode: 0o700 })
