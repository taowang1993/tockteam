import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { test } from 'node:test'
import { isUserRaycastSourceCandidate, isUserRaycastSourceSelection } from '../src/user-raycast-contract.ts'
import { UserRaycastRegistry } from '../src/user-raycast-registry.ts'
import { buildUserRaycastSource } from '../src/user-raycast-source-build.ts'
import { digestFiles, readFiles, UserRaycastInstall } from '../src/user-raycast-install.ts'
import { observePrivateBuildChildren } from './fixtures/user-raycast-source-tool-children.ts'

const revision = 'a'.repeat(40), tree = 'b'.repeat(40)
const hash = (bytes: Buffer) => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')

test('a selected source folder preserves its distinct package identity through review and a fake build', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-source-identity-'))
  const workspace = join(root, 'workspace'), children = observePrivateBuildChildren(t, workspace)
  const folder = 'reviewed-source-folder', name = 'reviewed-package'
  const files = new Map([
    ['package.json', Buffer.from(JSON.stringify({ name, title: 'Reviewed Package', license: 'MIT', commands: [{ name: 'browse', mode: 'view' }] }))],
    ['package-lock.json', Buffer.from(JSON.stringify({ name, lockfileVersion: 3, packages: { '': { name } } }))],
    ['src/browse.tsx', Buffer.from('export default () => { throw Error("Source is never executed") }')],
  ])
  const entries = () => [...files].map(([path, bytes]) => ({ path, type: 'blob', mode: '100644', size: bytes.length, sha: hash(bytes) }))
  const server = createServer((request, response) => {
    const url = request.url ?? '', json = (body: unknown) => { response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(body)) }
    if (url.endsWith('/git/ref/heads/main')) json({ object: { sha: revision } })
    else if (url.endsWith(`/git/commits/${revision}`)) json({ tree: { sha: 'c'.repeat(40) } })
    else if (url.endsWith(`/git/trees/${'c'.repeat(40)}`)) json({ sha: 'c'.repeat(40), tree: [{ path: 'extensions', type: 'tree', sha: 'd'.repeat(40) }] })
    else if (url.endsWith(`/git/trees/${'d'.repeat(40)}`)) json({ sha: 'd'.repeat(40), tree: [{ path: folder, type: 'tree', sha: tree }] })
    else if (url.endsWith(`/git/trees/${tree}?recursive=1`)) json({ sha: tree, truncated: false, tree: entries() })
    else {
      const entry = entries().find(entry => url.endsWith(`/git/blobs/${entry.sha}`))
      if (entry) json({ sha: entry.sha, size: entry.size, encoding: 'base64', content: files.get(entry.path)!.toString('base64') })
      else response.writeHead(404).end()
    }
  })
  t.after(async () => {
    try {
      await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
      for (const child of children.assertRetired()) t.diagnostic(`Retired source build tool child: ${child.pid}`)
      rmSync(root, { recursive: true })
      assert.equal(existsSync(root), false)
      t.diagnostic(`Removed source build fixture root: ${basename(root)}`)
    } finally { children.restore() }
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address(); assert.ok(address && typeof address !== 'string')
  const registryRoot = join(root, 'registry'), baseUrl = `http://127.0.0.1:${address.port}`
  const registry = new UserRaycastRegistry(registryRoot, { baseUrl })
  const candidate = await registry.prepare(folder, 'browse')
  assert.equal(candidate.extensionId, name)
  assert.equal(candidate.source, `https://github.com/raycast/extensions/tree/${revision}/extensions/${folder}`)
  assert.equal(isUserRaycastSourceCandidate(candidate), true)
  assert.deepEqual(new UserRaycastRegistry(registryRoot, { baseUrl }).inspect(), candidate)
  const receiptPath = join(registryRoot, 'stage/candidate.json'), receipt = readFileSync(receiptPath)
  for (const patch of [{ extensionId: folder }, { title: 'Unreviewed Title' }, { mode: 'no-view' }, { source: candidate.source + '?changed' }, { digest: 'f'.repeat(64) }, { files: 4 }, { bytes: 1 }, { version: 'other' }, { license: 'other' }, { extra: true }]) {
    writeFileSync(receiptPath, JSON.stringify({ ...candidate, ...patch }))
    assert.equal(registry.inspect(), undefined, JSON.stringify(patch))
  }
  writeFileSync(receiptPath, receipt)
  assert.deepEqual(registry.inspect(), candidate)
  const originalManifest = files.get('package.json')!, originalSourceLock = files.get('package-lock.json')!
  for (const invalidName of ['UpperCase', '../escape', '@scope/name', '', 'a'.repeat(65), ...['\n', '\r', '\u2028', '\u2029'].map(end => name + end)]) {
    files.set('package.json', Buffer.from(JSON.stringify({ ...JSON.parse(originalManifest.toString()), name: invalidName })))
    files.set('package-lock.json', Buffer.from(JSON.stringify({ name: invalidName, lockfileVersion: 3 })))
    await assert.rejects(registry.prepare(folder, 'browse'), /manifest|unsupported/i)
    assert.deepEqual(registry.inspect(), candidate, 'Invalid package identity retains the last review')
  }
  files.set('package.json', originalManifest)
  files.set('package-lock.json', Buffer.from(JSON.stringify({ name: folder, lockfileVersion: 3 })))
  await assert.rejects(registry.prepare(folder, 'browse'), /manifest|unsupported/i)
  assert.deepEqual(registry.inspect(), candidate, 'The source folder must not stand in for a different lock identity')
  files.set('package-lock.json', originalSourceLock)

  const npm = join(root, 'fake-npm')
  writeFileSync(npm, `#!/usr/bin/env node
const fs = require('node:fs'), path = require('node:path');
fs.writeFileSync('npm-proof.json', JSON.stringify({ pid: process.pid, args: process.argv.slice(2) }));
const sdk = path.join('node_modules', '@raycast', 'api'); fs.mkdirSync(path.join(sdk, 'bin'), {recursive:true});
fs.writeFileSync(path.join(sdk, 'package.json'), JSON.stringify({name:'@raycast/api',version:'2.0.3',bin:{ray:'bin/run.js'}}));
fs.writeFileSync(path.join(sdk, 'bin/run.js'), ${JSON.stringify(`const fs = require('node:fs'), path = require('node:path');
fs.writeFileSync('sdk-proof.json', JSON.stringify({ pid: process.pid, args: process.argv.slice(2) }));
const out = process.argv[process.argv.indexOf('-o') + 1];
fs.copyFileSync('package.json', path.join(out, 'package.json'));
fs.writeFileSync(path.join(out, 'browse.js'), 'module.exports={default:()=>{throw Error("Built extension is never executed")}}');`)});
`)
  chmodSync(npm, 0o700)
  mkdirSync(workspace)
  const source = registry.sourceDirectory(candidate.digest)
  for (const patch of [{ extensionId: folder }, { source: candidate.source + '/extra' }, { source: candidate.source.replace(revision, 'f'.repeat(40)) }]) {
    await assert.rejects(buildUserRaycastSource({ source, candidate: { ...candidate, ...patch }, workspace, nodePath: process.execPath, npmPath: npm }), /changed|manifest/i)
    assert.equal(existsSync(join(workspace, 'source')), false, 'Invalid review fails before any tool runs')
  }
  const lockPath = join(source, 'package-lock.json'), originalLock = readFileSync(lockPath)
  writeFileSync(lockPath, JSON.stringify({ name: 'other-package', lockfileVersion: 3, packages: { '': { name: 'other-package' } } }))
  await assert.rejects(buildUserRaycastSource({ source, candidate: { ...candidate, digest: digestFiles(readFiles(source)) }, workspace, nodePath: process.execPath, npmPath: join(root, 'never-run') }), /manifest|lock/i)
  assert.equal(existsSync(join(workspace, 'source')), false, 'A mismatched lock identity is rejected before tools or workspace publication')
  writeFileSync(lockPath, originalLock)
  const built = await buildUserRaycastSource({ source, candidate, workspace, nodePath: process.execPath, npmPath: npm })
  const originals = ['npm', 'sdk'].map(tool => {
    const proof = JSON.parse(readFileSync(join(workspace, 'source', `${tool}-proof.json`), 'utf8')) as { pid: number; args: string[] }
    assert.ok(proof.args.includes(tool === 'npm' ? '--ignore-scripts' : '-o'))
    return children.capture(proof.pid)
  })
  const retired = children.assertRetired()
  assert.equal(retired.length, 2, 'Exactly the npm and SDK original handles must retire')
  assert.equal(new Set(originals).size, 2)
  assert.ok(originals.every(child => retired.includes(child)))
  const manifest = JSON.parse(readFileSync(join(built, 'package.json'), 'utf8'))
  assert.equal(manifest.name, name); assert.equal(manifest.repository, candidate.source)
  const install = new UserRaycastInstall(join(root, 'install'))
  const builtCandidate = install.prepare(built, 'browse')
  assert.equal(builtCandidate.extensionId, name); assert.equal(builtCandidate.source, candidate.source)
  assert.equal(install.status().installed, false, 'Building never approves installation or execution')
})

test('source review accepts independent folder names but retains the exact public URL grammar', () => {
  const candidate = { command: 'browse', digest: 'c'.repeat(64), extensionId: 'reviewed-package', title: 'Reviewed Package', license: 'MIT', revision, tree, files: 3, bytes: 321, mode: 'view', source: `https://github.com/raycast/extensions/tree/${revision}/extensions/reviewed-source-folder` }
  assert.equal(isUserRaycastSourceCandidate(candidate), true)
  assert.equal(isUserRaycastSourceCandidate({ ...candidate, source: candidate.source.replace('reviewed-source-folder', candidate.extensionId) }), true, 'Same-name legacy candidates retain their original shape')
  for (const source of [candidate.source + '/', candidate.source + '?q=1', candidate.source + '#x', candidate.source.replace('https:', 'http:'), candidate.source.replace('github.com', 'github.com.evil.invalid'), candidate.source.replace(revision, 'f'.repeat(40)), candidate.source.replace('reviewed-source-folder', '../reviewed-package'), candidate.source.replace('reviewed-source-folder', 'UpperCase'), candidate.source.replace('reviewed-source-folder', 'a%2fb')]) {
    assert.equal(isUserRaycastSourceCandidate({ ...candidate, source }), false, source)
  }
  for (const end of ['\n', '\r', '\u2028', '\u2029']) {
    assert.equal(isUserRaycastSourceCandidate({ ...candidate, source: candidate.source + end }), false, 'A source URL ends at its final folder character')
    assert.equal(isUserRaycastSourceCandidate({ ...candidate, extensionId: candidate.extensionId + end }), false, 'Package identity excludes trailing line terminators')
    assert.equal(isUserRaycastSourceSelection({ extensionId: 'folder' + end, command: 'browse' }), false, 'The selected folder excludes trailing line terminators')
    assert.equal(isUserRaycastSourceCandidate({ ...candidate, revision: revision + end }), false, 'Source revision is exactly forty characters')
    assert.equal(isUserRaycastSourceCandidate({ ...candidate, tree: tree + end }), false, 'Source tree is exactly forty characters')
  }
})
