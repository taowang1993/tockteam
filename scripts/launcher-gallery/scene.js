// This module is bundled only by capture-launcher.mjs. Never load a real preload here.
import { LAUNCHER_LOCAL_EXTENSION_DEFAULTS } from '../../src/launcher-local-extension-config.ts'
import { extensionStates } from './extension-states.js'
import { overlayStates } from './overlay-states.js'
import { toolStates } from './tool-states.js'
import { bundledStates } from './bundled-states.js'
import { moreStates } from './more-states.js'
import { linearStates } from './linear-states.js'
import { searchStates } from './search-states.js'

const scenes = [...searchStates, ...toolStates, ...extensionStates, ...moreStates, ...overlayStates, ...bundledStates, ...linearStates]
const frame = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
async function wait(selector) {
  for (let i = 0; i < 75; i++) {
    const el = document.querySelector(selector)
    if (el) return el
    await frame()
  }
  throw Error('Missing ' + selector)
}

async function render(id, mode, skinId) {
  const state = scenes.find(scene => scene.id === id)
  if (!state || window.tockteamLauncher) throw Error('Use one known state per document')
  const settings = {
    historyEnabled: true, history: ['Design Systems', 'Open Terminal', 'Project Notes', 'Convert Color'],
    doubleClickBehavior: 'invokeSearchResultItem', singleClickBehavior: 'selectSearchResultItem',
    hideWindowOn: ['escapePressed'], fuzziness: 0.5, historyLimit: 10, locale: 'en-US',
    maxSearchResultItems: 50, placeholder: 'Type here...', providerStatuses: [], searchBarAppearance: 'auto',
    searchBarSize: 'large', searchEngineId: 'fuzzysort', searchResultLayout: 'compact',
    preserveUserInput: true, scrollBehavior: 'instant', showSearchIcon: false,
  }
  const listeners = new Map()
  const bridge = {
    getSurfaceSettings: async () => settings, recordSearch: async () => settings,
    getLocalExtensionSettings: async () => LAUNCHER_LOCAL_EXTENSION_DEFAULTS,
    getTheme: async () => ({ revision: 1, mode, skinId }),
    search: async () => ({ resultSetId: 'gallery', sections: [], status: { indexedItemCount: 0 } }),
    invokeAction: async () => ({ ok: true }),
    userRaycastEvent: async () => {}, trustedRaycastEvent: async () => {},
    userRaycastClose: async () => {}, trustedRaycastClose: async () => {},
  }
  for (const name of ['Theme', 'Locale', 'UserRaycastView', 'TrustedRaycastView', 'RefreshSearch',
    'ResultImages', 'CommandShortcutView', 'UserRaycastPreferencesView']) {
    bridge['on' + name] = listener => {
      listeners.set('on' + name, listener)
      return () => listeners.delete('on' + name)
    }
  }
  const ctx = {
    frame, wait, bridge, settings,
    emit(name, payload) {
      if (!listeners.has(name)) throw Error('Unregistered event ' + name)
      listeners.get(name)(payload)
    },
    async click(selector) {
      const element = await wait(selector)
      // Results suppress pointer focus so typing continues in the search field.
      if (!element.matches('[data-result-id]')) {
        if (element.getBoundingClientRect().bottom > innerHeight - 48) element.scrollIntoView({ block: 'center', behavior: 'instant' })
        element.focus()
        await frame()
      }
      element.click()
      await frame()
    },
    async key(key, modifiers = {}) {
      document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...modifiers }))
      await frame()
    },
    async fill(selector, value) {
      const control = await wait(selector)
      control.focus()
      control.value = value
      control.dispatchEvent(new InputEvent('input', { bubbles: true, data: value }))
      await frame()
    },
  }
  state.setup?.(ctx)
  window.tockteamLauncher = bridge
  await import('../../src/launcher.ts')
  await wait('html[data-launcher-ready="true"]')
  await state.run?.(ctx)
  if (state.expect) {
    const el = await wait(state.expect)
    if (!el.getClientRects().length) throw Error('Hidden ' + state.expect)
  }
  await Promise.all([...document.images].filter(img => img.currentSrc || img.getAttribute('src')).map(img => img.decode()))
  await document.fonts.ready
  await frame()
}

window.gallery = { states: scenes.map(({ id, title, group, command }) => ({ id, title, group, command })), render }
