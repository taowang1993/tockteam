import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { test } from 'node:test'
import { UserRaycastInstall, readFiles } from '../src/user-raycast-install.ts'
import { UserRaycastRegistry } from '../src/user-raycast-registry.ts'
import { buildUserRaycastSource } from '../src/user-raycast-source-build.ts'
import { isUserRaycastSourceCandidate } from '../src/user-raycast-contract.ts'
import { observePrivateBuildChildren } from './fixtures/user-raycast-source-tool-children.ts'

const revision = 'a'.repeat(40)
const rootTree = 'b'.repeat(40)
const extensionsTree = 'c'.repeat(40)
const selectedTree = 'd'.repeat(40)
const blobSha = (bytes: Buffer): string => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')

function sourceFiles(count: number, nested = false): Map<string, Buffer> {
  const files = new Map<string, Buffer>([
    ['package.json', Buffer.from(JSON.stringify({ name: 'uuid-generator', title: 'UUID Generator', license: 'MIT', commands: [{ name: 'generate', mode: 'no-view' }] }))],
    ['package-lock.json', Buffer.from(JSON.stringify({ name: 'uuid-generator', lockfileVersion: 3, packages: { '': { name: 'uuid-generator' } } }))],
    ['src/generate.tsx', Buffer.from('export default () => "inert command source"\n')],
  ])
  for (let index = 0; files.size < count; index++) {
    const leaf = `vendor/utility-${String(index).padStart(3, '0')}.ts`
    const path = nested ? `vendor/package-${String(index).padStart(3, '0')}/nested/source/data/${leaf.split('/').at(-1)}` : leaf
    files.set(path, Buffer.from(`export const value${index} = ${index}\n`))
  }
  return files
}

test('public source review admits 512 files and preserves its last review across capacity failures and a private fake build', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-source-capacity-'))
  const normal = sourceFiles(512)
  let tools: ReturnType<typeof observePrivateBuildChildren> | undefined
  let mode: 'normal' | 'files' | 'entries' | 'implicit-directories' | 'bytes' = 'normal'
  const server = createServer((request, response) => {
    const path = request.url ?? ''
    const json = (body: unknown) => { response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(body)) }
    if (path.endsWith('/git/ref/heads/main')) { json({ object: { sha: revision } }); return }
    if (path.endsWith(`/git/commits/${revision}`)) { json({ tree: { sha: rootTree } }); return }
    if (path.endsWith(`/git/trees/${rootTree}`)) { json({ sha: rootTree, tree: [{ path: 'extensions', type: 'tree', sha: extensionsTree }] }); return }
    if (path.endsWith(`/git/trees/${extensionsTree}`)) { json({ sha: extensionsTree, tree: [{ path: 'uuid-generator', type: 'tree', sha: selectedTree }] }); return }
    if (path.endsWith(`/git/trees/${selectedTree}?recursive=1`)) {
      let entries = [...(mode === 'implicit-directories' ? sourceFiles(512, true) : normal)].map(([name, bytes]) => ({ path: name, type: 'blob', mode: '100644', size: bytes.length, sha: blobSha(bytes) }))
      if (mode === 'files') {
        const extra = Buffer.from('export const extra = true\n')
        entries.push({ path: 'vendor/extra.ts', type: 'blob', mode: '100644', size: extra.length, sha: blobSha(extra) })
      }
      if (mode === 'entries') entries = [...entries.slice(0, 3), ...Array.from({ length: 1022 }, (_, index) => ({ path: `empty-${String(index).padStart(4, '0')}`, type: 'tree', mode: '040000', size: 0, sha: index.toString(16).padStart(40, '0') }))]
      if (mode === 'bytes') {
        entries[0]!.size = 8 * 1024 * 1024
        entries[1]!.size = 8 * 1024 * 1024 + 1
      }
      json({ sha: selectedTree, truncated: false, tree: entries }); return
    }
    if (path.includes('/git/blobs/')) {
      const item = [...normal].find(([, bytes]) => path.endsWith(`/${blobSha(bytes)}`))
      if (!item) { response.writeHead(404).end(); return }
      json({ sha: blobSha(item[1]), size: item[1].length, encoding: 'base64', content: item[1].toString('base64') }); return
    }
    response.writeHead(404).end()
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => {
    try {
      await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
      if (tools) {
        const retired = tools.assertRetired()
        for (const child of retired) t.diagnostic(`Retired source build tool child: ${child.pid}`)
        t.diagnostic(`Observed and retired ${retired.length} source build tool child handle(s)`)
      }
      rmSync(root, { recursive: true })
      assert.equal(existsSync(root), false, 'owned source-capacity fixture is removed')
      t.diagnostic(`Removed source-capacity fixture root: ${basename(root)}`)
    } finally {
      tools?.restore()
    }
  })
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const registry = new UserRaycastRegistry(join(root, 'registry'), { baseUrl: `http://127.0.0.1:${address.port}` })
  const candidate = await registry.prepare('uuid-generator', 'generate')
  assert.equal(candidate.files, 512)
  assert.equal(candidate.bytes, [...normal.values()].reduce((sum, bytes) => sum + bytes.length, 0))
  assert.equal(isUserRaycastSourceCandidate(candidate), true)
  assert.equal(isUserRaycastSourceCandidate({ ...candidate, files: 513 }), false)
  assert.equal(registry.inspect()?.digest, candidate.digest)
  const reviewed = registry.sourceDirectory(candidate.digest)
  assert.throws(() => readFiles(reviewed), /regular-file bound/i, 'Ordinary readers keep the built-file limit')
  assert.equal(readFileSync(join(reviewed, 'vendor/utility-508.ts'), 'utf8'), 'export const value508 = 508\n')

  for (const [nextMode, message] of [
    ['files', /file|bound/i],
    ['entries', /entry|bound/i],
    ['implicit-directories', /entry|directory|bound/i],
    ['bytes', /byte|bound/i],
  ] as const) {
    mode = nextMode
    await assert.rejects(registry.prepare('uuid-generator', 'generate'), message)
    assert.equal(registry.inspect()?.digest, candidate.digest, `${nextMode} rejection retains the last reviewed candidate`)
    assert.equal(readFileSync(join(registry.sourceDirectory(candidate.digest), 'vendor/utility-508.ts'), 'utf8'), 'export const value508 = 508\n')
  }

  mode = 'normal'
  const workspace = join(root, 'workspace'); mkdirSync(workspace)
  tools = observePrivateBuildChildren(t, workspace)
  const npm = join(root, 'fake-npm')
  const fakeSdk = `#!/usr/bin/env node
const fs = require('node:fs'); const path = require('node:path');
const out = process.argv.at(-1);
const manifest = JSON.parse(fs.readFileSync('package.json', 'utf8'));
manifest.repository = ${JSON.stringify(candidate.source)};
fs.writeFileSync(path.join(out, 'package.json'), JSON.stringify(manifest));
fs.writeFileSync(path.join(out, 'generate.js'), 'module.exports={default:()=>42}');
fs.writeFileSync('capacity-sdk-proof.json', JSON.stringify({pid:process.pid,args:process.argv.slice(2)}));
`
  writeFileSync(npm, `#!/usr/bin/env node
const fs = require('node:fs'); const path = require('node:path');
fs.writeFileSync(path.join(process.cwd(), 'capacity-npm-proof.json'), JSON.stringify({pid:process.pid,args:process.argv.slice(2)}));
const sdk = path.join(process.cwd(), 'node_modules/@raycast/api');
fs.mkdirSync(path.join(sdk, 'bin'), {recursive:true});
fs.writeFileSync(path.join(sdk, 'package.json'), JSON.stringify({name:'@raycast/api',version:'2.0.3',bin:{ray:'bin/run.js'}}));
fs.writeFileSync(path.join(sdk, 'bin/run.js'), ${JSON.stringify(fakeSdk)});
`)
  chmodSync(npm, 0o700)
  const built = await buildUserRaycastSource({ source: reviewed, candidate, workspace, nodePath: process.execPath, npmPath: npm })
  assert.equal(readFileSync(join(workspace, 'source/vendor/utility-508.ts'), 'utf8'), 'export const value508 = 508\n')
  const npmProof = JSON.parse(readFileSync(join(workspace, 'source/capacity-npm-proof.json'), 'utf8')) as { pid: number; args: string[] }
  const sdkProof = JSON.parse(readFileSync(join(workspace, 'source/capacity-sdk-proof.json'), 'utf8')) as { pid: number; args: string[] }
  assert.deepEqual(npmProof.args, ['ci', '--ignore-scripts', '--no-audit', '--no-fund'])
  assert.deepEqual(sdkProof.args, ['build', '-e', 'dev', '-o', join(workspace, 'output')])
  assert.deepEqual(tools.assertRetired(), [tools.capture(npmProof.pid), tools.capture(sdkProof.pid)], 'Exactly the npm and SDK proof markers match the original children in launch order, and both process groups retired')
  assert.equal(readFiles(built).size, 2, 'the fake SDK yields only the command and manifest in the built candidate')
  const install = new UserRaycastInstall(join(root, 'install'))
  assert.equal(install.prepare(built, 'generate').source, candidate.source)
  assert.equal(install.status().installed, false, 'preparing a candidate does not approve or install it')
})

test('ordinary built-extension admission keeps its existing 128-file limit', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-built-capacity-'))
  t.after(() => { rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false) })
  const manifest = JSON.stringify({ name: 'uuid-generator', title: 'UUID Generator', commands: [{ name: 'generate', mode: 'no-view' }] })
  const populate = (name: string, count: number): string => {
    const built = join(root, name); mkdirSync(built)
    writeFileSync(join(built, 'package.json'), manifest)
    writeFileSync(join(built, 'generate.js'), 'module.exports={default:()=>42}')
    for (let index = 0; index < count - 2; index++) writeFileSync(join(built, `vendor-${index}.js`), 'module.exports=0')
    return built
  }
  const full = populate('full', 128)
  assert.equal(readFiles(full).size, 128, 'the ordinary reader accepts a full 128-file bundle')
  const fullInstall = new UserRaycastInstall(join(root, 'install-full'))
  assert.throws(() => fullInstall.prepare(full, 'generate'), /metadata|regular-file bound/i, 'install staging reserves one file for its selection record')
  assert.equal(fullInstall.status().installed, false)

  const room = populate('room', 127)
  assert.equal(readFiles(room).size, 127)
  const roomInstallRoot = join(root, 'install-room')
  const roomInstall = new UserRaycastInstall(roomInstallRoot)
  assert.equal(roomInstall.prepare(room, 'generate').command, 'generate')
  assert.equal(readFiles(join(roomInstallRoot, 'stage')).size, 128, '127 payload files plus selection metadata fit the install bound')
  assert.equal(roomInstall.status().installed, false, 'preparation does not approve the staged candidate')
})
