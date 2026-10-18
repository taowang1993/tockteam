// Private Playwright artifact setup; app launch and cleanup stay with extended_display.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { resolvePlaywrightBinding } from './capture-tocktutor.mjs'

export function primeGraphPlaywrightBinding(playwrightModule, outputRoot) {
  assert.equal(fs.realpathSync.native(outputRoot), outputRoot, 'Artifact parent must be canonical')
  const parent = fs.lstatSync(outputRoot, { bigint: true })
  assert.ok(parent.isDirectory() && parent.uid === BigInt(process.getuid()) && (parent.mode & 0o777n) === 0o700n, 'Use an owned 0700 artifact parent')
  const loaded = new Set(Object.keys(createRequire(import.meta.url).cache)), temporaryRoot = join(outputRoot, 'playwright-temp')
  fs.mkdirSync(temporaryRoot, { mode: 0o700 })
  const original = process.env.TMPDIR
  try {
    // Chromium captures its artifact prefix at first import; restore the caller's temp base afterward.
    process.env.TMPDIR = temporaryRoot
    const binding = resolvePlaywrightBinding(playwrightModule)
    const core = dirname(binding.proof.bindings.find(item => item.name === 'playwright-core').path)
    assert.ok(!loaded.has(binding.proof.modulePath) && ![...loaded].some(path => path.startsWith(`${core}${sep}`)), 'Playwright binding must be cold before artifact initialization')
    return binding
  } finally {
    if (original === undefined) delete process.env.TMPDIR
    else process.env.TMPDIR = original
  }
}

async function main() {
  const { values } = parseArgs({ options: { plan: { type: 'string' } } })
  assert.ok(values.plan, 'Supply the fresh owned capture --plan')
  const plan = JSON.parse(fs.readFileSync(values.plan, 'utf8'))
  const { runGraphQueryProof, validateGraphOwnedStatus } = await import('./tocktutor-graph-queries-proof.mjs')
  validateGraphOwnedStatus(plan)
  primeGraphPlaywrightBinding(plan.playwrightModule, plan.privateRoot)
  const proof = await runGraphQueryProof(plan)
  console.log(JSON.stringify({ checksPassed: proof.checksPassed, failure: proof.failure, captures: proof.captures.length, cleanupPending: true, publication: false }))
  if (!proof.checksPassed) process.exitCode = 1
}
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error); process.exitCode = 1 })
