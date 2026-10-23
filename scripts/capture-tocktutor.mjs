// Shared TockTutor-side gallery captures. This module never launches an app.
// Reuses reviewed capture-all/Live Preview/Source/New Note helpers and the
// coordinator's current palette, New Tab, Search, Recovery and Properties recipes.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

export const surfaces = [
  ['reading', 'Reading View', 'tocktutor-editor-reading.png'],
  ['live-preview', 'Live Preview', 'tocktutor-editor-live-preview.png', 'tocktutor-live-preview-lower.png'],
  ['source', 'Source Mode', 'tocktutor-editor-source.png'],
  ['note-actions', 'Note Actions Menu', 'tocktutor-note-actions-menu.png'],
  ['command-palette', 'Command Palette', 'command-palette.png'],
  ['new-note', 'New Note Dialog', 'tocktutor-new-note.png'],
  ['search', 'Search', 'tocktutor-search.png'],
  ['recovery', 'File Recovery', 'tocktutor-file-recovery.png'],
  ['properties', 'Properties', 'tocktutor-properties.png'],
  ['backlinks', 'Backlinks', 'tocktutor-backlinks-unlinked-expanded.png'],
  ['bookmarks', 'Bookmarks and Tags', 'tocktutor-bookmarks.png', 'tocktutor-tags.png'],
  ['graph', 'Graph', 'tocktutor-graph-global.png', 'tocktutor-graph.png'],
  ['attachments', 'Attachments and Embeds', 'tocktutor-attachments-embeds.png'],
  ['note-tools', 'Note Tools', 'tocktutor-note-tools.png'],
  ['workspaces', 'Workspaces and Panes', 'tocktutor-workspaces-panes.png'],
  ['vault', 'Vault Switcher', 'tocktutor-vault-switcher.png'],
  ['settings', 'Settings', 'tocktutor-settings.png'],
  ['marketplace', 'Plugin Marketplace', 'tocktutor-marketplace.png'],
  ['assistant', 'Assistant', 'tocktutor-assistant.png'],
  ['reviews', 'Reviews and Native Actions', 'tocktutor-reviews-actions.png'],
  ['base', 'Base', 'tocktutor-base.png'],
  ['canvas', 'Canvas', 'tocktutor-canvas.png'],
  ['web-viewer', 'Web Viewer', 'tocktutor-web-viewer.png', 'tocktutor-web-viewer-reader.png'],
  ['image-viewer', 'Image Viewer', 'tocktutor-image-viewer.png'],
  ['image-resizing', 'Image Resizing', 'tocktutor-image-resizing.png'],
  ['mermaid', 'Mermaid Diagrams', 'tocktutor-mermaid-reading.png', 'tocktutor-mermaid-live-preview.png'],
  ['mermaid-editing', 'Diagram Editing', 'tocktutor-mermaid-editing.png'],
  ['imported-properties', 'Imported Property Controls', 'tocktutor-imported-properties.png'],
  ['new-tab', 'New Tab', 'empty-tab.png'],
].map(([id, title, ...files], index) => ({ number: index + 1, id, title, files }))

export function selectSurfaces(selection) {
  assert.equal(typeof selection, 'string', 'A surface selection is required')
  const names = selection === 'all' ? surfaces.map(surface => surface.id) : selection.split(',')
  return [...new Set(names.map(name => {
    const surface = surfaces.find(item => item.id === name || String(item.number) === name)
    assert.ok(surface, `Unknown surface: ${name}`)
    return surface
  }))]
}

const inside = (root, path) => {
  const rel = relative(resolve(root), resolve(path))
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel)
}
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const safeRelative = path => typeof path === 'string' && path.length > 0 && !isAbsolute(path)
  && !path.split(/[\\/]/u).some(part => part === '..' || part === '.' || part === '')

export function validatePlan(plan, selected, now = Date.now()) {
  const owned = plan.owned
  assert.ok(owned?.id && Number.isSafeInteger(owned.rootPid) && owned.rootPid > 0, 'An owned extended_display receipt is required')
  const url = new URL(owned.cdpEndpoint)
  assert.ok(url.protocol === 'http:' && ['127.0.0.1', 'localhost'].includes(url.hostname)
    && url.port && url.pathname === '/' && !url.search && !url.hash && !url.username && !url.password, 'Only the exact owned loopback CDP endpoint is allowed')
  assert.ok(Number.isSafeInteger(owned.displayId) && owned.displayId > 0, 'Extended-display placement evidence is required')
  assert.ok(isAbsolute(plan.privateRoot) && ['/tmp', '/private/tmp', tmpdir()].some(root => inside(root, plan.privateRoot)), 'Use an isolated temporary privateRoot')
  assert.ok(isAbsolute(owned.entry) && inside(plan.privateRoot, owned.entry), 'Entry must belong to this private run')
  assert.ok(isAbsolute(plan.fixtureRoot) && inside(plan.privateRoot, plan.fixtureRoot), 'Never use a real user vault')
  const start = Date.parse(plan.launchedAt), work = Date.parse(plan.workDeadline), closure = Date.parse(plan.cleanupDeadline)
  assert.ok([start, work, closure, now].every(Number.isFinite) && start <= now && now < work && work < closure
    && work - start <= 420000 && closure - start <= 540000, 'Require a fresh grant: at most seven minutes of work and nine minutes to close')
  assert.ok(Array.isArray(plan.approvedSurfaces) && selected.every(surface => plan.approvedSurfaces.includes(surface.id)), 'Explicit approval is required for every selected surface; all is not automatic authority')
  assert.ok(plan.files && Object.keys(plan.files).length > 0, 'Exact isolated fixture hashes are required')
  for (const [path, sha] of Object.entries(plan.files)) assert.ok(safeRelative(path) && /^[a-f0-9]{64}$/u.test(sha), 'Invalid fixture path or SHA-256')
  assert.ok(Array.isArray(plan.clients) && ['@tockteam/tocktutor-workbench', '@tockteam/skins'].every(id => plan.clients.some(client => client.packageId === id)), 'Current copied workbench and skin inputs are required')
  for (const client of plan.clients) {
    assert.ok(inside(plan.privateRoot, client.path) && /^[a-f0-9]{64}$/u.test(client.sha256), 'Copied client must belong to this run and have an expected hash')
    assert.ok(typeof client.framePrefix === 'string' && client.framePrefix.includes(client.packageId)
      && typeof client.frameSuffix === 'string' && client.frameSuffix.length > 0, 'Actual module framing from the approved runtime must accompany each client')
  }
  return plan
}

export function validateState(state, expected) {
  assert.deepEqual(state.geometry, [1512, 949, 2], 'CSS geometry/DPR mismatch')
  assert.equal(state.colorScheme, 'dark', 'Canonical capture must use built-in dark')
  assert.equal(state.rootSkin, null, 'Document has an active skin')
  assert.equal(state.bodySkin, null, 'Body has an active skin')
  assert.equal(state.fontsReady, true, 'Fonts are not ready')
  if (expected.path !== undefined) {
    assert.equal(decodeURIComponent(state.route), `/tocktutor/${expected.path}`, 'Wrong active document path')
    assert.equal(state.phase, 'ready', 'Workbench is not ready')
  }
  if (expected.route !== undefined) assert.equal(state.route, expected.route, 'Wrong application route')
  if (expected.mode !== undefined) assert.equal(state.mode, expected.mode, 'Wrong document mode')
  for (const text of expected.text ?? []) assert.ok(state.text.includes(text), `Missing visible content: ${text}`)
}

export function witnessClient(compiled, client, observed) {
  assert.equal(new URL(observed.url).origin, observed.origin, 'Loaded resource is not from the owned app origin')
  assert.ok(compiled.length > 0 && typeof client.framePrefix === 'string' && client.framePrefix.includes(client.packageId)
    && client.frameSuffix?.length > 0, 'Actual module framing and nonempty full compiled bytes are required')
  const framed = Buffer.concat([Buffer.from(client.framePrefix), compiled, Buffer.from(client.frameSuffix)])
  const offset = observed.bytes.indexOf(framed)
  assert.ok(offset >= 0, 'Exact full bytes and approved module framing were not found in the actual loaded resource')
  return { packageId: client.packageId, loadedUrl: observed.url, loadedSha256: digest(observed.bytes), loadedBytes: observed.bytes.length,
    copiedSha256: digest(compiled), copiedBytes: compiled.length, framedSha256: digest(framed), framedOffset: offset, exactFullBytesLoaded: true }
}

export function pngDimensions(bytes) {
  assert.ok(bytes.length >= 33 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
    && bytes.readUInt32BE(8) === 13 && bytes.toString('ascii', 12, 16) === 'IHDR', 'Not a PNG screenshot')
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)]
}

export function selectedNoteIsSaved(path) {
  const tabs = [...document.querySelectorAll('[role="tab"][aria-selected="true"]')]
    .filter(tab => (tab.getAttribute('title') || tab.getAttribute('data-tockteam-button-title')) === path)
  return tabs.length > 0 && tabs.every(tab => tab.querySelector('[aria-label="Unsaved"]') === null)
}

export function classifyCaptureCancellation(url, error, transition, origin) {
  if (error !== 'net::ERR_ABORTED' || !['open-note', 'create-note', 'save-note', 'restore-note', 'graph-mode'].includes(transition)) return null
  let parsed
  try { parsed = new URL(url) } catch { return null }
  const expectedRead = (transition !== 'graph-mode' && ['/api/tocktutorWorkbench/listTree', '/api/tocktutorWorkbench/previewAttachment'].includes(parsed.pathname))
    || (transition === 'restore-note' && ['openDocument', 'links', 'outline', 'readDraft'].some(name => parsed.pathname === `/api/tocktutorWorkbench/${name}`))
    || (transition === 'save-note' && ['links', 'outline', 'graph'].some(name => parsed.pathname === `/api/tocktutorWorkbench/${name}`))
    || (transition === 'graph-mode' && parsed.pathname === '/api/tocktutorWorkbench/graph')
  if (parsed.origin !== origin || !expectedRead || parsed.search || parsed.hash) return null
  return 'superseded-note-navigation-read'
}

// Fixture preparation and app launch belong to the approved capture coordinator.
// --plan is a fresh JSON record with owned{id,rootPid,cdpEndpoint,entry,displayId},
// privateRoot, fixtureRoot, files{relativePath:sha256}, clients[{packageId,path,sha256}],
// approvedSurfaces[], launchedAt, workDeadline, cleanupDeadline, playwrightModule.
// Optional notePaths overrides comparison/viewer/images/diagrams/base/canvas filenames.
// Run only against the extended_display receipt for THIS fresh isolated app copy.
// The caller must extended_display.stop in finally, verify the full tree, then
// supply that closure separately. Capture proofs remain private/unpublished/pending.

export async function executeSurface(page, surface, { plan, capture, budget, onNavigation = () => {} }) {
  const paths = { comparison: 'comparison.md', viewer: 'Viewer.md', images: 'Images.md', diagrams: 'Diagrams.md',
    base: 'Bases/Lessons.base', canvas: 'Boards/Lesson.canvas', welcome: 'Notes/Welcome.md', ...plan.notePaths }
  const button = name => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first()
  const click = async name => { budget(); await button(name).click() }
  const palette = async () => {
    await page.locator('.tocktutor-workbench').click({ position: { x: 500, y: 100 } })
    await page.keyboard.press('Meta+p')
    await page.getByRole('combobox', { name: 'Search Commands', exact: true }).waitFor()
  }
  const command = async name => {
    budget(); await palette()
    await page.getByRole('combobox', { name: 'Search Commands', exact: true }).fill(name)
    await page.getByRole('option', { name, exact: true }).click()
  }
  const navigate = async (kind, path, operation) => {
    onNavigation({ kind, path })
    try { return await operation() }
    finally {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
      onNavigation(null)
    }
  }
  const openNote = async path => {
    assert.ok(safeRelative(path) && plan.files[path], `Missing approved fixture: ${path}`)
    await navigate('open-note', path, async () => {
      if (!new URL(page.url()).pathname.startsWith('/tocktutor')) await click('TockTutor')
      const files = button('Show Files')
      if (await files.isVisible()) await files.click()
      await button(path).click()
      await page.waitForURL(url => decodeURIComponent(url.pathname) === `/tocktutor/${path}`)
    })
  }
  const mode = async desired => {
    const reading = page.locator('[aria-label="Reading View"]:visible').first()
    if (desired === 'reading') {
      if (!await reading.isVisible()) await click('Switch to Reading View')
      await reading.waitFor()
    } else {
      if (await reading.isVisible()) await click('Switch to Editing View')
      await click('More Note Actions')
      const source = page.getByRole('menuitemcheckbox', { name: 'Source Mode', exact: true })
      if ((await source.getAttribute('aria-checked') === 'true') !== (desired === 'source')) await source.click()
      else await page.keyboard.press('Escape')
      await page.locator(desired === 'source' ? '.tocktutor-source-surface .cm-content:visible' : '.ProseMirror:visible').first().waitFor()
    }
  }
  const top = async () => page.evaluate(() => {
    for (const editor of document.querySelectorAll('.cm-scroller,[aria-label="Reading View"],.ProseMirror')) {
      let node = editor
      while (node && !(node.scrollHeight > node.clientHeight && /auto|scroll/u.test(getComputedStyle(node).overflowY))) node = node.parentElement
      if (node) node.scrollTop = 0
    }
  })
  const shot = async (index, expected, extra = {}) => capture(surface, surface.files[index], expected, extra)
  const note = { path: paths.comparison, text: ['Markdown Rendering Lab'] }
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  const close = button('Close Utility Panel')
  if (await close.isVisible()) await close.click()
  const assistant = button('Open Assistant')
  if (await assistant.isVisible() && await assistant.getAttribute('aria-expanded') === 'true') await assistant.click()
  await openNote(paths.comparison)
  await mode('live-preview')
  await top()
  switch (surface.id) {
    case 'reading':
      await mode('reading'); await shot(0, { ...note, mode: 'reading' }); break
    case 'live-preview': {
      const properties = page.locator('header.tocktutor-properties-compact').getByRole('button', { name: 'Properties', exact: true })
      if (await properties.getAttribute('aria-expanded') !== 'true') await properties.click()
      await shot(0, { ...note, mode: 'live-preview' }, { propertiesExpanded: true })
      await page.locator('.ProseMirror:visible').first().evaluate(editor => {
        const data = [...editor.querySelectorAll('h2')].find(heading => heading.textContent.trim() === 'Data')
        if (!data) throw Error('Missing Data heading')
        let scroll = editor.parentElement
        while (scroll && !(scroll.scrollHeight > scroll.clientHeight && /auto|scroll/u.test(getComputedStyle(scroll).overflowY))) scroll = scroll.parentElement
        if (!scroll) throw Error('Missing document scroll owner')
        scroll.scrollTop += data.getBoundingClientRect().top - 210
      })
      await shot(1, { ...note, mode: 'live-preview', text: ['Data', 'Code and Notes', 'Small Heading'] }, { propertiesExpanded: true }); break
    }
    case 'source':
      await mode('source'); await top()
      await shot(0, { ...note, mode: 'source', text: ['# Markdown Rendering Lab', 'tags:'] }); break
    case 'note-actions':
      await click('More Note Actions'); await page.getByRole('menu').filter({ visible: true }).first().waitFor()
      await shot(0, { ...note, mode: 'live-preview', text: ['Reading View', 'Source Mode', 'Reveal Note in Navigation', 'Move Note to Trash'] }); break
    case 'command-palette':
      await palette()
      await shot(0, { ...note, mode: 'live-preview', text: ['Commands'] }, { commandLabels: await page.getByRole('option').allTextContents() }); break
    case 'new-note': {
      assert.ok(!plan.files['Untitled.md'], 'New Note requires an initially absent Untitled.md')
      await navigate('create-note', 'Untitled.md', async () => {
        await command('New Note')
        const dialog = page.getByRole('dialog', { name: 'New Note', exact: true })
        await dialog.getByRole('textbox', { name: 'New Note Path', exact: true }).fill('Untitled.md')
        await dialog.getByRole('button', { name: 'Create', exact: true }).click()
        await dialog.waitFor({ state: 'hidden' })
      })
      await page.locator('.ProseMirror:visible').first().focus()
      assert.equal(await page.locator('.ProseMirror:visible').first().textContent(), '')
      assert.equal(readFileSync(join(plan.fixtureRoot, 'Untitled.md')).length, 0)
      await shot(0, { path: 'Untitled.md', mode: 'live-preview' }, { createdEmptyNote: true }); break
    }
    case 'new-tab': {
      const before = fixtureTree(plan.fixtureRoot)
      await command('New Tab')
      await page.getByRole('heading', { name: 'No File Is Open', exact: true }).waitFor()
      await page.getByRole('tab', { name: 'New Tab', exact: true }).waitFor()
      assert.deepEqual(fixtureTree(plan.fixtureRoot), before, 'New Tab created or removed a fixture file')
      await shot(0, { mode: 'empty', text: ['No File Is Open', 'Open Note', 'Create Note'] }, { noFileCreated: true }); break
    }
    case 'search': {
      await command('Search Notes')
      const dialog = page.getByRole('dialog', { name: 'Search Notes', exact: true })
      await dialog.getByRole('combobox', { name: 'Search Notes Query', exact: true }).fill('Markdown')
      await dialog.getByRole('option', { name: `Open ${paths.comparison}`, exact: true }).hover()
      await dialog.getByRole('region', { name: 'Note Preview', exact: true }).getByText('Match at line', { exact: false }).waitFor()
      await dialog.getByRole('region', { name: 'Search Results', exact: true }).waitFor({ state: 'visible' })
      await shot(0, { ...note, mode: 'live-preview', text: ['Markdown'] }, { query: 'Markdown', resultsRegionVisible: true, previewVisible: true }); break
    }
    case 'recovery': {
      const original = readFileSync(join(plan.fixtureRoot, paths.comparison), 'utf8')
      const selectedTab = `[role="tab"][aria-selected="true"]:is([title=${JSON.stringify(paths.comparison)}],[data-tockteam-button-title=${JSON.stringify(paths.comparison)}])`
      await page.locator(selectedTab).waitFor()
      const saved = async expected => {
        const deadline = Date.now() + 10000
        while (!expected(readFileSync(join(plan.fixtureRoot, paths.comparison), 'utf8'))) {
          budget(); assert.ok(Date.now() < deadline, 'Expected recovery bytes were not saved')
          await new Promise(resolve => setTimeout(resolve, 50))
        }
        await page.waitForFunction(selectedNoteIsSaved, paths.comparison)
      }
      const editor = page.locator('.ProseMirror:visible').first()
      await editor.click(); await editor.press('Meta+End'); await editor.press('Enter')
      await page.keyboard.insertText('Recovery screenshot setup.')
      await navigate('save-note', paths.comparison, async () => {
        await page.keyboard.press('Meta+s')
        await saved(text => text.includes('Recovery screenshot setup.'))
      })
      await command('File Recovery')
      const dialog = page.getByRole('dialog', { name: 'File Recovery', exact: true })
      const option = dialog.getByRole('option', { name: new RegExp(` · save · .* · rev ${plan.files[paths.comparison].slice(0, 8)}$`, 'u') }).first()
      await option.click()
      assert.equal(await dialog.locator('[aria-label="Snapshot Preview"]').textContent(), original)
      await navigate('restore-note', paths.comparison, async () => {
        await dialog.getByRole('button', { name: 'Restore Original', exact: true }).click()
        await saved(text => text === original)
        await page.waitForFunction(() => {
          const editor = [...document.querySelectorAll('.ProseMirror')].find(node => node.getClientRects().length)
          return editor !== undefined && editor.textContent.includes('Markdown Rendering Lab') && !editor.textContent.includes('Recovery screenshot setup.')
        })
      })
      assert.equal(readFileSync(join(plan.fixtureRoot, paths.comparison), 'utf8'), original)
      if (!await dialog.isVisible()) await command('File Recovery')
      await option.click()
      await shot(0, { ...note, mode: 'live-preview', text: ['File Recovery', 'Restore Original'] }, { automaticSaveSnapshot: true, snapshotExactOriginal: true, restoredEditorMarkerAbsent: true }); break
    }
    case 'properties':
      await command('All Properties'); await page.getByRole('region', { name: 'All Properties', exact: true }).filter({ visible: true }).waitFor()
      await shot(0, { ...note, mode: 'live-preview', text: ['All Properties'] }); break
    case 'backlinks': {
      await command('Backlinks')
      const pane = page.getByRole('region', { name: 'Backlinks', exact: true }).filter({ visible: true }).first()
      await pane.waitFor()
      const unlinked = pane.locator('details').filter({ hasText: 'Unlinked Mentions' })
      if (await unlinked.getAttribute('open') === null) await unlinked.locator('summary').click()
      await shot(0, { ...note, mode: 'live-preview', text: ['Linked Mentions', 'Unlinked Mentions'] }, { unlinkedExpanded: true }); break
    }
    case 'bookmarks':
      await command('Bookmark Note…')
      await page.getByRole('textbox', { name: 'Bookmark Title', exact: true }).fill('Markdown Rendering Lab')
      await click('Save')
      await command('Bookmarks'); await shot(0, { ...note, mode: 'live-preview', text: ['Bookmarks'] })
      await command('Tags'); await shot(1, { ...note, mode: 'live-preview', text: ['Tags'] }); break
    case 'graph': {
      const ready = async mode => {
        const graph = page.getByRole('region', { name: 'Graph View', exact: true }).filter({ visible: true }).first()
        await graph.getByRole('group', { name: `${mode} Graph Canvas`, exact: true }).waitFor()
        await page.waitForFunction(() => [...document.querySelectorAll('[aria-label="Graph View"]')].every(node => node.getAttribute('aria-busy') !== 'true'))
        const nodes = await graph.locator('[data-graph-layer] button[aria-label$=" Graph Node"]').count()
        const edges = await graph.locator('[data-graph-edge]').count()
        assert.ok(nodes > 0 && nodes <= 180 && edges > 0 && edges <= 512, 'Expected the real populated bounded Graph fixture')
        return { nodes, edges, settledGraph: true }
      }
      const global = await navigate('graph-mode', 'Global', async () => { await command('Graph View'); return await ready('Global') })
      await shot(0, { ...note, mode: 'live-preview', text: ['Graph Nodes'] }, { graphMode: 'global', ...global })
      const local = await navigate('graph-mode', 'Local', async () => { await click('Local'); return await ready('Local') })
      await shot(1, { ...note, mode: 'live-preview', text: ['Graph Nodes'] }, { graphMode: 'local', ...local }); break
    }
    case 'attachments':
      await openNote(paths.welcome); await mode('reading'); await command('Attachments and Embeds')
      await page.waitForFunction(() => [...document.querySelectorAll('[aria-label="Reading View"] img')].some(img => img.complete && img.naturalWidth > 0))
      await shot(0, { path: paths.welcome, mode: 'reading', text: ['Resolved Embeds'] }); break
    case 'note-tools': case 'workspaces': case 'reviews': {
      const label = { 'note-tools': 'Note Tools', workspaces: 'Workspaces and Panes', reviews: 'Reviews and Actions' }[surface.id]
      await command(label); await shot(0, { ...note, mode: 'live-preview', text: [label] }); break
    }
    case 'vault':
      await command('Manage Vaults'); await page.getByRole('dialog', { name: 'Vault Switcher', exact: true }).waitFor()
      await shot(0, { ...note, mode: 'live-preview', text: ['Create New Vault'] }); break
    case 'settings': case 'marketplace': {
      const settings = page.getByRole('button', { name: 'Settings', exact: true }).or(page.getByRole('link', { name: 'Settings', exact: true })).filter({ visible: true }).first()
      await settings.click()
      if (surface.id === 'marketplace') {
        await page.getByRole('button', { name: 'Plugins', exact: true }).or(page.getByRole('tab', { name: 'Plugins', exact: true })).filter({ visible: true }).first().click()
        await page.getByRole('button', { name: 'Marketplace', exact: true }).or(page.getByRole('tab', { name: 'Marketplace', exact: true })).filter({ visible: true }).first().click()
        const marketplace = page.locator('[data-tockteam-plugin-marketplace-settings]')
        await marketplace.getByRole('button', { name: 'Refresh', exact: true }).waitFor({ timeout: 30000 })
        await marketplace.getByText('Loading the plugin catalog…', { exact: true }).waitFor({ state: 'hidden', timeout: 30000 })
      }
      assert.ok(new URL(page.url()).pathname.startsWith('/settings'), 'Expected the real Settings route')
      await shot(0, { route: new URL(page.url()).pathname, text: [surface.id === 'settings' ? 'Appearance' : 'Marketplace'] }); break
    }
    case 'assistant':
      await click('Open Assistant')
      await shot(0, { ...note, mode: 'live-preview', text: ['What can I help you with?'] }, { noPromptSent: true }); break
    case 'base': case 'canvas':
      await openNote(paths[surface.id])
      await page.getByRole('region', { name: surface.id === 'base' ? 'Executable Base' : 'Canvas Board', exact: true }).filter({ visible: true }).waitFor()
      await shot(0, { path: paths[surface.id], mode: surface.id, text: ['Lesson'] }, { specializedRendererVisible: true }); break
    case 'web-viewer':
      await command('Web Viewer')
      await page.getByRole('textbox', { name: 'URL', exact: true }).fill('https://example.com/')
      await click('Go')
      await page.locator('[aria-label="Web Viewer"]').getByText('Example Domain', { exact: true }).first().waitFor()
      await shot(0, { ...note, mode: 'live-preview', text: ['Example Domain'] })
      assert.ok(await button('Reader View').isEnabled(), 'Reader View is disabled after loading')
      await click('Reader View'); await button('Page View').waitFor()
      await page.locator('[aria-label="Reader View"]:visible').getByText('Example Domain', { exact: true }).first().waitFor()
      await shot(1, { ...note, mode: 'live-preview', text: ['Example Domain'] }, { readerView: true }); break
    case 'image-viewer':
      await openNote(paths.viewer); await mode('reading')
      await page.getByRole('button', { name: /View Image/u }).first().click()
      await page.locator('[data-tocktutor-image-viewer]').waitFor()
      await shot(0, { path: paths.viewer, mode: 'reading' }, { imageViewer: true }); break
    case 'image-resizing':
      await openNote(paths.images); await mode('live-preview')
      await page.getByRole('spinbutton', { name: 'Image Width', exact: true }).first().waitFor()
      await shot(0, { path: paths.images, mode: 'live-preview', text: ['Images in Your Notes'] }, { widths: await page.getByLabel('Image Width', { exact: true }).evaluateAll(inputs => inputs.map(input => input.value)) }); break
    case 'mermaid': {
      const diagram = async selector => {
        await page.locator(selector).first().waitFor()
        await page.waitForFunction(selector => [...document.querySelectorAll(selector)].some(image => image.getClientRects().length > 0 && image.complete && image.naturalWidth > 0 && image.naturalHeight > 0 && image.currentSrc.startsWith('data:image/svg+xml,')), selector)
      }
      await openNote(paths.diagrams); await mode('reading')
      await diagram('[aria-label="Reading View"] img.mermaid-svg')
      await shot(0, { path: paths.diagrams, mode: 'reading', text: ['Migration Diagrams'] }, { passiveSvgImageLoaded: true })
      await mode('live-preview'); await diagram('.ProseMirror img.mermaid-svg')
      await shot(1, { path: paths.diagrams, mode: 'live-preview', text: ['Migration Diagrams'] }, { passiveSvgImageLoaded: true }); break
    }
    case 'mermaid-editing':
      await openNote(paths.diagrams); await mode('live-preview')
      await page.getByRole('button', { name: 'Edit Mermaid Diagram', exact: true }).first().click()
      await page.locator('.ProseMirror:visible').getByText('flowchart LR', { exact: false }).first().waitFor()
      await shot(0, { path: paths.diagrams, mode: 'live-preview', text: ['flowchart LR'] }, { activeDiagramSource: true }); break
    case 'imported-properties': {
      const disclosure = page.locator('header.tocktutor-properties-compact').getByRole('button', { name: 'Properties', exact: true })
      if (await disclosure.getAttribute('aria-expanded') === 'true') await disclosure.click()
      await command('File Properties')
      const properties = page.getByRole('region', { name: 'Properties Linked View', exact: true })
      await properties.waitFor({ state: 'visible' })
      await properties.getByText('review', { exact: true }).waitFor()
      await properties.getByText('markdown', { exact: true }).waitFor()
      await page.waitForFunction(() => document.querySelector('[aria-label="Properties Linked View"] input[aria-label="Property status"]')?.value === 'Ready')
      await shot(0, { ...note, mode: 'live-preview', text: ['Properties', 'tags', 'status'] }, { propertiesExpanded: false, linkedPropertyValuesVerified: true }); break
    }
    default: throw new Error(`Unknown surface recipe: ${surface.id}`)
  }
}

function fixtureTree(root, prefix = '') {
  return readdirSync(join(root, prefix), { withFileTypes: true }).flatMap(entry => {
    assert.ok(!entry.isSymbolicLink(), 'Fixture tree contains a symbolic link')
    const path = prefix ? `${prefix}/${entry.name}` : entry.name
    return entry.isDirectory() ? fixtureTree(root, path) : [path]
  }).sort()
}

function checkedFile(plan, path, expectedHash) {
  assert.ok(inside(plan.privateRoot, path), 'File is outside the isolated run')
  const root = realpathSync(plan.privateRoot), absolute = resolve(path)
  let current = resolve(plan.privateRoot)
  for (const part of relative(current, absolute).split(sep)) {
    current = join(current, part)
    assert.ok(!lstatSync(current).isSymbolicLink(), `Refusing a symbolic link: ${current}`)
  }
  assert.ok(inside(root, realpathSync(path)), 'Resolved path escapes the private root')
  const bytes = readFileSync(path)
  assert.equal(digest(bytes), expectedHash, `Run input changed: ${path}`)
  return bytes
}

export function verifyInputs(plan) {
  for (const [path, hash] of Object.entries(plan.files)) checkedFile(plan, join(plan.fixtureRoot, path), hash)
  for (const client of plan.clients) checkedFile(plan, client.path, client.sha256)
}

async function sampleState(page) {
  return page.evaluate(async () => {
    await document.fonts.ready
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const visible = selector => [...document.querySelectorAll(selector)].some(element => {
      const box = element.getBoundingClientRect(), style = getComputedStyle(element)
      return box.width > 0 && box.height > 0 && style.visibility !== 'hidden' && style.display !== 'none'
    })
    const route = location.pathname
    const mode = route.endsWith('.base') ? 'base' : route.endsWith('.canvas') ? 'canvas'
      : visible('.tocktutor-source-surface .cm-content') ? 'source' : visible('[aria-label="Reading View"]') ? 'reading'
        : visible('.ProseMirror') ? 'live-preview' : visible('[aria-label="Open Note"]') || document.body.innerText.includes('No File Is Open') ? 'empty' : 'other'
    const paragraph = [...document.querySelectorAll('.ProseMirror > p')].find(element => element.getClientRects().length)?.cloneNode(true)
    paragraph?.querySelectorAll('.tocktutor-inline-source').forEach(node => node.remove())
    return { route, mode, geometry: [innerWidth, innerHeight, devicePixelRatio], colorScheme: document.documentElement.style.colorScheme,
      rootSkin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null,
      phase: document.querySelector('.tocktutor-workbench')?.getAttribute('data-phase'), fontsReady: document.fonts.status === 'loaded',
      firstParagraph: paragraph?.textContent?.replace(/\s+/gu, ' ').trim() ?? null, text: document.body.innerText,
      activeTabs: [...document.querySelectorAll('[role="tab"][aria-selected="true"]')].map(tab => tab.innerText),
      visibleDialogs: [...document.querySelectorAll('[role="dialog"]')].filter(element => element.getClientRects().length).map(element => element.getAttribute('aria-label') ?? element.textContent.slice(0, 100)),
      horizontalOverflow: document.documentElement.scrollWidth > innerWidth }
  })
}

export async function bootstrap(page, { readinessOnly = false } = {}) {
  const onboarding = page.getByRole('dialog', { name: 'Choose a Workspace', exact: true })
  const notice = page.getByRole('dialog', { name: 'Internal Testing Notice', exact: true })
  await onboarding.or(notice).first().waitFor({ timeout: 60000 })
  if (readinessOnly) return
  if (await notice.isVisible()) {
    await notice.getByRole('button', { name: 'Continue', exact: true }).click()
    await notice.waitFor({ state: 'hidden' })
  }
  await onboarding.waitFor()
  const skip = onboarding.getByRole('button', { name: 'Skip Onboarding', exact: true })
  await skip.waitFor(); await skip.click(); await onboarding.waitFor({ state: 'hidden' })
  const tutor = page.getByRole('button', { name: 'TockTutor', exact: true })
  await tutor.waitFor(); await tutor.click()
  await page.locator('.tocktutor-workbench[data-phase="ready"]').waitFor()
}

export function collectClientResources(page, origin, errors) {
  const resources = [], tasks = []
  const observe = response => {
    if(new URL(response.url()).origin!==origin || response.status()!==200 || !/javascript/u.test(response.headers()['content-type']??''))return
    tasks.push((async()=>{
      const bytes=await response.body()
      assert.ok(bytes.length<=64*1024*1024,'Loaded script exceeds capture witness budget')
      resources.push({url:response.url(),origin,bytes})
    })().catch(error=>errors.push({type:'resource-body',url:new URL(response.url()).origin+new URL(response.url()).pathname,message:String(error)})))
  }
  page.on('response',observe)
  const stop = () => page.off('response',observe)
  return {stop,async finish(){stop();await Promise.all(tasks);return resources}}
}

export async function captureRun(plan, selected, chromium, { signal } = {}) {
  signal?.throwIfAborted()
  validatePlan(plan, selected)
  verifyInputs(plan)
  // Do not accept the launch receipt as evidence that an app has already stopped.
  process.kill(plan.owned.rootPid, 0)
  const root = realpathSync(plan.privateRoot)
  assert.ok(['/tmp', '/private/tmp', realpathSync(tmpdir())].some(path => inside(path, root)), 'Private root resolves outside temporary storage')
  const output = join(root, `captures-${Date.now()}-${process.pid}`)
  mkdirSync(output, { mode: 0o700 }) // Intentionally exclusive; never overwrite a previous run.
  const errors = [], warnings = [], requests = [], expectedCancellations = [], captures = [], loadedClients = []
  let navigation = null, ownedOrigin
  const proof = { startedAt: new Date().toISOString(), driverPid: process.pid, ownedId: plan.owned.id, appRootPid: plan.owned.rootPid,
    selectedSurfaces: selected.map(surface => surface.id), workDeadline: plan.workDeadline, cleanupDeadline: plan.cleanupDeadline,
    captures, errors, warnings, failedRequests: requests, expectedCancellations, loadedClients, playwrightBinding: plan.playwrightBinding, publication: false, cleanupPending: true,
    scope: 'TockTutor-side renderer captures only; not native/installed/full-flow/Obsidian or human visual acceptance.' }
  const budget = () => { signal?.throwIfAborted(); assert.ok(Date.now() < Date.parse(plan.workDeadline), 'Approved app-work deadline exceeded') }
  const clean = value => { try { const url = new URL(value); return url.origin + url.pathname } catch { return String(value) } }
  let browser, cdp, deadline, page, clientResources
  const abort = () => { errors.push({ type: 'abort', message: String(signal.reason) }); void browser?.close().catch(() => {}) }
  signal?.addEventListener('abort', abort, { once: true })
  try {
    browser = await chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: Math.min(10000, Date.parse(plan.workDeadline) - Date.now()) })
    budget()
    // Closing this CDP connection on timeout does not terminate the app. The owner
    // MUST still use extended_display.stop; proof remains cleanupPending either way.
    deadline = setTimeout(() => { errors.push({ type: 'deadline', message: 'App-work deadline exceeded' }); void browser.close().catch(() => {}) }, Date.parse(plan.workDeadline) - Date.now())
    const listen = page => {
      page.setDefaultTimeout(10000)
      page.on('pageerror', error => errors.push({ type: 'pageerror', message: error.message }))
      page.on('console', message => { if (message.type() === 'error') errors.push({ type: 'console', message: message.text() }); else if (message.type() === 'warning') warnings.push(message.text()) })
      page.on('requestfailed', request => {
        const error = request.failure()?.errorText, classification = classifyCaptureCancellation(request.url(), error, navigation?.kind, ownedOrigin)
        const record = { url: clean(request.url()), error }
        if (classification) expectedCancellations.push({ ...record, classification, transition: { ...navigation } })
        else requests.push({ ...record, transition: navigation ? { ...navigation } : null })
      })
    }
    for (const context of browser.contexts()) { context.on('page', listen); for (const page of context.pages()) listen(page) }
    while (!page) {
      budget()
      page = browser.contexts().flatMap(context => context.pages()).find(candidate => /^http:\/\/(127\.0\.0\.1|localhost):\d+\//u.test(candidate.url()))
      if (!page) await new Promise(resolve => setTimeout(resolve, 100))
    }
    cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true })
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
    const origin = new URL(page.url()).origin
    ownedOrigin = origin
    clientResources = collectClientResources(page,origin,errors)
    await bootstrap(page, { readinessOnly: true }) // Do not reload an unfinished initial navigation.
    await page.reload({ waitUntil: 'domcontentloaded' }) // Observe startup, not only events after capture.
    // Wait for public onboarding; never race a delayed modal with the rail click.
    await bootstrap(page)
    const resources = await clientResources.finish() // Byte witnessing ends before transient scene frames/chunks.
    for (const client of plan.clients) {
      const copied = checkedFile(plan, client.path, client.sha256)
      let matched
      for (const observed of resources) {
        const framed = Buffer.concat([Buffer.from(client.framePrefix), copied, Buffer.from(client.frameSuffix)])
        if (observed.bytes.includes(framed)) { matched = witnessClient(copied, client, observed); break }
      }
      assert.ok(matched, `Current full copied client/framing was not proven in an actual observed owned-origin script: ${client.packageId}`)
      matched.loadedUrl = clean(matched.loadedUrl)
      loadedClients.push(matched)
    }
    const capture = async (surface, file, expected, extra) => {
      budget()
      assert.ok(selected.includes(surface) && surface.files.includes(file), 'Screenshot is not allowlisted')
      await page.mouse.move(20, 20)
      const state = await sampleState(page)
      proof.lastCaptureAttempt = { surface: surface.id, file, expected, state }
      validateState(state, expected)
      if (expected.path === (plan.notePaths?.comparison ?? 'comparison.md') && expected.mode === 'live-preview') {
        assert.ok(state.firstParagraph?.includes('highlighting, and inline code in one paragraph.')
          && !state.firstParagraph.includes('Footnotes should remain readable'), 'Live Preview paragraph/footnote boundary is incorrect')
      }
      assert.deepEqual(errors, [], 'Runtime errors before capture')
      assert.deepEqual(requests, [], 'Failed requests before capture')
      const png = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64')
      assert.deepEqual(pngDimensions(png), [3024, 1898], 'Actual PNG pixel dimensions are incorrect')
      budget()
      const after = await sampleState(page)
      validateState(after, expected)
      assert.deepEqual(errors, []); assert.deepEqual(requests, [])
      const path = join(output, file)
      writeFileSync(path, png, { mode: 0o600, flag: 'wx' })
      captures.push({ surface: surface.id, file, path, sha256: digest(png), bytes: png.length, pixels: pngDimensions(png),
        at: new Date().toISOString(), state, after, ...extra, rendererGeometryEmulated: true, nativeAcceptance: false })
    }
    for (const surface of selected) { budget(); await executeSurface(page, surface, { plan, capture, budget, onNavigation: value => { navigation = value } }); verifyInputs(plan) }
    assert.deepEqual(captures.map(capture => capture.file), selected.flatMap(surface => surface.files), 'Capture allowlist is incomplete')
    assert.deepEqual(errors, []); assert.deepEqual(requests, [])
    proof.captureChecksPassed = true
  } catch (error) {
    proof.failure = String(error)
    proof.captureChecksPassed = false
    if (page && !page.isClosed() && !signal?.aborted) {
      try { proof.failureState = await sampleState(page) }
      catch (stateError) { proof.failureStateUnavailable = String(stateError) }
    }
  } finally {
    signal?.removeEventListener('abort', abort)
    clearTimeout(deadline)
    clientResources?.stop()
    await cdp?.detach().catch(error => errors.push({ type: 'detach', message: String(error) }))
    await browser?.close().catch(error => errors.push({ type: 'disconnect', message: String(error) }))
    await clientResources?.finish()
    proof.endedAt = new Date().toISOString()
    proof.captureChecksPassed = proof.captureChecksPassed === true && errors.length === 0 && requests.length === 0
    writeFileSync(join(output, 'proof.json'), JSON.stringify(proof, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
  }
  return { output, proof }
}

const help = `Usage:
  node scripts/capture-tocktutor.mjs --list
  node scripts/capture-tocktutor.mjs --check-module /absolute/installed/@playwright/cli/package.json
  node scripts/capture-tocktutor.mjs --surface reading,live-preview --plan /private/tmp/approved-run/plan.json
  node scripts/capture-tocktutor.mjs --surface all --plan /private/tmp/approved-run/plan.json

All 29 TockTutor gallery surfaces; related lower/local/tag/Reader views included.
Only fresh, explicitly approved surfaces in a guard-owned isolated run are allowed.
This command CONNECTS ONLY. It never launches apps, prepares builds, installs
plugins, sends prompts, or publishes gallery assets. App/fixture copying and seeded
skins.json ({activeId:null,fallbackTheme:"dark"}) belong to the coordinator.
plan.json: owned{id,rootPid,cdpEndpoint,entry,displayId} from extended_display;
privateRoot/fixtureRoot; files{relativePath:sha256}; clients[{packageId,path,sha256,
framePrefix,frameSuffix}] (exact observed runtime module framing, never guessed)
for workbench and skins; approvedSurfaces[]; launchedAt/workDeadline/cleanupDeadline;
playwrightModule (absolute path to an already installed Playwright module).
Optional notePaths: comparison/viewer/images/diagrams/base/canvas/welcome.
Provide exact scene fixtures, including backlinks, graph nodes, saved image widths
and property types; this tool does not claim parity with historical fixture bytes.
The owner MUST call extended_display.stop in finally and verify no descendants
remain before considering any private proof or screenshot for publication.
No Obsidian/reference refresh or human/native/full-product acceptance is implied.
`

export function resolvePlaywrightBinding(input) {
  assert.ok(typeof input === 'string' && isAbsolute(input), 'Provide the existing installed Playwright module or package manifest')
  const physicalInput = realpathSync(input)
  let directory = lstatSync(physicalInput).isDirectory() ? physicalInput : dirname(physicalInput)
  let manifest
  for (;;) {
    try { manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8')); break }
    catch (error) { if (error.code !== 'ENOENT') throw error }
    const parent = dirname(directory)
    assert.notEqual(parent, directory, 'No installed Playwright package manifest found')
    directory = parent
  }
  assert.ok(['@playwright/cli', 'playwright', 'playwright-core'].includes(manifest.name), 'Refusing a non-Playwright module')
  const manifestPath = realpathSync(join(directory, 'package.json'))
  const require = createRequire(manifestPath) // Canonical physical base, never the stale pnpm alias.
  const moduleName = manifest.name === '@playwright/cli' ? 'playwright' : manifest.name
  const modulePath = realpathSync(require.resolve(moduleName)), api = require(modulePath)
  assert.equal(typeof api.chromium?.connectOverCDP, 'function', 'Installed API does not provide chromium.connectOverCDP')
  const apiRequire = createRequire(modulePath)
  const bindings = [...new Set([moduleName, 'playwright-core'])].map(name => {
    const path = realpathSync(apiRequire.resolve(name + '/package.json')), bytes = readFileSync(path)
    return { name, path, version: JSON.parse(bytes).version, sha256: digest(bytes) }
  })
  return { chromium: api.chromium, proof: { requested: input, physicalInput, manifestPath, packageName: manifest.name, bindings,
    packageVersion: manifest.version, manifestSha256: digest(readFileSync(manifestPath)), modulePath,
    moduleSha256: digest(readFileSync(modulePath)), connectOnlyApiVerified: true } }
}

async function main() {
  const { values } = parseArgs({ options: { list: { type: 'boolean' }, help: { type: 'boolean' }, surface: { type: 'string' }, plan: { type: 'string' }, 'check-module': { type: 'string' } } })
  if (values.help) return console.log(help)
  if (values.list) return console.log(JSON.stringify(surfaces, null, 2))
  if (values['check-module']) return console.log(JSON.stringify(resolvePlaywrightBinding(values['check-module']).proof, null, 2))
  assert.ok(values.plan && values.surface, help)
  const plan = JSON.parse(readFileSync(values.plan, 'utf8')), selected = selectSurfaces(values.surface)
  validatePlan(plan, selected); verifyInputs(plan)
  const binding = resolvePlaywrightBinding(plan.playwrightModule)
  plan.playwrightBinding = binding.proof
  const result = await captureRun(plan, selected, binding.chromium)
  console.log(JSON.stringify({ output: result.output, proof: join(result.output, 'proof.json'), captureChecksPassed: result.proof.captureChecksPassed, cleanupPending: true, publication: false }))
  if (!result.proof.captureChecksPassed) process.exitCode = 1
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch(error => { console.error(String(error)); process.exitCode = 1 })
