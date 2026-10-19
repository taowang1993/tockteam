import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { buildUserRaycastSource } from '../src/user-raycast-source-build.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { digestFiles, readFiles } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastSourceCandidate } from '../src/user-raycast-registry.ts'

const require = createRequire(import.meta.url)
const esbuild = require('esbuild')
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const nodePath = resolve('.stage/node-runtime/bin/node')
const owner = { webContentsId: 17 }
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

function processExists(pid: number): boolean {
  try { process.kill(pid, 0); return true }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ESRCH') return false; throw error }
}

async function waitForGone(pid: number, group = false, timeout = 5000): Promise<void> {
  const target = group ? -pid : pid, deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    try { process.kill(target, 0) }
    catch (error) { if ((error as NodeJS.ErrnoException).code === 'ESRCH') return; throw error }
    await delay(10)
  }
  assert.fail(`Owned ${group ? 'process group' : 'process'} ${pid} is still running`)
}

async function waitUntil(predicate: () => boolean, label: string, timeout = 5000): Promise<void> {
  const deadline = Date.now() + timeout
  while (!predicate() && Date.now() < deadline) await delay(10)
  assert.ok(predicate(), `Timed out waiting for ${label}`)
}

test('a generated executable helper stays inert through source review and runs only in the approved catalog child', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-source-helper-runtime-'))
  const runtime = join(root, 'host'), source = join(root, 'source'), workspace = join(root, 'build-workspace')
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>(), helperPids = new Set<number>()
  let manager: UserRaycastManager | undefined

  t.after(async () => {
    let closeError: unknown
    let allGone = false
    try {
      try { await manager?.close() } catch (error) { closeError = error }
      const survivors = [...groups].filter(pid => processExists(-pid))
      if (survivors.length) for (const pid of survivors) { try { process.kill(-pid, 'SIGKILL') } catch {} }
      const liveHelpers = [...helperPids].filter(processExists)
      if (liveHelpers.length) for (const pid of liveHelpers) { try { process.kill(pid, 'SIGKILL') } catch {} }
      for (const pid of groups) await waitForGone(pid, true)
      for (const pid of helperPids) await waitForGone(pid)
      allGone = ![...groups].some(pid => processExists(-pid)) && ![...helperPids].some(processExists)
      t.diagnostic(`Owned manager groups: ${[...groups].join(', ')}; generated helper PIDs: ${[...helperPids].join(', ')}`)
      assert.equal(closeError, undefined, 'Normal manager cleanup must succeed')
      assert.deepEqual(survivors, [], 'Normal cleanup stops every owned manager group without escalation')
      assert.equal(allGone, true, 'Every owned runtime and helper process exits')
    } finally {
      esbuild.stop()
      if (allGone) rmSync(root, { recursive: true, force: true })
    }
  })

  await buildUserRaycast(runtime)
  mkdirSync(join(source, 'src'), { recursive: true })
  mkdirSync(join(source, 'assets', 'nested'), { recursive: true })
  mkdirSync(workspace)
  const extensionId = 'source-helper-runtime'
  const revision = 'a'.repeat(40)
  const sourceUrl = `https://github.com/raycast/extensions/tree/${revision}/extensions/${extensionId}`
  const packageManifest = {
    name: extensionId, title: 'Source Helper Runtime', license: 'MIT',
    commands: [{ name: 'run', title: 'Run Helper', mode: 'no-view' }, { name: 'idle', title: 'Idle', mode: 'no-view' }],
  }
  writeFileSync(join(source, 'package.json'), JSON.stringify(packageManifest))
  writeFileSync(join(source, 'package-lock.json'), JSON.stringify({ name: extensionId, lockfileVersion: 3, packages: { '': { name: extensionId } } }))
  const proof = join(root, 'helper-result.json'), effect = join(root, 'command-effect.txt')
  const unicodeArgument = 'café 李 🙂', unicodeInput = 'stdin: 雪だるま ☃️'
  writeFileSync(join(source, 'src', 'run.js'), `
    const path = require('node:path');
    const { execFileSync } = require('node:child_process');
    const { environment } = require('@raycast/api');
    exports.default = async () => {
      const executable = path.join(environment.assetsPath, 'generated-helper.js');
      const output = execFileSync(executable, [${JSON.stringify(proof)}, ${JSON.stringify(unicodeArgument)}], {
        input: ${JSON.stringify(unicodeInput)}, encoding: 'utf8', timeout: 4000, maxBuffer: 4096
      });
      const result = JSON.parse(output);
      if (result.argument !== ${JSON.stringify(unicodeArgument)} || result.input !== ${JSON.stringify(unicodeInput)}) throw Error('Helper round trip changed input');
      require('node:fs').writeFileSync(${JSON.stringify(effect)}, 'command completed');
    };
  `)
  writeFileSync(join(source, 'src', 'idle.js'), 'exports.default = () => undefined\n')
  const assetBytes = Buffer.from([0, 3, 63, 127, 128, 251, 255])
  writeFileSync(join(source, 'assets', 'nested', 'payload.bin'), assetBytes)
  const sourceCandidate: UserRaycastSourceCandidate = {
    command: 'run', digest: digestFiles(readFiles(source)), extensionId, title: packageManifest.title, license: 'MIT',
    revision, tree: 'b'.repeat(40), files: 5, bytes: 0, mode: 'no-view', source: sourceUrl,
  }
  const sdkSource = `#!/usr/bin/env node
const fs = require('node:fs'); const path = require('node:path');
const args = process.argv.slice(2);
fs.writeFileSync('sdk-proof.json', JSON.stringify({args, pid:process.pid, ppid:process.ppid}));
if (args.length !== 5 || args[0] !== 'build' || args[1] !== '-e' || args[2] !== 'dev' || args[3] !== '-o' || !path.isAbsolute(args[4])) process.exit(31);
const out = args[4]; if (fs.readdirSync(out).length !== 0) process.exit(32);
const manifest = JSON.parse(fs.readFileSync('package.json', 'utf8'));
manifest.repository = ${JSON.stringify(sourceUrl)};
fs.writeFileSync(path.join(out, 'package.json'), JSON.stringify(manifest));
for (const command of manifest.commands) fs.copyFileSync(path.join('src', command.name + '.js'), path.join(out, command.name + '.js'));
function copyTree(from, to) {
  fs.mkdirSync(to, {recursive:true});
  for (const entry of fs.readdirSync(from, {withFileTypes:true})) {
    const sourcePath = path.join(from, entry.name), targetPath = path.join(to, entry.name);
    if (entry.isDirectory()) copyTree(sourcePath, targetPath);
    else { fs.copyFileSync(sourcePath, targetPath); fs.chmodSync(targetPath, fs.statSync(sourcePath).mode & 0o777); }
  }
}
copyTree('assets', path.join(out, 'assets'));
const helper = path.join(out, 'assets', 'generated-helper.js');
fs.writeFileSync(helper, ${JSON.stringify(`#!${nodePath}
const fs = require('node:fs');
const chunks = [];
process.stdin.on('data', chunk => chunks.push(chunk));
process.stdin.on('end', () => {
  const result = { argument: process.argv[3], input: Buffer.concat(chunks).toString('utf8'), pid: process.pid, ppid: process.ppid, mode: fs.statSync(__filename).mode & 0o777 };
  fs.writeFileSync(process.argv[2], JSON.stringify(result));
  process.stdout.write(JSON.stringify(result));
});
`)});
fs.chmodSync(helper, 0o700);
`
  const npm = join(root, 'fake-npm')
  writeFileSync(npm, `#!/usr/bin/env node
const fs = require('node:fs'); const path = require('node:path'); const cwd = process.cwd();
fs.writeFileSync(path.join(cwd, 'npm-proof.json'), JSON.stringify({args:process.argv.slice(2), pid:process.pid, ppid:process.ppid, token:process.env.NPM_TOKEN, userconfig:process.env.npm_config_userconfig, globalconfig:process.env.npm_config_globalconfig}));
const sdk = path.join(cwd, 'node_modules/@raycast/api'); fs.mkdirSync(path.join(sdk, 'bin'), {recursive:true});
fs.writeFileSync(path.join(sdk, 'package.json'), JSON.stringify({name:'@raycast/api', version:'2.0.3', bin:{ray:'bin/run.js'}}));
fs.writeFileSync(path.join(sdk, 'bin/run.js'), ${JSON.stringify(sdkSource)});
`)
  chmodSync(npm, 0o700)

  const built = await buildUserRaycastSource({ source, candidate: sourceCandidate, workspace, nodePath, npmPath: npm })
  assert.equal(existsSync(proof), false, 'Source build does not execute the generated helper')
  assert.equal(existsSync(effect), false, 'Source build does not execute the command')
  assert.deepEqual(readFileSync(join(built, 'assets', 'nested', 'payload.bin')), assetBytes)
  assert.equal(statSync(join(built, 'assets', 'generated-helper.js')).mode & 0o777, 0o700)
  assert.deepEqual(readFileSync(join(source, 'assets', 'nested', 'payload.bin')), assetBytes, 'Source assets remain unchanged')
  const npmProof = JSON.parse(readFileSync(join(workspace, 'source', 'npm-proof.json'), 'utf8')) as { args: string[]; pid: number; ppid: number; token?: string; userconfig: string; globalconfig: string }
  const sdkProof = JSON.parse(readFileSync(join(workspace, 'source', 'sdk-proof.json'), 'utf8')) as { args: string[]; pid: number; ppid: number }
  assert.ok(npmProof.args.includes('--ignore-scripts'))
  assert.equal(npmProof.token, undefined)
  assert.equal(readFileSync(npmProof.userconfig, 'utf8'), '')
  assert.equal(readFileSync(npmProof.globalconfig, 'utf8'), '')
  assert.deepEqual(sdkProof.args, ['build', '-e', 'dev', '-o', join(workspace, 'output')])
  for (const pid of [npmProof.pid, sdkProof.pid]) {
    await waitForGone(pid)
    await waitForGone(pid, true)
  }

  const review = await catalog.prepare(built, 'run')
  assert.equal(catalog.pending()?.digest, review.digest)
  assert.equal(catalog.selected().install.status().installed, false, 'Catalog review does not install or enable the source build')
  assert.equal(existsSync(proof), false)
  const approved = await catalog.approve(review.digest)
  const install = approved.install
  assert.equal(install.status().installed, true)
  assert.equal(install.status().enabled, false)
  assert.equal(install.runtimeDir(), undefined)
  assert.equal(existsSync(proof), false, 'Approval does not execute the generated helper')
  install.enable()
  assert.equal(install.status().enabled, true)
  assert.equal(existsSync(proof), false, 'Enablement does not execute the generated helper')
  const privateState = Buffer.from('{"retained":"catalog helper runtime"}')
  writeFileSync(install.statePath(extensionId), privateState, { mode: 0o600 })
  chmodSync(install.statePath(extensionId), 0o600)

  const activeManager = new UserRaycastManager({
    install, runtime, nodePath, artifact,
    onMessage: (_owner, message) => { if (manager?.childPid) groups.add(manager.childPid); messages.push(message) },
    onError: (_owner, error) => errors.push(error.message),
    copyText: async () => { throw Error('Native effects prohibited') },
    openWebURL: async () => { throw Error('Native effects prohibited') },
    showInFinder: async () => { throw Error('Native effects prohibited') },
    openFile: async () => { throw Error('Native effects prohibited') },
    openApplication: async () => { throw Error('Native effects prohibited') },
    trashPaths: async () => { throw Error('Native effects prohibited') },
  })
  manager = activeManager
  const opening = activeManager.start(owner)
  const managerPid = activeManager.childPid
  assert.ok(managerPid, 'Catalog-selected command runs in an owned manager process group')
  groups.add(managerPid)
  await opening
  await waitUntil(() => messages.some(message => message.type === 'outcome' && message.eventId === 'run') || errors.length > 0, 'helper-backed command outcome')
  assert.equal(messages.find(message => message.type === 'outcome' && message.eventId === 'run')?.succeeded, true, JSON.stringify({ errors, messages }))
  const helperProof = JSON.parse(readFileSync(proof, 'utf8')) as { argument: string; input: string; pid: number; ppid: number; mode: number }
  helperPids.add(helperProof.pid)
  assert.deepEqual(helperProof, { argument: unicodeArgument, input: unicodeInput, pid: helperProof.pid, ppid: managerPid, mode: 0o700 })
  assert.equal(helperProof.ppid, managerPid, 'The generated helper is a child of the actual selected-command manager')
  assert.equal(readFileSync(effect, 'utf8'), 'command completed')
  assert.equal(digestFiles(readFiles(source)), sourceCandidate.digest, 'The reviewed source digest stays unchanged')
  assert.equal(install.status().digest, review.digest)
  assert.equal(install.status().enabled, true)
  assert.deepEqual(readFileSync(install.statePath(extensionId)), privateState, 'Private catalog state survives command execution')
  t.diagnostic(`fake npm pid=${npmProof.pid} ppid=${npmProof.ppid}; fake SDK pid=${sdkProof.pid} ppid=${sdkProof.ppid}; runtime group=${managerPid}; helper pid=${helperProof.pid} ppid=${helperProof.ppid}`)

  await activeManager.close()
  await waitForGone(helperProof.pid)
  await waitForGone(managerPid, true)
  assert.deepEqual(errors, [])
})
