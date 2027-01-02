const digest = 'a'.repeat(64)
const second = 'b'.repeat(64)
const candidate = {
  command: 'openPlanner',
  digest,
  extensionId: 'project-planner',
  title: 'Project Planner',
  version: '1.2.0',
  license: 'MIT',
}
const launch = { digest, command: 'openPlanner', title: 'Open Planner', subtitle: 'Review project milestones', arguments: [] }
const identity = { id: digest, digest, command: 'openPlanner' }
const installed = {
  id: digest,
  digest,
  installed: true,
  enabled: true,
  hasPrevious: false,
  extension: candidate,
  ownerOrAuthorName: 'Project Tools',
}
const empty = { digest: '', enabled: false, installed: false, hasPrevious: false, selectedId: 'legacy', installations: [] }
const populated = {
  digest,
  enabled: true,
  installed: true,
  hasPrevious: false,
  selectedId: digest,
  launch,
  installations: [
    installed,
    {
      id: second,
      digest: second,
      installed: true,
      enabled: false,
      hasPrevious: false,
      extension: { command: 'showTasks', digest: second, extensionId: 'task-board', title: 'Task Board' },
      ownerOrAuthorName: 'Project Tools',
    },
  ],
  commandAliases: [{ command: 'openPlanner', title: 'Open Planner', alias: 'plan' }],
  commandShortcuts: [
    { command: 'openPlanner', title: 'Open Planner', accelerator: 'Command+Shift+P', canAssign: true, status: 'registered' },
  ],
  commandVisibility: [{ command: 'openPlanner', title: 'Open Planner', visible: true }],
  launcherCommandsVisible: true,
}
const baseDefinition = (name, kind, title, extra = {}) => ({ name, kind, title, required: false, options: [], ...extra })
const single = [
  baseDefinition('workspace', 'textfield', 'Workspace Name', {
    required: true,
    description: 'The workspace used to organize project plans.',
    placeholder: 'Design Studio',
  }),
]
const multi = [
  ...single,
  baseDefinition('theme', 'dropdown', 'Display Theme', {
    options: [
      { title: 'System', value: 'system' },
      { title: 'Light', value: 'light' },
      { title: 'Dark', value: 'dark' },
    ],
  }),
  baseDefinition('notifications', 'checkbox', 'Notifications', { label: 'Show milestone reminders' }),
  baseDefinition('token', 'password', 'Access Token', { required: true }),
  baseDefinition('projectFile', 'file', 'Project File'),
  baseDefinition('projectFolder', 'directory', 'Project Folder'),
  baseDefinition('editor', 'appPicker', 'Preferred Editor'),
]
const trust = {
  active: true,
  candidateAvailable: true,
  candidateDigest: digest,
  digest: '',
  digestApproved: false,
  enabled: false,
  hasPrevious: false,
  installed: false,
  previewed: false,
  recovery: '',
  staged: false,
}
const trustInstalled = { ...trust, digest, digestApproved: true, enabled: true, installed: true }
function preferences(ctx, long, failure = false) {
  let view = {
    ...identity,
    revision: second,
    definitions: long ? multi : single,
    values: long
      ? {
          workspace: 'Design Studio',
          theme: 'system',
          notifications: true,
          projectFile: '/Sample/Documents/Plan.md',
          projectFolder: '/Sample/Documents/Projects',
        }
      : { workspace: 'Design Studio' },
    passwords: long ? ['token'] : [],
    missingRequired: [],
    invalidSaved: [],
  }
  ctx.bridge.userRaycastPreferencesGet = async () => view
  ctx.bridge.userRaycastPreferencesUpdate = async (request) => {
    if (failure) throw Error('Unavailable')
    view = {
      ...view,
      values: {
        ...view.values,
        ...Object.fromEntries(Object.entries(request.patch).filter(([key, value]) => key !== 'token' && value !== null)),
      },
    }
    return view
  }
  ctx.bridge.userRaycastPreferencesPick = async (request) => ({ ...request, path: null })
  ctx.bridge.userRaycastPreferencesPresented = async () => {}
  ctx.bridge.userRaycastPreferencesDismiss = async () => {}
}
function openPreferences(ctx) {
  ctx.emit('onUserRaycastPreferencesView', { type: 'open', editorId: 'c'.repeat(32), title: 'Open Planner', ...identity })
}
function local(ctx, state) {
  ctx.bridge.userRaycastState = async () => state
  ctx.bridge.userRaycastClose = async () => {}
}
async function openLocal(ctx) {
  await ctx.click('#launcher-local-extensions')
  await ctx.wait('[data-user-raycast]')
  await ctx.frame()
}
function shortcut(ctx, withArguments) {
  ctx.bridge.commandShortcutDismiss = async () => {}
  const args = withArguments
    ? [
        { name: 'project', type: 'text', placeholder: 'Project Name', required: true },
        {
          name: 'priority',
          type: 'dropdown',
          placeholder: 'Priority',
          required: false,
          data: [
            { title: 'Normal', value: 'normal' },
            { title: 'High', value: 'high' },
          ],
        },
      ]
    : []
  ctx.emit('onCommandShortcutView', {
    type: 'open',
    intentId: 'launcher-shortcut:' + '1'.repeat(32),
    resultSetId: 'launcher-results:42',
    activation: 'review',
    item: {
      id: 'user-raycast:' + digest + ':openPlanner',
      name: 'Open Planner',
      description: 'Review project milestones',
      sourceExtension: 'User Extensions',
      commandInput: 'command',
      defaultAction: { actionId: 'launcher-action:open-planner', description: 'Open Planner' },
    },
    info: { installationId: digest, fallback: false, launch: { ...launch, arguments: args } },
  })
}
function openTrust(ctx, state) {
  ctx.bridge.getTrustedRaycastTrust = async () => state
  ctx.bridge.trustedRaycastClose = async () => {}
}
function discovery(ctx, firstUse = false) {
  const id = firstUse ? 'trusted-raycast:setup:google-translate' : 'trusted-raycast:trust'
  const name = firstUse ? 'Google Translate' : 'Extensions'
  const item = {
    id,
    name,
    sourceExtension: name,
    description: firstUse ? 'Google Translate' : 'Manage reviewed extensions',
    defaultAction: {
      actionId: 'launcher-action:manage-extensions',
      description: firstUse ? 'Set Up Google Translate' : 'Manage Extensions',
    },
  }
  ctx.bridge.search = async () => ({
    before: [],
    after: [],
    resultSetId: 'launcher-results:42',
    sections: [{ id: 'commands', items: [item] }],
    status: { indexedItemCount: 1, rescanStatus: 'idle' },
  })
  ctx.bridge.invokeAction = async () => ({ ok: true })
}
async function openDiscovery(ctx, firstUse = false) {
  const id = firstUse ? 'trusted-raycast:setup:google-translate' : 'trusted-raycast:trust'
  // Search is refreshed through the real launcher input.
  await ctx.fill('#launcher-search', firstUse ? 'Google Translate' : 'Extensions')
  const selector = '[data-result-id="' + id + '"]'
  await ctx.wait(selector)
  await ctx.click(selector)
  await ctx.key('Enter')
  await ctx.wait(firstUse ? '[data-view="extension-first-use"]' : 'section[aria-label="Extensions"]')
  await ctx.frame()
}
export const overlayStates = [
  {
    id: 'overlay-shortcut-failure',
    title: 'Shortcut Failure',
    group: 'Command Shortcuts',
    async run(ctx) {
      let count = 0
      ctx.bridge.invokeAction = async () => { count++; throw Error('Synthetic refusal') }
      shortcut(ctx, false)
      await ctx.wait('[data-launcher-command-shortcut][open]')
      await ctx.frame()
      const button = await ctx.wait('[data-command-shortcut-run]')
      button.focus()
      button.click()
      await ctx.frame()
      if (count !== 1 || !button.disabled) throw Error('Missing failed review')
    },
    expect: '[data-launcher-command-shortcut][open]',
  },

  ...[false, true].map((args) => ({
    id: args ? 'overlay-shortcut-inputs' : 'overlay-shortcut-review',
    title: args ? 'Shortcut Command Inputs' : 'Shortcut Command Review',
    group: 'Command Shortcuts',
    setup(ctx) {},
    async run(ctx) {
      shortcut(ctx, args)
      await ctx.wait('[data-launcher-command-shortcut][open]')
      await ctx.frame()
    },
    expect: '[data-launcher-command-shortcut][open]',
  })),
  ...[
    ['single', 'Command Preferences', false, false],
    ['multiple', 'Extended Command Preferences', true, false],
    ['save-error', 'Preferences Save Error', true, true],
  ].map(([id, title, long, failure]) => ({
    id: 'overlay-preferences-' + id,
    title,
    group: 'Preferences',
    setup(ctx) {
      preferences(ctx, long, failure)
    },
    async run(ctx) {
      openPreferences(ctx)
      await ctx.wait('[data-user-raycast-preferences-dialog][open]')
      await ctx.wait('[data-preference-name="workspace"]')
      if (failure) {
        await ctx.fill('[data-preference-name="workspace"]', 'Product Studio')
        await ctx.click('[data-user-raycast-preference-action="save"]')
        await ctx.wait('[data-user-raycast-preferences-dialog] [role="alert"]')
      }
      await ctx.frame()
    },
    expect: '[data-user-raycast-preferences-dialog][open]',
  })),
  {
    id: 'overlay-extension-preferences',
    title: 'Extension Preferences',
    group: 'Preferences',
    setup(ctx) {
      preferences(ctx, false)
      local(ctx, populated)
    },
    async run(ctx) {
      await openLocal(ctx)
      await ctx.click('[data-user-raycast-action="preferences"]')
      await ctx.wait('[data-user-raycast-preferences]:not([hidden]) [data-preference-name="workspace"]')
      await ctx.frame()
    },
    expect: '[data-user-raycast-preferences]:not([hidden])',
  },
  ...[
    ['empty', 'Local Extensions', empty],
    ['installed', 'Installed Extensions', populated],
    ['review', 'Review Built Extension', { ...empty, candidate }],
    [
      'disabled',
      'Disabled Extension',
      {
        digest: second,
        enabled: false,
        installed: true,
        hasPrevious: false,
        selectedId: second,
        installations: [populated.installations[1]],
        launch: { digest: second, command: 'showTasks', title: 'Task Board', arguments: [] },
      },
    ],
  ].map(([id, title, state]) => ({
    id: 'overlay-local-' + id,
    title,
    group: 'Local Extensions',
    setup(ctx) {
      local(ctx, state)
    },
    async run(ctx) {
      await openLocal(ctx)
    },
    expect: '[data-user-raycast]',
  })),
  ...[
    ['visibility', 'Command Visibility', '[aria-label="Command Visibility"]'],
    ['shortcuts', 'Command Shortcuts', '[aria-label="Command Shortcuts"]'],
    ['storage', 'Build Storage', '[aria-label="Build Storage"]'],
  ].map(([id, title, selector]) => ({
    id: 'overlay-local-' + id,
    title,
    group: 'Local Extensions',
    setup(ctx) {
      local(ctx, populated)
    },
    async run(ctx) {
      await openLocal(ctx)
      await ctx.wait(selector)
      document.querySelector(selector)?.scrollIntoView({ block: 'start' })
      await ctx.frame()
    },
    expect: selector,
  })),
  ...[
    ['review', 'Review Before You Open', trust],
    ['disabled', 'Enable Before Opening', { ...trustInstalled, enabled: false }],
    ['unavailable', 'Unavailable Extension', { ...trust, active: false }],
    ['recovery', 'Recover Before Opening', { ...trustInstalled, recovery: 'interrupted-rotation', hasPrevious: true }],
  ].map(([id, title, state]) => ({
    id: 'overlay-first-use-' + id,
    title,
    group: 'First Use',
    setup(ctx) {
      openTrust(ctx, state)
      discovery(ctx, true)
    },
    async run(ctx) {
      await openDiscovery(ctx, true)
    },
    expect: '[data-view="extension-first-use"]',
  })),
  ...[
    ['available', 'Extension Trust', trust],
    ['installed', 'Installed Extension Trust', trustInstalled],
    ['recovery', 'Extension Recovery', { ...trustInstalled, recovery: 'interrupted-rotation', hasPrevious: true }],
  ].map(([id, title, state]) => ({
    id: 'overlay-trust-' + id,
    title,
    group: 'Extension Trust',
    setup(ctx) {
      openTrust(ctx, state)
      discovery(ctx)
    },
    async run(ctx) {
      await openDiscovery(ctx)
    },
    expect: 'section[aria-label="Extensions"]',
  })),
]
