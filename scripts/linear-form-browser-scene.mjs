import assert from 'node:assert/strict'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'

// Accept only synthetic form projections from user-raycast-linear-commands.test.ts.
// The browser sees the same presentation tree the worker sent to Desktop.
export function linearFormScene(evidence) {
  const frames = JSON.parse(readFileSync(0, 'utf8'))
  const names = ['create-issue', 'create-project']
  assert.deepEqual(Object.keys(frames), names)
  for (const name of names) assert.equal(frames[name].children[0].type, 'raycast-form')
  const files = names.map(name => 'linear-' + name + '-dark.png')
  const source = `
    import { createUserRaycastView } from './src/user-raycast-renderer.ts'
    const frames = ${JSON.stringify(frames)}
    const main = document.querySelector('main')
    let view
    window.showForm = name => {
      view?.dispose()
      let emit
      const bridge = {
        userRaycastState: async () => ({ installed:true, enabled:true, digest:'a'.repeat(64), hasPrevious:false }),
        userRaycastEvent: async event => {
          if (event.kind !== 'fieldFocused' && event.kind !== 'fieldBlurred') throw Error('Unexpected interaction')
        },
        userRaycastClose: async () => {},
        onUserRaycastView: handler => { emit = handler; return () => { emit = undefined } },
      }
      view = createUserRaycastView(document, bridge, () => {}, { presentation: 'command' })
      main.replaceChildren(view.element)
      emit({ type: 'ready', extensionId: 'linear-fixtures', sessionId: 'proof', revision: 1, root: frames[name] })
    }
    window.showForm('create-issue')
  `
  const check = `async page => {
    const errors = [], network = [], states = []
    page.on('pageerror', e => errors.push(e.message))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    await page.route('**/*', route => {
      const url = new URL(route.request().url())
      if (url.origin === new URL(page.url()).origin) return route.continue()
      network.push(url.origin)
      return route.abort()
    })
    await page.reload()
    for (const [name, field, label, file] of ${JSON.stringify([
      [names[0], 'Title', 'Create Issue', join(evidence, files[0])],
      [names[1], 'Name', 'Create Project', join(evidence, files[1])],
    ])}) {
      if (name === 'create-project') await page.evaluate(n => window.showForm(n), name)
      await page.locator('input[aria-label="' + field + '"]').waitFor({ timeout: 5000 })
      await page.getByRole('button', { name: label, exact: true }).first().waitFor({ timeout: 5000 })
      if (await page.getByText('Choose one or more tags.', { exact: true }).count()) throw Error('Unclear selection hint')
      const state = await page.evaluate(() => ({
        width: innerWidth, height: innerHeight, scale: devicePixelRatio, route: location.pathname,
        dark: document.documentElement.style.colorScheme === 'dark' && document.body.hasAttribute('data-ds-dark-theme'),
        skin: document.documentElement.dataset.tockteamSkin ?? null,
        fields: [...document.querySelectorAll('form [aria-label]')].map(e => e.getAttribute('aria-label')),
        forms: document.forms.length, overflow: document.documentElement.scrollWidth > innerWidth,
      }))
      if (state.width !== 1512 || state.height !== 949 || state.scale !== 2 || state.route !== '/' || !state.dark ||
        state.skin !== null || state.forms !== 1 || state.overflow || !state.fields.includes('Description')) throw Error(JSON.stringify(state))
      states.push({ name, ...state })
      await page.screenshot({ path: file, type:'png', fullPage:false, animations:'disabled', scale:'device' })
      const submit = page.getByRole('button', { name: label, exact: true }).first()
      await submit.scrollIntoViewIfNeeded()
      const box = await submit.boundingBox()
      if (!box || box.y < 0 || box.y + box.height > 949 || !await submit.isEnabled()) throw Error('Submit button is unreachable')
    }
    if (errors.length || network.length) throw Error(JSON.stringify({ errors, network }))
    return { states, errors, network, mode: 'isolated renderer, synthetic worker results' }
  }`
  return { files, source, check }
}
