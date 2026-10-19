import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { Context } from '@deepseek-ai/cordis'
import NoteVaultRuntime, { Config } from '../src/index.ts'

for (const mode of ['literal', 'query', 'related'] as const) {
  test(`${mode} search omits a note changed after inventory and allows a fresh retry`, async t => {
    const root = await mkdtemp(join(tmpdir(), 'note-inspection-revision-'))
    const vaultRoot = join(root, 'vault')
    await mkdir(vaultRoot)
    const path = join(vaultRoot, 'Note.md')
    await writeFile(path, 'Original needle\n')
    const context = new Context()
    try {
      await context.plugin(NoteVaultRuntime, { ...Config(), vaultRoot, stateRoot: null })
      const runtime = context.noteVault
      const expectedVault = runtime.state
      assert.ok(expectedVault.active)
      const listTree = runtime.listTree.bind(runtime)
      let changed = false
      t.mock.method(runtime, 'listTree', async (...args: Parameters<typeof listTree>) => {
        const page = await listTree(...args)
        if (!changed) {
          changed = true
          await writeFile(path, 'A later needle edit\n')
        }
        return page
      })
      const request = { mode, query: 'needle' }
      const signal = new AbortController().signal
      const interrupted = await runtime.search(request, expectedVault, signal)
      assert.equal(changed, true)
      assert.deepEqual(interrupted.matches, [], 'new note bytes must not be labeled with the old inventory revision')
      assert.equal(interrupted.truncated, true)
      assert.match(interrupted.warnings.join(' '), /changed/iu)

      const current = await runtime.openDocument('Note.md', expectedVault, signal)
      const retried = await runtime.search(request, expectedVault, signal)
      assert.ok(retried.matches.length > 0)
      assert.ok(retried.matches.every(match => match.revision === current.revision))
      assert.equal(retried.truncated, false)
      assert.equal(await readFile(path, 'utf8'), 'A later needle edit\n')
    } finally {
      t.mock.restoreAll()
      await context.fiber.dispose()
      await rm(root, { recursive: true, force: true })
    }
  })
}
