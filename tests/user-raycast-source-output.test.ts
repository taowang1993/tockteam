import assert from 'node:assert/strict'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
import { buildUserRaycastSource } from '../src/user-raycast-source-build.ts'
import { readUserRaycastBuildOutput } from '../src/user-raycast-build-output.ts'
import { digestFiles, readFiles, UserRaycastInstall } from '../src/user-raycast-install.ts'
import type { UserRaycastSourceCandidate } from '../src/user-raycast-registry.ts'
import { observePrivateBuildChildren } from './fixtures/user-raycast-source-tool-children.ts'

function fixture(t: TestContext, options: { sdkTail?: string; npmTail?: string; manifest?: Record<string, unknown> } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-source-output-'))
  const workspace = join(root, 'workspace'), tools = observePrivateBuildChildren(t, workspace)
  const controller = new AbortController()
  let active: Promise<string> | undefined
  const previousToken = process.env.NPM_TOKEN
  process.env.NPM_TOKEN = 'test-only-source-output-token'
  t.after(async () => {
    try {
      controller.abort()
      await active?.catch(() => {})
      const retired = tools.assertRetired()
      for (const name of ['npm', 'ray']) {
        const file = join(root, 'workspace/source', `${name}-process.json`)
        if (!existsSync(file)) continue
        const { pid, ppid } = JSON.parse(readFileSync(file, 'utf8')) as { pid: number; ppid: number }
        assert.equal(ppid, process.pid)
        assert.ok(retired.includes(tools.capture(pid)), 'The tool marker matches its original retired child')
      }
      for (const child of retired) {
        t.diagnostic(`Retired source build tool child: ${child.pid}`)
      }
      rmSync(root, { recursive: true })
      assert.equal(existsSync(root), false)
      t.diagnostic(`Removed source build fixture root: ${basename(root)}`)
    } finally {
      tools.restore()
      if (previousToken === undefined) delete process.env.NPM_TOKEN; else process.env.NPM_TOKEN = previousToken
    }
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
fs.writeFileSync('ray-process.json', JSON.stringify({pid:process.pid,ppid:process.ppid}));
if (args[0] !== 'build' || !args.includes('-e') || !args.includes('dev') || !args.includes('-o')) process.exit(31);
fs.writeFileSync('ray-args.json', JSON.stringify(args));
const out = path.resolve(args[args.indexOf('-o') + 1]); fs.mkdirSync(path.join(out, 'assets'), {recursive:true});
const manifest = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const emittedManifest = {...manifest};delete emittedManifest.type;
fs.writeFileSync(path.join(out, 'package.json'), JSON.stringify(emittedManifest));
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
fs.writeFileSync('npm-process.json', JSON.stringify({pid:process.pid,ppid:process.ppid}));
fs.writeFileSync(path.join(cwd, 'npm-proof.json'), JSON.stringify({args: process.argv.slice(2), token: process.env.NPM_TOKEN, userconfig: process.env.npm_config_userconfig, globalconfig: process.env.npm_config_globalconfig}));
fs.mkdirSync(path.join(cwd, 'node_modules/esbuild/bin'), {recursive:true});
fs.writeFileSync(path.join(cwd, 'node_modules/esbuild/bin/esbuild'), "const fs=require('node:fs');fs.writeFileSync('esbuild-args.json',JSON.stringify(process.argv.slice(2)));fs.writeFileSync(process.argv.find(a=>a.startsWith('--outfile=')).slice(10), 'module.exports={default:()=>42}')");
fs.mkdirSync(path.join(cwd, 'node_modules/@raycast/api/bin'), {recursive:true});
const ray = ${JSON.stringify(rayCliSource)};
fs.writeFileSync(path.join(cwd, 'node_modules/@raycast/api/package.json'), JSON.stringify({name:'@raycast/api',version:'2.0.3',bin:{ray:'bin/run.js'}}));
fs.writeFileSync(path.join(cwd, 'node_modules/@raycast/api/bin/run.js'), ray);
${options.npmTail ?? ''}
`)
  chmodSync(npm, 0o700)

  mkdirSync(workspace)
  const build = (signal?: AbortSignal) => active = buildUserRaycastSource({ source, candidate, workspace, nodePath: process.execPath, npmPath: npm, signal: AbortSignal.any([controller.signal, ...(signal ? [signal] : [])]) })
  return { root, source, candidate, workspace, npm, assetBytes, originalAsset, sourceCommands, generatedHelper, build, tools }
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

test('command builds omit unsupported tools and AI providers without changing approved AI metadata', async t => {
  const ai = { modelProvider: 'fixture-provider.ts', instructions: 'Preserve this approved instruction' }
  const tools = [{ name: 'fixture-tool', title: 'Unsupported Tool' }]
  const f = fixture(t, { manifest: { ai, tools } })
  const built = await f.build()
  assert.equal(existsSync(join(f.workspace, 'source', 'provider-built.marker')), false, 'Unsupported provider code never reaches the SDK bundler')
  const emitted = JSON.parse(readFileSync(join(built, 'package.json'), 'utf8'))
  assert.deepEqual(emitted.ai, { instructions: ai.instructions })
  assert.equal(emitted.tools, undefined)
  assert.equal(JSON.parse(readFileSync(join(f.workspace, 'source/package.json'), 'utf8')).tools, undefined)
  assert.deepEqual(JSON.parse(readFileSync(join(f.source, 'package.json'), 'utf8')).ai, ai)
  assert.deepEqual(JSON.parse(readFileSync(join(f.source, 'package.json'), 'utf8')).tools, tools)
  assert.equal(digestFiles(readFiles(f.source)), f.candidate.digest)
})

test('a module source manifest does not mislabel the SDK CommonJS output', async t => {
  const f = fixture(t, { manifest: { type: 'module' } })
  const built = await f.build()
  assert.equal(JSON.parse(readFileSync(join(built, 'package.json'), 'utf8')).type, undefined)
  assert.equal(JSON.parse(readFileSync(join(f.workspace, 'source/package.json'), 'utf8')).type, 'module', 'Private source retains the original module semantics during compilation')
  assert.equal(JSON.parse(readFileSync(join(f.source, 'package.json'), 'utf8')).type, 'module')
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

const rejectedOutputs = [
  ['a missing command', "fs.rmSync(path.join(out, 'background.js'));", /ENOENT|missing/i],
  ['a missing approved asset', "fs.rmSync(path.join(out, 'assets/nested/payload.bin'));", /omitted an approved asset/i],
  ['a changed extension identity', "manifest.name='another-extension';fs.writeFileSync(path.join(out,'package.json'),JSON.stringify(manifest));", /identity or commands/i],
  ['changed command declarations', "manifest.commands.reverse();fs.writeFileSync(path.join(out,'package.json'),JSON.stringify(manifest));", /identity or commands/i],
  ['an unexpected entrypoint', "fs.writeFileSync(path.join(out,'unexpected.js'),'module.exports={}');", /unexpected path/i],
  ['a linked command', "fs.rmSync(path.join(out,'background.js'));fs.symlinkSync(path.join(out,'show.js'),path.join(out,'background.js'));", /link or special/i],
  ['a linked helper asset', "fs.symlinkSync(path.join(out,'show.js'),path.join(out,'assets/linked-helper'));", /link|regular/i],
  ['a privileged helper', "fs.chmodSync(helper,0o4700);", /privileged|unsupported file mode/i],
  ['an oversized command', "fs.truncateSync(path.join(out,'show.js'),16*1024*1024);", /bound|size/i],
  ['an oversized helper', "fs.truncateSync(helper,16*1024*1024);", /bound|large|size/i],
  ['an oversized command set after removing inline debug maps', String.raw`for(const name of ['show','background']) fs.writeFileSync(path.join(out,name+'.js'),' '.repeat(9*1024*1024)+'\n//# sourceMappingURL=data:application/json;base64,e30=\n');`, /installable file or byte bound/i],
  ['a failed SDK build', 'process.exit(17);', /Build tool failed \(17\)/],
  ['excessive build diagnostics', "process.stdout.write('x'.repeat(129*1024));", /output exceeded its bound/i],
] as const

function installedVersions(f: { root: string; source: string }) {
  const old = join(f.root, 'old')
  mkdirSync(old)
  writeFileSync(join(old, 'package.json'), readFileSync(join(f.source, 'package.json')))
  for (const name of ['show', 'background']) writeFileSync(join(old, `${name}.js`), 'module.exports={default:()=>"old"}')
  const installRoot = join(f.root, 'install'), install = new UserRaycastInstall(installRoot)
  install.approve(install.prepare(old, 'show').digest)
  writeFileSync(join(old, 'show.js'), 'module.exports={default:()=>"current"}')
  install.approve(install.prepare(old, 'show').digest)
  install.enable()
  writeFileSync(join(installRoot, 'retained-state.json'), JSON.stringify({ value: 'private 雪', secret: 'first-party-fixture' }))
  const before = digestFiles(readFiles(installRoot)), status = install.status()
  return () => {
    assert.equal(digestFiles(readFiles(installRoot)), before)
    assert.deepEqual(install.status(), status)
  }
}

for (const [name, sdkTail, error] of rejectedOutputs) test(`source build rejects ${name} while retaining the installed versions and private state`, async t => {
  const f = fixture(t, { sdkTail }), retained = installedVersions(f)
  await assert.rejects(f.build(), error)
  assert.equal(existsSync(join(f.workspace, 'built')), false, 'A failed build publishes no candidate tree')
  retained()
  assert.equal(digestFiles(readFiles(f.source)), f.candidate.digest)
})

test('source maps and help stay private even when source maps exceed the admitted bundle budget', async t => {
  const f = fixture(t, { sdkTail: `
for (const name of ['show','background']) {
  const map = path.join(out,name+'.js.map');fs.writeFileSync(map,'');fs.truncateSync(map,32*1024*1024);
}
fs.writeFileSync(path.join(out,'HELP.md'),'Private build help');
` })
  const built = await f.build(), files = readFiles(built)
  assert.deepEqual([...files.keys()].sort(), ['assets/generated-helper.js', 'assets/nested/payload.bin', 'background.js', 'package.json', 'show.js'])
  assert.equal(lstatSync(join(f.workspace, 'output/show.js.map')).size, 32 * 1024 * 1024)
  assert.equal(lstatSync(join(f.workspace, 'output/background.js.map')).size, 32 * 1024 * 1024)
})

test('SDK inline debug maps stay private and do not consume the installed command budget', async t => {
  const f = fixture(t, { sdkTail: String.raw`
const map = Buffer.from(JSON.stringify({version:3,sources:['private-source.ts'],sourcesContent:['x'.repeat(6*1024*1024)]})).toString('base64');
for (const name of ['show','background']) fs.appendFileSync(path.join(out,name+'.js'),'\n//# sourceMappingURL=data:application/json;base64,'+map+'\n');
` })
  const built = await f.build()
  let rawBytes = 0
  for (const name of ['show', 'background']) {
    const raw = readFileSync(join(f.workspace, 'output', `${name}.js`))
    rawBytes += raw.length
    assert.equal(readFileSync(join(built, `${name}.js`), 'utf8'), `module.exports={default:()=>"${name}"}\n`)
    assert.ok(raw.includes(Buffer.from('//# sourceMappingURL=data:application/json;base64,')), 'Original SDK debug output stays private and unchanged')
  }
  assert.ok(rawBytes > 16 * 1024 * 1024, 'Actual SDK-style debug bytes exceed the installed payload budget')
  assert.equal(digestFiles(readFiles(f.source)), f.candidate.digest)
  assert.equal(existsSync(join(built, 'assets/helper-ran.marker')), false)
})

for (const [label, raw, expected] of [
  ['CRLF and Unicode', 'module.exports = "雪";\r\n//# sourceMappingURL=data:application/json;base64,e30=\r\n', 'module.exports = "雪";\r\n'],
  ['a quoted lookalike', 'module.exports = "//# sourceMappingURL=data:application/json;base64,e30=";\n', undefined],
  ['a nonterminal comment', 'module.exports = {};\n//# sourceMappingURL=data:application/json;base64,e30=\n// Retain This Comment\n', undefined],
  ['an invalid payload', 'module.exports = {};\n//# sourceMappingURL=data:application/json;base64,%%%\n', undefined],
] as const) test(`inline source-map handling preserves ${label}`, async t => {
  const f = fixture(t, { sdkTail: `fs.writeFileSync(path.join(out,'show.js'),${JSON.stringify(raw)});` })
  const built = await f.build()
  assert.equal(readFileSync(join(built, 'show.js'), 'utf8'), expected ?? raw)
  assert.equal(readFileSync(join(f.workspace, 'output/show.js'), 'utf8'), raw)
})

test('inline map admission bounds aggregate raw SDK reads independently from installed bytes', t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-raw-map-bound-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const commands = ['one', 'two', 'three', 'four', 'five']
  const manifest = Buffer.from(JSON.stringify({ name: 'raw-bound', commands: commands.map(name => ({ name, mode: 'no-view' })) }))
  writeFileSync(join(root, 'package.json'), manifest)
  const budget = 64 * 1024 * 1024, chunk = Math.floor(budget / commands.length)
  const header = Buffer.from('module.exports = {};\n//# sourceMappingURL=data:application/json;base64,')
  for (const [index, name] of commands.entries()) {
    const length = chunk + (index === commands.length - 1 ? budget % commands.length : 0)
    writeFileSync(join(root, `${name}.js`), Buffer.concat([header, Buffer.alloc(length - header.length, 'A')]))
  }
  const admitted = readUserRaycastBuildOutput(root, commands, manifest)
  for (const name of commands) assert.equal(admitted.get(`${name}.js`)?.toString(), 'module.exports = {};\n')
  const last = join(root, `${commands.at(-1)}.js`)
  writeFileSync(last, 'A', { flag: 'a' })
  assert.throws(() => readUserRaycastBuildOutput(root, commands, manifest), /bound|size/i)
})

for (const [name, npmTail, error] of [
  ['a missing SDK', "fs.rmSync(path.join(cwd,'node_modules/@raycast'),{recursive:true});", /ENOENT|supported Raycast/i],
  ['an unexpected CLI', "fs.writeFileSync(path.join(cwd,'node_modules/@raycast/api/package.json'),JSON.stringify({name:'@raycast/api',version:'2.0.3',bin:{ray:'other.js'}}));", /supported Raycast build tool/i],
  ['a failed dependency installation', 'process.exit(19);', /Build tool failed \(19\)/],
] as const) test(`source build refuses ${name} without a manual compiler or lifecycle fallback`, async t => {
  const f = fixture(t, { npmTail })
  await assert.rejects(f.build(), error)
  assert.equal(existsSync(join(f.workspace, 'built')), false)
  assert.equal(existsSync(join(f.workspace, 'source/esbuild-args.json')), false)
  assert.equal(existsSync(join(f.workspace, 'source/ray-process.json')), false)
  assert.equal(digestFiles(readFiles(f.source)), f.candidate.digest)
})

for (const command of [{ name: '../outside' }, { name: 'show' }, { name: 'missing' }]) test(`invalid or unbuildable command ${command.name} is rejected before dependency execution`, async t => {
  const f = fixture(t, { manifest: { commands: [{ name: 'show', mode: 'view' }, { ...command, mode: 'no-view' }] } })
  await assert.rejects(f.build(), /invalid, duplicate or missing command/i)
  assert.equal(existsSync(join(f.workspace, 'source')), false)
  assert.equal(digestFiles(readFiles(f.source)), f.candidate.digest)
})

test('canceling a build waits for the SDK and its helper process group and publishes no candidate', async t => {
  const worker = `
    const fs = require('node:fs');
    const ready = process.argv[1];
    // The parent parses the worker identity as soon as the file appears.
    fs.writeFileSync(ready + '.tmp', JSON.stringify({ pid: process.pid, ppid: process.ppid }));
    fs.renameSync(ready + '.tmp', ready);
    setInterval(() => fs.appendFileSync(process.argv[2], 'x'), 10);
  `
  const f = fixture(t, { sdkTail: `
const child=require('node:child_process').spawn(process.execPath,['-e',${JSON.stringify(worker)},path.join(out,'worker.json'),path.join(out,'heartbeat')],{stdio:'ignore'});
let closing = false, closed = false;
child.once('close', (code, signal) => {
  fs.writeFileSync(path.join(out, 'worker-closed.json'), JSON.stringify({ pid: child.pid, code, signal }));
  closed = true;
  if (closing) process.exit(0);
});
process.on('SIGTERM', () => {
  if (closed) process.exit(0);
  if (closing) return;
  closing = true;
  if (child.exitCode === null && child.signalCode === null) child.kill('SIGTERM');
});
setInterval(()=>{},1000);
` })
  const retained = installedVersions(f)
  const controller = new AbortController(), pending = f.build(AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]))
  // Attach the handler before polling so a setup failure cannot become an unhandled rejection.
  const outcome = pending.then(value => ({ value }), error => ({ error }))
  t.after(async () => { controller.abort(); await outcome })
  const ready = join(f.workspace, 'output/worker.json'), deadline = Date.now() + 5_000
  while (!existsSync(ready) && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
  assert.equal(existsSync(ready), true, 'The independently written worker actually starts before cancellation')
  const { pid, ppid } = JSON.parse(readFileSync(ready, 'utf8')) as { pid: number; ppid: number }
  const sdk = JSON.parse(readFileSync(join(f.workspace, 'source/ray-process.json'), 'utf8')) as { pid: number }
  assert.equal(ppid, sdk.pid)
  const sdkChild = f.tools.capture(sdk.pid)
  assert.equal(sdkChild.exitCode, null)
  assert.equal(sdkChild.signalCode, null)
  controller.abort()
  const result = await outcome
  assert.ok('error' in result)
  assert.match(String(result.error), /canceled/i)
  assert.ok(f.tools.assertRetired().includes(sdkChild))
  const helperClose = JSON.parse(readFileSync(join(f.workspace, 'output/worker-closed.json'), 'utf8'))
  assert.deepEqual(helperClose, { pid, code: null, signal: 'SIGTERM' })
  const heartbeat = join(f.workspace, 'output/heartbeat'), bytes = existsSync(heartbeat) ? readFileSync(heartbeat) : undefined
  await new Promise(resolve => setTimeout(resolve, 60))
  assert.deepEqual(existsSync(heartbeat) ? readFileSync(heartbeat) : undefined, bytes)
  assert.equal(existsSync(join(f.workspace, 'built')), false)
  assert.equal(digestFiles(readFiles(f.source)), f.candidate.digest)
  retained()
  t.diagnostic(`SDK observed helper close: ${pid}`)
})
