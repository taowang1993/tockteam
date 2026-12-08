import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { LAUNCHER_CSP } from '../src/launcher-security.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

test('runtime CI verifies the nested TockTutor workspace before staging', () => {
  const workflow = readFileSync(
    join(root, '.github', 'workflows', 'ci.yml'),
    'utf8',
  ).replace(/\r\n?/g, '\n')

  assert.match(workflow, /plugins\/tocktutor\/pnpm-lock\.yaml/u)
  assert.match(workflow, /pnpm -C plugins\/tocktutor install --frozen-lockfile/u)
  assert.match(workflow, /pnpm run typecheck:tocktutor/u)
  assert.match(workflow, /pnpm run test:tocktutor/u)
  assert.match(workflow, /pnpm run build:tocktutor/u)
  assert.ok(workflow.indexOf('pnpm run build:tocktutor') < workflow.indexOf('pnpm run stage:dsh'))
})

test('Linux CI evaluates and builds every canonical and compatibility Nix output', () => {
  const workflow = readFileSync(join(root, '.github', 'workflows', 'ci.yml'), 'utf8')
  const nix = workflow.slice(workflow.indexOf('  nix:'), workflow.indexOf('  runtime:'))

  assert.match(nix, /DeterminateSystems\/nix-installer-action@[0-9a-f]{40}/u)
  assert.match(nix, /nix flake check --no-build/u)
  for (const output of [
    'tockteam',
    'tockteam-desktop',
    'tockteam-web',
    'tockteam-tui',
    'tockteam-pinned',
    'tockteam-desktop-pinned',
    'tockteam-web-pinned',
    'tockteam-tui-pinned',
  ]) assert.match(nix, new RegExp(`\\.#${output}\\b`, 'u'))
  assert.match(nix, /node scripts\/smoke-web\.mjs "\$PWD\/result-web"/u)
})

test('cross-platform core CI loads the native TockTutor search index dependency', () => {
  const workflow = readFileSync(join(root, '.github', 'workflows', 'ci.yml'), 'utf8')
  const core = workflow.slice(workflow.indexOf('  core:'), workflow.indexOf('  runtime:'))
  for (const target of ['macOS arm64', 'macOS x64', 'Linux x64', 'Windows x64']) {
    assert.match(core, new RegExp(`name: ${target}`, 'u'))
  }
  assert.match(core, /pnpm -C plugins\/tocktutor install --frozen-lockfile/u)
  assert.match(core, /pnpm -C plugins\/tocktutor\/packages\/tockbot-note-runtime run test:search-index/u)
})

test('Linux core CI publishes the root-suite coverage report once as an artifact', () => {
  const workflow = readFileSync(join(root, '.github', 'workflows', 'ci.yml'), 'utf8')
  const core = workflow.slice(workflow.indexOf('  core:'), workflow.indexOf('  nix:'))

  assert.equal((core.match(/pnpm run test:coverage/gu) ?? []).length, 1)
  assert.equal((core.match(/actions\/upload-artifact@/gu) ?? []).length, 1)
  assert.match(core, /name: Run tests with root-suite coverage\n        if: matrix\.name == 'Linux x64'\n        timeout-minutes: 5\n        run: pnpm run test:coverage/u)
  assert.match(core, /name: Run tests\n        if: matrix\.name != 'Linux x64'\n        timeout-minutes: 5\n        run: pnpm test/u)
  assert.match(core, /uses: actions\/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02 # v4\.6\.2/u)
  assert.match(core, /name: root-suite-coverage\n          path: coverage\/lcov\.info\n          if-no-files-found: error\n          retention-days: 7/u)
})

test('CI actions are immutable and release write access is publish-only', () => {
  for (const name of ['ci.yml', 'release.yml']) {
    const workflow = readFileSync(join(root, '.github', 'workflows', name), 'utf8')
    const actions = [...workflow.matchAll(/^\s*uses:\s*([^\s#]+)/gmu)].map(match => match[1])
    assert.ok(actions.length > 0)
    for (const action of actions) assert.match(action ?? '', /@[0-9a-f]{40}$/u)
  }
  const release = readFileSync(join(root, '.github', 'workflows', 'release.yml'), 'utf8')
  assert.match(release, /permissions:\n  contents: read/u)
  assert.match(release, /publish:[\s\S]*permissions:\n      contents: write/u)
  assert.match(release, /run: gh release create "\$RELEASE_TAG"/u)
  assert.doesNotMatch(release, /run:.*\$\{\{ github\.ref_name \}\}/u)
})

test('publishable UI package builds its Node entrypoint before packing', () => {
  const manifest = JSON.parse(readFileSync(
    join(root, 'plugins', 'ui', 'package.json'),
    'utf8',
  )) as { scripts?: { prepack?: string } }

  assert.equal(manifest.scripts?.prepack, 'pnpm run build')
})

test('macOS packages retain the production signing hook', () => {
  const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
    build?: { afterPack?: string }
  }
  const hook = readFileSync(join(root, 'scripts', 'after-pack.cjs'), 'utf8')

  assert.equal(manifest.build?.afterPack, 'scripts/after-pack.cjs')
  assert.match(hook, /DSH_DESKTOP_SIGN_IDENTITY \|\| '-'/u)
  assert.match(hook, /spawnSync\('\/usr\/bin\/codesign'/u)
})

test('tagged releases validate the package version and launcher audits before packaging', () => {
  const workflow = readFileSync(join(root, '.github', 'workflows', 'release.yml'), 'utf8').replace(/\r\n?/g, '\n')
  assert.match(workflow, /name: Validate release contract/u)
  const validate = workflow.slice(workflow.indexOf('  validate:'), workflow.indexOf('  launcher-package-smoke:'))
  const validateTag = 'node scripts/check-release-version.mjs --tag "$GITHUB_REF_NAME"'
  assert.match(validate, /node scripts\/check-release-version\.mjs --tag "\$GITHUB_REF_NAME"/u)
  for (const command of [
    'pnpm test:ueli-package-feasibility',
    'pnpm audit:ueli-package-feasibility',
    'pnpm audit:installed-evidence --release',
  ]) assert.match(validate, new RegExp(command.replaceAll('.', '\\.'), 'u'))
  assert.ok(workflow.indexOf('  validate:') < workflow.indexOf('  package:'))
  assert.ok(workflow.indexOf(validateTag) < workflow.indexOf('  package:'))
  assert.match(workflow, /package:\n    needs: validate/u)
  assert.match(workflow, /launcher-package-smoke:\n    name: Gate release on packaged TockLauncher smoke/u)
  assert.match(workflow, /launcher-package-smoke:[\s\S]*run: pnpm test:launcher:packaged/u)
  assert.match(workflow, /node scripts\/check-release-version\.mjs --tag "\$GITHUB_REF_NAME" --artifact dist\/release-package\.json/u)
  assert.match(workflow, /publish:\n    name:[\s\S]*needs: \[package, launcher-package-smoke\]/u)
})

function installEvidenceFixture(t: TestContext) {
  const directory = mkdtempSync(join(tmpdir(), 'tockteam-release-evidence-'))
  t.after(() => rmSync(directory, { recursive: true, force: true }))
  for (const path of [
    '.agents/references/architecture.md',
    '.agents/references/usage.md',
    '.github/workflows/tocklauncher-installed.yml',
    'package.json',
    'scripts/check-installed-report.mjs',
    'scripts/path-identity.mjs',
    'scripts/ueli/desktop-release-contract.json',
    'scripts/ueli/installed-evidence.mjs',
    'src/launcher-security.ts',
  ]) {
    const destination = join(directory, path)
    mkdirSync(dirname(destination), { recursive: true })
    copyFileSync(join(root, path), destination)
  }
  const catalogPath = 'scripts/ueli/installed-evidence-catalog.json'
  const catalog = JSON.parse(readFileSync(join(root, catalogPath), 'utf8'))
  for (const row of catalog.rows) {
    row.state = 'workflow-required'
    row.evidence = null
  }
  return { catalog, directory, catalogPath: join(directory, catalogPath), auditPath: join(directory, 'scripts/ueli/installed-evidence.mjs') }
}

test('tagged releases require verified evidence for all required rows', async t => {
  const { catalog, directory, catalogPath, auditPath } = installEvidenceFixture(t)
  writeFileSync(catalogPath, JSON.stringify(catalog))
  const audit = (entry: string, ...options: string[]) => spawnSync(process.execPath, [entry, ...options], { cwd: directory, encoding: 'utf8' })
  const draft = audit(realpathSync(auditPath))
  assert.equal(draft.status, 0, draft.stderr)
  assert.match(draft.stdout, /TockTeam installed evidence contract passed/u)
  const linkedScripts = join(directory, 'linked-scripts')
  symlinkSync(join(directory, 'scripts'), linkedScripts, 'junction')
  const release = audit(join(linkedScripts, 'ueli', 'installed-evidence.mjs'), '--release')
  assert.equal(release.status, 1, release.stdout + release.stderr)
  assert.match(release.stderr, /release requires verified installed evidence: macOS:artifact-build \(workflow-required\)/u)
  assert.match(release.stderr, /release requires verified installed evidence: Linux:reinstall-rollback-cleanup \(workflow-required\)/u)
  const { inspectInstalledEvidenceCatalog } = await import(pathToFileURL(auditPath).href)
  const reference = 'scripts/ueli/evidence/installed-linux.json'
  const contents = readFileSync(join(root, reference))
  const linux = JSON.parse(contents.toString())
  mkdirSync(dirname(join(directory, reference)), { recursive: true })
  writeFileSync(join(directory, reference), contents)
  const rollback = catalog.rows.find(({ id }: { id: string }) => id === 'Linux:reinstall-rollback-cleanup')
  rollback.state = 'partially-verified'
  rollback.evidence = {
    kind: 'checked-in-report', platform: 'linux', commit: linux.sourceCommit,
    version: linux.version, identity: linux.appId, result: linux.result, reference,
    reportSha256: createHash('sha256').update(contents).digest('hex'),
  }
  assert.deepEqual(inspectInstalledEvidenceCatalog(catalog).failures, [])
  assert.ok(inspectInstalledEvidenceCatalog(catalog, { requireComplete: true }).failures.includes(
    'release requires verified installed evidence: Linux:reinstall-rollback-cleanup (partially-verified)',
  ))
  rollback.state = 'hosted-verified'
  assert.ok(!inspectInstalledEvidenceCatalog(catalog, { requireComplete: true }).failures.some(
    (diagnostic: string) => diagnostic.includes('Linux:reinstall-rollback-cleanup'),
  ))
})

test('a baseline report cannot mark Linux rollback fully verified', async t => {
  const { catalog, directory, auditPath } = installEvidenceFixture(t)
  const { inspectInstalledEvidenceCatalog } = await import(pathToFileURL(auditPath).href)
  const linux = JSON.parse(readFileSync(join(root, 'scripts/ueli/evidence/installed-linux.json'), 'utf8'))
  linux.sourceCommit = 'a'.repeat(40)
  const { deb, appImage } = linux.installed
  for (const inventory of [deb.package, deb.reinstall.package, deb.rollback.recovered.package, appImage.package]) {
    inventory.assetCount = 66
  }
  const { launcherPreloadKeys } = JSON.parse(readFileSync(join(root, 'scripts/ueli/desktop-release-contract.json'), 'utf8')) as { launcherPreloadKeys: string[] }
  for (const renderer of [deb.renderer, appImage.renderer]) {
    renderer.launcher.csp = LAUNCHER_CSP
    renderer.launcher.apiKeys = launcherPreloadKeys
  }
  const recovery = deb.rollback
  const reference = 'scripts/ueli/evidence/fixture-linux.json'
  mkdirSync(dirname(join(directory, reference)), { recursive: true })
  const row = catalog.rows.find(({ id }: { id: string }) => id === 'Linux:reinstall-rollback-cleanup')
  const record = (report: unknown) => {
    const bytes = JSON.stringify(report)
    writeFileSync(join(directory, reference), bytes)
    row.evidence = {
      kind: 'checked-in-report', platform: 'linux', commit: linux.sourceCommit,
      version: linux.version, identity: linux.appId, result: linux.result, reference,
      reportSha256: createHash('sha256').update(bytes).digest('hex'),
    }
  }
  deb.rollback = { state: 'workflow-required' }
  record(linux)
  row.state = 'partially-verified'
  assert.deepEqual(inspectInstalledEvidenceCatalog(catalog).failures, [])
  for (const state of ['hosted-verified', 'local-verified']) {
    row.state = state
    assert.deepEqual(inspectInstalledEvidenceCatalog(catalog).failures, ['Linux rollback row lacks prior-package recovery evidence'])
  }
  deb.rollback = { ...recovery, state: 'workflow-required' }
  record(linux)
  assert.deepEqual(inspectInstalledEvidenceCatalog(catalog).failures, ['Linux rollback row lacks prior-package recovery evidence'])
  deb.rollback = recovery
  record(linux)
  assert.deepEqual(inspectInstalledEvidenceCatalog(catalog).failures, [])
})

test('an installed report checker invoked through a linked directory still rejects invalid evidence', t => {
  const { directory } = installEvidenceFixture(t)
  const linkedScripts = join(directory, 'linked-scripts')
  symlinkSync(join(directory, 'scripts'), linkedScripts, 'junction')
  const report = join(directory, 'invalid-report.json')
  writeFileSync(report, '{}')
  const result = spawnSync(process.execPath, [join(linkedScripts, 'check-installed-report.mjs'), report], { cwd: directory, encoding: 'utf8' })
  assert.equal(result.status, 1, result.stdout + result.stderr)
  assert.match(result.stderr, /installed report did not pass/u)
})

test('tagged releases build and upload both TUI archive formats', () => {
  const workflow = readFileSync(
    join(root, '.github', 'workflows', 'release.yml'),
    'utf8',
  ).replace(/\r\n?/g, '\n')

  assert.match(workflow, /name: macOS x64[\s\S]*?os: macos-15-intel[\s\S]*?node_arch: x64/u)
  assert.match(
    readFileSync(join(root, 'package.json'), 'utf8'),
    /"dist:mac:x64": "node scripts\/check-mac-architecture\.mjs x64/u,
  )
  assert.match(workflow, /run: node scripts\/build-tui\.mjs/)
  assert.match(workflow, /release\/tockteam-tui-\*\.tar\.gz/)
  assert.match(workflow, /release\/tockteam-tui-\*\.zip/)
  assert.match(workflow, /Windows packaging remains outside this release matrix[\s\S]+finite tar\.gz portable archive/u)
  assert.match(readFileSync(join(root, 'scripts', 'build-windows.mjs'), 'utf8'), /windows-portable-archive\.mjs[\s\S]+TockTeam-Desktop-\$\{version\}-x64\.tar\.gz/u)
  assert.match(workflow, /fetch-depth: 0/)
  assert.match(workflow, /fetch-tags: true/)
})

function macSigningStep() {
  const workflow = readFileSync(join(root, '.github', 'workflows', 'release.yml'), 'utf8').replace(/\r\n?/g, '\n')
  const label = '      - name: Sign and notarize macOS desktop distribution'
  const start = workflow.indexOf(label)
  assert.notEqual(start, -1, 'Tagged Mac packaging must use the Developer ID distribution mode')
  const nextStep = workflow.indexOf('\n      - name: ', start + label.length)
  assert.ok(nextStep > start)
  const step = workflow.slice(start, nextStep)
  const [configuration, script] = step.split('\n        run: |\n')
  assert.ok(configuration && script)
  return { workflow, configuration, script: script.replace(/^ {10}/gmu, '') }
}

test('tagged Mac builds sign and notarize both architectures before uploading', () => {
  const { workflow, configuration } = macSigningStep()
  assert.match(configuration, /if: matrix\.node_platform == 'darwin'/u)
  assert.match(configuration, /TOCKTEAM_MAC_DISTRIBUTION: '1'/u)
  const credentials = {
    CSC_LINK: 'MAC_CSC_LINK',
    CSC_KEY_PASSWORD: 'MAC_CSC_KEY_PASSWORD',
    APPLE_TEAM_ID: 'APPLE_TEAM_ID',
    APPLE_API_KEY_P8: 'APPLE_API_KEY_P8',
    APPLE_API_KEY_ID: 'APPLE_API_KEY_ID',
    APPLE_API_ISSUER: 'APPLE_API_ISSUER',
  }
  for (const [variable, secret] of Object.entries(credentials)) {
    const declaration = '          ' + variable + ': ${{ secrets.' + secret + ' }}'
    assert.ok(configuration.includes(declaration), variable)
    assert.equal(workflow.split(declaration).length, 2, variable)
  }
  const stage = workflow.slice(
    workflow.indexOf('      - name: Build and stage macOS desktop distribution'),
    workflow.indexOf('      - name: Sign and notarize macOS desktop distribution'),
  )
  assert.match(stage, /if: matrix\.node_platform == 'darwin'/u)
  assert.match(stage, /node scripts\/check-mac-architecture\.mjs "\$DSH_DESKTOP_NODE_ARCH"\n {10}pnpm run build\n {10}pnpm run build:dsh\n {10}pnpm run stage:dsh/u)
  assert.doesNotMatch(stage, /secrets\./u)
  assert.match(workflow, /name: Package Linux desktop distribution\n        if: matrix\.node_platform == 'linux'\n        run: pnpm run dist:linux/u)
  assert.ok(workflow.indexOf('Sign and notarize macOS desktop distribution') < workflow.indexOf('Verify packaged artifact version'))
  assert.ok(workflow.indexOf('Verify packaged artifact version') < workflow.indexOf('Upload release artifacts'))
})

test('tagged Mac packaging cleans up its private key on success and on failure', {
  skip: process.platform === 'win32' ? 'Requires the tagged Mac Bash runner' : false,
}, t => {
  const { script } = macSigningStep()
  const runnerTemp = mkdtempSync(join(tmpdir(), 'tockteam-release-workflow-'))
  t.after(() => rmSync(runnerTemp, { recursive: true, force: true }))
  const bin = join(runnerTemp, 'test commands')
  mkdirSync(bin)
  writeFileSync(join(bin, 'node'), '#!/bin/sh\nexec "$TEST_NODE" "$TEST_PACKAGER" "$@"\n', { mode: 0o700 })
  const stub = join(runnerTemp, 'packager.mjs')
  writeFileSync(stub, `import { readFileSync, statSync } from 'node:fs'
const key = process.env.APPLE_API_KEY
process.stdout.write(JSON.stringify({
  args: process.argv.slice(2),
  mode: statSync(key).mode & 0o777,
  keyMatches: readFileSync(key, 'utf8') === 'first fixture line\\nsecond fixture line\\n',
  rawKeyUnset: !Object.hasOwn(process.env, 'APPLE_API_KEY_P8'),
  distribution: process.env.TOCKTEAM_MAC_DISTRIBUTION,
}))
process.exitCode = Number(process.env.PACKAGER_EXIT)
`)
  const env = {
    PATH: `${bin}:/usr/bin:/bin`,
    RUNNER_TEMP: runnerTemp,
    TEST_NODE: process.execPath,
    TEST_PACKAGER: stub,
    TOCKTEAM_MAC_DISTRIBUTION: '1',
    CSC_LINK: 'test-certificate',
    CSC_KEY_PASSWORD: 'test-password',
    APPLE_TEAM_ID: 'TESTTEAM01',
    APPLE_API_KEY_P8: 'first fixture line\nsecond fixture line',
    APPLE_API_KEY_ID: 'TESTKEY001',
    APPLE_API_ISSUER: 'test-issuer',
  }
  const files = readdirSync(runnerTemp)
  for (const [arch, exit] of [['arm64', '0'], ['x64', '0'], ['x64', '7']]) {
    const result = spawnSync('/bin/bash', ['-c', script], {
      env: { ...env, DSH_DESKTOP_NODE_ARCH: arch, PACKAGER_EXIT: exit },
      encoding: 'utf8',
    })
    assert.equal(result.status, Number(exit), result.stderr)
    assert.deepEqual(JSON.parse(result.stdout), {
      args: ['scripts/build-mac.mjs', arch],
      mode: 0o600,
      keyMatches: true,
      rawKeyUnset: true,
      distribution: '1',
    })
    assert.deepEqual(readdirSync(runnerTemp), files)
  }
  const missing = spawnSync('/bin/bash', ['-c', script], {
    env: { ...env, DSH_DESKTOP_NODE_ARCH: 'arm64', CSC_KEY_PASSWORD: '' },
    encoding: 'utf8',
  })
  assert.equal(missing.status, 1)
  assert.equal(missing.stdout, '')
  assert.match(missing.stderr, /Missing macOS release credential CSC_KEY_PASSWORD/u)
  assert.deepEqual(readdirSync(runnerTemp), files)
})
