import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { UserRaycastRegistry } from '../src/user-raycast-registry.ts'

function sourceData(root: string) {
  let files = 0, bytes = 0
  const paths: string[] = []
  const walk = (directory: string): void => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name), stat = lstatSync(path)
      assert.equal(stat.isSymbolicLink(), false)
      if (stat.isDirectory()) walk(path)
      else { assert.equal(stat.isFile(), true); files++; bytes += stat.size; paths.push(relative(root, path)) }
    }
  }
  walk(root)
  return { files, bytes, paths: paths.sort() }
}

test('rate-limited Git fallback retains an exact 512-file review and rejects 513 without replacing it', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-source-capacity-')), rootStat = lstatSync(root)
  t.diagnostic(`Owned source-capacity fixture: ${JSON.stringify({ path: root, dev: rootStat.dev, ino: rootStat.ino })}`)
  const repo = join(root, 'repo'), selected = join(repo, 'extensions', 'capacity-fixture')
  mkdirSync(join(selected, 'src'), { recursive: true }); mkdirSync(join(selected, 'vendor'), { recursive: true })
  const env = { PATH: '/opt/homebrew/bin:/usr/bin:/bin', HOME: root, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_SYSTEM: '/dev/null', GIT_TERMINAL_PROMPT: '0', GIT_TEMPLATE_DIR: join(root, 'template') }
  mkdirSync(env.GIT_TEMPLATE_DIR, { mode: 0o700 })
  const git = (...args: string[]): string => execFileSync('/opt/homebrew/bin/git', ['-C', repo, '-c', 'user.name=TockTeam Test', '-c', 'user.email=test@example.invalid', ...args], { env, encoding: 'utf8', timeout: 20000 }).trim()
  execFileSync('/opt/homebrew/bin/git', ['init', '-b', 'main', repo], { env, timeout: 20000 })
  const packageBytes = JSON.stringify({ name: 'capacity-fixture', title: 'Capacity Fixture', license: 'MIT', commands: [{ name: 'generate', mode: 'no-view' }] })
  const lockBytes = JSON.stringify({ name: 'capacity-fixture', lockfileVersion: 3, packages: { '': { name: 'capacity-fixture' } } })
  const commandBytes = `export default () => { throw Error('unapproved source executed') }\n`
  writeFileSync(join(selected, 'package.json'), packageBytes); writeFileSync(join(selected, 'package-lock.json'), lockBytes)
  writeFileSync(join(selected, 'src/generate.tsx'), commandBytes)
  for (let index = 0; index < 509; index++) writeFileSync(join(selected, 'vendor', `inert-${String(index).padStart(3, '0')}.txt`), `inert vendor data ${index}\n`)
  git('add', 'extensions/capacity-fixture'); git('commit', '-m', 'source at exact file limit')
  const revision = git('rev-parse', 'HEAD'), tree = git('rev-parse', 'HEAD:extensions/capacity-fixture')
  let apiRequests = 0
  const server = createServer((_request, response) => { apiRequests++; response.writeHead(403, { 'x-ratelimit-remaining': '0' }).end() })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(async () => {
    try { await new Promise<void>(resolve => server.close(() => resolve())) }
    finally { rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false); t.diagnostic(`Removed source-capacity fixture: ${root}`) }
  })
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const registry = new UserRaycastRegistry(join(root, 'registry'), { baseUrl: `http://127.0.0.1:${address.port}`, repositoryUrl: pathToFileURL(repo).href, gitPath: '/opt/homebrew/bin/git' })
  const first = await registry.prepare('capacity-fixture', 'generate'), directory = registry.sourceDirectory(first.digest)
  const counts = sourceData(directory)
  assert.equal(apiRequests, 1); assert.equal(first.revision, revision); assert.equal(first.tree, tree)
  assert.equal(first.files, 512); assert.equal(counts.files, 512); assert.equal(first.bytes, counts.bytes)
  assert.equal(first.digest, registry.inspect()?.digest)
  assert.equal(first.extensionId, 'capacity-fixture'); assert.equal(first.title, 'Capacity Fixture'); assert.equal(first.license, 'MIT'); assert.equal(first.mode, 'no-view')
  assert.equal(readFileSync(join(directory, 'package.json'), 'utf8'), packageBytes)
  assert.equal(readFileSync(join(directory, 'package-lock.json'), 'utf8'), lockBytes)
  assert.equal(readFileSync(join(directory, 'src/generate.tsx'), 'utf8'), commandBytes)
  assert.equal(readFileSync(join(directory, 'vendor/inert-508.txt'), 'utf8'), 'inert vendor data 508\n')

  writeFileSync(join(selected, 'vendor', 'inert-509.txt'), 'inert vendor data 509\n')
  git('add', 'extensions/capacity-fixture'); git('commit', '-m', 'source beyond file limit')
  await assert.rejects(registry.prepare('capacity-fixture', 'generate'), /file bound/i)
  const retained = registry.inspect(), retainedDirectory = registry.sourceDirectory(first.digest), retainedCounts = sourceData(retainedDirectory)
  assert.equal(apiRequests, 2); assert.equal(retained?.revision, revision); assert.equal(retained?.tree, tree); assert.equal(retained?.digest, first.digest)
  assert.equal(retainedCounts.files, 512); assert.equal(retainedCounts.bytes, first.bytes)
  assert.equal(readFileSync(join(retainedDirectory, 'vendor/inert-508.txt'), 'utf8'), 'inert vendor data 508\n')
  assert.equal(retainedCounts.paths.includes('vendor/inert-509.txt'), false)
})
