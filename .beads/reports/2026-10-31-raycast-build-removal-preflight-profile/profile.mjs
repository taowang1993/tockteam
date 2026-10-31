import { spawn } from 'node:child_process'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statfsSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { createUserRaycastBuildWorkspaceStore } from '/Users/taowang/projects/tockteam/src/user-raycast-build-workspaces.ts'
import { createUserRaycastBuildRecoveryOwner } from '/Users/taowang/projects/tockteam/src/user-raycast-build-recovery-owner.ts'
const repo = '/Users/taowang/projects/tockteam', require = createRequire(join(repo, 'package.json')), { buildSync } = require('esbuild')
const variant = process.argv[2]; if (!['large','within'].includes(variant)) throw Error('Select a fixed profile case');
const dataFiles = variant === 'large' ? 99935 : 5000;
const output = '/Users/taowang/Documents/Codex/2026-10-30/read/work/build-removal-preflight-profile-' + variant + '.json'
if (existsSync(output)) throw Error('Refusing to overwrite profile receipt')
const disk = statfsSync(tmpdir(), { bigint: true })
if (disk.bavail * disk.bsize < 1_073_741_824n) throw Error('Private profile needs at least one GiB free')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim()
if (head !== '88a6951c3b0637edc945965d7a8eeeacae5d7199') throw Error('Unexpected benchmark checkpoint')
const build = buildSync({ absWorkingDir: repo, entryPoints: [join(repo, 'src/user-raycast-build-recovery-worker.ts')], bundle: true, write: false,
  platform: 'node', format: 'esm', target: 'node24', metafile: true })
const paths = [...new Set([...Object.keys(build.metafile.inputs).map(file => resolve(repo, file)), join(repo, 'src/user-raycast-build-recovery-owner.ts'), join(repo, 'scripts/trusted-raycast-process.mjs')])]
const pins = paths.map(file => ({ file, bytes: readFileSync(file), sha256: hash(readFileSync(file)) }))
const base = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-removal-worstcase-'))), baseStat = lstatSync(base, { bigint: true })
const root = join(base, 'fixture.noindex'); mkdirSync(root, { mode: 0o700 })
const registryRoot = join(root, 'registry'), temporaryRoot = join(root, 'temporary'), workerPath = join(root, 'build-recovery-worker.mjs')
mkdirSync(temporaryRoot, { mode: 0o700 }); writeFileSync(workerPath, build.outputFiles[0].contents, { flag: 'wx', mode: 0o600 })
const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
const lease = store.create({ digest: 'c'.repeat(64), command: 'run', title: 'Private Worst-Case Build Removal' })
let owner, claim, duration, timer, captured, cleaned = false, probeQueries = 0
const children = [], controller = new AbortController(), began = performance.now()
const report = { kind: 'private-first-party-removal-preflight-profile', variant, expectedOutcome: variant === 'large' ? 'preserved' : 'removed', head, node: process.version, shape: { entries: dataFiles + 65, depth: 64, directories: 64, filesIncludingMarker: dataFiles + 1 },
  workerSha256: hash(build.outputFiles[0].contents), pins: pins.map(({ file, sha256, bytes }) => ({ file, sha256, bytes: bytes.length })), outcome: 'not-run', errors: [] }
process.once('SIGINT', () => controller.abort()); process.once('SIGTERM', () => controller.abort())
try {
  let deepest = lease.workspace
  for (let depth = 1; depth < 64; depth++) { deepest = join(deepest, 'd'); mkdirSync(deepest, { mode: 0o700 }) }
  for (let index = 0; index < dataFiles; index++) {
    writeFileSync(join(deepest, `file-${index.toString().padStart(6, '0')}`), 'x', { flag: 'wx', mode: 0o600 })
    if (index % 20000 === 0) console.log(JSON.stringify({ phase: 'creating-private-fixture', files: index, milliseconds: performance.now() - began }))
  }
  lease.release(); report.creationMilliseconds = performance.now() - began
  claim = store.claimRecovery(store.inspectRecovery(lease.id))
  owner = createUserRaycastBuildRecoveryOwner({ nodePath: process.execPath, workerPath, registryRoot, temporaryRoot, store, milliseconds: 30000,
    probe: () => { probeQueries++; throw Error('Released no-tool fixture must not query a recorded PID') },
    launch: (file, args, options) => {
      const child = spawn(file, args, options), tracked = { child, closed: false }; children.push(tracked)
      child.once('close', () => { tracked.closed = true }); return child
    } })
  const started = performance.now()
  timer = setInterval(() => console.log(JSON.stringify({ phase: 'removing-private-fixture', milliseconds: performance.now() - started })), 5000)
  try { const result = await owner.remove(claim, controller.signal); captured = result; report.outcome = result.state; report.reason = result.state === 'preserved' ? result.reason : null }
  catch (error) { report.outcome = 'unknown'; report.errors.push(String(error)) }
  finally { clearInterval(timer); duration = performance.now() - started; await owner.close() }
  report.removalMilliseconds = duration; report.probeQueries = probeQueries
  const intent = JSON.parse(readFileSync(join(registryRoot, `recovery-actor-${lease.id}`, 'intent.json'), 'utf8'))
  const holding = join(temporaryRoot, `tockteam-raycast-quarantine-v1-${lease.id}-${intent.id}`), movedRoot = join(holding, 'workspace')
  const remainingPath = existsSync(lease.workspace) ? deepest : join(movedRoot, relative(lease.workspace, deepest))
  report.sourcePresent = existsSync(lease.workspace); report.holdingPresent = existsSync(holding)
  report.remainingDeepestEntries = existsSync(remainingPath) ? readdirSync(remainingPath).length : 0
  report.actorStopped = existsSync(join(registryRoot, `recovery-actor-${lease.id}`, 'stopped.json'))
  report.result = captured ?? null;
  if (captured?.state === 'preserved') { claim.assertUnmoved(); report.completionGuard = 'unmoved'; }
  else if (captured?.state === 'removed') { claim.assertRemoved(); report.completionGuard = 'removed'; }
} finally {
  clearInterval(timer)
  if (owner) await owner.close()
  report.children = children.map(({ child, closed }) => ({ pid: child.pid, closed, exitCode: child.exitCode, signalCode: child.signalCode }))
  if (children.some(({ closed }) => !closed)) throw Error('Preserving private fixture: an owned worker has not closed')
  for (const pin of pins) if (!readFileSync(pin.file).equals(pin.bytes)) throw Error('Benchmark input changed during the owned run')
  const current = lstatSync(base, { bigint: true })
  if (current.dev !== baseStat.dev || current.ino !== baseStat.ino || current.birthtimeNs !== baseStat.birthtimeNs || current.uid !== baseStat.uid || current.mode !== baseStat.mode) throw Error('Preserving replaced private profile root')
  rmSync(base, { recursive: true, force: true }); cleaned = !existsSync(base)
  report.fixtureCleaned = cleaned; report.inputsUnchanged = true; report.elapsedMilliseconds = performance.now() - began;
  report.expectationMet = report.outcome === report.expectedOutcome && report.actorStopped === true && (variant === 'large' ? report.sourcePresent === true && report.holdingPresent === false && report.remainingDeepestEntries === dataFiles : report.sourcePresent === false && report.holdingPresent === false);
  if (!report.expectationMet) process.exitCode = 1
  writeFileSync(output, JSON.stringify(report, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  console.log(JSON.stringify({ phase: 'complete', outcome: report.outcome, removalMilliseconds: duration, fixtureCleaned: cleaned, children: report.children }))
}
