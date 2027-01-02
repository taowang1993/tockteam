const item = (id, name, description, imageKey, sourceExtension, action = 'Open Command') => ({
  id, name, description, imageKey, sourceExtension, defaultAction: { actionId: 'run-' + id, description: action },
})
const code = {
  ...item('code', 'Visual Studio Code', 'Application', 'vscode', 'ApplicationSearch'),
  additionalActions: [
    { actionId: 'show', description: 'Show in Finder', keyboardShortcut: 'Cmd+O' },
    { actionId: 'path', description: 'Copy Path', keyboardShortcut: 'Cmd+Shift+C' },
  ],
}
const file = item('files', 'File Search', 'Search files and folders', 'simple-file-search-macos', 'FileSearch')
const tutor = item('tutor', 'Study Notes', 'Open TockTutor', 'tocktutor', 'TockTutor')
const web = item('docs', 'Design System', 'Browser Bookmark', 'browser-bookmarks', 'BrowserBookmarks')
const project = item('team', 'Project Review', 'Open TockCoder', 'tockcoder', 'TockCoder')
const workflow = item('plan', 'Start Workday', 'Workflow', 'workflow', 'Workflow', 'Run Workflow')
const color = item('color', 'Color Converter', 'Convert HEX, HSL and RGB', 'color-converter', 'ColorConverter')
const sections = { pinned: [code, file, tutor], recent: [project, workflow, web, color] }
const selected = '[role="option"][aria-selected="true"]'
const empty = '#launcher-results:empty'
const actions = '#launcher-actions-menu [role="option"]'
function scene(id, title, term, groups, options = {}) {
  return {
    id, title, group: options.group ?? 'Search',
    setup(ctx) {
      Object.assign(ctx.settings, options.settings)
      ctx.bridge.search = async () => {
        if (options.reject) throw Error('Unavailable')
        return {
          resultSetId: 'search-' + id, status: { indexedItemCount: 124, lastError: options.error },
          sections: Object.entries(groups).map(([id, items]) => ({ id, items })),
        }
      }
      options.setup?.(ctx)
    },
    async run(ctx) {
      if (term) await ctx.fill('#launcher-search', term)
      await options.run?.(ctx)
    },
    expect: options.expect ?? (Object.keys(groups).length ? selected : empty),
  }
}
const command = (id, title, fallback = false, fail = false, run) => {
  const digest = 'a'.repeat(64)
  const entry = {
    ...item('user-raycast:' + digest + ':openPlanner', 'Project Planner', 'Workspace Tools',
      'tockcoder', 'User Extensions', fallback ? 'Use Search Text' : 'Open Planner'),
    commandInput: fallback ? 'fallback' : 'command',
  }
  return scene(id, title, fallback ? 'Café 資料' : 'project', { [fallback ? 'fallbacks' : 'results']: [entry] }, {
    group: 'Commands',
    setup(ctx) {
      ctx.bridge.commandInfo = async () => {
        if (fail === 'loading') return new Promise(() => {})
        if (fail) throw Error('Unavailable')
        return {
          installationId: digest, fallback,
          launch: { digest, command: 'openPlanner', title: 'Project Planner', arguments: [
            { name: 'note', type: 'text', placeholder: 'Project Note', required: true },
          ] },
        }
      }
    },
    run,
    expect: fail ? selected : 'input[placeholder="Project Note"]',
  })
}
const showHistory = { run: ctx => ctx.click('#launcher-history-toggle'), expect: '#launcher-history:not([hidden])' }
export const searchStates = [
  scene('home', 'Pinned and Recent', '', sections),
  scene('results', 'Search Results', 'design', { results: [
    web, item('system', 'Design System Library', 'Shared Folder', 'file-search-folder', 'FileSearch'),
    item('spec', 'Design Specifications', 'Open in Firefox', 'browser-firefox', 'BrowserBookmarks'),
  ] }),
  scene('actions', 'Result Actions', 'code', { results: [code] }, {
    run: ctx => ctx.key('k', { metaKey: true }), expect: actions,
  }),
  ...[['selection', 'Selected Search Text After Escape'], ['locale', 'Filtered Actions After a Language Change']].map(([key, title]) =>
    scene(key === 'locale' ? 'keyboard-actions-locale' : 'keyboard-search-selection', title, 'design', {
      results: [web, { ...code, name: 'Design System Code' }],
    }, {
      group: 'Keyboard and VoiceOver',
      async run(ctx) {
        await ctx.wait(selected)
        await ctx.key('ArrowDown')
        await ctx.wait('[data-result-id="code"][aria-selected="true"]')
        await ctx.key('k', { metaKey: true })
        const filter = '#launcher-actions-menu [role="combobox"]'
        await ctx.fill(filter, 'copy')
        if (key === 'locale') {
          ctx.emit('onLocale', 'zh-CN')
          await ctx.frame()
          const action = await ctx.wait(actions + '[aria-selected="true"]')
          if (document.activeElement !== document.querySelector(filter) || document.activeElement.value !== 'copy' ||
              !action.textContent.includes('Copy Path')) throw Error('Filter lost during language change')
        } else {
          await ctx.key('Escape')
          await ctx.key('Escape')
          const input = await ctx.wait('#launcher-search:focus')
          input.select()
          if (input.value.slice(input.selectionStart, input.selectionEnd) !== 'design' ||
              document.querySelector(selected)?.dataset.resultId !== 'code') throw Error('Search selection lost after Escape')
        }
      },
      expect: key === 'locale' ? actions : '#launcher-search:focus',
    })),
  ...[['filtered', 'Filtered Actions', 'copy'], ['empty', 'No Matching Actions', 'unlisted']].map(([id, name, query]) =>
    scene('search-actions-' + id, name, 'code', { results: [code] }, {
      async run(ctx) {
        await ctx.key('k', { metaKey: true })
        await ctx.fill('#launcher-actions-menu [role="combobox"]', query)
      },
      expect: id === 'filtered' ? actions + '[aria-selected="true"]' : '#launcher-actions-menu [role="status"]:not([hidden])',
    })),
  scene('history', 'Search History', '', sections, showHistory),
  scene('history-empty', 'Empty History', '', sections, { ...showHistory, settings: { history: [] } }),
  scene('search-pending', 'Waiting for Results', '', sections, {
    async run(ctx) {
      await ctx.wait(selected)
      ctx.bridge.search = () => new Promise(() => {})
      await ctx.fill('#launcher-search', 'release plan')
      await ctx.frame()
      if (document.querySelector('[data-result-id]')) throw Error('Stale search targets')
    },
    expect: '#launcher-search:focus',
  }),
  scene('no-matches', 'No Matches', 'alpine draft', {}),
  scene('no-items', 'Empty Index', '', {}),
  scene('unavailable', 'Search Unavailable', 'report', {}, { reject: true }),
  scene('warning', 'Partial Results', 'notes', { results: [tutor] }, {
    error: 'Some files are unavailable. Check your search settings.',
  }),
  scene('providers', 'Provider Status', '', sections, {
    settings: { providerStatuses: [{ extensionId: 'BrowserBookmarks', state: 'unavailable' }] },
    expect: '#launcher-provider-statuses:not([hidden])',
  }),
  scene('calculator', 'Calculator', '365 * 24', { results: [
    item('calculator:instantResult', '8760', 'Calculation', 'calculator', 'Calculator', 'Copy Answer'),
  ] }),
  scene('expanded', 'Expanded Results', 'design', { results: [
    { ...web, details: 'Design Team · Reference Library' },
    { ...code, name: 'Design Workspace', details: '~/Projects/Design' },
    { ...file, name: 'Design Guidelines.pdf', details: '~/Documents/Guides' },
  ] }, { settings: { searchResultLayout: 'detailed', showSearchIcon: true, searchBarSize: 'small' } }),
  scene('localized', 'Chinese Search', '设计', { results: [
    { ...project, name: '设计评审', description: '打开工作区' },
    { ...web, name: '设计规范', description: '浏览器书签' },
  ] }, { settings: { locale: 'zh-CN', showSearchIcon: true } }),
  scene('long-labels', 'Long Titles and Paths', 'community', { results: [
    { ...web, name: 'Community Research and Product Planning for International Teams', description: 'Shared documents / Archive / Product planning / Community research / Notes' },
    { ...file, name: 'Community Workshop Minutes and Action Items.pdf', description: 'File' },
  ] }),
  scene('workflow', 'Running Workflow', 'workday', { commands: [workflow] }, {
    setup({ bridge }) { bridge.invokeAction = () => new Promise(() => {}) },
    run: ctx => ctx.key('Enter'), expect: '#launcher-details button:disabled',
  }),
  command('arguments', 'Command Arguments'),
  command('required', 'Required Argument', false, false, ctx => ctx.key('Enter')),
  command('fallback', 'Search Fallback', true, false, ctx => ctx.fill('input[placeholder="Project Note"]', 'Research notes')),
  command('inputs-loading', 'Loading Command Inputs', false, 'loading'),
  command('inputs-error', 'Unavailable Command Inputs', false, true),
]
