import assert from 'node:assert/strict'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
import { buildUserRaycastSource } from '../src/user-raycast-source-build.ts'
import { digestFiles, readFiles, UserRaycastInstall } from '../src/user-raycast-install.ts'
import type { UserRaycastSourceCandidate } from '../src/user-raycast-registry.ts'

function fixture(t: TestContext, options: { sdkTail?: string; manifest?: Record<string, unknown> } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-source-output-'))
  const previousToken = process.env.NPM_TOKEN
  process.env.NPM_TOKEN = 'test-only-source-output-token'
  t.after(() => {
    if (previousToken === undefined) delete process.env.NPM_TOKEN; else process.env.NPM_TOKEN = previousToken
    rmSync(root, { recursive: true, force: true })
  })

  const source = join(root, 'source')
  mkdirSync(join(source, 'src'), { recursive: true })
  mkdirSync(join(source, 'assets', 'nested'), { recursive: true })
  const manifest = {
    name: 'source-output-fixture', title: 'Source Output Fixture', license: 'MIT',
    commands: [{ name: 'show', mode: 'view' }, { name: 'background', mode: 'no-view' }],
    devDependencies: { '@raycast/api': '2.0.3' },
    scripts: { preinstall: 'throw new Error("lifecycle must not run")' },
    ...options.manifest,
  }
  writeFileSync(join(source, 'package.json'), JSON.stringify(manifest))
  writeFileSync(join(source, 'package-lock.json'), JSON.stringify({ name: manifest.name, lockfileVersion: 3, packages: { '': { name: manifest.name } } }))
  const sourceCommands = new Map([
    ['src/show.tsx', Buffer.from('export default () => "show"\n')],
    ['src/background.tsx', Buffer.from('export default () => "background"\n')],
  ])
  for (const [path, bytes] of sourceCommands) writeFileSync(join(source, path), bytes)
  const assetBytes = Buffer.from([0, 1, 17, 127, 128, 254, 255])
  writeFileSync(join(source, 'assets', 'nested', 'payload.bin'), assetBytes)
  const originalAsset = readFileSync(join(source, 'assets', 'nested', 'payload.bin'))
  const candidate: UserRaycastSourceCandidate = {
    command: 'show', digest: digestFiles(readFiles(source)), extensionId: manifest.name, title: manifest.title,
    license: 'MIT', revision: 'a'.repeat(40), tree: 'b'.repeat(40), files: 5, bytes: 0,
    mode: 'view', source: `https://github.com/raycast/extensions/tree/${'a'.repeat(40)}/extensions/${manifest.name}`,
  }

  const generatedHelper = `#!${process.execPath}\nrequire('node:fs').writeFileSync(require('node:path').join(__dirname, 'helper-ran.marker'), 'ran')\n`
  const rayCliSource = `#!/usr/bin/env node
const fs = require('node:fs'); const path = require('node:path');
const args = process.argv.slice(2);
if (args[0] !== 'build' || !args.includes('-e') || !args.includes('dev') || !args.includes('-o')) process.exit(31);
fs.writeFileSync('ray-args.json', JSON.stringify(args));
const out = path.resolve(args[args.indexOf('-o') + 1]); fs.mkdirSync(path.join(out, 'assets'), {recursive:true});
const manifest = JSON.parse(fs.readFileSync('package.json', 'utf8'));
fs.writeFileSync(path.join(out, 'package.json'), JSON.stringify(manifest));
for (const command of manifest.commands) fs.writeFileSync(path.join(out, command.name + '.js'), 'module.exports={default:()=>"' + command.name + '"}');
if (manifest.ai && manifest.ai.modelProvider) {
  fs.writeFileSync('provider-built.marker', 'unsupported provider was built');
  fs.writeFileSync(path.join(out, 'fixture-provider.js'), 'module.exports={}');
}
fs.cpSync('assets', path.join(out, 'assets'), {recursive:true});
const helper = path.join(out, 'assets', 'generated-helper.js');
fs.writeFileSync(helper, ${JSON.stringify(generatedHelper)}); fs.chmodSync(helper, 0o700);
${options.sdkTail ?? ''}
`
  const npm = join(root, 'fake-npm')
  writeFileSync(npm, `#!/usr/bin/env node
const fs = require('node:fs'); const path = require('node:path');
const cwd = process.cwd();
fs.writeFileSync(path.join(cwd, 'npm-proof.json'), JSON.stringify({args: process.argv.slice(2), token: process.env.NPM_TOKEN, userconfig: process.env.npm_config_userconfig, globalconfig: process.env.npm_config_globalconfig}));
fs.mkdirSync(path.join(cwd, 'node_modules/esbuild/bin'), {recursive:true});
fs.writeFileSync(path.join(cwd, 'node_modules/esbuild/bin/esbuild'), "const fs=require('node:fs');fs.writeFileSync('esbuild-args.json',JSON.stringify(process.argv.slice(2)));fs.writeFileSync(process.argv.find(a=>a.startsWith('--outfile=')).slice(10), 'module.exports={default:()=>42}')");
fs.mkdirSync(path.join(cwd, 'node_modules/@raycast/api/bin'), {recursive:true});
const ray = ${JSON.stringify(rayCliSource)};
fs.writeFileSync(path.join(cwd, 'node_modules/@raycast/api/package.json'), JSON.stringify({name:'@raycast/api',version:'2.0.3',bin:{ray:'bin/run.js'}}));
fs.writeFileSync(path.join(cwd, 'node_modules/@raycast/api/bin/run.js'), ray);
`)
  chmodSync(npm, 0o700)

  const workspace = join(root, 'workspace')
  mkdirSync(workspace)
  const build = (signal?: AbortSignal) => buildUserRaycastSource({ source, candidate, workspace, nodePath: process.execPath, npmPath: npm, ...(signal ? { signal } : {}) })
  return { root, source, candidate, workspace, npm, assetBytes, originalAsset, sourceCommands, generatedHelper, build }
}

test('source build retains every declared command and approved assets through review and snapshot', async t => {
  const { root, source, candidate, workspace, assetBytes, originalAsset, sourceCommands, generatedHelper, build } = fixture(t)
  const built = await build()

  assert.equal(readFileSync(join(built, 'background.js'), 'utf8'), 'module.exports={default:()=>"background"}')
  assert.equal(readFileSync(join(built, 'show.js'), 'utf8'), 'module.exports={default:()=>"show"}')
  assert.deepEqual(readFileSync(join(built, 'assets', 'nested', 'payload.bin')), assetBytes)
  assert.equal(lstatSync(join(built, 'assets', 'generated-helper.js')).mode & 0o777, 0o700)
  assert.equal(readFileSync(join(built, 'assets', 'generated-helper.js'), 'utf8'), generatedHelper)
  assert.equal(digestFiles(readFiles(source)), candidate.digest, 'Original reviewed source bytes and modes remain unchanged')
  assert.deepEqual(readFileSync(join(source, 'assets', 'nested', 'payload.bin')), originalAsset, 'Building must not rewrite approved source assets')
  for (const [path, bytes] of sourceCommands) assert.deepEqual(readFileSync(join(source, path)), bytes)
  const npmProof = JSON.parse(readFileSync(join(workspace, 'source', 'npm-proof.json'), 'utf8')) as { args: string[]; token?: string; userconfig: string; globalconfig: string }
  assert.ok(npmProof.args.includes('--ignore-scripts'))
  assert.equal(npmProof.token, undefined)
  assert.notEqual(npmProof.userconfig, npmProof.globalconfig)
  assert.equal(readFileSync(npmProof.userconfig, 'utf8'), '')
  assert.equal(readFileSync(npmProof.globalconfig, 'utf8'), '')
  const rayArgs = JSON.parse(readFileSync(join(workspace, 'source', 'ray-args.json'), 'utf8')) as string[]
  assert.deepEqual(rayArgs.slice(0, 3), ['build', '-e', 'dev'])
  assert.equal(rayArgs[3], '-o')
  const rawOutput = resolve(join(workspace, 'source'), rayArgs[4]!)
  assert.equal(rawOutput.startsWith(workspace + '/'), true, 'The build output remains in its private workspace')
  assert.notEqual(rawOutput, join(workspace, 'source'), 'Build output never clears the source directory')
  assert.equal(existsSync(join(built, 'assets', 'helper-ran.marker')), false, 'Building and review must not execute generated helpers')

  const install = new UserRaycastInstall(join(root, 'install'))
  const review = install.prepare(built, 'background')
  assert.equal(review.command, 'background')
  assert.equal(install.status().installed, false, 'Prepared build output remains an unapproved review candidate')
  install.approve(review.digest)
  assert.equal(install.status().enabled, false)
  install.enable()
  assert.equal(install.status().enabled, true)
  assert.equal(existsSync(join(root, 'install', 'current', 'assets', 'helper-ran.marker')), false, 'Install lifecycle remains inert')
  const snapshot = join(root, 'snapshot')
  const selected = install.snapshotTo(snapshot, 'background')
  assert.equal(selected.command, 'background', 'The selected command choice survives the snapshot boundary')
  assert.equal(readFileSync(join(snapshot, 'show.js'), 'utf8'), readFileSync(join(built, 'show.js'), 'utf8'))
  assert.equal(readFileSync(join(snapshot, 'background.js'), 'utf8'), readFileSync(join(built, 'background.js'), 'utf8'))
  assert.deepEqual(readFileSync(join(snapshot, 'assets', 'nested', 'payload.bin')), assetBytes)
  assert.equal(lstatSync(join(snapshot, 'assets', 'generated-helper.js')).mode & 0o777, 0o700)
  assert.equal(existsSync(join(snapshot, 'assets', 'helper-ran.marker')), false)
  assert.equal(existsSync(join(snapshot, 'selection.json')), false)
})

test('command builds omit the unsupported AI provider without changing approved AI metadata', async t => {
  const ai = { modelProvider: 'fixture-provider.ts', instructions: 'Preserve this approved instruction' }
  const f = fixture(t, { manifest: { ai } })
  const built = await f.build()
  assert.equal(existsSync(join(f.workspace, 'source', 'provider-built.marker')), false, 'Unsupported provider code never reaches the SDK bundler')
  const emitted = JSON.parse(readFileSync(join(built, 'package.json'), 'utf8'))
  assert.deepEqual(emitted.ai, { instructions: ai.instructions })
  assert.deepEqual(JSON.parse(readFileSync(join(f.source, 'package.json'), 'utf8')).ai, ai)
  assert.equal(digestFiles(readFiles(f.source)), f.candidate.digest)
})

test('the compatibility menu icon cannot exhaust the room reserved for installation metadata', async t => {
  const f = fixture(t, { manifest: { icon: 'icon.png', commands: [{ name: 'show', mode: 'view' }, { name: 'background', mode: 'menu-bar' }] } })
  writeFileSync(join(f.source, 'assets/icon.png'), readFileSync(resolve('assets/icon.png')))
  for (let index = 0; index < 121; index++) writeFileSync(join(f.source, 'assets', `data-${index}.bin`), Buffer.from([index]))
  const candidate = { ...f.candidate, digest: digestFiles(readFiles(f.source)), files: 127 }
  await assert.rejects(buildUserRaycastSource({ source: f.source, candidate, workspace: f.workspace, nodePath: process.execPath, npmPath: f.npm }), /installable|bound/i)
  assert.equal(existsSync(join(f.workspace, 'built')), false, 'Uninstallable output is rejected before publishing its private candidate tree')
})
