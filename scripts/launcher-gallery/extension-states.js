// Project Planner projections for the real launcher renderer. Each capture starts
// in a fresh launcher. The bridge owns the actual view subscription.
const node = (type, props = {}, children = []) => ({ type, props, children })
const action = (title, id, extra = {}) => node('raycast-action', { title, actionEventId: id, ...extra })
const panel = (...children) => node('raycast-action-panel', {}, children)
const section = (title, children) => node('raycast-section', { title }, children)
const root = child => node('root', { navigationKey: 0, navigationDepth: 0 }, [child])
const list = (children, props = {}) => root(node('raycast-list', {
  searchable: true, searchBarPlaceholder: 'Search projects…', ...props,
}, children))
const detail = (title, description, owner, tags) => node('raycast-detail', {
  markdown: `# ${title}\n\n${description}\n\n## Next Milestones\n\n- Review the scope with the team\n- Share the release checklist\n\n[Project brief](https://example.com/projects/atlas-brief)`,
}, [
  node('raycast-detail-markdown-link', { actionEventId: 'action-' + (100 + Math.max(0, projects.findIndex(p => p[0] === title)) * 2), index: 0 }),
  node('raycast-detail-metadata', {}, [
    node('raycast-detail-label', { title: 'Owner', text: owner }),
    node('raycast-detail-separator'),
    node('raycast-detail-tag-list', { title: 'Labels' }, tags.map(text => node('raycast-detail-tag', { text }))),
    node('raycast-detail-link', { title: 'Reference', text: 'Open Project Brief', actionEventId: 'action-' + (101 + Math.max(0, projects.findIndex(p => p[0] === title)) * 2) }),
  ]),
  panel(action('Open Project', 'open-brief-' + Math.max(0, projects.findIndex(p => p[0] === title)))),
])
const projects = [
  ['Atlas Launch', 'Design', 'Due Dec 19', 'Coordinate the launch checklist and prepare the final release materials.', 'Maya Chen', ['Design', 'Launch']],
  ['Mobile Navigation', 'Engineering', 'Due Dec 22', 'Bring the mobile navigation patterns into alignment across platforms.', 'Jordan Lee', ['Mobile', 'Engineering']],
  ['Research Library', 'Research', 'Due Jan 08', 'Organize interview notes and publish the research synthesis.', 'Sam Rivera', ['Research', 'Documentation']],
  ['Accessibility Audit', 'Quality', 'Due Jan 12', 'Review keyboard access and screen reader behavior across core flows.', 'Alex Morgan', ['Accessibility', 'Quality']],
]
const row = (p, index, withDetail = false) => node('raycast-list-item', {
  id: `project-${index}`, title: p[0], subtitle: p[1],
}, [
  node('raycast-list-accessory', { kind: 'text', value: p[2] }),
  panel(action('Open Project', `open-${index}`), action('Set Due Date', `date-${index}`, { pickDateType: 'date' })),
  ...(withDetail ? [detail(p[0], p[3], p[4], p[5])] : []),
])
const formField = (fieldKind, title, value, id, extra = {}, options = []) => node('raycast-text-field', {
  fieldKind, title, value, fieldEventId: id, focusRequest: 0, ...extra,
}, options.map(([title, value]) => node('raycast-form-dropdown-item', { title, value })))
const form = (...children) => root(node('raycast-form', {}, children))
const formFields = () => [
  node('raycast-form-description', { title: 'Project Details', text: 'Plan the next milestone and assign its owner.' }),
  formField('text', 'Project Name', 'Atlas Launch', 'name', { placeholder: 'Enter a project name' }),
  formField('textarea', 'Description', 'Prepare the launch checklist and release materials.', 'description'),
  formField('dropdown', 'Owner', 'maya', 'owner', {}, [['Maya Chen', 'maya'], ['Jordan Lee', 'jordan'], ['Sam Rivera', 'sam']]),
  formField('date', 'Due Date', '2026-12-19', 'due', { dateType: 'date' }),
  formField('tagpicker', 'Labels', ['design', 'launch'], 'labels', {}, [['Design', 'design'], ['Launch', 'launch'], ['Research', 'research'], ['Engineering', 'engineering']]),
  formField('checkbox', 'Notifications', true, 'notify', { label: 'Notify the project owner' }),
  action('Save Project', 'save', { submitForm: true }),
]
const actionRoot = () => list([
  ...projects.map((p, i) => node('raycast-list-item', { id: `project-${i}`, title: p[0], subtitle: p[1] }, [
    panel(
      action('Open Project', `open-${i}`),
      node('raycast-action-section', { title: 'Planning' }, [
        action('Set Due Date', `date-${i}`, { pickDateType: 'date' }),
        node('raycast-action-submenu', {
          title: 'Move to Workspace', submenuEventId: 'submenu-' + i, filtering: true,
          keepSectionOrder: false, searchable: false, hasOnOpen: false, throttle: false,
          isLoading: false, autoFocus: false, shortcut: 'null',
        }, [action('Product Design', `design-${i}`), action('Engineering', `engineering-${i}`), action('Research', `research-${i}`)]),
      ]),
    ),
  ])),
])
const identity = { extensionId: 'project-planner', sessionId: 'planner-gallery' }
const show = async (ctx, view, title = 'Project Planner') => {
  ctx.emit('onUserRaycastView', { type: 'launching', ...identity, revision: 0, mode: 'view',
    launch: { digest: 'a'.repeat(64), command: 'projectPlanner', title, arguments: [] } })
  await ctx.frame()
  ctx.emit('onUserRaycastView', { type: 'ready', ...identity, revision: 0, root: view })
  await ctx.frame()
}
const state = (id, title, expect, view, interaction) => ({
  id: 'extension-' + id, title, group: 'Extensions', expect,
  async run(ctx) {
    await show(ctx, typeof view === 'function' ? view() : view)
    await ctx.wait(interaction?.initial ?? expect)
    if (interaction?.click) await ctx.click(interaction.click)
    if (interaction?.after) await ctx.wait(interaction.after)
    if (interaction?.nextClick) await ctx.click(interaction.nextClick)
    if (interaction?.message) {
      ctx.emit('onUserRaycastView', { ...identity, revision: 0, ...interaction.message })
      await ctx.frame()
    }
  },
})
// Use a date with a fixed day and local time so the numeric editor is comparable across hosts.
const keyboardState = (id, title, expect, interact) => ({
  id: 'keyboard-' + id, title, group: 'Keyboard and VoiceOver', expect,
  async run(ctx) {
    await show(ctx, form(
      formField('date', 'Form Date', new Date(2026, 11, 15, 18, 28, 10, 784).toISOString(), 'sessionDate', { dateType: 'date_time' }),
      formField('dropdown', 'Color', 'blue', 'sessionColor', {}, [['Blue', 'blue'], ['Green', 'green']]),
      formField('tagpicker', 'Tags', ['red'], 'sessionTags', {}, [['Red', 'red'], ['Blue', 'blue']]),
      node('raycast-form-description', { title: 'Callback Results', text: 'Toast API Returned 0 · Confirmation 0 · Form Submitted 0 · Search 0' }),
      panel(action('Pick Action Date', 'pick-date', { pickDateType: 'date_time' }), action('Submit Form Date', 'submit', { submitForm: true })),
    ), 'Keyboard and VoiceOver Check')
    await ctx.wait('[aria-label="Show Calendar for Form Date"]')
    await interact(ctx)
    await ctx.frame()
  },
})
const openCalendar = async ctx => {
  await ctx.click('[aria-label="Show Calendar for Form Date"]')
  await ctx.wait('[data-slot="date-calendar"] [role="grid"]')
}
const editDate = async ctx => {
  await openCalendar(ctx)
  document.querySelector('[data-slot="date-control"] input[type="datetime-local"]').focus()
  await ctx.frame()
}
const findDate = async ctx => {
  await ctx.click('[aria-label="Actions"]')
  await ctx.fill('[data-slot="action-panel"] [role="combobox"]', 'pick')
}
const chooseDate = async ctx => {
  await findDate(ctx)
  await ctx.click('[role="option"][aria-label="Pick Action Date"]')
}
const progress = {
  type: 'toast', ...identity, revision: 0, feedbackKind: 'toast', toastOperation: 'show',
  toastId: 'toast-1', toastRevision: 1, style: 'animated',
  title: 'Updating Project', message: 'Syncing the latest milestones for Atlas Launch.',
}
const failed = {
  ...progress, style: 'failure', title: 'Could Not Update Project',
  message: 'The workspace is offline. You can keep editing the saved draft.',
  primaryAction: { title: 'Try Again', eventId: 'toast-action-1' },
  secondaryAction: { title: 'Open Draft', eventId: 'toast-action-2' },
}
const notify = (id, title, events, background = false) => ({
  id: 'notice-' + id, title, group: 'Notifications', expect: '[data-toast-id="' + events.at(-1).toastId + '"]',
  async run(ctx) {
    if (background) {
      ctx.emit('onUserRaycastView', { type: 'launching', ...identity, revision: 0, mode: 'no-view',
        launch: { digest: 'a'.repeat(64), command: 'update', title: 'Update Project', arguments: [] } })
      ctx.emit('onUserRaycastView', { type: 'ready', ...identity, revision: 0, root: node('root') })
    } else await show(ctx, list(projects.map((p, i) => row(p, i))))
    for (const event of events) {
      ctx.emit('onUserRaycastView', event)
      await ctx.frame()
    }
  },
})
export const extensionStates = [
  notify('progress', 'Update in Progress', [progress]),
  notify('retry', 'Recovery Actions', [failed]),
  notify('stack', 'Multiple Notifications', [progress, { ...failed, toastId: 'toast-2', toastRevision: 2 }]),
  notify('background', 'Background Command', [progress], true),
  keyboardState('calendar', 'Form Date Calendar', '[data-slot="date-calendar"]', openCalendar),
  keyboardState('numeric', 'Numeric Date and Time', 'input[type="datetime-local"]:focus', editDate),
  keyboardState('search', 'Search Actions', '[role="option"][aria-label="Pick Action Date"]', findDate),
  keyboardState('date', 'Pick Action Date', '[data-date-action-picker]', chooseDate),
  keyboardState('action-calendar', 'Action Date Calendar', '[data-date-action-picker] [role="grid"]', async ctx => {
    await chooseDate(ctx)
    await ctx.click('[aria-label="Show Calendar for Date and Time"]')
  }),
  keyboardState('cancel', 'Focus After Cancel', '[role="option"][aria-label="Pick Action Date"]:focus', async ctx => {
    await chooseDate(ctx)
    const cancel = [...document.querySelectorAll('[data-date-action-picker] button')].find(button => button.textContent === 'Cancel')
    cancel.focus()
    cancel.click()
    await ctx.frame()
  }),
  state('list', 'Extension List', '[aria-label="Extension Results"] [data-item-id]', () => list([
    section('Active Projects', projects.slice(0, 3).map((p, i) => row(p, i))),
    section('Upcoming', [row(projects[3], 3)]),
  ])),
  state('list-detail', 'List with Detail', '[aria-label="Selected Item Detail"] [aria-label="Extension Detail"]', () => list(
    projects.map((p, i) => row(p, i, true)), { isShowingDetail: true, selectedItemId: 'project-0' },
  )),
  state('empty', 'Empty Search Results', '[data-slot="empty-view"]', () => list([
    node('raycast-empty', { title: 'No Projects Found', description: 'Try another search or create a project to get started.' },
      [panel(action('Create Project', 'create'))]),
  ])),
  state('grid', 'Project Grid', '[data-slot="grid-content"]', () => {
    const colors = [
      ['Product Design', '#8065b5'], ['Engineering', '#397ca7'], ['Research', '#368b78'],
      ['Quality', '#c87946'], ['Operations', '#a26082'], ['Launch', '#b89436'],
    ]
    const tiles = colors.map(([title, color], i) => node('raycast-grid-item', {
      id: 'color-' + i, title, contentColorLight: color, contentColorDark: color, contentColorAdjustContrast: false,
    }, [panel(action('Copy Color', 'copy-' + i))]))
    return root(node('raycast-grid', { columns: 3, aspectRatio: '3/2', searchable: true, searchBarPlaceholder: 'Search project colors…' },
      [section('Workspace Colors', tiles)]))
  }),
  state('detail', 'Project Brief', '[aria-label="Extension Detail"]', () => root(detail(
    'Atlas Launch', 'The launch brings the refreshed workspace experience to all teams.', 'Maya Chen', ['Design', 'Launch'],
  ))),
  state('loading', 'Loading Projects', '[data-slot="collection-loading"]:not([hidden])', () => list([], { isLoading: true })),
  state('form', 'Project Form', '[data-slot="field"]', () => form(...formFields())),
  state('dropdown', 'Owner Dropdown', '[role="listbox"][aria-label="Owner"]', () => form(...formFields()),
    { initial: '[aria-label="Show Owner Choices"]', click: '[aria-label="Show Owner Choices"]', after: '[role="listbox"][aria-label="Owner"]' }),
  state('tags', 'Project Labels', '[role="listbox"][aria-label="Labels"]', () => form(...formFields()),
    { initial: '[aria-label="Show Labels Choices"]', click: '[aria-label="Show Labels Choices"]', after: '[role="listbox"][aria-label="Labels"]' }),
  state('calendar', 'Due Date Calendar', '[role="grid"][aria-label]', () => form(...formFields()),
    { initial: '[aria-label="Show Calendar for Due Date"]', click: '[aria-label="Show Calendar for Due Date"]' }),
  state('actions', 'Project Actions', '[data-slot="action-panel"]:not([hidden])', actionRoot,
    { initial: '[aria-label="Actions"]', click: '[aria-label="Actions"]' }),
  state('submenu', 'Workspace Submenu', '[data-slot="action-panel"][aria-label="Move to Workspace"]:not([hidden])', actionRoot,
    { initial: '[aria-label="Actions"]', click: '[aria-label="Actions"]', after: '[role="option"][aria-label="Move to Workspace"]', nextClick: '[role="option"][aria-label="Move to Workspace"]' }),
  state('action-date', 'Schedule a Due Date', '[data-date-action-picker]', actionRoot,
    { initial: '[aria-label="Actions"]', click: '[aria-label="Actions"]', after: '[role="option"][aria-label="Set Due Date"]', nextClick: '[role="option"][aria-label="Set Due Date"]' }),
  state('review', 'Review Project Changes', '[data-slot="detail-actions"]', () => root(node('raycast-detail', {
    markdown: '# Archive Atlas Launch?\n\nThis project will move out of the active workspace. Its milestones and notes will remain in the archive.',
  }, [panel(action('Archive Project', 'archive'), action('Keep Project', 'keep'))]))),
  state('toast', 'Project Saved', '[aria-label="Extension Results"] [data-item-id]', () => list(projects.map((p, i) => row(p, i))), {
    message: { type: 'toast', title: 'Project Saved', message: 'Atlas Launch was updated.', style: 'success',
      feedbackKind: 'toast', toastId: 'toast-1', toastRevision: 1, toastOperation: 'show' },
  }),
  state('error', 'Project Update Error', '[aria-label="Extension Results"] [data-item-id]', () => list(projects.map((p, i) => row(p, i))), {
    message: { type: 'toast', title: 'Could Not Save Project', message: 'The workspace is unavailable. Try again when the connection returns.', style: 'failure',
      feedbackKind: 'toast', toastId: 'toast-1', toastRevision: 1, toastOperation: 'show' },
  }),
]
