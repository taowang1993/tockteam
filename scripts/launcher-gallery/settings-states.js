// Isolated browser-only settings preview. Mount only in a fresh page without a desktop bridge.
import React from 'react'
import { createRoot } from 'react-dom/client'
import { apply, LauncherSettingsPage } from '../../src/launcher-settings.tsx'
import { createLauncherSettingsNavigation, LauncherSettingsSidebar } from '../../src/launcher-settings-navigation.tsx'
import { launcherExtensionPages, launcherExtensionSupported, launcherSettingsPlatform } from '../../src/launcher-extension-settings.ts'
import { LAUNCHER_SETTINGS_CATALOG } from '../../src/launcher-setting-catalog.ts'
import { TRUSTED_RAYCAST_PREFERENCE_DEFAULTS, KAOMOJI_PREFERENCE_DEFAULTS } from '../../src/trusted-raycast-contract.ts'
import { TRUSTED_RAYCAST_CAN_I_USE_PREFERENCE_DEFAULTS } from '../../src/trusted-raycast-can-i-use-preferences.ts'

export const settingsStates = [
  {
    id: 'settings-general', title: 'General', destination: 'general',
    expect: '[data-testid="tocklauncher-settings"] h2',
  },
  ...[
    ['history', 'Recent Search Entries', 'Search and History'],
    ['appearance', 'Appearance and Input'],
    ['desktop', 'Desktop Lifecycle'],
    ['keyboard', 'Keyboard and Mouse'],
    ['browser', 'Browser and Shortcuts'],
    ['storage', 'Storage and Privacy'],
    ['reset', 'Reset TockLauncher Settings', 'Storage and Privacy'],
    ['updates', 'Updates'],
    ['about', 'About and Contract'],
  ].map(([id, title, section = title]) => ({
    id: 'settings-' + id, title, section, destination: 'general',
    expect: '[data-testid="tocklauncher-settings"] h2',
  })),
  ...[
    ['workflow-editor', 'Edit Workflow'],
    ['workflow-actions', 'Workflow Actions'],
    ['workflow-delete', 'Delete Workflow'],
    ['workflow-discard', 'Switch Workflows With Unsaved Changes'],
    ['discard', 'Leave Settings With Unsaved Changes'],
  ].map(([id, title]) => ({
    id: 'settings-' + id, title, destination: 'Workflow',
    expect: '#tocklauncher-workflow-name',
  })),
  ...[
    ['setup', 'Extension Setup Required'],
    ['recovery', 'Extension Recovery'],
    ['save-error', 'Cannot Save Extension Settings'],
  ].map(([id, title]) => ({
    id: 'settings-' + id, title, destination: 'kaomoji-search',
    expect: '[data-testid="tocklauncher-preferences-kaomoji-search"] button',
  })),
  {
    id: 'settings-translate-advanced', title: 'Google Translate — Advanced', destination: 'google-translate',
    expect: '[data-testid="tocklauncher-preferences-google-translate"] details summary',
  },
  ...launcherExtensionPages
    .filter(page => launcherExtensionSupported(page.id, launcherSettingsPlatform()))
    .map(page => ({
      id: 'settings-' + page.id.toLowerCase(), title: page.label, destination: page.id,
      expect: '[data-testid="tocklauncher-extension-detail"][data-extension-id="' + page.id + '"]',
    })),
]

function makeLocale() {
  const messages = new Map()
  const snapshot = { active: 'en', revision: 0 }
  return {
    bind: namespace => key => messages.get(namespace)?.en?.[key] ?? key,
    getSnapshot: () => snapshot,
    setLocale() {},
    register(namespace, value) { messages.set(namespace, value); return () => messages.delete(namespace) },
    subscribe() { return () => {} },
  }
}

function sampleBridge(id) {
  const values = {}
  for (const row of LAUNCHER_SETTINGS_CATALOG) {
    if (row.defaultKind === 'literal' && !/apiKey|secret|proxy|path/iu.test(row.key)) {
      values[row.key] = structuredClone(row.defaultValue)
    }
  }
  values['general.searchHistory.enabled'] = true
  values['general.searchHistory.history'] = ['calculator', 'project notes', 'base64']
  values['extensions.enabledExtensionIds'] = ['ApplicationSearch', 'Base64Conversion', 'Calculator', 'UuidGenerator']
  if (id.startsWith('settings-workflow-') || id === 'settings-discard') {
    values['extension[Workflow].workflows'] = [{
      id: 'workspace', name: 'Open Workspace',
      actions: [
        { id: 'calendar', handlerId: 'OpenUrl', name: 'Open Calendar', args: { url: 'https://example.com/calendar' } },
        { id: 'inbox', handlerId: 'OpenUrl', name: 'Open Inbox', args: { url: 'https://example.com/inbox' } },
      ],
    }]
  }
  const approvalRequired = id === 'settings-setup'
  const recovery = id === 'settings-recovery' ? 'invalid-install' : ''
  const snapshot = {
    customBrowserStatus: 'none', externalGrantStatus: 'none', externalWriteAvailable: false,
    logs: [], missingSensitiveKeys: ['extension[DeeplTranslator].apiKey'],
    recoveredSettings: false, secureStorageAvailable: false, settingsSource: 'managed', values,
  }
  const trustedValues = {
    'google-translate': TRUSTED_RAYCAST_PREFERENCE_DEFAULTS,
    'kaomoji-search': KAOMOJI_PREFERENCE_DEFAULTS,
    'can-i-use': TRUSTED_RAYCAST_CAN_I_USE_PREFERENCE_DEFAULTS,
  }
  const getExtension = async id => ({
    extensionId: id, revision: 'a'.repeat(64), proxyRedacted: false,
    values: { ...trustedValues[id] },
    state: {
      active: true, candidateAvailable: true, candidateDigest: '', digest: 'a'.repeat(64),
      digestApproved: !approvalRequired, enabled: false, hasPrevious: false, installed: true,
      previewed: true, recovery, staged: false,
    },
  })
  const canceled = async () => ({ ok: true, canceled: true })
  const denied = async () => { throw Error('Preview is read-only') }
  return {
    launcher: { settings: {
      getSnapshot: async () => structuredClone(snapshot), getExtension,
      updateSetting: denied, updateExtension: denied, setExtensionEnabled: denied,
      importSettings: canceled, exportSettings: canceled, resetSettings: canceled,
      selectExternalSettings: canceled, revokeExternalSettings: canceled,
      selectCustomBrowser: canceled, revokeCustomBrowser: canceled,
    } },
    launchOnStart: { get: async () => false, set: denied },
    appUpdate: {
      getState: async () => ({ status: 'idle', currentVersion: '0.0.0', message: 'Updates are disabled in this preview.', canRetry: false }),
      onStateChange: () => () => {}, check: denied, download: denied, install: denied,
    },
  }
}

export function mountSettings(container, destination, id) {
  if (window.dshDesktop !== undefined) throw Error('Settings preview requires a page without a desktop bridge')
  if (!settingsStates.some(state => state.destination === destination)) throw Error('Unknown settings destination')
  const bridge = sampleBridge(id)
  window.dshDesktop = bridge
  const locale = makeLocale()
  // Register the component's actual English messages with the local locale service.
  let unregister
  apply({
    get: name => name === 'locale' ? locale : {
      inject: (_name, register) => register(),
      register: () => () => {},
    },
    effect: effect => { unregister = effect() },
  })
  const navigation = createLauncherSettingsNavigation()
  navigation.select(destination)
  const root = createRoot(container)
  const close = () => {}
  root.render([
    React.createElement(LauncherSettingsSidebar, { key: 'navigation', locale, navigation }),
    React.createElement(LauncherSettingsPage, { key: 'page', close, locale, navigation }),
  ])
  return {
    select(next) {
      if (!settingsStates.some(state => state.destination === next)) throw Error('Unknown settings destination')
      navigation.select(next)
    },
    unmount() {
      root.unmount()
      unregister?.()
      if (window.dshDesktop === bridge) delete window.dshDesktop
    },
  }
}
