if (import.meta.main) {
  console.error('Run node scripts/user-raycast-submenu-browser-proof.mjs <absolute-path-to-Playwright-CLI> --preference-keyboard.')
  process.exitCode = 1
}

export function preferenceKeyboardScene(_evidence: string) {
  const files: string[] = []
  const source = `
import { createTrustedRaycastView } from './src/trusted-raycast-renderer.ts';
document.documentElement.style.colorScheme = 'dark';
const sent = [];
const view = createTrustedRaycastView(document, { trustedRaycastEvent: async event => { sent.push(event); } }, () => {});
document.body.append(view.element);
let revision = 0;
const render = () => view.update({ type: revision ? 'patch' : 'ready', extensionId: 'google-translate', sessionId: 's', generation: 'g', revision: revision++, root: { type: 'raycast-form', props: { preferenceSetup: true }, children: [
  ...['Translate from', 'Primary Language', 'Secondary Language'].map((title, index) => ({ type: 'raycast-form-dropdown', props: { title, value: index ? 'en' : 'auto', fieldEventId: 'field-' + index }, children: ['auto', 'en', 'zh-CN'].map(value => ({ type: 'raycast-form-dropdown-item', props: { title: value, value }, children: [] })) })),
  { type: 'raycast-action', props: { title: 'Continue', actionEventId: 'continue' }, children: [] }
] } });
window.proof = { sent, render, view, reset() { view.update({ type: 'outcome', extensionId: 'google-translate', sessionId: 's', generation: 'g', revision: revision - 1, eventId: 'continue', succeeded: true }); sent.length = 0; } };
render();
`
  const check = `async page => {
    const errors = [], network = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    await page.route('**/*', route => { const url = new URL(route.request().url()); if (url.origin === new URL(page.url()).origin) return route.continue(); network.push(url.origin); return route.abort() })
    const check = (value, message) => { if (!value) throw Error(message) }
    page.setDefaultTimeout(5000)
    await page.reload()
    const geometry = await page.evaluate(() => ({ width:innerWidth, height:innerHeight, scale:devicePixelRatio, route:location.pathname, colorScheme:document.documentElement.style.colorScheme, skin:document.documentElement.dataset.tockteamSkin ?? null }))
    check(geometry.width===1512 && geometry.height===949 && geometry.scale===2 && geometry.route==='/' && geometry.colorScheme==='dark' && geometry.skin===null, JSON.stringify(geometry))
    await page.getByRole('combobox',{name:'Translate from',exact:true}).waitFor()
    const actions = () => page.evaluate(() => window.proof.sent.filter(event => event.kind === 'action'))
    await page.keyboard.press('Meta+Enter'); check((await actions()).length===1,'initial Command+Enter must submit')
    await page.evaluate(() => window.proof.reset())
    const secondary = page.getByRole('combobox',{name:'Secondary Language',exact:true}); await secondary.focus(); await secondary.selectOption('zh-CN')
    await page.keyboard.press('Meta+Enter'); check((await actions()).length===1,'Command+Enter after selecting a language must submit')
    await page.evaluate(() => window.proof.reset()); await page.evaluate(() => window.proof.render())
    await page.keyboard.press('Meta+Enter'); check((await actions()).length===1,'Command+Enter after a form update must submit; focus='+await page.evaluate(() => document.activeElement.tagName))
    await page.evaluate(() => window.proof.reset()); await page.locator('h1').click()
    await page.keyboard.press('Meta+Enter'); check((await actions()).length===1,'Command+Enter after clicking blank form content must submit')
    await page.keyboard.press('Meta+Enter'); check((await actions()).length===1,'pending submission must not be duplicated')
    await page.evaluate(() => window.proof.reset())
    await page.keyboard.press('Enter'); await page.keyboard.press('Meta+Shift+Enter'); await page.keyboard.press('Meta+Alt+Enter')
    check((await actions()).length===0,'other key combinations must not submit')
    for (const flags of [{isComposing:true},{keyCode:229},{repeat:true}]) {
      const prevented = await page.evaluate(flags => { const event = new KeyboardEvent('keydown',{key:'Enter',metaKey:true,cancelable:true,...flags}); window.dispatchEvent(event); return event.defaultPrevented },flags)
      check(!prevented,'composition/repeat must not be consumed')
    }
    check((await actions()).length===0,'composition/repeat must not submit')
    await page.keyboard.press('Control+Enter'); check((await actions()).length===1,'Control+Enter fallback must remain supported')
    await page.evaluate(() => { window.proof.reset(); window.proof.view.element.remove() }); await page.keyboard.press('Meta+Enter')
    check((await actions()).length===0,'detached form must not submit')
    await page.evaluate(() => { document.body.append(window.proof.view.element); window.proof.view.dispose() })
    const preventedAfterDispose = await page.evaluate(() => { const event = new KeyboardEvent('keydown',{key:'Enter',metaKey:true,cancelable:true}); window.dispatchEvent(event); return event.defaultPrevented })
    check(!preventedAfterDispose && (await actions()).length===0,'disposed view must release the shortcut')
    check(errors.length===0 && network.length===0,JSON.stringify({errors,network}))
    return {captures:[],errors,network,initial:true,changedLanguage:true,updatedForm:true,unfocusedForm:true,pendingGuard:true,modifierAndIMEGuards:true,disposed:true,geometry}
  }`
  return { source, check, files }
}
