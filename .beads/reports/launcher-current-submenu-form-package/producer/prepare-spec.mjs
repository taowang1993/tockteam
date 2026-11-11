import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { collectTailwindInputs } from './tailwind-custody.mjs'

// Preparation only: reads the clean source tree and fixed tool identities; never builds, copies or signs.
const [revision, ...extra] = process.argv.slice(2)
assert.deepEqual(extra, []); assert.match(revision ?? '', /^[a-f0-9]{40}$/u)
const repo = '/Users/taowang/projects/tockteam', stage = import.meta.dirname, home = '/Users/taowang'
const node = join(repo, '.stage/node-runtime/bin/node')
assert.equal(process.execPath, node); assert.equal(process.cwd(), repo); assert.equal(process.env.HOME, home)
const stat = lstatSync(stage)
assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
assert.equal(realpathSync(stage), stage)
const git = (...args) => execFileSync('/usr/bin/git', ['--no-optional-locks', '-C', repo, ...args], { timeout: 15000, maxBuffer: 16 * 1024 ** 2, encoding: 'utf8' }).trim()
assert.equal(git('rev-parse', 'HEAD'), revision); assert.equal(git('status', '--porcelain=v1', '--untracked-files=all'), '')
const baseRevision = 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241'
const productChanges = [
  'src/trusted-raycast-compat-api.ts', 'src/user-raycast-action-panel.ts', 'src/user-raycast-child.ts',
  'src/user-raycast-contract.ts', 'src/user-raycast-manager.ts', 'src/user-raycast-renderer.ts',
]
assert.deepEqual(git('diff', '--name-only', baseRevision, revision, '--', 'src', 'plugins', 'assets', 'vendor', 'package.json', 'pnpm-lock.yaml').split('\n'), productChanges)
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const pin = path => { const value = lstatSync(path); assert.ok(value.isFile() && !value.isSymbolicLink()); assert.equal(realpathSync(path), path); return { path, bytes: value.size, sha256: hash(path) } }
const esbuild = join(repo, 'node_modules/.pnpm/esbuild@0.25.12/node_modules/esbuild/lib/main.js')
const compiler = realpathSync(join(repo, 'node_modules/.pnpm/@esbuild+darwin-arm64@0.25.12/node_modules/@esbuild/darwin-arm64/bin/esbuild'))
const basePath = join(repo, '.cache/raycast-private-mac-package.noindex-dDaNco/result.json')
const fixed = {
  [node]: '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a',
  [esbuild]: '0d1241812c443111d39475dfc66836003e9ef8b87e54d990dd67df29d20010e1',
  [compiler]: '3e030ee2aa86ad3c33e5e95ae0e53bb03de40e0da35c9b1180a67de4a497cae5',
  [basePath]: '37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535',
}
for (const [path, expected] of Object.entries(fixed)) assert.equal(hash(path), expected, path)
const files = [
  ...productChanges, 'scripts/build.mjs', 'scripts/user-raycast-build.mjs', 'scripts/tailwind.mjs',
  'scripts/trusted-raycast-process.mjs', 'scripts/raycast-private-bundle.mjs', 'scripts/raycast-packaged-desktop-proof.mjs',
  'scripts/launcher-packaged-smoke.mjs', 'src/version.ts', 'package.json', 'pnpm-lock.yaml', 'THIRD_PARTY_NOTICES.md',
  'node_modules/.pnpm/@electron+asar@3.4.1/node_modules/@electron/asar/lib/asar.js',
  'node_modules/.pnpm/@electron+asar@3.4.1/node_modules/@electron/asar/lib/pickle.js',
].map(path => join(repo, path))
const inputs = [...files, esbuild, compiler, ...['context.mjs', 'build-submenu.mjs', 'repack-submenu.mjs', 'prepare-spec.mjs', 'tailwind-custody.mjs'].map(name => join(stage, name))].map(pin)
const tailwind = collectTailwindInputs(repo, pin, path => execFileSync('/usr/bin/git', ['--no-optional-locks', '-C', repo, 'show', baseRevision + ':' + path], { timeout: 15000, maxBuffer: 16 * 1024 ** 2 }))
const requiredMembers = ['dist/launcher.js', 'dist/launcher.js.map', 'dist/launcher-preload.cjs', 'dist/launcher-preload.cjs.map', 'dist/main.js', 'dist/user-raycast/api.mjs', 'dist/user-raycast/child.mjs'].sort()
const spec = {
  schema: 'private-submenu-build-spec/v1', repo, home, revision, baseRevision,
  stageIdentity: { dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode },
  node: pin(node), esbuild: pin(esbuild), compiler: pin(compiler), base: pin(basePath), productChanges, inputs, tailwind,
  requiredMembers, allowedMembers: [...requiredMembers, 'dist/launcher.css'].sort(),
  outputPolicy: 'Build only in private stage; measured CSS inclusion; linked launcher and preload maps retained; Main map excluded; no native or extension builds',
}
const path = join(stage, 'spec.json')
writeFileSync(path, JSON.stringify(spec, null, 2) + '\n', { flag: 'wx', mode: 0o600, flush: true })
assert.equal(git('status', '--porcelain=v1', '--untracked-files=all'), '')
console.log(JSON.stringify({ spec: pin(path), sourceRevision: revision, requiredMembers, allowedMembers: spec.allowedMembers }))
