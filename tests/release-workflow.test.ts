import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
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

test('CI and installed checks redirect only the two unavailable submodules during recursive checkout', () => {
  for (const name of ['ci.yml', 'tocklauncher-installed.yml']) {
    const workflow = readFileSync(join(root, '.github', 'workflows', name), 'utf8').replace(/\r\n?/gu, '\n')
    const steps = workflow.split(/^      - name: /mu).slice(1).filter(step => step.includes('uses: actions/checkout@'))
    assert.equal(steps.length, 3, name)
    for (const [index, step] of steps.entries()) {
      assert.match(step, /submodules: recursive/u)
      assert.ok(step.includes(index === 0 ? 'env: &submoduleMirrors' : 'env: *submoduleMirrors'), name)
    }
    const entries = [...workflow.matchAll(/^          (GIT_CONFIG_\w+): (.+)$/gmu)]
    assert.equal(entries.length, 5)
    const env = Object.fromEntries(entries.map(([, key, value]) => [key!, value!.replaceAll("'", '')]))
    for (const [path, target] of [
      ['ccch1mneyyy/dsh-TUI', 'Ebony-Vinyl/dsh-TUI'],
      ['ccch1mneyyy/dsh-auth', 'Nagi-ovo/dsh-auth'],
      ['ccch1mneyyy/other', 'ccch1mneyyy/other'],
      ['T-Auto/dsh-ecosystem-spec', 'T-Auto/dsh-ecosystem-spec'],
    ]) {
      // --get-url resolves Git's URL rules without any network access.
      const git = spawnSync('git', ['ls-remote', '--get-url', 'https://github.com/' + path + '.git'], {
        env: { ...process.env, ...env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: process.platform === 'win32' ? 'NUL' : '/dev/null' },
        encoding: 'utf8',
      })
      assert.equal(git.status, 0, git.stderr)
      assert.equal(git.stdout.trim(), 'https://github.com/' + target + '.git')
    }
  }
})

test('Nix CI uses the checked-out source archives before building fixed-output packages', () => {
  const workflow = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8')
  const nix = workflow.slice(workflow.indexOf('  nix:'), workflow.indexOf('  runtime:'))
  const prepare = nix.slice(nix.indexOf('      - name: Install Nix'), nix.indexOf('nix build '))
  assert.match(prepare, /for module in upstream\/dsh-TUI upstream\/dsh-TUI\/dsh-auth; do/u)
  assert.match(prepare, /git -C "\$module" archive --format=tar HEAD/u)
  assert.match(prepare, /nix-store --add-fixed --recursive sha256 "\$source"/u)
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
  assert.match(core, /node-version: 24\.20\.0/u)
  assert.match(core, /run: pnpm run build\n[\s\S]+run: node scripts\/prepare-core-tests\.mjs\n[\s\S]+name: Run tests/u)
  assert.match(core, /name: Run tests with root-suite coverage\n        if: matrix\.name == 'Linux x64'\n        timeout-minutes: 45\n        run: pnpm run test:coverage/u)
  assert.match(core, /^    timeout-minutes: 75$/mu)
  assert.match(core, /name: Run tests\n        if: matrix\.name != 'Linux x64'\n        timeout-minutes: 60\n        env:\n          NODE_COMPILE_CACHE: \$\{\{ runner\.temp \}\}\/core-compile-cache\n        run: node scripts\/ci-root-tests\.mjs/u)
  assert.equal((core.match(/NODE_COMPILE_CACHE:/gu) ?? []).length, 1, 'Linux coverage must keep normal compilation')
  assert.match(core, /uses: actions\/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02 # v4\.6\.2/u)
  assert.match(core, /name: root-suite-coverage\n          path: coverage\/lcov\.info\n          if-no-files-found: error\n          retention-days: 7/u)
})

test('every root test has a CI host, including native Cache and the staged Graph check', async () => {
  // @ts-expect-error The CI runner is a standalone Node script.
  const { rootTestFiles } = await import('../scripts/ci-root-tests.mjs')
  const { readdirSync } = await import('node:fs')
  const all = readdirSync(join(root, 'tests')).filter(file => file.endsWith('.test.ts')).sort()
  const arm: string[] = rootTestFiles('darwin', 'arm64')
  const linux: string[] = rootTestFiles('linux', 'x64')
  const windows: string[] = rootTestFiles('win32', 'x64')
  const intel: string[] = rootTestFiles('darwin', 'x64')
  const staged = ['tocktutor-graph-validation-contrast.test.ts', 'user-raycast-detail-proof.test.ts', 'user-raycast-detail-markdown-proof.test.ts']
  assert.deepEqual([...arm, ...staged].sort(), all)
  for (const suite of [arm, linux, windows, intel]) {
    assert.ok(suite.includes('user-raycast-selected-text.test.ts'))
    assert.ok(suite.includes('launcher-file-search.test.ts'))
    assert.ok(suite.includes('launcher-result-images-renderer.test.ts'))
    for (const file of ['user-raycast-toast-api', 'user-raycast-window-channel', 'user-raycast-form-ipc', 'user-raycast-svg-model', 'user-raycast-date-expression', 'user-raycast-finder-selection-reader', 'raycast-system-url-delivery-mode']) {
      assert.ok(suite.includes(file + '.test.ts'), file)
    }
    for (const file of staged) assert.equal(suite.includes(file), false)
    for (const file of ['raycast-owned-preference-picker-preparation', 'raycast-preference-picker-prelaunch', 'raycast-preference-picker-stage-lifecycle', 'user-raycast-main-display-proof', 'user-raycast-native-interaction-proof']) {
      assert.equal(suite.includes(file + '.test.ts'), suite === arm || suite === intel, file)
    }
    assert.equal(suite.includes('user-raycast-durable-cache.test.ts'), suite === arm)
    assert.equal(suite.includes('user-raycast-action-image-boundaries.test.ts'), suite !== windows)
  }
  const workflow = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8')
  assert.match(workflow, /run: pnpm run stage:dsh[\s\S]*run: node --test tests\/user-raycast-detail-proof\.test\.ts tests\/user-raycast-detail-markdown-proof\.test\.ts/u)
  assert.match(workflow, /run: pnpm run stage:dsh[\s\S]*xvfb-run -a node --test tests\/tocktutor-graph-validation-contrast\.test\.ts/u)
})

test('Mac CPU, native compiler and SQLite recovery probes run alone without dropping or duplicating tests', async () => {
  // @ts-expect-error The CI runner is a standalone Node script.
  const { rootTestFiles, rootTestBatches } = await import('../scripts/ci-root-tests.mjs')
  for (const [platform, arch, concurrency] of [
    ['darwin', 'arm64', 3], ['darwin', 'x64', 2], ['win32', 'x64', 4], ['linux', 'x64', 4],
  ] as const) {
    const batches: { concurrency: number; files: string[] }[] = rootTestBatches(platform, arch)
    assert.deepEqual(batches.flatMap(batch => batch.files).sort(), rootTestFiles(platform, arch))
    assert.equal(Math.max(...batches.map(batch => batch.concurrency)), concurrency)
    const coverage = rootTestBatches(platform, arch, { coverage: true })
    assert.equal(coverage.length, 1, 'A second Node process would overwrite the first coverage report')
    assert.equal(coverage[0].concurrency, concurrency)
    assert.deepEqual(coverage[0].files, rootTestFiles(platform, arch))
    if (platform !== 'darwin') {
      assert.equal(batches.length, 1)
      continue
    }
    const isolated = batches.filter(batch => batch.concurrency === 1).flatMap(batch => batch.files)
    assert.ok(isolated.includes('historical-runner.test.ts'))
    assert.ok(isolated.includes('user-raycast-menu-build.test.ts'))
    assert.ok(isolated.includes('user-raycast-menu-idle-main.test.ts'))
    assert.ok(isolated.includes('user-raycast-window-proof.test.ts'))
    assert.ok(isolated.includes('user-raycast-roster-benchmark.test.ts'))
    assert.ok(isolated.includes('user-raycast-clipboard-write-native.test.ts'))
    assert.ok(isolated.includes('user-raycast-command-owner-runtime.test.ts'))
    assert.ok(isolated.includes('user-raycast-cross-command.test.ts'))
    assert.ok(isolated.includes('user-raycast-form-persistence.test.ts'))
    assert.ok(isolated.includes('user-raycast-file-picker-mac.test.ts'))
    assert.equal(isolated.includes('user-raycast-durable-cache.test.ts'), arch === 'arm64')
  }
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

test('only the exact historical macOS report can use its older launcher contract', async t => {
  const { catalog, directory, auditPath } = installEvidenceFixture(t)
  const { inspectInstalledEvidenceCatalog } = await import(pathToFileURL(auditPath).href)
  const contents = readFileSync(join(root, 'tests/fixtures/installed-evidence/macos-a6326d27.json'))
  const report = JSON.parse(contents.toString())
  const reference = 'scripts/ueli/evidence/historical-macos.json'
  const path = join(directory, reference)
  mkdirSync(dirname(path), { recursive: true })
  writeFileSync(path, contents)
  const row = catalog.rows.find(({ id }: { id: string }) => id === 'macOS:artifact-build')
  row.state = 'hosted-verified'
  row.evidence = {
    kind: 'checked-in-report', platform: 'darwin', commit: report.sourceCommit,
    version: report.version, identity: report.appId, result: report.result, reference,
    reportSha256: createHash('sha256').update(contents).digest('hex'),
  }
  assert.deepEqual(inspectInstalledEvidenceCatalog(catalog).failures, [])
  const assertCurrentContract = (failures: string[]) => {
    assert.ok(failures.some(message => message.includes('launcher asset inventory is incomplete')))
    assert.ok(failures.some(message => message.includes('renderer security boundary differs')))
    assert.ok(failures.some(message => message.includes('renderer bridge differs')))
  }
  row.evidence.reportSha256 = 'b'.repeat(64)
  const wrongPin: string[] = inspectInstalledEvidenceCatalog(catalog).failures
  assertCurrentContract(wrongPin)
  assert.ok(wrongPin.some(message => message.includes('report hash differs')))

  // A matching digest for re-encoded bytes cannot grant the historical exception.
  const modified = JSON.stringify(report)
  writeFileSync(path, modified)
  row.evidence.reportSha256 = createHash('sha256').update(modified).digest('hex')
  const rehashed: string[] = inspectInstalledEvidenceCatalog(catalog).failures
  assertCurrentContract(rehashed)
  assert.ok(!rehashed.some(message => message.includes('report hash differs')))
})

test('a baseline report cannot mark Linux rollback fully verified', async t => {
  const { catalog, directory, auditPath } = installEvidenceFixture(t)
  const { inspectInstalledEvidenceCatalog } = await import(pathToFileURL(auditPath).href)
  const linux = JSON.parse(readFileSync(join(root, 'scripts/ueli/evidence/installed-linux.json'), 'utf8'))
  linux.sourceCommit = 'a'.repeat(40)
  const { deb, appImage } = linux.installed
  if (deb.rollback.recovered.package !== undefined) {
    // Adapt the historical inventory fixture when testing a different source commit.
    for (const inventory of [deb.package, deb.reinstall.package, deb.rollback.recovered.package, appImage.package]) {
      inventory.assetCount = 66
    }
    const { launcherPreloadKeys } = JSON.parse(readFileSync(join(root, 'scripts/ueli/desktop-release-contract.json'), 'utf8')) as { launcherPreloadKeys: string[] }
    for (const renderer of [deb.renderer, appImage.renderer]) {
      renderer.launcher.csp = LAUNCHER_CSP
      renderer.launcher.apiKeys = launcherPreloadKeys
    }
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
