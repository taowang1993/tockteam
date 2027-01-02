// Synthetic bridge responses for the real launcher tool views. No external effects.
const catalog = {
  base64: ['Base64 Conversion', 'Base64Conversion', 'ueli-local:Base64Conversion', 'Encode or decode Base64'],
  rowland: ['Rowland Text Editor', 'RowlandTextEditor', 'ueli-local:RowlandTextEditor', 'Format rows of text'],
  uuid: ['UUID / GUID Generator', 'UuidGenerator', 'ueli-local:UuidGenerator', 'Open UUIDs / GUIDs Generator'],
  files: ['File Search', 'FileSearch', 'file-search:invoke', 'Search files'],
  deepl: ['DeepL Translator', 'DeeplTranslator', 'ueli-network:DeeplTranslator', 'Translate with DeepL'],
  web: ['Google', 'WebSearch', 'ueli-network:WebSearch', 'Web Search'],
}

function item(name, sourceExtension, id, description, actionDescription) {
  return { name, sourceExtension, id, description, defaultAction: { actionId: 'fixture:' + id, description: actionDescription } }
}
function response(items = [], lastError) {
  return {
    before: items, after: [], sections: items.length ? [{ id: 'commands', items }] : [],
    resultSetId: 'fixture-tools', status: { indexedItemCount: items.length, rescanStatus: 'idle', ...(lastError ? { lastError } : {}) },
  }
}
function install(ctx, kind) {
  const bridge = ctx.bridge
  const search = bridge.search.bind(bridge)
  const invoke = bridge.invokeAction.bind(bridge)
  const [name, extension, id, description] = catalog[kind]
  bridge.search = async (term, ...args) => {
    if (term === name) return response([item(name, extension, id, description, kind === 'files' ? 'Search Files' : 'Open ' + name)])
    const prefix = kind === 'files' ? 'tockteam:file-search:' : kind === 'deepl' ? 'tockteam:deepl:' : kind === 'web' ? 'tockteam:web-search:' : null
    if (!prefix || !term.startsWith(prefix)) return search(term, ...args)
    const query = term.slice(prefix.length).trim()
    if (query === 'offline') return response([], 'Provider unavailable')
    if (query === 'missing') return response()
    if (kind === 'files') {
      if (query !== 'project') return response()
      return response([
        item('project-notes.md', extension, 'file:notes', 'File', 'Open file'),
        item('project-plan.pdf', extension, 'file:plan', 'File', 'Open file'),
        item('project-assets', extension, 'file:assets', 'Folder', 'Open folder'),
      ].map(result => ({
        ...result, details: '~/Documents/Project',
        additionalActions: [{ actionId: 'fixture:reveal:' + result.id, description: 'Show in Finder', keyboardShortcut: 'Cmd+O' }],
      })))
    }
    if (kind === 'deepl') {
      return query === 'Good morning' ? response([item('Guten Morgen', extension, 'deepl-translation:0', 'DeepL Translation', 'Copy translation')]) : response()
    }
    if (kind === 'web') {
      if (query !== 'design systems') return response()
      return response([
        item('Search "design systems"', extension, 'search-Google', 'Google', 'Search Google'),
        item('design systems examples', extension, 'web-suggestion:0', 'Suggestion', 'Search design systems examples'),
        item('design systems documentation', extension, 'web-suggestion:1', 'Suggestion', 'Search design systems documentation'),
      ])
    }
    return response()
  }
  bridge.invokeAction = async (action, ...args) => {
    if (typeof action === 'string' && action.startsWith('fixture:')) return { ok: true }
    return invoke(action, ...args)
  }
}

async function open(ctx, kind) {
  const [name, , id] = catalog[kind]
  await ctx.fill('#launcher-search', name)
  const result = '[data-result-id="' + id + '"]'
  await ctx.wait(result)
  await ctx.click(result)
  await ctx.key('Enter')
  await ctx.wait('.launcher-local-tool')
}
async function selectValue(ctx, selector, value) {
  const control = document.querySelector(selector)
  if (!control) throw new Error('Missing control: ' + selector)
  control.value = value
  control.dispatchEvent(new Event('change', { bubbles: true }))
  await ctx.frame()
}
async function statusContains(ctx, fragment) {
  for (let i = 0; i < 180; i++) {
    if (document.querySelector('.launcher-local-tool [role="status"]')?.textContent?.includes(fragment)) return
    await ctx.frame()
  }
  throw new Error('Tool status did not reach: ' + fragment)
}
function state(id, title, kind, expect, run) {
  return {
    id: 'tool-' + id, title, group: 'Built-In Tools', expect,
    setup(ctx) { install(ctx, kind) },
    async run(ctx) { await open(ctx, kind); if (run) await run(ctx) },
  }
}
const fill = (selector, value) => async ctx => { await ctx.fill(selector, value) }

export const toolStates = [
  state('base64-empty', 'Base64 Conversion — Empty', 'base64', '[aria-label="Base64 Input"]'),
  state('base64-encode', 'Base64 Conversion — Encode', 'base64', '[aria-label="Base64 Output"]',
    fill('[aria-label="Base64 Input"]', 'Hello, world!')),
  state('base64-invalid', 'Base64 Conversion — Invalid Input', 'base64', '.launcher-command-error:not([hidden])',
    async ctx => {
      await selectValue(ctx, '[aria-label="Base64 Operation"]', 'decode')
      await ctx.fill('[aria-label="Base64 Input"]', '%%% invalid %%%')
      await ctx.wait('.launcher-command-error:not([hidden])')
    }),
  state('rowland-empty', 'Text Editor — Empty', 'rowland', '[aria-label="Rowland Input"]'),
  state('rowland-format', 'Text Editor — Formatted Rows', 'rowland', '[aria-label="Rowland Output"]',
    async ctx => {
      await ctx.fill('[aria-label="Rowland Input"]', 'Ada\tLovelace\nGrace\tHopper\nKatherine\tJohnson')
      await ctx.fill('[aria-label="Rowland Pattern"]', '$0, $1')
    }),
  state('rowland-invalid', 'Text Editor — Invalid Pattern', 'rowland', '[aria-label="Rowland Output"]',
    async ctx => {
      await ctx.fill('[aria-label="Rowland Input"]', 'Ada\tLovelace')
      await ctx.fill('[aria-label="Rowland Pattern"]', '$UNKNOWN($0)')
      await ctx.wait('.launcher-command-error:not([hidden])')
    }),
  state('uuid-default', 'UUID Generator — Default', 'uuid', '[aria-label="Generated UUIDs"]'),
  state('uuid-v7', 'UUID Generator — Version 7 Batch', 'uuid', '[aria-label="Generated UUIDs"]',
    async ctx => {
      await ctx.fill('[aria-label="Number of UUIDs"]', '5')
      await selectValue(ctx, '[aria-label="UUID Version"]', 'v7')
      await ctx.click('.launcher-local-tool .launcher-primary-button')
    }),
  state('files-empty', 'File Search — Empty', 'files', '[aria-label="File Search Input"]',
    async ctx => { await ctx.fill('[aria-label="File Search Input"]', '') }),
  state('files-results', 'File Search — Results', 'files', '#launcher-file-search-results li',
    async ctx => {
      await ctx.fill('[aria-label="File Search Input"]', 'project')
      await ctx.wait('#launcher-file-search-results li')
    }),
  state('files-no-results', 'File Search — No Results', 'files', '.launcher-local-tool [role="status"]',
    async ctx => {
      await ctx.fill('[aria-label="File Search Input"]', 'missing')
      await statusContains(ctx, 'No files found.')
    }),
  state('files-actions', 'File Search — Actions', 'files', '.launcher-local-tool [role="menu"]:not([hidden])',
    async ctx => {
      await ctx.fill('[aria-label="File Search Input"]', 'project')
      await ctx.wait('#launcher-file-search-results li')
      await ctx.click('#launcher-file-search-results [aria-haspopup="menu"]')
    }),
  state('files-unavailable', 'File Search — Unavailable', 'files', '.launcher-local-tool [data-tone="error"]',
    async ctx => {
      await ctx.fill('[aria-label="File Search Input"]', 'offline')
      await statusContains(ctx, 'unavailable')
    }),
  state('deepl-empty', 'DeepL Translator — Empty', 'deepl', '[aria-label="Text to Translate"]'),
  state('deepl-results', 'DeepL Translator — Translation', 'deepl', '.launcher-local-tool .launcher-command-list li',
    async ctx => {
      await ctx.fill('[aria-label="Text to Translate"]', 'Good morning')
      await ctx.wait('.launcher-local-tool .launcher-command-list li')
    }),
  state('deepl-unavailable', 'DeepL Translator — Unavailable', 'deepl', '.launcher-local-tool [data-tone="error"]',
    async ctx => {
      await ctx.fill('[aria-label="Text to Translate"]', 'offline')
      await statusContains(ctx, 'unavailable')
    }),
  state('web-empty', 'Web Search — Empty', 'web', '[aria-label="Search Term"]'),
  state('web-results', 'Web Search — Suggestions', 'web', '.launcher-local-tool .launcher-command-list li',
    async ctx => {
      await ctx.fill('[aria-label="Search Term"]', 'design systems')
      await ctx.wait('.launcher-local-tool .launcher-command-list li')
    }),
  state('web-unavailable', 'Web Search — Unavailable', 'web', '.launcher-local-tool [data-tone="error"]',
    async ctx => {
      await ctx.fill('[aria-label="Search Term"]', 'offline')
      await statusContains(ctx, 'unavailable')
    }),
]
