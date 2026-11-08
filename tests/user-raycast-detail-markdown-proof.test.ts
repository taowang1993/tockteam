import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import test from 'node:test'
const { prepareDetailMarkdownPreview } = await import(new URL('../scripts/user-raycast-detail-markdown-proof.mjs', import.meta.url).href)
const paths = [
  'src/user-raycast-grid-content.ts', 'src/user-raycast-image-assets.ts', 'src/user-raycast-svg.ts', 'src/user-raycast-svg-content.ts',
  'src/trusted-raycast-compat-api.ts', 'src/user-raycast-child.ts', 'src/user-raycast-manager.ts', 'src/user-raycast-renderer.ts',
  'tests/user-raycast-grid-content.test.ts', 'tests/user-raycast-grid-images.test.ts', 'tests/user-raycast-svg.test.ts',
  'tests/user-raycast-build.test.ts', 'tests/user-raycast-runtime.test.ts', 'scripts/user-raycast-build.mjs', 'scripts/user-raycast-grid-proof.mjs',
  'tests/user-raycast-detail-api.test.ts', 'tests/user-raycast-detail-limits.test.ts', 'tests/user-raycast-detail-renderer.test.ts', 'tests/user-raycast-detail-proof.test.ts',
  'src/user-raycast-detail-markdown.ts', 'tests/user-raycast-detail-markdown.test.ts', 'scripts/user-raycast-detail-markdown-proof.mjs', 'tests/user-raycast-detail-markdown-proof.test.ts',
]
test('Markdown preview prepares the actual bounded text renderer and its CSS without launching', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-markdown-preview-test.noindex-'))
  const scope = { previewDetail: true, workEnd: Date.now() + 300000, sourceReadonlyPins: paths.map(name => { const path = resolve(name); return { path, sha256: createHash('sha256').update(readFileSync(path)).digest('hex') } }) }
  try {
    await prepareDetailMarkdownPreview(root, scope)
    const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'), 'utf8'))
    assert.equal(prepared.previewMarkdown, true)
    assert.equal(prepared.extensionCodeExecuted, false)
    const css = readFileSync(join(prepared.scene, 'theme.css'), 'utf8')
    for (const utility of ['.list-decimal', '.list-disc', '.font-mono', '.text-xl', '.border-l-2']) assert.ok(css.includes(utility), utility)
    assert.ok(prepared.publicApiProjection.children[0].props.markdown.startsWith('# Readable Detail'))
    assert.ok(readFileSync(join(prepared.scene, 'fixture.html'), 'utf8').includes('CommonMark Detail Preview'))
    const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
    const dom = new JSDOM('<!doctype html><html><body><main></main></body></html>', { runScripts: 'outside-only' })
    try {
      dom.window.TextEncoder = TextEncoder
      dom.window.eval(readFileSync(join(prepared.scene, 'fixture.js'), 'utf8'))
      const flush = () => new Promise(resolve => setImmediate(resolve)), document = dom.window.document as Document
      await flush(); document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
      const detail = document.querySelector('[aria-label="Extension Detail"]')
      const body = detail?.querySelector('[data-slot="detail-text"]')
      assert.ok(detail && body)
      assert.equal(body.querySelector('h1')?.textContent, 'Readable Detail')
      assert.equal(body.querySelector('ol')?.getAttribute('start'), '3')
      assert.equal(detail.querySelector('script,img,a,iframe,svg,[href],[src],[onerror]'), null)
      assert.ok(body.textContent?.includes('<img src="https://example.invalid/x" onerror="alert(1)">'))
      dom.window.detailMarkdownProof.patch('> '.repeat(40) + 'Deep')
      assert.equal(document.querySelector('[data-slot="detail-text"][role="alert"]')?.textContent, 'This Markdown could not be displayed.')
      assert.ok(document.querySelector('[aria-label="Detail Metadata"]')?.textContent?.includes('Isolated First-Party Component'))
      dom.window.detailMarkdownProof.reset()
      assert.equal(document.querySelector('[data-slot="detail-text"] h1')?.textContent, 'Readable Detail')
    } finally { dom.window.detailMarkdownProof?.dispose(); dom.window.close() }
  } finally { rmSync(root, { recursive: true, force: true }) }
})
