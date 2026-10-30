import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { buildUserRaycastSource } from '../src/user-raycast-source-build.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { digestFiles, readFiles } from '../src/user-raycast-install.ts'
import { createUserRaycastBuildMainFixture as fixture } from './fixtures/user-raycast-build-main.ts'

test('actual Main builds with a private fake SDK and stages the result through the actual catalog', { timeout: 10_000 }, async t => {
  const f = fixture(t), source = join(f.root, 'source'), npm = join(f.root, 'fake-npm')
  mkdirSync(join(source, 'src'), { recursive: true })
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'main-fixture', title: f.candidate.title, license: 'MIT', commands: [{ name: 'run', mode: 'no-view' }] }))
  writeFileSync(join(source, 'package-lock.json'), JSON.stringify({ name: 'main-fixture', lockfileVersion: 3 }))
  writeFileSync(join(source, 'src/run.ts'), 'export default () => { throw Error("Source is never executed") }')
  f.candidate.digest = digestFiles(readFiles(source, 'source'))
  const marker = join(f.root, 'command-ran')
  const command = `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'must stay inert')`
  const sdk = `const fs=require('node:fs'),path=require('node:path');const out=process.argv.at(-1);fs.copyFileSync('package.json',path.join(out,'package.json'));fs.writeFileSync(path.join(out,'run.js'),${JSON.stringify(command)});`
  writeFileSync(npm, `#!${process.execPath}\nconst fs=require('node:fs'),path=require('node:path');const root=path.join(process.cwd(),'node_modules/@raycast/api');fs.mkdirSync(path.join(root,'bin'),{recursive:true});fs.writeFileSync(path.join(root,'package.json'),JSON.stringify({name:'@raycast/api',version:'2.0.3',bin:{ray:'bin/run.js'}}));fs.writeFileSync(path.join(root,'bin/run.js'),${JSON.stringify(sdk)});\n`)
  chmodSync(npm, 0o700)
  const catalog = new UserRaycastInstallCatalog({ root: join(f.root, 'catalog'), legacyRoot: join(f.root, 'legacy') })
  f.context.userRaycastCatalog = catalog
  f.context.buildUserRaycastSource = async (options: Parameters<typeof buildUserRaycastSource>[0]) => await buildUserRaycastSource({ ...options, npmPath: npm })
  const abort = () => f.context.userRaycastBuildAbort?.abort()
  t.signal.addEventListener('abort', abort, { once: true })
  const outcome = f.build(f.owner, f.candidate.digest, () => true)
  try {
    await outcome
    const lease = f.leases[0]!, activity = f.context.userRaycastBuildWorkspaces.readActivity(lease.id)
    assert.equal(activity.state, 'released')
    assert.deepEqual(activity.tools.map((tool: { stage: string; phase: string }) => [tool.stage, tool.phase]), [['install', 'stopped'], ['build', 'stopped']])
    assert.equal(catalog.pending()?.source, f.candidate.source)
    assert.equal(catalog.pending()?.command, 'run')
    assert.deepEqual(catalog.entries(), [])
    assert.equal(existsSync(marker), false)
    assert.equal(readFileSync(join(lease.workspace, 'built/run.js'), 'utf8'), command)
    assert.equal(f.context.userRaycastBuildOwners.size, 0)
    assert.equal(f.context.userRaycastSourceBusy, false)
  } finally { abort(); await outcome.catch(() => {}); t.signal.removeEventListener('abort', abort) }
})
