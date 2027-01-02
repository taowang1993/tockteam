import { join } from 'node:path'

// Synthetic projections only. The real search, extension renderer and styles run with a local bridge.
function mount(parseLauncherSurfaceSettings, createElement, icons, mode) {
  const events = [], listeners = new Set()
  const settings = parseLauncherSurfaceSettings({ fuzziness: 0.5, history: [], historyEnabled: false, historyLimit: 10, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
  const launch = { digest: 'a'.repeat(64), command: 'projects', title: 'Project Planner', arguments: [] }
  const identity = { extensionId: 'project-fixture', sessionId: 'project-session', revision: 0 }
  const emit = message => { for (const listener of [...listeners]) listener({ ...identity, ...message }) }
  const image = (definition, color) => {
    const svg = createElement(definition)
    svg.setAttribute('stroke', color)
    const data = 'data:image/svg+xml;base64,' + btoa(new XMLSerializer().serializeToString(svg))
    return { iconLight: data, iconDark: data }
  }
  const item = (id, title, subtitle, due, color) => {
    const action = (key, name, icon, extra = {}) => ({ type: 'raycast-action', children: [], props: {
      title: name, actionEventId: id + '-' + key, ...image(icon, key === 'archive' ? '#da534f' : mode === 'dark' ? '#c4c4cc' : '#575765'), ...extra,
    } })
    return { type: 'raycast-list-item', props: { title, subtitle, id, ...image(icons.Folder, color) }, children: [
      { type: 'raycast-list-accessory', props: { kind: 'text', value: due }, children: [] },
      { type: 'raycast-action-panel', props: {}, children: [
        action('open', 'Open Project', icons.ArrowRight),
        action('date', 'Set Due Date', icons.Calendar, { pickDateType: 'date', shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'd' }) }),
        action('copy', 'Copy Project Link', icons.Link, { shortcut: JSON.stringify({ modifiers: ['cmd', 'shift'], key: 'c' }) }),
        action('archive', 'Archive Project', icons.Archive, { style: 'destructive' }),
      ] },
    ] }
  }
  const projects = { type: 'raycast-list', props: { filtering: true, searchBarPlaceholder: 'Search Projects…' }, children: [
    { type: 'raycast-section', props: { title: 'Active Projects' }, children: [
      item('atlas', 'Atlas Launch', 'Design', 'Due Dec 19', '#9387f5'),
      item('mobile', 'Mobile Navigation', 'Engineering', 'Due Dec 22', '#588ed4'),
      item('library', 'Research Library', 'Research', 'Due Jan 08', '#37a688'),
    ] },
    { type: 'raycast-section', props: { title: 'Upcoming' }, children: [
      item('audit', 'Accessibility Audit', 'Quality', 'Due Jan 12', '#ca8c4c'),
    ] },
  ] }
  const items = ['Project Planner', 'Project Review', 'Project Notes'].map((name, index) => ({
    id: 'project-' + index, name, description: 'Local Project', sourceExtension: 'Fixture',
    defaultAction: { actionId: 'open-' + index, description: 'Open Project' },
    additionalActions: [
      { actionId: 'reveal-' + index, description: 'Show in Finder', keyboardShortcut: 'Cmd+O' },
      { actionId: 'copy-' + index, description: 'Copy Path', keyboardShortcut: 'Cmd+C' },
      { actionId: 'favorite-' + index, description: 'Add to Favorites', keyboardShortcut: 'Cmd+F' },
    ],
  }))
  let syncLocale
  window.tockteamLauncher = {
    onTheme() {}, onLocale(listener) { syncLocale = listener }, onTrustedRaycastView() {}, onUserRaycastPreferencesView() {},
    getTheme: async () => ({ mode, skinId: null, revision: 0 }), getSurfaceSettings: async () => settings,
    search: async query => ({ sections: [{ id: 'projects', name: 'Projects', items }], resultSetId: query || 'initial', status: { indexedItemCount: items.length } }),
    invokeAction: async id => { events.push(id); return { ok: true } },
    userRaycastState: async () => ({ digest: launch.digest, launch, enabled: true, installed: true, hasPrevious: false }),
    onUserRaycastView: listener => { listeners.add(listener); return () => listeners.delete(listener) },
    userRaycastEvent: async event => {
      if (event.kind !== 'action') return
      events.push(event.eventId)
      queueMicrotask(() => emit({ type: 'outcome', eventId: event.eventId, succeeded: true, message: '' }))
    },
    userRaycastClose: async () => {},
  }
  window.proof = {
    events,
    setLocale: locale => syncLocale(locale),
    projects() {
      emit({ type: 'launching', mode: 'view', launch })
      emit({ type: 'ready', root: { type: 'root', props: { searchable: true }, children: [projects] } })
    },
    colors() {
      const colors = [['Iris', '#9387f5'], ['Sky', '#588ed4'], ['Jade', '#37a688'], ['Amber', '#ca8c4c']]
      const tiles = colors.map(([title, hex]) => ({
        type: 'raycast-grid-item', props: { title, id: title, contentColorLight: hex, contentColorDark: hex }, children: [
          { type: 'raycast-action-panel', props: {}, children: [
            { type: 'raycast-action', props: { title: 'Copy Color', actionEventId: title + '-copy' }, children: [] },
            { type: 'raycast-action', props: { title: 'Show Color Details', actionEventId: title + '-details' }, children: [] },
          ] },
        ],
      }))
      const grid = { type: 'raycast-grid', props: { columns: 4, searchBarPlaceholder: 'Search Project Colors…' }, children: tiles }
      identity.revision++
      emit({ type: 'patch', root: { type: 'root', props: { searchable: true }, children: [grid] } })
    },
  }
}

async function verify(page, mode, paths) {
  const errors = [], network = [], captures = []
  const check = (value, message) => { if (!value) throw Error(message) }
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
  const origin = new URL(page.url()).origin
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.origin === origin) return route.continue()
    network.push(url.origin)
    return route.abort()
  })
  await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' })
  await page.reload()
  page.setDefaultTimeout(3200)
  const capture = async (key, labels) => {
    await page.evaluate(() => document.fonts.ready.then(() => Promise.all([...document.images].map(image => image.decode()))))
    const facts = await page.evaluate(() => {
      const doc = document.documentElement, root = document.querySelector('#launcher-root')
      const rect = node => {
        const { x, y, width, height } = node.getBoundingClientRect()
        return { x, y, width, height }
      }
      const panel = root.querySelector('.launcher-actions-panel:not([hidden])')
      return {
        viewport: [innerWidth, innerHeight, devicePixelRatio], route: location.pathname, theme: doc.style.colorScheme,
        skin: doc.dataset.tockteamSkin ?? null, shell: rect(root), panel: panel && rect(panel),
        overlay: getComputedStyle(root).getPropertyValue('--dsw-alias-bg-overlay').trim(),
        rows: [...root.querySelectorAll('[data-slot="list-row"]')].map(node => rect(node).height),
        footer: rect(root.querySelector('[data-slot="action-footer"]') ?? root.querySelector('#launcher-footer')),
        filter: panel?.querySelector('input')?.value, focused: document.activeElement?.getAttribute('aria-label'),
        choices: [...(panel?.querySelectorAll('[role="option"]') ?? [])].map(node => node.getAttribute('aria-label')),
        selected: root.querySelector('[data-item-id][aria-selected="true"]')?.dataset.itemId,
        content: root.innerText, overflow: root.scrollWidth - root.clientWidth,
      }
    })
    check(facts.viewport.join() === '1512,949,2' && facts.shell.width === 750 && facts.shell.height === 475 && facts.overflow <= 1, JSON.stringify(facts))
    check(facts.theme === mode && facts.skin === null && facts.route === '/', 'Wrong appearance or route')
    check(facts.overlay === (mode === 'dark' ? '#1B1B1B' : '#FFFFFF'), 'Unexpected theme override ' + facts.overlay)
    check(facts.footer.height === 44 && facts.rows.every(height => height === 42), 'Row or footer spacing ' + JSON.stringify(facts))
    for (const label of labels) check(facts.content.includes(label), key + ' missing ' + label + ' ' + facts.content)
    if (facts.panel) {
      const { x, y, width, height } = facts.panel
      check(x >= facts.shell.x && x + width <= facts.shell.x + 750 && y >= facts.shell.y && y + height <= facts.shell.y + 475, 'Clipped panel')
      check(facts.focused === 'Search Actions', 'Filter must have focus')
      check(await page.locator('.launcher-actions-panel:not([hidden])').evaluate(panel =>
        panel.querySelector('input').getBoundingClientRect().bottom <= panel.querySelector('[role="listbox"]').getBoundingClientRect().top + 1), 'Filter must be on top')
    }
    captures.push({ key, ...facts })
    await page.screenshot({ path: paths[key], animations: 'disabled' })
  }
  const search = page.locator('#launcher-search')
  await page.locator('[data-result-id="project-0"]').waitFor()
  await search.fill('project')
  await page.locator('[data-result-id="project-0"][aria-selected="true"]').waitFor()
  await search.press('ArrowDown')
  await search.press('Meta+k')
  const filter = page.getByRole('combobox', { name: 'Search Actions', exact: true })
  await filter.waitFor()
  // Discard the compositor's initial frame before collecting the 2x screenshots.
  await page.screenshot({ animations: 'disabled' })
  await capture('root-actions', ['Open Project', 'Show in Finder', 'Copy Path', 'Add to Favorites'])
  await filter.fill('copy')
  check(await page.locator('#launcher-actions-menu [role="option"]').count() === 1, 'Root must filter')
  await capture('root-copy', ['Copy Path'])
  await filter.press('Escape')
  await filter.press('Escape')
  check(await search.inputValue() === 'project' && await search.evaluate(node => node === document.activeElement), 'Search lost focus or query')
  check(await page.locator('[data-result-id="project-1"][aria-selected="true"]').count() === 1, 'Selection changed')
  // A synthetic event checks who handles Copy without accessing the system clipboard.
  const copiedText = await search.evaluate(node => {
    node.select()
    const native = node.dispatchEvent(new KeyboardEvent('keydown', { key: 'c', metaKey: true, bubbles: true, cancelable: true }))
    return native && node === document.activeElement && node.value.slice(node.selectionStart, node.selectionEnd)
  })
  check(copiedText === 'project' && await page.evaluate(() => !window.proof.events.length), 'Copy ran a result instead of leaving the selected query to the editor')
  await capture('root-selection', ['Project Review', 'Project Planner'])
  await page.locator('[aria-controls="launcher-actions-menu"]').click()
  await filter.fill('copy')
  await page.evaluate(() => window.proof.setLocale('zh-CN'))
  check(await filter.inputValue() === 'copy' && await filter.evaluate(field => field === document.activeElement), 'Language update replaced the focused filter')
  check(await page.locator('#launcher-actions-menu [aria-selected="true"]').getAttribute('aria-label') === 'Copy Path (Cmd+C)', 'Language update changed the command')
  await filter.press('Enter')
  await page.waitForFunction(() => window.proof.events.join() === 'copy-1')
  await page.evaluate(() => window.proof.setLocale('en-US'))
  await page.evaluate(() => window.proof.projects())
  const rows = page.locator('[data-item-id]')
  await rows.first().waitFor()
  check(await rows.count() === 4 && await rows.locator('button').count() === 0, 'Unexpected inline controls')
  const footer = page.locator('[data-slot="action-footer"]')
  check(await footer.locator('[data-slot="item-primary"]').count() === 1, 'One footer primary')
  await rows.nth(1).click()
  await capture('projects', ['Mobile Navigation', 'Open Project', 'Actions', 'Due Dec 19'])
  await footer.getByRole('button', { name: 'Actions', exact: true }).click()
  await filter.waitFor()
  await capture('project-actions', ['Open Project', 'Archive Project', 'Copy Project Link', 'Set Due Date'])
  await filter.fill('date')
  check(await footer.getByRole('option').count() === 1, 'Extension must filter')
  await capture('project-date', ['Set Due Date'])
  await filter.press('Enter')
  const picker = page.getByRole('group', { name: 'Pick a Date' })
  await picker.waitFor()
  await page.keyboard.press('Escape')
  await picker.waitFor({ state: 'hidden' })
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await filter.waitFor({ state: 'hidden' })
  check(await rows.nth(1).getAttribute('aria-selected') === 'true', 'Selected project changed')
  await footer.getByRole('button', { name: 'Open Project', exact: true }).click()
  await page.waitForFunction(() => window.proof.events.join() === 'copy-1,mobile-open')
  await page.evaluate(() => window.proof.colors())
  const jade = page.locator('[data-item-id="Jade"]')
  await jade.click()
  check(await jade.getAttribute('aria-selected') === 'true' && await rows.locator('button').count() === 0, 'Grid selection or inline controls')
  await footer.getByRole('button', { name: 'Copy Color', exact: true }).waitFor()
  await capture('grid', ['Iris', 'Jade', 'Copy Color'])
  await footer.getByRole('button', { name: 'Actions', exact: true }).click()
  await filter.fill('details')
  await footer.getByRole('option', { name: 'Show Color Details', exact: true }).click()
  await page.waitForFunction(() => window.proof.events.join() === 'copy-1,mobile-open,Jade-details')
  check(!errors.length && !network.length, JSON.stringify({ errors, network }))
  return { captures, events: await page.evaluate(() => window.proof.events), errors, network }
}

export function launcherActionsScene(evidence, mode) {
  const paths = Object.fromEntries(['root-actions', 'root-copy', 'root-selection', 'projects', 'project-actions', 'project-date', 'grid'].map(key => [key, join(evidence, key + '-' + mode + '.png')]))
  return {
    files: Object.values(paths).map(path => path.slice(evidence.length + 1)),
    source: "import { parseLauncherSurfaceSettings } from './src/launcher-contract.ts'; import { createElement, Folder, Archive, Calendar, Link, ArrowRight } from 'lucide'; (" +
      mount.toString() + ")(parseLauncherSurfaceSettings, createElement, { Folder, Archive, Calendar, Link, ArrowRight }, " + JSON.stringify(mode) + "); await import('./src/launcher.ts')",
    check: 'async page => (' + verify.toString() + ')(page,' + JSON.stringify(mode) + ',' + JSON.stringify(paths) + ')',
  }
}
