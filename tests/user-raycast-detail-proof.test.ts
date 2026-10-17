import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test from 'node:test'
const { prepareGridPreview, captureGridPreview } = await import(new URL('../scripts/user-raycast-grid-proof.mjs', import.meta.url).href)
const paths = [
  'src/user-raycast-grid-content.ts', 'src/user-raycast-image-assets.ts', 'src/user-raycast-svg.ts', 'src/user-raycast-svg-content.ts',
  'src/trusted-raycast-compat-api.ts', 'src/user-raycast-child.ts', 'src/user-raycast-manager.ts', 'src/user-raycast-renderer.ts',
  'tests/user-raycast-grid-content.test.ts', 'tests/user-raycast-grid-images.test.ts', 'tests/user-raycast-svg.test.ts',
  'tests/user-raycast-build.test.ts', 'tests/user-raycast-runtime.test.ts', 'scripts/user-raycast-build.mjs', 'scripts/user-raycast-grid-proof.mjs',
  'tests/user-raycast-detail-api.test.ts', 'tests/user-raycast-detail-limits.test.ts', 'tests/user-raycast-detail-renderer.test.ts', 'tests/user-raycast-detail-proof.test.ts',
]

test('Detail preview prepares literal metadata, owned buttons and a connect-only private fixture without launching', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-detail-preview-test.noindex-'))
  const scope = { previewDetail: true, workEnd: Date.now() + 300000, sourceReadonlyPins: paths.map(name => {
    const path = resolve(name); return { path, sha256: createHash('sha256').update(readFileSync(path)).digest('hex') }
  }) }
  try {
    await prepareGridPreview(root, scope)
    const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'), 'utf8'))
    assert.equal(prepared.previewDetail, true)
    assert.equal(prepared.publicApiProjection.children[0].type, 'raycast-detail')
    assert.equal(prepared.publicApiProjection.children[0].children[0].type, 'raycast-detail-metadata')
    assert.equal(prepared.sourcePins.length, paths.length)
    assert.equal(prepared.extensionCodeExecuted, false)
    assert.equal(prepared.browserReactImports, false)
    assert.equal(prepared.files.length, 3)
    const html = readFileSync(join(prepared.scene, 'fixture.html'), 'utf8')
    assert.ok(html.includes('Detail Tag Callback Preview'))
    assert.ok(html.includes("connect-src 'none'"))
    writeFileSync(join(root, 'plan.json'), JSON.stringify({}))
    await assert.rejects(captureGridPreview(root, scope), /owned extended_display receipt/i)
    const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
    const dom = new JSDOM('<!doctype html><html><body><main></main></body></html>', { runScripts: 'outside-only' })
    try {
      dom.window.TextEncoder = TextEncoder; dom.window.structuredClone = structuredClone
      dom.window.eval(readFileSync(join(prepared.scene, 'fixture.js'), 'utf8'))
      const flush = () => new Promise(resolve => setImmediate(resolve)), document = dom.window.document as Document
      await flush(); document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
      document.querySelector<HTMLButtonElement>('[data-user-raycast-action="action-2"]')!.click(); await flush()
      assert.ok(document.querySelector('[aria-label="Selected Item Detail"]'))
      document.querySelector<HTMLButtonElement>('[data-user-raycast-action="back"]')!.click(); await flush()
      assert.equal(document.querySelector('[aria-label="Selected Item Detail"]'), null, 'The simulated adapter must handle the real renderer navigation action shape')
    } finally { dom.window.detailTagProof?.dispose(); dom.window.close() }
  } finally { rmSync(root, { recursive: true, force: true }) }
})
