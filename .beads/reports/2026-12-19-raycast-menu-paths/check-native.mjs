// Build only in a private folder. The child exits before any loaded code is removed.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createUserRaycastOwnedTemporary } from '../../../scripts/user-raycast-owned-temporary.mjs'
import { buildUserRaycastMacMenu } from '../../../scripts/user-raycast-menu-build.mjs'

const dir = import.meta.dirname, repo = resolve(dir, '../../..')
const sha = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const header = 'src/user-raycast-menu-bundle-native.h'
const hash = {
  current: '0d499e675416f09a927a434989da21d38baa6b521adb1bc4783c657ff1bb6adb',
  relative: '2870ee3f3756af84c475dc808bbfe3a573b2fedd8ad0024458edc0d2611950f3',
  four: '23cc013ded8fb693e50d723684145982ddfd397d387b90da55d652e3968c0344',
}
assert.equal(process.platform, 'darwin')
assert.equal(sha(join(repo, header)), hash.current)
assert.ok(process.argv.length === 2 || (process.argv.length === 3 && process.argv[2] === '--smoke-saved-menus'))
const root = mkdtempSync(join(realpathSync(tmpdir()), 'menu-check.noindex-'))
const owner = createUserRaycastOwnedTemporary(root)
owner.pin()
try {
  const bridges = {}
  for (const [name, source] of Object.entries(hash)) {
    let build = buildUserRaycastMacMenu
    const dest = join(root, name), output = join(dest, 'bridge')
    if (name !== 'current') {
      // Isolate the directory reader so we never register duplicate AppKit classes.
      mkdirSync(join(dest, 'src'), { recursive: true })
      mkdirSync(join(dest, 'scripts'))
      copyFileSync(join(repo, header), join(dest, header))
      execFileSync('/usr/bin/patch', ['-s', '-p1', '-i', join(dir, name + '.patch')], { cwd: dest, timeout: 10000 })
      assert.equal(sha(join(dest, header)), source)
      writeFileSync(join(dest, 'src/user-raycast-menu-native.mm'), [
        '#define NAPI_VERSION 8', '#include <node_api.h>', '#include "user-raycast-menu-bundle-native.h"',
        'NAPI_MODULE_INIT() { return TockTeamSavedMenuBundle::install(env, exports) ? exports : nullptr; }', '',
      ].join('\n'))
      const toolchain = 'scripts/user-raycast-applications-build.mjs'
      symlinkSync(join(repo, toolchain), join(dest, toolchain))
      const script = 'scripts/user-raycast-menu-build.mjs'
      copyFileSync(join(repo, script), join(dest, script))
      build = (await import(pathToFileURL(join(dest, script)))).buildUserRaycastMacMenu
    }
    await build(output)
    const path = join(output, 'menu-native.node')
    bridges[name] = { path, hash: sha(path), source }
  }
  const run = args => execFileSync(process.execPath, args, {
    cwd: repo, stdio: 'inherit', timeout: 90000, killSignal: 'SIGKILL',
    env: { ...process.env, TMPDIR: root, BRIDGES: JSON.stringify(bridges) },
  })
  run(['--test', '--test-reporter=tap', join(dir, 'paths.mjs')])
  if (process.argv[2]) run(['--expose-gc', join(dir, 'measure.mjs'), process.argv[2]])
} finally {
  owner.remove()
  assert.ok(!existsSync(root))
}
