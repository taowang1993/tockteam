import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { validateInstalledBaselineRun } from '../scripts/check-installed-baseline-run.mjs'

const workflow = readFileSync(new URL('../.github/workflows/tocklauncher-installed.yml', import.meta.url), 'utf8')

function installedBaselineDownloadShell() {
  const step = workflow.split('      - name: Download the preserved prior Linux package')[1]?.split('      - name: Build and install disposable deb/AppImage artifacts')[0]
  assert.ok(step, 'installed evidence workflow must retain the prior Linux package download step')
  const marker = '        run: |\n'
  const body = step.slice(step.indexOf(marker) + marker.length)
  return body.split('\n').map(line => line.startsWith('          ') ? line.slice(10) : line).join('\n').trimEnd()
}

function runBaselineSelection(metadata) {
  const root = mkdtempSync(join(tmpdir(), 'installed-baseline-run-'))
  try {
    const bin = join(root, 'bin')
    const priorDir = join(root, 'prior')
    const metadataPath = join(root, 'run.json')
    const outputPath = join(root, 'github-output')
    const callsPath = join(root, 'gh-calls.jsonl')
    mkdirSync(bin)
    writeFileSync(metadataPath, JSON.stringify(metadata))

    const fakeGh = [
      '#!/usr/bin/env node',
      "import { appendFileSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';",
      "import { join } from 'node:path';",
      'const args = process.argv.slice(2);',
      "appendFileSync(process.env.MOCK_GH_CALLS, JSON.stringify(args) + '\\n');",
      "if (args[0] === 'run' && args[1] === 'view') { const metadata = JSON.parse(readFileSync(process.env.MOCK_GH_METADATA, 'utf8')); if (args.includes('--jq') && args[args.indexOf('--jq') + 1] === '.conclusion') process.stdout.write(metadata.conclusion + '\\n'); else { const fields = args[args.indexOf('--json') + 1].split(','); const result = Object.fromEntries(fields.map(field => [field, metadata[field]])); process.stdout.write(JSON.stringify(result) + '\\n'); } process.exit(0); }",
      "if (args[0] === 'api') { process.stdout.write(process.env.MOCK_WORKFLOW_ID + '\\n'); process.exit(0); }",
      "if (args[0] === 'run' && args[1] === 'download') { const dir = args[args.indexOf('--dir') + 1]; mkdirSync(dir, {recursive: true}); writeFileSync(join(dir, 'marker.deb'), 'HARMLESS MARKER; NEVER EXECUTE'); process.exit(0); }",
      "process.stderr.write('unexpected fake gh invocation: ' + args.join(' ') + '\\n'); process.exit(2);",
    ].join('\n')
    const ghPath = join(bin, 'gh')
    writeFileSync(ghPath, fakeGh)
    chmodSync(ghPath, 0o755)

    // macOS ships Bash 3.2, which lacks mapfile. This compatibility function
    // exercises the workflow's existing NUL-delimited path collection without
    // changing the source stanza or requiring a local shell install.
    const mapfileCompatibility = 'mapfile() { local delimiter="$2" array_name="$3" value; while IFS= read -r -d "$delimiter" value; do eval "$array_name+=(\\"$value\\")"; done; }'
    const result = spawnSync('/bin/bash', ['-c', `${mapfileCompatibility}\n${installedBaselineDownloadShell()}`], {
      encoding: 'utf8',
      timeout: 10_000,
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        GITHUB_REPOSITORY: 'example/tockteam',
        PRIOR_RUN_ID: '12345',
        PRIOR_DIR: priorDir,
        PRIOR_RUN_METADATA: join(root, 'queried-run.json'),
        GITHUB_OUTPUT: outputPath,
        MOCK_GH_METADATA: metadataPath,
        MOCK_GH_CALLS: callsPath,
        MOCK_WORKFLOW_ID: '4242',
      },
    })
    const calls = exists(callsPath) ? readFileSync(callsPath, 'utf8').trim().split('\n').filter(Boolean).map(line => JSON.parse(line)) : []
    const downloaded = calls.some(args => args[0] === 'run' && args[1] === 'download')
    const marker = exists(join(priorDir, 'marker.deb')) ? readFileSync(join(priorDir, 'marker.deb'), 'utf8') : undefined
    const output = exists(outputPath) ? readFileSync(outputPath, 'utf8') : undefined
    return { result, calls, downloaded, marker, output }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

function exists(path) {
  try { readFileSync(path); return true } catch { return false }
}

test('the rollback baseline rejects successful PR and other-workflow runs before downloading artifacts', () => {
  for (const [label, metadata] of [
    ['pull request run', { conclusion: 'success', event: 'pull_request', workflowDatabaseId: 4242, workflowName: 'TockLauncher Installed Evidence', headBranch: 'refs/pull/12/merge' }],
    ['different workflow', { conclusion: 'success', event: 'workflow_dispatch', workflowDatabaseId: 9999, workflowName: 'Untrusted Workflow', headBranch: 'main' }],
  ]) {
    const { result, downloaded } = runBaselineSelection(metadata)
    assert.notEqual(result.status, 0, `${label} should fail validation: ${result.stderr}`)
    assert.equal(downloaded, false, `${label} must be rejected before gh run download`)
  }
})

test('the rollback baseline accepts one marker artifact from a successful installed-evidence dispatch run', () => {
  const { result, calls, downloaded, marker, output } = runBaselineSelection({
    conclusion: 'success',
    event: 'workflow_dispatch',
    workflowDatabaseId: 4242,
    workflowName: 'TockLauncher Installed Evidence',
    headBranch: 'release/0.1',
  })
  assert.equal(result.status, 0, result.stderr)
  assert.equal(downloaded, true)
  assert.equal(calls.filter(args => args[0] === 'run' && args[1] === 'download').length, 1)
  assert.deepEqual(calls.find(args => args[0] === 'api'), ['api', 'repos/example/tockteam/actions/workflows/tocklauncher-installed.yml', '--jq', '.id'])
  assert.equal(marker, 'HARMLESS MARKER; NEVER EXECUTE')
  assert.match(output ?? '', /path=.*marker\.deb/u)
})

test('the pure baseline validator fails closed on malformed or non-trusted run metadata', () => {
  const valid = { conclusion: 'success', event: 'workflow_dispatch', workflowDatabaseId: 4242 }
  assert.equal(validateInstalledBaselineRun(valid, '4242'), true)
  for (const metadata of [
    null,
    [],
    { ...valid, conclusion: 1 },
    { ...valid, conclusion: 'failure' },
    { ...valid, event: 'pull_request' },
    { ...valid, workflowDatabaseId: '4242' },
    { ...valid, workflowDatabaseId: 0 },
    { ...valid, extra: true },
  ]) assert.throws(() => validateInstalledBaselineRun(metadata, '4242'), /Invalid installed-evidence baseline run/u)
  assert.throws(() => validateInstalledBaselineRun(valid, 'not-a-number'), /expected workflow ID/u)
})
