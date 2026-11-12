import fs from 'node:fs'
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { execFileSync } from 'node:child_process'

const stage = '/Users/taowang/Documents/Codex/2026-10-31/read/work/installation-main-display.noindex-attempt9.JCWoEw'
const recipeBytes = fs.readFileSync(stage + '/launch-inputs-bound.json')
assert.equal(hash('sha256', recipeBytes), 'b23dd67722c08dd42ac0baed8f5516b579effb1d27a26062ab9c79db1cd0c680')
const recipe = JSON.parse(recipeBytes), deadline = Date.now() + 12 * 60 * 1000
const guardStage = () => {
  assert.equal(fs.realpathSync(stage), stage)
  const stat = fs.lstatSync(stage)
  for (const key of ['dev', 'ino', 'uid', 'mode']) assert.equal(stat[key], recipe.stageIdentity[key])
}
const checkPins = () => {
  guardStage()
  const git = args => execFileSync('/usr/bin/git', args, { cwd: '/Users/taowang/projects/tockteam', encoding: 'utf8', timeout: 5000 })
  assert.equal(git(['rev-parse', 'HEAD']).trim(), recipe.head)
  assert.equal(git(['status', '--porcelain']), '')
  assert.equal(recipe.rg.path, '/Users/taowang/Applications/ChatGPT.app/Contents/Resources/codex-cli/codex-path/rg')
  assert.equal(recipe.rg.physical, '/Users/taowang/Applications/ChatGPT.app/Contents/Resources/codex-cli/codex-path/rg')
  for (const pin of [...recipe.code, recipe.node, recipe.electron, recipe.electronManifest, ...recipe.playwrightPins, recipe.rg]) {
    assert.equal(fs.realpathSync(pin.path), pin.physical)
    const fd = fs.openSync(pin.physical, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
    try {
      const stat = fs.fstatSync(fd)
      for (const key of ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeMs', 'ctimeMs']) assert.equal(stat[key], pin.identity[key], pin.path)
      assert.equal(hash('sha256', fs.readFileSync(fd)), pin.sha256, pin.path)
    } finally { fs.closeSync(fd) }
  }
}
const securityRows = () => execFileSync('/bin/ps', ['-axo', 'pid=,lstart=,command='], { encoding: 'utf8', timeout: 2000, maxBuffer: 2 * 1024 * 1024 }).split('\n').filter(line => /\/SecurityAgent(?:\s|$)/u.test(line))
checkPins()
const { spawnOwnedChild, stopOwnedChild, watchTrackedChild, hasOwnedChildRetired } = await import('/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs')
const { superviseMainDisplayCapture } = await import('/Users/taowang/projects/tockteam/scripts/tocktutor-main-display-proof.mjs')
const initialSecurity = new Set(securityRows()), errors = []
let child, stopWatching, closed, stopping, stdout = '', stderr = '', stdoutBytes = 0, stderrBytes = 0, outputExceeded = false, status, securityAgentAppeared = false
const stop = () => stopping ??= (async () => {
  if (!child) return
  if (stopWatching) await stopWatching(1000)
  else await stopOwnedChild(child, 1000, true)
  assert.equal(hasOwnedChildRetired(child, { group: true }), true)
})()
const inspect = () => {
  assert.ok(Date.now() < deadline, 'Outer installation proof deadline exceeded')
  assert.equal(outputExceeded, false, 'Outer installation proof output exceeded its bound')
  const fresh = securityRows().filter(row => !initialSecurity.has(row))
  if (fresh.length) {
    if (!securityAgentAppeared) errors.push({ phase: 'SecurityAgent', rows: fresh, at: new Date().toISOString() })
    securityAgentAppeared = true
    throw Error('SecurityAgent appeared; retiring the owned proof')
  }
}
try {
  const env = { HOME: process.env.HOME, PATH: '/Users/taowang/Applications/ChatGPT.app/Contents/Resources/codex-cli/codex-path:/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1', JITI_FS_CACHE: 'false' }
  assert.equal(env.HOME, '/Users/taowang')
  child = spawnOwnedChild(recipe.node.physical, recipe.args, { cwd: '/Users/taowang/projects/tockteam', env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
  stopWatching = watchTrackedChild(child)
  child.stdout.on('data', chunk => { if (outputExceeded) return; stdoutBytes += chunk.length; if (stdoutBytes > 1024 * 1024) { outputExceeded = true; return }; stdout += chunk; process.stdout.write(chunk) })
  child.stderr.on('data', chunk => { if (outputExceeded) return; stderrBytes += chunk.length; if (stderrBytes > 1024 * 1024) { outputExceeded = true; return }; stderr += chunk })
  closed = new Promise((resolve, reject) => { child.once('error', reject); child.once('close', (code, signal) => { status = { code, signal }; resolve(status) }) })
  void closed.catch(() => {})
  await superviseMainDisplayCapture({ capture: () => closed, inspect, stop, cleanup: stop })
  assert.equal(status.code, 0, stderr || stdout.slice(-5000))
  assert.equal(status.signal, null)
} catch (error) { errors.push({ phase: 'run', error: error.stack ?? String(error) }) }
finally {
  try { await stop() } catch (error) { errors.push({ phase: 'stop', error: error.stack ?? String(error) }) }
  try { inspect(); checkPins() } catch (error) { errors.push({ phase: 'terminal', error: error.stack ?? String(error) }) }
  guardStage()
  const result = { recipeSHA: hash('sha256', recipeBytes), status, ownedGroupRetired: !!child && hasOwnedChildRetired(child, { group: true }), securityAgentAppeared, errors, stdout, stderr, normalAppExitVerified: false, wholeGoalComplete: false }
  fs.writeFileSync(stage + '/actual-outer-result.json', JSON.stringify(result, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  console.log(JSON.stringify({ phase: 'outer-terminal', code: status?.code, retired: result.ownedGroupRetired, errors: errors.length, result: stage + '/actual-outer-result.json' }))
  if (errors.length || !result.ownedGroupRetired) process.exitCode = 1
}
