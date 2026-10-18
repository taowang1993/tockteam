import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { buildTailwindCss } from '../scripts/tailwind.mjs'

test('private palette CSS exposes its observed inputs without changing the stylesheet', async () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const temporary = mkdtempSync(join(tmpdir(), 'tocktutor-palette-proof-'))
  const fixture = `${temporary}.noindex`
  assert.ok(!existsSync(fixture))
  renameSync(temporary, fixture)
  const source = join(fixture, 'private-fixture.tsx')
  const sources = [{ base: fixture, negated: false, pattern: 'private-fixture.tsx' }]
  const observations: Array<{ kind: string; path?: string; sources?: object[]; files?: string[] }> = []
  let receipt: Record<string, unknown> | undefined
  const observe = (event: typeof observations[number]) => observations.push({
    ...event,
    ...(event.sources ? { sources: event.sources.map(source => ({ ...source })) } : {}),
    ...(event.files ? { files: [...event.files] } : {}),
  })
  try {
    writeFileSync(source, '<div className="m-8 [--palette-proof:var(--dsw-alias-brand-primary)]" />\n', { flag: 'wx' })
    const observedCss = await buildTailwindCss(root, sources, observe)
    assert.ok(observedCss.includes('--palette-proof:var(--dsw-alias-brand-primary)'))
    assert.ok(observedCss.includes('url(data:font/'), 'the existing font embedding completed successfully')
    assert.deepEqual(observations.filter(event => event.kind === 'css').map(event => event.path), [
      join(root, 'plugins', 'skins', 'src', 'client', 'tailwind.css'),
    ])
    const dependencies = observations.filter(event => event.kind === 'dependency').map(event => event.path!)
    assert.ok(dependencies.some(path => path.endsWith('/tailwindcss/theme.css')))
    assert.ok(dependencies.some(path => path.endsWith('/tailwindcss/utilities.css')))
    assert.ok(dependencies.some(path => path.endsWith('/@milkdown/crepe/lib/theme/common/style.css')))
    const scan = observations.find(event => event.kind === 'scanner')!
    assert.deepEqual(scan.sources, sources)
    assert.deepEqual(scan.files?.map(path => realpathSync(path)), [realpathSync(source)])
    assert.ok(scan.files?.every(path => !path.startsWith(root)), 'declared root/Raycast sources were not scanned')
    const fonts = observations.filter(event => event.kind === 'font')
    assert.ok(fonts.length > 0)
    assert.ok(fonts.every(event => /\/katex\/dist\/fonts\/KaTeX_[\w-]+\.(?:woff2?|ttf)$/u.test(event.path!)))
    assert.equal(await buildTailwindCss(root, sources), observedCss, 'the observer does not change CSS bytes')
    const baseline = process.env.TOCKTUTOR_PALETTE_TAILWIND_BASELINE
    if (baseline) {
      const { buildTailwindCss: before } = await import(pathToFileURL(baseline).href)
      assert.equal(await before(root, sources), observedCss, 'the preserved helper produces identical CSS bytes')
    }
    receipt = {
      sources, observations, cssBytes: Buffer.byteLength(observedCss),
      baselineCompared: Boolean(baseline), fixture,
    }
  } finally {
    rmSync(fixture, { recursive: true, force: true })
    assert.equal(existsSync(fixture), false)
  }
  if (process.env.TOCKTUTOR_PALETTE_TAILWIND_RECEIPT) {
    writeFileSync(process.env.TOCKTUTOR_PALETTE_TAILWIND_RECEIPT, `${JSON.stringify({ ...receipt, fixtureRemoved: true }, null, 2)}\n`, { flag: 'wx', mode: 0o600 })
  }
})
