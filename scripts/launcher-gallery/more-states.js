// Additional Project Planner states. All content goes through the launcher view
// subscription and all interactive UI is supplied by the real renderer.
const n = (type, props = {}, children = []) => ({ type, props, children })
const root = child => n('root', { navigationKey: 0, navigationDepth: 0, searchable: child.type === 'raycast-grid' || child.props.isLoading === true }, [child])
const act = (title, id, extra = {}) => n('raycast-action', { title, actionEventId: id, ...extra })
const panel = (...children) => n('raycast-action-panel', {}, children)
const submenu = (title, id, children) => n('raycast-action-submenu', {
  title, submenuEventId: 'submenu-' + id, filtering: true, keepSectionOrder: false,
  searchable: false, hasOnOpen: false, throttle: false, isLoading: false, autoFocus: false, shortcut: 'null',
}, children)
const actionList = () => root(n('raycast-list', { searchable: true, searchBarPlaceholder: 'Search projects…' }, [
  n('raycast-list-item', { id: 'atlas', title: 'Atlas Launch', subtitle: 'Product Design' }, [
    panel(
      act('Open Project', 'open'),
      n('raycast-action-section', { title: 'Planning' }, [
        act('Set Due Date', 'date', { pickDateType: 'date' }),
        submenu('Move to Workspace', 0, [
          submenu('Product Teams', 1, [act('Product Design', 'design'), act('Engineering', 'engineering')]),
          act('Research', 'research'),
        ]),
        act('Copy Project Link', 'copy'),
      ]),
      n('raycast-action-section', { title: 'Archive' }, [act('Archive Project', 'archive', { style: 'destructive' })]),
    ),
  ]),
]))
const field = (fieldKind, title, value, id, extra = {}, choices = []) => n('raycast-text-field', {
  fieldKind, title, value, fieldEventId: id, focusRequest: 0, ...extra,
}, choices.map(([title, value]) => n('raycast-form-dropdown-item', { title, value })))
const form = (invalid = false) => root(n('raycast-form', {}, [
  n('raycast-form-description', { title: 'Launch Milestone', text: 'Set the owner and delivery date for this milestone.' }),
  field('text', 'Milestone Name', invalid ? '' : 'Release Readiness Review', 'name', {
    placeholder: 'Enter a milestone name', ...(invalid ? { error: 'Enter a milestone name before saving.' } : {}),
  }),
  field('textarea', 'Notes', 'Review the launch checklist with Design and Engineering.', 'notes'),
  field('dropdown', 'Owner', 'jordan', 'owner', {}, [['Maya Chen', 'maya'], ['Jordan Lee', 'jordan'], ['Sam Rivera', 'sam']]),
  field('date', 'Target Date', '2026-12-22', 'target', { dateType: 'date' }),
  field('tagpicker', 'Workstreams', ['design', 'engineering'], 'streams', {}, [
    ['Design', 'design'], ['Engineering', 'engineering'], ['Research', 'research'], ['Quality', 'quality'],
  ]),
  field('checkbox', 'Notifications', true, 'notify', { label: 'Notify the milestone owner' }),
  act('Save Milestone', 'save', { submitForm: true }),
]))
// Passive, self-contained SVG artwork is passed as a normal Grid image
// projection. The launcher validates and paints each image itself.
const palettes = [
  ['Harbor', '#d3e9f4', '#80b6cb', '#397b94', '#235269', '#f4c98d'],
  ['Dunes', '#f4dfb9', '#e5b67d', '#c18b58', '#9a603e', '#f5e3a5'],
  ['Forest', '#d5e7db', '#a2c6ad', '#659679', '#355d49', '#f0c891'],
  ['Alpine', '#dcdcf3', '#aaaad1', '#767cb0', '#505789', '#f2cdad'],
  ['Sunset', '#f3d4c7', '#dfab9e', '#bb7887', '#84566e', '#f7c56f'],
  ['Lagoon', '#d1ece6', '#8fcbbd', '#4ba295', '#26756f', '#f6d3a2'],
]
const art = ([, sky, far, mid, near, sun]) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160" viewBox="0 0 240 160"><rect width="240" height="160" fill="${sky}"/><circle cx="181" cy="38" r="19" fill="${sun}"/><path d="M0 103 L48 53 L87 87 L139 39 L196 92 L240 62 L240 160 L0 160 Z" fill="${far}"/><path d="M0 116 Q45 76 91 102 T175 97 T240 91 L240 160 L0 160 Z" fill="${mid}"/><path d="M0 133 Q48 112 98 129 T180 119 T240 122 L240 160 L0 160 Z" fill="${near}"/></svg>`
  return 'data:image/svg+xml;base64,' + btoa(svg)
}
const grid = () => root(n('raycast-grid', {
  columns: 3, aspectRatio: '3/2', fit: 'fill', searchable: true,
  searchBarPlaceholder: 'Search landscape studies…', filtering: true,
}, palettes.map((palette, i) => {
  const source = art(palette)
  return n('raycast-grid-item', { id: 'study-' + i, title: palette[0], contentLight: source, contentDark: source },
    [panel(act('Copy Palette', 'copy-' + i))])
})))
const identity = { extensionId: 'project-planner', sessionId: 'planner-more-gallery' }
const show = async (ctx, view) => {
  ctx.emit('onUserRaycastView', { type: 'launching', ...identity, revision: 0, mode: 'view',
    launch: { digest: 'a'.repeat(64), command: 'projectPlanner', title: 'Project Planner', arguments: [] } })
  await ctx.frame()
  ctx.emit('onUserRaycastView', { type: 'ready', ...identity, revision: 0, root: view })
  await ctx.frame()
}
const actions = async ctx => {
  await ctx.click('[aria-label="Actions"]')
  await ctx.wait('[aria-label="Search Actions"]')
}
const make = (id, title, expect, view, run) => ({
  id: 'more-' + id, title, group: 'Extensions', expect,
  async run(ctx) { await show(ctx, view()); if (run) await run(ctx) },
})
export const moreStates = [
  make('action-search', 'Search Project Actions', '[aria-label="Search Actions"]', actionList, async ctx => {
    await actions(ctx)
    await ctx.fill('[aria-label="Search Actions"]', 'date')
    await ctx.wait('[role="option"][aria-label="Set Due Date"]')
  }),
  make('action-empty', 'No Matching Actions', '[data-slot="action-panel"] [role="status"]:not([hidden])', actionList, async ctx => {
    await actions(ctx)
    await ctx.fill('[aria-label="Search Actions"]', 'transfer ownership')
  }),
  make('nested-actions', 'Nested Workspace Actions', '[data-slot="action-panel"][aria-label="Product Teams"]:not([hidden])', actionList, async ctx => {
    await actions(ctx)
    await ctx.click('[role="option"][aria-label="Move to Workspace"]')
    await ctx.click('[role="option"][aria-label="Product Teams"]')
  }),
  make('filled-form', 'Completed Milestone Form', 'form [data-slot="field"]', () => form()),
  make('invalid-form', 'Milestone Validation', 'form [role="alert"]:not([hidden])', () => form(), async ctx => {
    await ctx.fill('[aria-label="Milestone Name"]', '')
    ctx.emit('onUserRaycastView', { type: 'patch', ...identity, revision: 1, status: 'ready', root: form(true) })
    await ctx.frame()
  }),
  make('date-suggestions', 'Target Date Suggestions', '[role="listbox"][aria-label="Target Date Date Suggestions"]', () => form(), async ctx => {
    await ctx.fill('[aria-label="Target Date Date Expression"]', 'tomorrow')
  }),
  make('artwork-grid', 'Landscape Studies', '[data-slot="grid-content"] img', grid),
  make('artwork-search', 'Search Landscape Studies', '[data-slot="grid-content"] img', grid, async ctx => {
    await ctx.fill('[aria-label="Search Extension"]', 'Forest')
  }),
  make('loading', 'Loading Project Timeline', '[data-slot="collection-loading"]:not([hidden])', () =>
    root(n('raycast-list', { isLoading: true, searchable: true, searchBarPlaceholder: 'Search milestones…' }, []))),
  make('failure', 'Timeline Sync Failed', '[data-toast-style="failure"]', actionList, async ctx => {
    ctx.emit('onUserRaycastView', { type: 'toast', ...identity, revision: 0, title: 'Timeline Sync Failed',
      message: 'The workspace could not be reached. Your local milestones are still available.',
      style: 'failure', feedbackKind: 'toast', toastId: 'toast-1', toastRevision: 1, toastOperation: 'show' })
    await ctx.frame()
  }),
]
