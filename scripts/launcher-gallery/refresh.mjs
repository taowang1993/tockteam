// Run from the checkout with Node 24+, the prepared DSH runtime, Playwright and playwright-cli.
// Default is a disposable rehearsal. --write updates only the local reference after validation.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { buildGallery, digest, gallery, root } from './build.mjs'
import { capture } from './capture.mjs'
import { publish } from './publish.mjs'
import { verifyGallery } from './verify.mjs'

const { values: options } = parseArgs({ options: {
  write: { type: 'boolean' }, report: { type: 'string' }, 'native-dir': { type: 'string' },
} })
const controller = new AbortController()
for (const signal of ['SIGINT','SIGTERM']) process.once(signal, () => controller.abort())
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', timeout: 15000 }).trim()
const prior = digest(await readFile(join(gallery, 'tocklauncher.html')))
if (options.write) assert.equal(git('status', '--porcelain', '--', '.agents/uiux/tocklauncher'), '', 'Gallery has local edits')
const date = new Date().toLocaleDateString('sv-SE')
const reports = join(root, '.beads/reports')
if (options.report) {
  assert.match(options.report, /^\d{4}-\d\d-\d\d-[a-z0-9-]+$/u)
  assert.ok(!existsSync(join(reports, options.report)), 'Choose a new evidence directory')
}

async function saveEvidence(dir, verification, result) {
  const target = join(reports, options.report)
  const staging = await mkdtemp(join(reports, '.pending-launcher-'))
  const { files, states, receipts, html } = result
  try {
    for (const [key, shot] of Object.entries(verification.proof)) {
      const bytes = await readFile(join(dir, key + '.png'))
      assert.equal(digest(bytes), shot.sha256)
      await writeFile(join(staging, key + '.png'), bytes, { flag: 'wx' })
    }
    const record = {
      source: git('rev-parse', 'HEAD'), gallerySHA256: digest(html), verification, receipts,
      samples: states.map(({ id, group, command, now, captured, preview }) => ({
        id, group, command, preview, captured: captured ?? date,
        images: Object.fromEntries(Object.entries(now).map(([mode, path]) => [mode, files.get(path)])),
      })),
    }
    await writeFile(join(staging, 'proof.json'), JSON.stringify(record, null, 2) + '\n', { flag: 'wx' })
    assert.ok(!existsSync(target))
    await rename(staging, target)
  } catch (error) {
    await rm(staging, { recursive: true })
    throw error
  }
}

// Check the separate review tool before rendering hundreds of screenshots.
try {
  execFileSync('playwright-cli', ['--version'], { cwd: root, stdio: 'ignore', timeout: 10_000 })
} catch (cause) {
  throw new Error('Run playwright-cli --version and check your PATH before refreshing the gallery.', { cause })
}
const work = await mkdtemp(join(await realpath(tmpdir()), 'launcher-gallery.noindex-'))
console.log('Isolated workspace', work)
try {
  await capture(work, controller.signal)
  const result = await buildGallery(work, date, options['native-dir'])
  controller.signal.throwIfAborted()
  const dir = join(work, 'review')
  const proof = await verifyGallery(dir, result)
  controller.signal.throwIfAborted()
  if (options.write) await publish(result, prior)
  if (options.report) await saveEvidence(dir, proof, result)
  console.log(options.write ? 'Updated' : 'Verified', proof.states, 'states and', proof.decoded, 'images')
} finally {
  // Both the capture and review helpers join their process trees before returning.
  await rm(work, { recursive: true })
  assert.ok(!existsSync(work))
  console.log('Removed isolated workspace')
}
