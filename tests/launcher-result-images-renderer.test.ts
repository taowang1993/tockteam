import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { crc32, deflateSync } from 'node:zlib'
import { buildSync } from 'esbuild'
import { parseLauncherSurfaceSettings } from '../src/launcher-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const renderer = buildSync({ entryPoints: [fileURLToPath(new URL('../src/launcher.ts', import.meta.url))], bundle: true, format: 'iife', platform: 'browser', write: false }).outputFiles[0]!.text
function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), data]), result = Buffer.alloc(data.length + 12)
  result.writeUInt32BE(data.length, 0); body.copy(result, 4); result.writeUInt32BE(crc32(body), data.length + 8)
  return result
}
function image(seed: number): string {
  const width = 80, height = 80, header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  const pixels = Buffer.alloc(height * (width * 4 + 1))
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = y * (width * 4 + 1) + 1 + x * 4
    pixels[offset] = seed; pixels[offset + 1] = 255 - seed; pixels[offset + 2] = seed ^ 0x80; pixels[offset + 3] = 255
  }
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))])
  return `data:image/png;base64,${png.toString('base64')}`
}
const original = image(30), chosen = image(200)
const row = { id: 'user-raycast:legacy:run', name: 'Run', description: 'Inert extension command', sourceExtension: 'User Extensions', imageUrl: original,
  defaultAction: { actionId: 'launcher-action:run', description: 'Open Command' } }
const foreignRow = { id: 'calculator:ordinary', name: 'Ordinary', description: 'Calculator result', sourceExtension: 'Calculator', imageUrl: original,
  defaultAction: { actionId: 'launcher-action:calculator', description: 'Copy Result' } }
const secondRow = { id: 'user-raycast:legacy:other', name: 'Other', description: 'Another inert command', sourceExtension: 'User Extensions', imageUrl: original,
  defaultAction: { actionId: 'launcher-action:other', description: 'Open Other' } }

async function fixture(layout: 'compact' | 'detailed', delayed = false) {
  const dom = new JSDOM(readFileSync(new URL('../src/launcher.html', import.meta.url), 'utf8'), { pretendToBeVisual: true, runScripts: 'outside-only' })
  const document = dom.window.document as Document
  const settings = parseLauncherSurfaceSettings({ fuzziness: 0.5, history: [], historyEnabled: false, historyLimit: 10, maxSearchResultItems: 50, searchEngineId: 'fuzzysort', searchResultLayout: layout })
  let listener: (patch: unknown) => void = () => undefined
  let applyTheme: (theme: { mode: 'light' | 'dark'; revision: number; skinId: null }) => void = () => undefined
  const theme = (mode: 'light' | 'dark', revision: number) => applyTheme({ mode, revision, skinId: null })
  let searches = 0
  let releaseSearch: ((response: unknown) => void) | undefined
  let rejectSearch: ((error: Error) => void) | undefined
  const searchGate = delayed ? new Promise<unknown>((resolve, reject) => { releaseSearch = resolve; rejectSearch = reject }) : undefined
  dom.window.tockteamLauncher = {
    onTheme(callback: typeof applyTheme) { applyTheme = callback; return () => undefined }, onLocale() {}, onTrustedRaycastView() {}, onUserRaycastView() { return () => {} }, onUserRaycastPreferencesView() { return () => {} },
    onResultImages(callback: (patch: unknown) => void) { listener = callback; return () => undefined },
    getTheme: async () => ({ mode: 'dark', skinId: null, revision: 0 }), getSurfaceSettings: async () => settings,
    recordSearch: async () => settings,
    search: async () => { searches++; return searchGate ?? { before: [], after: [row, foreignRow, secondRow], sections: [{ id: 'commands', items: [row, foreignRow, secondRow] }], resultSetId: 'launcher-results:1', status: { indexedItemCount: 3, rescanStatus: 'idle' } } },
    invokeAction: async () => ({ ok: true }),
  }
  const drain = async () => { for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve)) }
  dom.window.eval(renderer); await drain()
  return { dom, document, drain, theme, listener: (patch: unknown) => listener(patch), searches: () => searches, releaseSearch, rejectSearch }
}

for (const layout of ['compact', 'detailed'] as const) {
  test(`theme switches refresh visible ${layout} result and footer icons in place`, async () => {
    const view = await fixture(layout, true), { dom, document, drain } = view
    try {
      const items = [
        { ...foreignRow, id: 'command:quit', name: 'Quit TockTeam', sourceExtension: 'UeliCommand', imageUrl: undefined, imageKey: 'ueli-command' },
        { ...foreignRow, id: 'command:appearance', sourceExtension: 'Appearance', imageUrl: undefined, imageKey: 'appearance-switcher' },
        row,
      ]
      view.releaseSearch!({ before: [], after: items, sections: [{ id: 'commands', items }], resultSetId: 'launcher-results:1', status: { indexedItemCount: items.length, rescanStatus: 'idle' } })
      await drain()
      document.querySelector<HTMLButtonElement>('[aria-controls="launcher-actions-menu"]')!.click()
      await drain()
      const action = document.querySelector<HTMLElement>('#launcher-actions-menu [role="option"]')!
      action.focus()
      const result = document.querySelector<HTMLElement>('[data-result-id="command:quit"]')!
      const icon = result.querySelector('img')!
      const footer = document.querySelector<HTMLImageElement>('#launcher-footer-selection img')!
      const appearance = document.querySelector<HTMLImageElement>('[data-result-id="command:appearance"] img')!
      const extension = document.querySelector<HTMLImageElement>('[data-result-id="user-raycast:legacy:run"] img')!
      const sources = () => [icon, footer, appearance].map(image => image.getAttribute('src')?.split('/').pop())
      const dark = ['ueli-command-dark.png', 'ueli-command-dark.png', 'appearance-switcher-light.png']
      const light = ['ueli-command-light.png', 'ueli-command-light.png', 'appearance-switcher-dark.png']
      assert.deepEqual(sources(), dark)
      const results = document.querySelector<HTMLElement>('#launcher-results')!
      results.scrollTop = 40
      const searches = view.searches()
      view.listener({ resultSetId: 'launcher-results:1', assets: [chosen], items: [{ id: row.id, asset: 0 }] })
      view.theme('light', 2)
      assert.deepEqual(sources(), light)
      view.theme('dark', 1)
      assert.deepEqual(sources(), light, 'a stale theme cannot restore the previous icons')
      view.theme('dark', 3)
      assert.deepEqual(sources(), dark)
      assert.equal(document.querySelector('[data-result-id="command:quit"] img'), icon)
      assert.equal(document.querySelector('#launcher-footer-selection img'), footer)
      assert.equal(extension.getAttribute('src'), chosen)
      assert.equal(document.activeElement, action)
      assert.equal(results.scrollTop, 40)
      assert.equal(view.searches(), searches)
    } finally { dom.window.close() }
  })

  test(`late command image patches update existing ${layout} rows without rerendering`, async () => {
    const view = await fixture(layout), { dom, document, drain } = view
    try {
      const result = document.querySelector<HTMLElement>('[data-result-id="user-raycast:legacy:run"]')!
      assert.ok(result)
      const marker = result.querySelector<HTMLElement>('.launcher-command-row-icon')!
      const action = marker.closest('button')!
      action.click(); await drain()
      document.querySelector<HTMLButtonElement>('[aria-controls="launcher-actions-menu"]')!.click(); await drain()
      const menuTrigger = document.querySelector<HTMLButtonElement>('[aria-controls="launcher-actions-menu"]')!
      const menuItem = document.querySelector<HTMLElement>('#launcher-actions-menu [role="option"]')!
      menuItem.focus()
      const results = document.querySelector<HTMLElement>('#launcher-results')!
      results.scrollTop = 57
      const scrollTop = results.scrollTop
      const beforeSearches = view.searches()
      view.listener({ resultSetId: 'launcher-results:1', assets: [chosen], items: [{ id: row.id, asset: 0 }] })
      await drain()
      assert.equal(result.querySelector('.launcher-command-row-icon'), marker)
      assert.equal(marker.getAttribute('src'), chosen)
      assert.equal(marker.dataset.launcherResultMarker, row.id)
      assert.equal(marker.closest('button'), action)
      assert.equal(document.querySelector<HTMLElement>('#launcher-footer-selection [data-launcher-result-marker]')?.getAttribute('src'), chosen,
        'the selected footer image follows the same patch')
      assert.equal(view.searches(), beforeSearches)
      assert.equal(action.getAttribute('aria-selected'), 'true')
      assert.equal(document.activeElement, menuItem, 'image updates retain the open menu and its focus')
      assert.equal(menuTrigger.getAttribute('aria-expanded'), 'true')
      assert.equal(document.querySelector<HTMLElement>('#launcher-results')?.scrollTop, scrollTop)

      view.listener({ resultSetId: 'launcher-results:2', assets: [original], items: [{ id: row.id, asset: 0 }] })
      view.listener({ resultSetId: 'launcher-results:1', assets: [original], items: [{ id: 'user-raycast:legacy:unknown', asset: 0 }] })
      view.listener({ resultSetId: 'launcher-results:1', assets: [chosen], items: [{ id: foreignRow.id, asset: 0 }] })
      await drain()
      assert.equal(marker.getAttribute('src'), chosen, 'stale result sets and unknown IDs do not repaint current rows')
      const foreignMarker = Array.from(document.querySelectorAll<HTMLElement>('[data-launcher-result-marker]')).find(node => node.dataset.launcherResultMarker === foreignRow.id)
      assert.equal(foreignMarker?.getAttribute('src'), original,
        'non-extension rows ignore image events')
      marker.dispatchEvent(new dom.window.Event('error'))
      assert.equal(result.querySelector<HTMLElement>('[data-launcher-result-marker]')?.dataset.launcherResultMarker, row.id,
        'the image fallback keeps the stable marker ID')
      view.listener({ resultSetId: 'launcher-results:1', assets: [], items: [{ id: row.id }] })
      await drain()
      const fallback = result.querySelector<HTMLElement>('[data-launcher-result-marker]')!
      assert.equal(fallback.dataset.launcherResultMarker, row.id, 'reset retains a stable marker for future images')
      assert.notEqual(fallback, marker, 'reset can restore the row’s ordinary fallback marker')
      assert.equal(result, document.querySelector(`[data-result-id="${row.id}"]`), 'image changes retain the row and its action node')
      assert.equal(result, action, 'image changes retain the action button itself')
    } finally { dom.window.close() }
  })
}

test('an image patch received before the matching search response is applied to that response', async () => {
  const view = await fixture('compact', true), { dom, document, drain } = view
  try {
    assert.equal(document.querySelector('[data-result-id]'), null)
    view.listener({ resultSetId: 'launcher-results:1', assets: [chosen], items: [{ id: row.id, asset: 0 }] })
    const secondImage = image(90)
    view.listener({ resultSetId: 'launcher-results:1', assets: [chosen, secondImage], items: [{ id: row.id, asset: 0 }, { id: secondRow.id, asset: 1 }] })
    view.releaseSearch!({ before: [], after: [row, secondRow], sections: [{ id: 'commands', items: [row, secondRow] }], resultSetId: 'launcher-results:1', status: { indexedItemCount: 2, rescanStatus: 'idle' } })
    await drain()
    const result = document.querySelector<HTMLElement>(`[data-result-id="${row.id}"]`)!
    assert.equal(result.querySelector<HTMLElement>('[data-launcher-result-marker]')!.getAttribute('src'), chosen)
    const second = document.querySelector<HTMLElement>(`[data-result-id="${secondRow.id}"]`)
    assert.equal(second?.querySelector<HTMLElement>('[data-launcher-result-marker]')?.getAttribute('src'), secondImage)
  } finally { view.releaseSearch?.({ before: [], after: [row, secondRow], sections: [{ id: 'commands', items: [row, secondRow] }], resultSetId: 'launcher-results:1', status: { indexedItemCount: 2, rescanStatus: 'idle' } }); dom.window.close() }
})

test('failed searches discard image patches waiting for their result nonce', async () => {
  const view = await fixture('compact', true), { dom, document, drain } = view
  try {
    view.listener({ resultSetId: 'launcher-results:1', assets: [chosen], items: [{ id: row.id, asset: 0 }] })
    view.rejectSearch!(Error('injected search failure'))
    await drain()
    view.listener({ resultSetId: 'launcher-results:1', assets: [chosen], items: [{ id: row.id, asset: 0 }] })
    await drain()
    assert.equal(document.querySelector('[data-result-id]'), null)
    assert.match(document.querySelector('#launcher-status')?.textContent ?? '', /unavailable/i)
  } finally { view.rejectSearch?.(Error('fixture teardown')); dom.window.close() }
})
