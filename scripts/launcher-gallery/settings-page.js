import { tockTeamSkin } from '../../plugins/skins/src/skins.ts'
import { mountSettings, settingsStates } from './settings-states.js'

const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
async function wait(selector) {
  for (let i = 0; i < 90; i++) {
    const el = document.querySelector(selector)
    if (el?.getClientRects().length) return el
    await frame()
  }
  throw Error('Missing ' + selector + ' / ' + document.body.innerText.slice(-160))
}
async function render(id, mode, skinId) {
  const state = settingsStates.find(scene => scene.id === id)
  if (!state) throw Error('Unknown settings destination')
  const style = document.documentElement.style
  style.colorScheme = mode
  if (skinId) {
    const skin = tockTeamSkin(skinId)
    document.documentElement.dataset.tockteamSkin = skin.id
    for (const [key, value] of Object.entries(skin.palettes[mode].tokens)) style.setProperty(key, value)
  }
  style.setProperty('--tockteam-titlebar-height', '0px')
  style.setProperty('--tockteam-rail-width', '0px')
  style.setProperty('--tockteam-primary-sidebar-width', '265px')
  document.body.toggleAttribute('data-ds-dark-theme', mode === 'dark')
  mountSettings(document.querySelector('main'), state.destination, id)
  await wait(state.expect)
  await wait('[data-tocklauncher-navigation]')
  await frame()
  window.dispatchEvent(new CustomEvent('tockteam-launcher-settings-destination', { detail: state.destination }))
  const active = await wait('nav .launcher-settings-nav-row[aria-current="page"]')
  if (state.destination !== 'general' && active.dataset.extensionId !== state.destination) throw Error('Incorrect active page')
  active.scrollIntoView({ block: 'nearest' })
  if (state.section) {
    const title = [...document.querySelectorAll('main h3')].find(el => el.textContent.trim() === state.section)
    if (!title) throw Error('Missing settings heading ' + state.section)
    const card = title.closest('[role="region"]')
    card.scrollIntoView({ block: 'start' })
    if (id === 'settings-history') {
      const toggle = [...card.querySelectorAll('button')].find(el => el.textContent.includes('Recent Search Entries'))
      toggle.click()
      toggle.scrollIntoView({ block: 'center' })
      await wait('[data-state="open"]')
    }
    if (id === 'settings-reset') {
      const trigger = await wait('[data-testid="tocklauncher-reset-trigger"]')
      trigger.scrollIntoView({ block: 'center' })
      trigger.click()
      await wait('[data-testid="tocklauncher-reset-dialog"]')
    }
  }
  if (id === 'settings-workflow-actions' || id === 'settings-workflow-delete') {
    const button = await wait('[data-testid="tocklauncher-workflow-delete"]')
    button.scrollIntoView({ block: 'center' })
    if (id === 'settings-workflow-delete') {
      button.click()
      await wait('[data-testid="tocklauncher-workflow-delete-dialog"]')
    }
  }
  if (id === 'settings-workflow-discard' || id === 'settings-discard') {
    const checkbox = await wait('#tocklauncher-workflow-confirmation')
    checkbox.focus()
    checkbox.click()
    await frame()
    await frame()
    if (id === 'settings-workflow-discard') {
      document.querySelector('[data-testid="tocklauncher-workflow-add"]').click()
      await wait('[data-testid="tocklauncher-workflow-discard-dialog"]')
    } else {
      checkbox.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
      await wait('[data-testid="tocklauncher-discard-dialog"]')
    }
  }
  if (id === 'settings-translate-advanced') {
    const summary = await wait(state.expect)
    if (!summary.parentElement.open) summary.click()
    await frame()
    summary.scrollIntoView({ block: 'center' })
    await wait('[data-testid="tocklauncher-preferences-google-translate"] details[open] input')
  }
  if (id === 'settings-save-error') {
    const form = document.querySelector('[data-testid="tocklauncher-preferences-kaomoji-search"]')
    const button = [...form.querySelectorAll('button')].find(el => el.textContent === 'Save Preferences')
    button.click()
    await wait('[data-testid="tocklauncher-preferences-kaomoji-search"] [role="alert"]')
  }
  await document.fonts.ready
  for (let i = 0; i < 4; i++) await frame()
}
window.gallery = {
  states: settingsStates.map(({ id, title }) => ({ id, title, group: 'Settings' })),
  render,
}
