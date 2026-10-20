import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { platform, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { pathToFileURL } from 'node:url'

const repoRoot = resolve(import.meta.dirname, '..')
const copiedHelpers = [
  'capture-tocktutor.mjs',
  'tocktutor-graph-proof.mjs',
  'tocktutor-creation-palette-proof.mjs',
  'tocktutor-writing-palette-proof.mjs',
]

function makePngHeader(): Buffer {
  const png = Buffer.alloc(33)
  Buffer.from('89504e470d0a1a0a', 'hex').copy(png)
  png.writeUInt32BE(13, 8)
  png.write('IHDR', 12, 4, 'ascii')
  png.writeUInt32BE(3024, 16)
  png.writeUInt32BE(1898, 20)
  return png
}

async function publicationFixture(publisherName: 'creation' | 'writing', linkedParent = true) {
  const temp = realpathSync(mkdtempSync(join(tmpdir(), 'tocktutor-publication-test-')))
  const repo = join(temp, 'repo'), scripts = join(repo, 'scripts')
  mkdirSync(scripts, { recursive: true })
  for (const file of copiedHelpers) copyFileSync(join(repoRoot, 'scripts', file), join(scripts, file))

  const reports = join(repo, '.beads', 'reports'), outside = join(temp, 'outside')
  mkdirSync(reports, { recursive: true })
  mkdirSync(outside, { recursive: true })
  if (linkedParent) symlinkSync(outside, join(reports, 'linked-outside'), platform() === 'win32' ? 'junction' : 'dir')

  const privateRoot = join(temp, 'run'), artifact = join(privateRoot, 'artifact')
  const dist = join(artifact, 'desktop', 'dist')
  mkdirSync(dist, { recursive: true })
  writeFileSync(join(dist, 'main.js'), 'fixture main')
  const png = makePngHeader(), pngPath = join(privateRoot, 'capture.png')
  writeFileSync(pngPath, png)
  const digest = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex')
  const plan = {
    privateRoot,
    fixtureRoot: privateRoot,
    files: {},
    clients: [],
    sourcePins: {},
    runtimePins: {},
    artifact,
    immutableGraphHelperSha256: digest(readFileSync(join(scripts, 'tocktutor-graph-proof.mjs'))),
    currentMainSha256: digest(readFileSync(join(dist, 'main.js'))),
    owned: { id: 'owned-test-fixture', rootPid: 4242 },
  }
  const cleanup = { stopped: true, id: plan.owned.id, rootPid: plan.owned.rootPid, remaining: [] }
  const publisherUrl = pathToFileURL(join(scripts, `tocktutor-${publisherName === 'creation' ? 'creation-palette' : 'writing-palette'}-proof.mjs`))
  const publisher = await import(publisherUrl.href)
  const screenshots: string[] = publisherName === 'creation' ? publisher.creationScreenshots : publisher.writingScreenshots
  const publish = publisherName === 'creation' ? publisher.publishCreationProof : publisher.publishWritingProof
  const proof = {
    checksPassed: true,
    captures: screenshots.map(file => ({ file, path: pngPath, sha256: digest(png) })),
    finalFiles: {},
  }
  const destination = linkedParent
    ? join(reports, 'linked-outside', `${publisherName}-published`)
    : join(reports, `${publisherName}-published`)
  return { destination, outside, reports, temp, plan, proof, cleanup, publish }
}

for (const publisherName of ['creation', 'writing'] as const) {
  test(`${publisherName} proof publication rejects a symlinked reports parent before writing outside`, async () => {
    const fixture = await publicationFixture(publisherName)
    try {
      assert.throws(() => fixture.publish(fixture.plan, fixture.proof, fixture.cleanup, fixture.destination), /reports|outside|destination|canonical|symlink/iu)
      assert.equal(existsSync(join(fixture.outside, `${publisherName}-published`)), false)
    } finally {
      rmSync(fixture.temp, { recursive: true, force: true })
    }
  })

  test(`${publisherName} proof publication succeeds under the real reports directory`, async () => {
    const fixture = await publicationFixture(publisherName, false)
    try {
      const destination = fixture.destination
      assert.equal(fixture.publish(fixture.plan, fixture.proof, fixture.cleanup, destination), destination)
      assert.equal(existsSync(join(destination, 'proof.json')), true)
      assert.equal(existsSync(join(destination, fixture.proof.captures[0]!.file)), true)
      assert.equal(existsSync(join(fixture.outside, `${publisherName}-allowed`)), false)
    } finally {
      rmSync(fixture.temp, { recursive: true, force: true })
    }
  })
}
