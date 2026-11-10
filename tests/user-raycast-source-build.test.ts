import assert from 'node:assert/strict'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { observeSpawnedChildren } from './fixtures/user-raycast-child-retirement.ts'
import { buildUserRaycastSource } from '../src/user-raycast-source-build.ts'
import { digestFiles, readFiles, UserRaycastInstall } from '../src/user-raycast-install.ts'
import type { UserRaycastSourceCandidate } from '../src/user-raycast-registry.ts'

test('approved source builds accept both exact SDK CLI paths and reject other entries before execution', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-sdk-entry-'))
  t.after(() => {
    for (const child of children.matching(args => args.some(arg => arg.startsWith(root + '/')))) child.assertRetired()
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false)
  })
  const source = join(root, 'source'); mkdirSync(join(source, 'src'), { recursive: true })
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'entry-test', title: 'Entry Test', license: 'MIT', commands: [{ name: 'index', mode: 'no-view' }] }))
  writeFileSync(join(source, 'package-lock.json'), JSON.stringify({ name: 'entry-test', lockfileVersion: 3 }))
  writeFileSync(join(source, 'src/index.ts'), 'export default () => 42')
  const files = readFiles(source, 'source')
  const candidate: UserRaycastSourceCandidate = { command: 'index', digest: digestFiles(files), extensionId: 'entry-test', title: 'Entry Test', license: 'MIT', revision: 'a'.repeat(40), tree: 'b'.repeat(40), files: files.size, bytes: 0, mode: 'no-view', source: `https://github.com/raycast/extensions/tree/${'a'.repeat(40)}/extensions/entry-test` }
  for (const [index, entry] of ['./bin/run.js', 'bin/run.js', '../bin/run.js', '/bin/run.js', 'bin/other.js', './bin/../bin/run.js'].entries()) {
    const workspace = join(root, `work-${index}`); mkdirSync(workspace)
    const sdk = `const fs = require('node:fs'), path = require('node:path'); fs.writeFileSync('sdk-pid', String(process.pid)); const output = process.argv.at(-1); fs.copyFileSync('package.json', path.join(output, 'package.json')); fs.writeFileSync(path.join(output, 'index.js'), 'module.exports.default = () => 42');`
    const npm = join(root, `npm-${index}`)
    writeFileSync(npm, `#!/usr/bin/env node\nconst fs = require('node:fs'); fs.writeFileSync('npm-pid', String(process.pid)); fs.mkdirSync('node_modules/@raycast/api/bin', {recursive:true}); fs.writeFileSync('node_modules/@raycast/api/package.json', ${JSON.stringify(JSON.stringify({ name: '@raycast/api', version: '1.104.1', bin: { ray: entry } }))}); fs.writeFileSync('node_modules/@raycast/api/bin/run.js', ${JSON.stringify(sdk)});\n`)
    chmodSync(npm, 0o700)
    const build = buildUserRaycastSource({ source, candidate, workspace, nodePath: process.execPath, npmPath: npm })
    if (index < 2) {
      const built = await build
      assert.equal(readFileSync(join(built, 'index.js'), 'utf8'), 'module.exports.default = () => 42')
      children.capture(Number(readFileSync(join(workspace, 'source/sdk-pid'), 'utf8'))).assertRetired({ group: true })
    } else {
      await assert.rejects(build, /supported Raycast build tool/)
      assert.equal(existsSync(join(workspace, 'source/sdk-pid')), false, `${entry} must not launch the SDK`)
    }
    children.capture(Number(readFileSync(join(workspace, 'source/npm-pid'), 'utf8'))).assertRetired({ group: true })
  }
})

test('approved source build uses the pinned SDK without lifecycle scripts and retains all commands and assets', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-build-'))
  t.after(() => {
    for (const child of children.matching(args => args.some(arg => arg.startsWith(root + '/')))) child.assertRetired()
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false)
  })
  const source = join(root, 'source'); mkdirSync(join(source, 'src'), { recursive: true }); mkdirSync(join(source, 'vendor', '@scope', 'utility'), { recursive: true })
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'uuid-generator', title: 'UUID Generator', license: 'MIT', icon: 'icon.png', commands: [{ name: 'generate', mode: 'no-view' }, { name: 'menu-bar', mode: 'menu-bar' }], scripts: { preinstall: 'exit 80' } }))
  writeFileSync(join(source, 'package-lock.json'), JSON.stringify({ name: 'uuid-generator', lockfileVersion: 3, packages: { '': { name: 'uuid-generator' } } }))
  writeFileSync(join(source, 'src/generate.tsx'), 'export default () => "test"')
  writeFileSync(join(source, 'src/menu-bar.tsx'), 'export default () => "menu"')
  const vendorBytes = Buffer.from('export const inertUtility = "vendor-bytes"\n')
  writeFileSync(join(source, 'vendor/@scope/utility/index.ts'), vendorBytes)
  mkdirSync(join(source, 'assets'))
  const icon = readFileSync(resolve('assets/icon.png'))
  writeFileSync(join(source, 'assets/icon.png'), icon)
  const helper = join(source, 'assets/helper'), helperBytes = Buffer.from('#!/bin/sh\nprintf helper\n')
  writeFileSync(helper, helperBytes); chmodSync(helper, 0o700)
  const candidate: UserRaycastSourceCandidate = { command: 'generate', digest: digestFiles(readFiles(source)), extensionId: 'uuid-generator', title: 'UUID Generator', license: 'MIT', revision: 'a'.repeat(40), tree: 'b'.repeat(40), files: 7, bytes: 0, mode: 'no-view', source: `https://github.com/raycast/extensions/tree/${'a'.repeat(40)}/extensions/uuid-generator` }
  const sdkSource = `#!/usr/bin/env node
const fs = require('node:fs'); const path = require('node:path');
const args = process.argv.slice(2);
fs.writeFileSync('sdk-proof.json', JSON.stringify({args, pid: process.pid, ppid: process.ppid}));
if (args.length !== 5 || args[0] !== 'build' || args[1] !== '-e' || args[2] !== 'dev' || args[3] !== '-o' || !path.isAbsolute(args[4])) process.exit(31);
const out = args[4];
if (fs.readdirSync(out).length !== 0) process.exit(32);
const manifest = JSON.parse(fs.readFileSync('package.json', 'utf8'));
manifest.repository = 'https://github.com/raycast/extensions/tree/${'a'.repeat(40)}/extensions/uuid-generator';
fs.writeFileSync(path.join(out, 'package.json'), JSON.stringify(manifest));
for (const command of manifest.commands) fs.writeFileSync(path.join(out, command.name + '.js'), 'module.exports={default:()=>42}');
function copyTree(source, destination) {
  fs.mkdirSync(destination, {recursive:true});
  for (const entry of fs.readdirSync(source, {withFileTypes:true})) {
    const from = path.join(source, entry.name), to = path.join(destination, entry.name);
    if (entry.isDirectory()) copyTree(from, to);
    else { fs.copyFileSync(from, to); fs.chmodSync(to, fs.statSync(from).mode & 0o777); }
  }
}
copyTree('assets', path.join(out, 'assets'));
`
  const npm = join(root, 'fake-npm')
  writeFileSync(npm, `#!/usr/bin/env node
const fs = require('node:fs'); const path = require('node:path');
const cwd = process.cwd();
fs.writeFileSync(path.join(cwd, 'npm-proof.json'), JSON.stringify({args: process.argv.slice(2), pid: process.pid, ppid: process.ppid, home: process.env.HOME, token: process.env.NPM_TOKEN, userconfig: process.env.npm_config_userconfig, globalconfig: process.env.npm_config_globalconfig}));
const sdk = path.join(cwd, 'node_modules/@raycast/api');
fs.mkdirSync(path.join(sdk, 'bin'), {recursive:true});
fs.writeFileSync(path.join(sdk, 'package.json'), JSON.stringify({name:'@raycast/api',version:'2.0.3',bin:{ray:'bin/run.js'}}));
fs.writeFileSync(path.join(sdk, 'bin/run.js'), ${JSON.stringify(sdkSource)});
`)
  chmodSync(npm, 0o700)
  const workspace = join(root, 'workspace'); mkdirSync(workspace)
  const previousToken = process.env.NPM_TOKEN
  process.env.NPM_TOKEN = 'test-only-must-not-inherit'
  try {
    await assert.rejects(buildUserRaycastSource({ source, candidate: { ...candidate, digest: '0'.repeat(64) }, workspace, nodePath: process.execPath, npmPath: npm }), /changed|digest/i)
    assert.equal(existsSync(join(workspace, 'source')), false)
    chmodSync(helper, 0o600)
    await assert.rejects(buildUserRaycastSource({ source, candidate, workspace, nodePath: process.execPath, npmPath: npm }), /changed|digest/i)
    assert.equal(existsSync(join(workspace, 'source')), false, 'Mode drift is refused before build tools run')
    chmodSync(helper, 0o700)
    const canceled = join(root, 'canceled'); mkdirSync(canceled)
    const controller = new AbortController(); controller.abort()
    await assert.rejects(buildUserRaycastSource({ source, candidate, workspace: canceled, nodePath: process.execPath, npmPath: npm, signal: controller.signal }), /cancel/i)
    assert.equal(existsSync(join(canceled, 'source')), false)
    const built = await buildUserRaycastSource({ source, candidate, workspace, nodePath: process.execPath, npmPath: npm })
    assert.equal(lstatSync(join(workspace, 'source/assets/helper')).mode & 0o777, 0o700, 'The approved build copy preserves owner execute permission')
    assert.deepEqual(readFileSync(join(workspace, 'source/assets/helper')), helperBytes)
    assert.deepEqual(readFileSync(join(workspace, 'source/vendor/@scope/utility/index.ts')), vendorBytes)
    const proof = JSON.parse(readFileSync(join(workspace, 'source', 'npm-proof.json'), 'utf8')) as { args: string[]; pid: number; ppid: number; home: string; token?: string; userconfig: string; globalconfig: string }
    assert.ok(proof.args.includes('--ignore-scripts'))
    assert.ok(proof.args.includes('--no-audit'))
    assert.equal(proof.token, undefined)
    assert.notEqual(proof.home, process.env.HOME)
    assert.notEqual(proof.userconfig, proof.globalconfig, 'npm must not load one config file twice')
    assert.equal(readFileSync(proof.userconfig, 'utf8'), '')
    assert.equal(readFileSync(proof.globalconfig, 'utf8'), '')
    const sdkProof = JSON.parse(readFileSync(join(workspace, 'source', 'sdk-proof.json'), 'utf8')) as { args: string[]; pid: number; ppid: number }
    assert.deepEqual(sdkProof.args, ['build', '-e', 'dev', '-o', join(workspace, 'output')])
    assert.ok(Number.isSafeInteger(proof.ppid) && proof.ppid > 0)
    assert.ok(Number.isSafeInteger(sdkProof.ppid) && sdkProof.ppid > 0)
    children.capture(proof.pid).assertRetired({ group: true })
    children.capture(sdkProof.pid).assertRetired({ group: true })
    t.diagnostic(`fake npm pid=${proof.pid} ppid=${proof.ppid}; fake SDK pid=${sdkProof.pid} ppid=${sdkProof.ppid}; both process groups exited`)
    assert.equal(readFileSync(join(built, 'generate.js'), 'utf8'), 'module.exports={default:()=>42}')
    assert.equal(readFileSync(join(built, 'menu-bar.js'), 'utf8'), 'module.exports={default:()=>42}')
    assert.equal(lstatSync(join(built, 'assets/helper')).mode & 0o777, 0o700)
    assert.deepEqual(readFileSync(join(built, 'assets/helper')), helperBytes)
    assert.deepEqual(readFileSync(join(built, 'assets/icon.png')), icon)
    assert.equal(existsSync(join(built, 'package-lock.json')), false)
    const manifest = JSON.parse(readFileSync(join(built, 'package.json'), 'utf8')) as { repository: string }
    assert.equal(manifest.repository, candidate.source)
    const install = new UserRaycastInstall(join(root, 'install'))
    const selection = install.prepare(built, 'generate')
    assert.equal(selection.source, candidate.source)
    assert.equal(selection.mode, 'no-view')
    assert.equal(install.status().installed, false)
    const menuWorkspace = join(root, 'menu-workspace'); mkdirSync(menuWorkspace)
    const menuBuilt = await buildUserRaycastSource({ source, candidate: { ...candidate, command: 'menu-bar', mode: 'menu-bar' }, workspace: menuWorkspace, nodePath: process.execPath, npmPath: npm })
    assert.deepEqual(readFileSync(join(menuBuilt, 'icon.png')), icon, 'the separate menu icon is copied only from approved source bytes')
    assert.equal(readFileSync(join(menuBuilt, 'generate.js'), 'utf8'), 'module.exports={default:()=>42}')
    assert.equal(readFileSync(join(menuBuilt, 'menu-bar.js'), 'utf8'), 'module.exports={default:()=>42}')
    assert.equal(lstatSync(join(menuBuilt, 'assets/helper')).mode & 0o777, 0o700)
    assert.equal(install.prepare(menuBuilt, 'menu-bar').mode, 'menu-bar')
    const menuProof = JSON.parse(readFileSync(join(menuWorkspace, 'source', 'npm-proof.json'), 'utf8')) as { pid: number; ppid: number }
    const menuSdkProof = JSON.parse(readFileSync(join(menuWorkspace, 'source', 'sdk-proof.json'), 'utf8')) as { pid: number; ppid: number }
    children.capture(menuProof.pid).assertRetired({ group: true })
    children.capture(menuSdkProof.pid).assertRetired({ group: true })
    t.diagnostic(`menu fake npm pid=${menuProof.pid} ppid=${menuProof.ppid}; fake SDK pid=${menuSdkProof.pid} ppid=${menuSdkProof.ppid}; both process groups exited`)
  } finally { if (previousToken === undefined) delete process.env.NPM_TOKEN; else process.env.NPM_TOKEN = previousToken }
})
