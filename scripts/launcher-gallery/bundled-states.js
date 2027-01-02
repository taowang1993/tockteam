const node = (type, props = {}, children = []) => ({ type, props, children })
const action = (title, id, extra = {}) => node('raycast-action', { title, actionEventId: id, ...extra })
const option = (title, value) => node('raycast-form-dropdown-item', { title, value })
const field = (title, value, id, options) =>
  node(
    'raycast-form-dropdown',
    { title, value, fieldEventId: id },
    options.map(([a, b]) => option(a, b)),
  )
const languages = [
  ['Auto-Detect', 'auto'],
  ['English', 'en'],
  ['French', 'fr'],
  ['Spanish', 'es'],
  ['Japanese', 'ja'],
]
const form = (fields) =>
  node('root', { preferenceSetup: true, navigationDepth: 0, searchable: false, querySequence: 0 }, [
    node('raycast-form', {}, [...fields, node('raycast-action-panel', {}, [action('Continue', 'continue')])]),
  ])
const translateSetup = () =>
  form([
    field('Translate from', 'auto', 'from', languages),
    field('Primary Language', 'en', 'primary', languages.slice(1)),
    field('Secondary Language', 'fr', 'secondary', languages.slice(1)),
  ])
const canSetup = () =>
  form([
    node('raycast-text-field', { title: 'Browser Targets', value: 'chrome 100', fieldEventId: 'query' }),
    field('Show Release Dates', 'true', 'date', [
      ['Yes', 'true'],
      ['No', 'false'],
    ]),
    field('Show Partial Support', 'false', 'partial', [
      ['Yes', 'true'],
      ['No', 'false'],
    ]),
    field('Brief Mode', 'false', 'brief', [
      ['Yes', 'true'],
      ['No', 'false'],
    ]),
  ])
const translate = () =>
  node('root', { searchEventId: 'search', queryCurrent: true, navigationDepth: 0 }, [
    node(
      'raycast-list',
      { searchText: 'Good morning', searchBarPlaceholder: 'Enter text to translate', isShowingDetail: false },
      [
        node('raycast-dropdown', { value: 'en', fieldEventId: 'language' }, [
          node('raycast-dropdown-item', { title: 'English', value: 'en' }),
          node('raycast-dropdown-item', { title: 'French', value: 'fr' }),
          node('raycast-dropdown-item', { title: 'Spanish', value: 'es' }),
        ]),
        node(
          'raycast-list-item',
          { title: 'Bonjour', subtitle: 'French', accessories: JSON.stringify([{ text: 'French' }]) },
          [action('Copy Translation', 'copy'), action('Play Text-To-Speech', 'play')],
        ),
        node(
          'raycast-list-item',
          { title: 'Buenos días', subtitle: 'Spanish', accessories: JSON.stringify([{ text: 'Spanish' }]) },
          [action('Copy Translation', 'copy-es'), action('Play Text-To-Speech', 'play-es')],
        ),
      ],
    ),
  ])
const kaomoji = [
  ['Happy', '(^_^)'],
  ['Joy', '(^o^)'],
  ['Smile', '(＾▽＾)'],
  ['Laugh', '(≧▽≦)'],
  ['Wink', '(^_~)'],
  ['Blush', '(⁄ ⁄>⁄ω⁄<⁄ ⁄)'],
  ['Cheer', '\(★ω★)/'],
  ['Love', '(♡˙︶˙♡)'],
  ['Excited', 'ヽ(>∀<☆)ノ'],
  ['Pleased', '(⌒▽⌒)'],
  ['Sad', '(╥﹏╥)'],
  ['Surprised', '(°o°)'],
  ['Sleepy', '(-_-) zzz'],
  ['Thinking', '(・_・?)'],
  ['Wave', '(・ω・)ノ'],
]
function kaomojiSvg(text, fill) {
  const entities = Array.from(text, (ch) => '&#' + ch.codePointAt(0) + ';').join('')
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" >\n  <text dominant-baseline="middle" x="45" y="45" text-anchor="middle" fill="' +
    fill +
    '" font-size="8px" text-length="90" length-adjust="spacing">\n    ' +
    entities +
    '\n  </text>\n</svg>'
  return 'data:image/svg+xml;base64,' + btoa(svg)
}
const faceActions = i => [
  action('Paste in Active App', 'paste-' + i),
  action('Copy to Clipboard', 'copy-' + i),
  action('Pin to Favorites', 'pin-' + i),
  action('Open Extension Preferences', 'settings-' + i),
]
const faceList = () => node('raycast-list', { queryCurrent: true, searchEventId: 'search' }, [
  node('raycast-section', { title: 'Faces', subtitle: String(kaomoji.length) },
    kaomoji.map(([title, text], index) => node('raycast-list-item', {
      title: text, accessories: JSON.stringify([{ text: title }]),
    }, faceActions(index)))),
])
const grid = () =>
  node('raycast-grid', { queryCurrent: true, searchEventId: 'search' }, [
    node(
      'raycast-section',
      { title: 'Faces', subtitle: String(kaomoji.length) },
      kaomoji.map(([title, text], i) =>
        node('raycast-grid-item', { title, contentDark: kaomojiSvg(text, '#fff'), contentLight: kaomojiSvg(text, '#000') }, faceActions(i)),
      ),
    ),
  ])
const canList = () =>
  node(
    'raycast-list',
    {
      navigationDepth: 0,
      searchEventId: 'search',
      searchText: 'css grid',
      queryCurrent: true,
      visibleCount: 4,
      matchCount: 4,
      totalCount: 581,
      preferencesEventId: 'preferences',
      themeEventId: 'theme',
    },
    [
      ...['CSS Grid', 'CSS Subgrid', 'CSS Grid Layout', 'CSS Grid Masonry'].map((title, i) =>
        node(
          'raycast-list-item',
          {
            title,
            accessories: JSON.stringify([
              { text: ['CSS', 'CSS', 'CSS', 'CSS'][i] },
              { tooltip: ['Supported', 'Supported', 'Supported', 'Partial support'][i] },
            ]),
          },
          [action('Show Details', 'details-' + i), action('Open in Browser', 'browser-' + i)],
        ),
      ),
    ],
  )
const canDetail = () =>
  node(
    'raycast-list',
    {
      navigationDepth: 1,
      navigationTitle: 'CSS Grid',
      navigationEventId: 'back',
      searchEventId: 'search',
      searchText: '',
      queryCurrent: true,
      visibleCount: 4,
      matchCount: 4,
      totalCount: 4,
      preferencesEventId: 'preferences',
    },
    [
      ...[
        ['Chrome', 'Supported since version 57', 'Supported'],
        ['Firefox', 'Supported since version 52', 'Supported'],
        ['Safari', 'Supported since version 10.1', 'Supported'],
        ['Edge', 'Supported since version 16', 'Supported'],
      ].map(([title, text, tooltip], i) =>
        node('raycast-list-item', { title, accessories: JSON.stringify([{ text }, { tooltip }]) }, [
          action('Open in Browser', 'browser-' + i),
        ]),
      ),
    ],
  )
const descriptors = {
  'google-translate': {
    id: 'trusted-raycast:google-translate:translate',
    name: 'Google Translate',
    command: 'translate',
    imageKey: 'trusted-raycast-google-translate',
  },
  'kaomoji-search': {
    id: 'trusted-raycast:kaomoji-search:index',
    name: 'Kaomoji Search',
    command: 'index',
    imageKey: 'trusted-raycast-kaomoji-search',
  },
  'can-i-use': {
    id: 'trusted-raycast:can-i-use:index',
    name: 'Can I Use',
    command: 'index',
    imageKey: 'trusted-raycast-can-i-use',
  },
}
function fixture(ctx, extensionId, mode) {
  const d = descriptors[extensionId]
  const packet = { type: 'ready', extensionId, sessionId: 'gallery-session', generation: 'gallery-generation', revision: 0 }
  const root = () => {
    if (mode === 'list' || mode === 'menu') return faceList()
    if (mode === 'empty' || mode === 'waiting') {
      return node('raycast-list', {
        searchEventId: 'search', searchText: mode === 'empty' ? 'xyzxyz' : 'grid', queryCurrent: mode !== 'waiting',
        ...(extensionId === 'can-i-use' ? { visibleCount: 0, matchCount: 0, totalCount: 581 } : {}),
      })
    }
    return mode === 'setup'
      ? extensionId === 'can-i-use'
        ? canSetup()
        : translateSetup()
      : extensionId === 'google-translate'
        ? translate()
        : extensionId === 'kaomoji-search'
          ? grid()
          : canList()
  }
  ctx.bridge.search = async () => ({
    before: [],
    after: [],
    resultSetId: 'launcher-results:42',
    sections: [
      {
        id: 'commands',
        items: [
          {
            id: d.id,
            name: d.name,
            sourceExtension: d.name,
            imageKey: d.imageKey,
            description: d.name,
            defaultAction: { actionId: 'launcher-action:bundled', description: 'Open ' + d.name },
          },
        ],
      },
    ],
    status: { indexedItemCount: 1, rescanStatus: 'idle' },
  })
  ctx.bridge.invokeAction = async () => {
    ctx.emit('onTrustedRaycastView', { ...packet, root: root(), status: 'ready' })
    return { ok: true }
  }
  ctx.bridge.trustedRaycastEvent = async (event) => {
    if (mode === 'details' && event.kind === 'action' && event.eventId.startsWith('details-')) {
      ctx.emit('onTrustedRaycastView', { ...packet, type: 'patch', revision: 1, status: 'ready', root: canDetail() })
    }
  }
  ctx.bridge.trustedRaycastClose = async () => {}
  return { packet, root }
}
async function open(ctx, extensionId, mode) {
  await ctx.fill('#launcher-search', descriptors[extensionId].name)
  const selector = '[data-result-id="' + descriptors[extensionId].id + '"]'
  await ctx.wait(selector)
  await ctx.click(selector)
  await ctx.key('Enter')
  const view =
    mode === 'setup'
      ? '[data-view="preference-setup"]'
      : extensionId === 'google-translate'
        ? '[data-view="translate"]'
        : extensionId === 'kaomoji-search'
          ? '[data-view="kaomoji"]'
          : '[data-view="can-i-use"]'
  await ctx.wait(view)
  return view
}
export const bundledStates = [
  ...[
    ['translate', 'Google Translate', 'google-translate', 'runtime', '[data-view="translate"]'],
    ['translate-setup', 'Google Translate Preferences', 'google-translate', 'setup', '[data-view="preference-setup"]'],
    ['kaomoji', 'Kaomoji Search', 'kaomoji-search', 'runtime', '[data-view="kaomoji"]'],
    ['kaomoji-list', 'List View', 'kaomoji-search', 'list', '[data-view="kaomoji"] .launcher-command-row'],
    ['kaomoji-actions', 'Paste and Copy Actions', 'kaomoji-search', 'menu', 'details[open] .launcher-command-menu button:focus'],
    ['kaomoji-none', 'No Kaomoji Found', 'kaomoji-search', 'empty', '[data-view="kaomoji"] .launcher-command-empty'],
    ['can-i-use-waiting', 'Searching for Features', 'can-i-use', 'waiting', '[data-view="can-i-use"] .launcher-command-empty'],
    ['can-i-use-none', 'No Matching Features', 'can-i-use', 'empty', '[data-view="can-i-use"] .launcher-command-empty'],
    ['can-i-use', 'Can I Use', 'can-i-use', 'runtime', '[data-view="can-i-use"]'],
    [
      'can-i-use-details',
      'Browser Support Details',
      'can-i-use',
      'details',
      '[data-view="can-i-use"] button[aria-label="Open in Browser"]',
    ],
    ['can-i-use-setup', 'Can I Use Preferences', 'can-i-use', 'setup', '[data-view="preference-setup"]'],
    ['can-i-use-brief', 'Brief Mode Options', 'can-i-use', 'setup', '[role="listbox"][aria-label="Brief Mode"] [role="option"]:focus'],
  ].map(([id, title, extensionId, mode, expect]) => ({
    id: 'bundled-' + id,
    title,
    group: descriptors[extensionId].name,
    expect,
    setup(ctx) {
      fixture(ctx, extensionId, mode)
    },
    async run(ctx) {
      await open(ctx, extensionId, mode)
      if (id === 'can-i-use-brief') {
        const trigger = 'button[aria-label="Brief Mode"]'
        await ctx.click(trigger)
        const selected = await ctx.wait(this.expect)
        const box = selected.parentElement.getBoundingClientRect()
        const rect = document.querySelector(trigger).getBoundingClientRect()
        const gap = Math.min(Math.abs(box.top - rect.bottom), Math.abs(rect.top - box.bottom))
        if (selected.innerText !== 'No' || box.top < 0 || box.bottom > innerHeight || gap > 5 ||
            Math.abs(box.left - rect.left) > 1) throw Error('Brief Mode menu lost its anchor or focus')
      }
      if (mode === 'menu') {
        const input = await ctx.wait('#trusted-raycast-search')
        input.focus()
        input.click()
        await ctx.key('k', { metaKey: true })
        const focused = await ctx.wait(this.expect)
        if (focused.innerText.trim() !== 'Paste in Active App' || parseFloat(getComputedStyle(focused).outlineWidth) < 2) {
          throw Error('The first Kaomoji action is not visibly focused')
        }
      }
      if (mode === 'details') await ctx.click('[data-view="can-i-use"] button[aria-label="Show Details"]')
      await ctx.frame()
    },
  })),
  {
    id: 'bundled-translate-failure',
    title: 'Translation Unavailable',
    group: 'Google Translate',
    expect: '[data-view="translate"] [role="alert"]:not([hidden])',
    setup(ctx) {
      const { packet } = fixture(ctx, 'google-translate', 'runtime')
      const invoke = ctx.bridge.invokeAction
      ctx.bridge.invokeAction = async (...args) => {
        const result = await invoke(...args)
        await ctx.frame()
        ctx.emit('onTrustedRaycastView', {
          ...packet,
          type: 'error',
          revision: 1,
          message: 'Translation could not be completed. Please try again.',
        })
        return result
      }
    },
    async run(ctx) {
      await open(ctx, 'google-translate', 'runtime')
      await ctx.wait(this.expect)
      await ctx.frame()
    },
  },
]
