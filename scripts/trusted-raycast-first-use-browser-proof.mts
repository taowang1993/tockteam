import { join } from 'node:path'
import { sampleKaomojiGrid } from '../tests/fixtures/trusted-raycast-kaomoji.ts'

if (import.meta.main) {
  console.error('Run node scripts/user-raycast-submenu-browser-proof.mjs <absolute-path-to-Playwright-CLI> --first-use.')
  process.exitCode = 1
}

export function firstUseScene(evidence: string) {
  const files = ['built-in-dark.png', 'built-in-light.png', 'extensions-light.png', 'extensions-dark.png', 'kaomoji-actions-dark.png', 'kaomoji-actions-light.png']
  const source = `
import { trustedRaycastCatalog, trustedRaycastCommands } from './src/trusted-raycast-catalog.ts';
import { trustedRaycastDescriptors } from './src/trusted-raycast-descriptors.ts';
const states = Object.fromEntries(trustedRaycastCommands.map(command => { const digest = trustedRaycastDescriptors[command.extensionId].artifactSha256; return [command.extensionId, { active:true, candidateAvailable:true, candidateDigest:digest, digest, digestApproved:true, installed:true, enabled:true, hasPrevious:false, previewed:false, recovery:'', staged:false }]; }));
let listener, themeListener, actions = new Map(), counter = 0, releaseClose, releaseInvoke;
const proof = window.firstUseProof = { states, approvals:[], launches:[], events:[], deferReady:false, deferInvoke:false, pending:undefined, closes:0,
  pauseClose() { this.closeBarrier = new Promise(resolve => { releaseClose = resolve }); },
  releaseClose() { releaseClose(); this.closeBarrier = undefined; },
  emitPending() { listener(this.pending); this.pending = undefined; },
  releaseInvoke() { releaseInvoke(); this.deferInvoke=false; },
  theme(mode) { themeListener({mode,skinId:null,revision:++counter}); },
};
function ready(id) {
  proof.launches.push(id);
  const message = { type:'ready', extensionId:id, sessionId:'session-'+(++counter), generation:'generation-'+counter, revision:0, root:{type:'raycast-list', props:{searchBarPlaceholder:id === 'google-translate' ? 'Enter text to translate' : 'Search Web Features',searchEventId:'search'}, children:[]} };
  if (id === 'kaomoji-search') message.root = ${JSON.stringify(sampleKaomojiGrid())};
  if (proof.deferReady) proof.pending = message; else listener(message);
}
window.tockteamLauncher = {
  onTheme: fn => { themeListener = fn; }, getTheme: async () => ({mode:'dark',skinId:null,revision:0}), onLocale: () => {},
  getSurfaceSettings: async () => { throw Error('Use launcher defaults'); }, recordSearch: async () => { throw Error('History unavailable in fixture'); },
  onTrustedRaycastView: fn => { listener = fn; }, onUserRaycastView: () => () => {}, onUserRaycastPreferencesView: () => () => {},
  getTrustedRaycastTrust: async id => ({...states[id]}),
  search: async (searchTerm) => {
    const items = trustedRaycastCatalog(true, states['google-translate'], states['kaomoji-search'], states['can-i-use']).filter(item => (item.name+' '+item.description).toLowerCase().includes(searchTerm.toLowerCase())).map(item => {
      const actionId = 'action-'+(++counter); actions.set(actionId, item); return {...item, defaultAction:{...item.defaultAction, actionId}};
    });
    return {before:[],after:items,sections:[{id:'commands',items}],resultSetId:'results-'+counter,status:{indexedItemCount:items.length,rescanStatus:'idle'}};
  },
  invokeAction: async actionId => { const item = actions.get(actionId); if (!item) throw Error('expired'); const command = trustedRaycastCommands.find(command => command.id === item.id); if(command) { ready(command.extensionId); if(proof.deferInvoke) await new Promise(resolve => { releaseInvoke = resolve }); } return {ok:true}; },
  trustedRaycastFirstUse: async request => {
    proof.approvals.push(request)
    throw Error('Unexpected approval request for a bundled command')
  },
  trustedRaycastClose: async () => { proof.closes++; await proof.closeBarrier; return {ok:true}; },
  trustedRaycastTrustAction: async (id, action) => { states[id].enabled = action === 'enable'; return {extensionId:id,ok:true,state:{...states[id]}}; },
  trustedRaycastEvent: async event => { proof.events.push(event); return {ok:true} }, dismiss: async () => {}, openSettings: async () => {},
};
await import('./src/launcher.ts');
`
  const check = `async page => {
    const errors = [], network = [], captures = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('response', response => {
      if (response.status() >= 400) errors.push(response.status() + ' ' + new URL(response.url()).pathname)
    })
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    await page.route('**/*', route => { const url = new URL(route.request().url()); if (url.origin === new URL(page.url()).origin) return route.continue(); network.push(url.origin); return route.abort() })
    const check = (value, message) => { if (!value) throw Error(message) }
    page.setDefaultTimeout(5000)
    await page.reload()
    const frame = async (name, mode, file) => {
      await page.evaluate(async () => {
        await document.fonts.ready
        await Promise.all([...document.images].filter(img => img.currentSrc && img.getClientRects().length).map(img => img.decode()))
      })
      const facts = await page.evaluate(() => {
        const root = document.querySelector('#launcher-root'), text = root?.innerText ?? ''
        return { width:innerWidth, height:innerHeight, scale:devicePixelRatio, route:location.pathname, theme:document.documentElement.style.colorScheme, skin:document.documentElement.dataset.tockteamSkin ?? null, ready:document.documentElement.dataset.launcherReady, root:root?.getBoundingClientRect().toJSON(), heading:root?.querySelector('h1,h2,h3')?.innerText ?? null, labels:text.split('\\n').map(value => value.trim()).filter(Boolean) }
      })
      check(facts.width===1512 && facts.height===949 && facts.scale===2 && facts.route==='/' && facts.theme===mode && facts.skin===null && facts.ready==='true', JSON.stringify(facts))
      check(facts.root.x===381 && facts.root.y===237 && facts.root.width===750 && facts.root.height===475, 'launcher frame geometry '+JSON.stringify(facts.root))
      await page.screenshot({path:file,type:'png',fullPage:false,animations:'disabled',scale:'device'})
      captures.push({name,visibleLabels:facts.labels,heading:facts.heading,theme:facts.theme,route:facts.route,geometry:{width:facts.width,height:facts.height,scale:facts.scale,root:facts.root},skin:facts.skin})
    }
    await page.waitForFunction(() => document.documentElement.dataset.launcherReady === 'true')
    const search = page.locator('#launcher-search')
    const open = async query => {
      await search.fill(query)
      await page.getByRole('option').filter({ hasText: query }).first().waitFor()
      await search.press('Enter')
    }
    await open('Can I Use'); await page.locator('#trusted-raycast-search').waitFor()
    check((await page.evaluate(() => window.firstUseProof.approvals.length))===0, 'bundled extension opens without approval')
    check(await page.getByRole('button',{name:'Approve and Open',exact:true}).count()===0, 'bundled extension has no approval action')
    await page.keyboard.press('Escape'); await search.waitFor({state:'visible'}); check(await search.inputValue()==='Can I Use','search restoration')
    await search.press('Enter'); await page.locator('#trusted-raycast-search').waitFor(); check((await page.evaluate(() => window.firstUseProof.approvals.length))===0,'warm use remains direct')
    await page.keyboard.press('Escape'); await search.waitFor({state:'visible'})
    await page.evaluate(() => { window.firstUseProof.deferReady=true; window.firstUseProof.deferInvoke=true })
    await search.press('Enter'); await page.waitForFunction(() => !!window.firstUseProof.pending)
    await page.evaluate(() => window.firstUseProof.pauseClose()); await search.press('Escape'); await search.waitFor({state:'visible'})
    await open('Translate'); await page.evaluate(() => window.firstUseProof.emitPending())
    check(await page.locator('#trusted-raycast-search').count()===0,'late old ready must not replace new intent')
    await page.evaluate(() => { window.firstUseProof.releaseInvoke(); window.firstUseProof.releaseClose(); window.firstUseProof.deferReady=false })
    await page.locator('#trusted-raycast-search').waitFor(); check((await page.evaluate(() => window.firstUseProof.approvals.length))===0,'built-in Translate opens without approval')
    await page.locator('section[aria-label="Google Translate"]').waitFor()
    await frame('built-in-dark','dark',${JSON.stringify(join(evidence, files[0]))})
    await page.evaluate(() => window.firstUseProof.theme('light')); await frame('built-in-light','light',${JSON.stringify(join(evidence, files[1]))})
    await page.keyboard.press('Escape'); await search.waitFor({state:'visible'}); check(await search.inputValue()==='Translate','direct command Escape preserved search')
    await open('Kaomoji Search')
    const field = page.getByRole('searchbox', { name: 'Search Kaomoji', exact: true })
    await field.waitFor()
    check(await page.locator('section[aria-label="Kaomoji Search"] li.launcher-command-row img').count() === 15, 'All sample faces must render')
    const menu = page.locator('details[open] .launcher-command-menu')
    const focus = []
    const confirmFocus = async name => {
      const state = await menu.getByRole('button', { name, exact: true }).evaluate(button => {
        const style = getComputedStyle(button)
        const root = document.querySelector('#launcher-root').getBoundingClientRect()
        const rect = button.closest('.launcher-command-menu').getBoundingClientRect()
        return {
          focused: document.activeElement === button, outline: style.outlineStyle, width: parseFloat(style.outlineWidth),
          inside: rect.left >= root.left && rect.right <= root.right && rect.top >= root.top && rect.bottom <= root.bottom,
        }
      })
      check(state.focused && state.inside && state.outline === 'solid' && state.width >= 2, name + ' ' + JSON.stringify(state))
      focus.push({ name, ...state })
    }
    for (const mode of ['dark', 'light']) {
      await page.evaluate(mode => window.firstUseProof.theme(mode), mode)
      // Returning to the field by pointer changes the browser's focus-visible heuristic.
      await field.press('Meta+k')
      await menu.waitFor()
      await field.click()
      check(await menu.count() === 0 && await field.evaluate(node => node === document.activeElement), 'Click must return focus to search')
      await field.press('Meta+k')
      await menu.waitFor()
      await confirmFocus('Paste in Active App')
      await frame('kaomoji-actions-' + mode, mode, mode === 'dark' ? ${JSON.stringify(join(evidence, files[4]))} : ${JSON.stringify(join(evidence, files[5]))})
      await page.keyboard.press('ArrowDown')
      await confirmFocus('Copy to Clipboard')
      await page.keyboard.press('Escape')
      check(await menu.count() === 0, 'Escape must close the active menu')
    }
    check(await page.evaluate(() => window.firstUseProof.events.length === 0), 'Moving focus must not invoke a command')
    await page.keyboard.press('Escape')
    await search.waitFor({ state: 'visible' })
    await page.evaluate(() => { window.firstUseProof.states['kaomoji-search'].enabled=false })
    await open('Extensions'); await page.getByRole('tab',{name:'Google Translate',exact:true}).waitFor(); await page.keyboard.press('ArrowDown')
    check(await page.getByRole('tab',{name:'Kaomoji Search',exact:true}).getAttribute('aria-selected')==='true','keyboard management row')
    check(await page.getByRole('tab',{name:'Kaomoji Search',exact:true}).isEnabled(),'selected is not disabled'); await frame('extensions-light','light',${JSON.stringify(join(evidence, files[2]))})
    await page.evaluate(() => window.firstUseProof.theme('dark')); await frame('extensions-dark','dark',${JSON.stringify(join(evidence, files[3]))})
    const launched = await page.evaluate(() => window.firstUseProof.launches)
    check(launched.join(',') === 'can-i-use,can-i-use,can-i-use,google-translate,kaomoji-search', 'Unexpected activation order ' + launched)
    check(errors.length===0 && network.length===0, JSON.stringify({errors,network}))
    return {captures,errors,network,focus,launched,builtInOn:true,warm:true,escape:true,lateReadyFenced:true,approvalCount:0,sharedExtensions:true,disabledManagement:true,keyboardManagement:true}
  }`
  return { source, check, files }
}
