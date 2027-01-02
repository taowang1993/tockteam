import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { writeFile, readFile, mkdir, readdir, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { build, stop } from 'esbuild'
import { buildTailwindCss } from './tailwind.mjs'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { createLauncherLocalExtensions } from '../src/launcher-local-extensions.ts'
import { TrustedRaycastManager } from '../src/trusted-raycast-manager.ts'
import { TrustedRaycastTrustStore } from '../src/trusted-raycast-trust.ts'
import { trustedRaycastDescriptors } from '../src/trusted-raycast-descriptors.ts'
import { createTrustedRaycastCanIUseRuntime } from '../src/trusted-raycast-can-i-use-runtime.ts'
import { loadTrustedRaycastPreferences } from '../src/trusted-raycast-preferences.ts'
import { loadKaomojiPreferenceState } from '../src/trusted-raycast-kaomoji-preferences.ts'
import { loadTrustedRaycastCanIUsePreferences } from '../src/trusted-raycast-can-i-use-preference-store.ts'
import type { TrustedRaycastViewMessage } from '../src/trusted-raycast-contract.ts'
import { pngDimensions } from './capture-tocktutor.mjs'
import { checkExtensionSettings } from './raycast-extension-settings-proof-scene.mjs'
import { publishTrustedRaycastProofExclusive } from './trusted-raycast-proof-publication.ts'

if (import.meta.main) {
  console.error('Use prepareExtensionSettingsProof with the guarded extended display runner.')
  process.exitCode = 1
}

const uiRequire = createRequire(new URL('../plugins/ui/package.json', import.meta.url))
const root = resolve(import.meta.dirname, '..')
const assetsRoot = join(root, '.stage/dsh-runtime/node_modules/.pnpm/node_modules/@deepseek-ai/dsh-web-frontend/dist/assets')

type Owner = { id: string, pid: number, displayId: number, port: number, birth: string }
type Receipt = {
  id: string, pid: number, ready: boolean, error?: string, port: number, display: { id: number },
  events: { focused?: boolean, visible?: boolean, displayId: number }[],
  processSnapshot: { version: number, rootPid: number, rootBirth: string, processes: { pid: number, group: number, birth: string }[] }
}

export function assertSettingsOwner(expected: Owner, observed: Receipt) {
  assert.equal(observed.ready, true)
  assert.equal(observed.error, undefined)
  assert.ok(expected.id && expected.birth && Number.isSafeInteger(expected.pid) && expected.pid > 1)
  assert.ok(Number.isInteger(expected.port) && expected.port > 0 && expected.port < 65536)
  assert.ok(Number.isSafeInteger(expected.displayId))
  assert.equal(observed.id, expected.id)
  assert.equal(observed.pid, expected.pid)
  assert.equal(observed.display.id, expected.displayId)
  assert.equal(observed.port, expected.port)
  for (const event of observed.events) {
    if (event.visible) {
      assert.equal(event.displayId, expected.displayId)
      assert.equal(event.focused, false)
    }
  }
  const snapshot = observed.processSnapshot
  assert.equal(snapshot.version, 1)
  assert.equal(snapshot.rootPid, expected.pid)
  assert.equal(snapshot.rootBirth, expected.birth)
  assert.ok(snapshot.processes.some(row => row.pid === expected.pid && row.group === row.pid && row.birth === expected.birth))
  return 'http://127.0.0.1:' + expected.port
}

// The guard owns launch, display placement and retirement. This fixture can only run inside its bootstrap.
export async function prepareExtensionSettingsProof(evidence: string) {
  await mkdir(evidence, { mode: 0o700 })
  const assets = await readdir(assetsRoot)
  const browser = `
import React from 'react';
import * as jsxRuntime from 'react/jsx-runtime';
import { Settings, Database, SlidersHorizontal, X } from 'lucide-react';
import { createRoot } from 'react-dom/client';
import { apply } from '${root}/src/launcher-settings.tsx';
import { launcherExtensionPages } from '${root}/src/launcher-extension-settings.ts';
import { TOCKTEAM_SKINS } from '${root}/plugins/skins/src/skins.ts';
let state = { active: 'en', revision: 0 };
const listeners = new Set(); const messages = new Map();
const locale = { bind: namespace => key => messages.get(namespace)?.[state.active]?.[key] ?? key, getSnapshot: () => state,
  setLocale: active => { state = { active, revision: state.revision + 1 }; for (const listener of listeners) listener(); },
  register: (namespace, value) => { messages.set(namespace, value); return () => messages.delete(namespace); },
  subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); } };
const entries = []; const cleanups = [];
const slots = { inject: (_, callback) => callback(), register: (options, component) => { const entry = { options, component }; entries.push(entry); return () => entries.splice(entries.indexOf(entry), 1); } };
let native;
window.__ModuleLoader__ = { load: ({ factory }) => { native = factory(name => ({ react: React, 'react/jsx-runtime': jsxRuntime, '@deepseek-ai/dsh-client-ui-slots': { resolveSlotLabel: label => typeof label === 'function' ? label() : label }, '@deepseek-ai/dsh-client-store': {}, '@deepseek-ai/dsh-client-ui-primitives': { IconSettingsOutline16: Settings, IconSettingsOutline14: Settings, IconDataOutline16: Database, IconAgentPresetOutline16: Settings, IconPersonalizationOutline16: SlidersHorizontal, IconCloseOutline16: X, ConnectionIndicator: () => null } })[name]); } };
const shellUrl = '/settings-shell.js'; await import(shellUrl);
const ctx = { effect: callback => cleanups.push(callback()), get: name => name === 'locale' ? locale : name === 'slots' ? slots : { reconnect() {} }, locale, slots, remote: { $host: { isLoopback: false } } };
native.apply(ctx); apply(ctx);
for (const [id, label] of [['models', 'Models'], ['plugins', 'Plugins'], ['agent-presets', 'Agent Presets'], ['side-panel', 'Side Panel']]) slots.register({ name: 'settings.section', id, label, order: entries.length }, () => React.createElement('h1', {}, label));
const renderRoot = createRoot(document.getElementById('root'));
const Root = entries.find(entry => entry.options.name === 'sidebar.settings').component;
const renderSlot = (name, props, filter) => entries.filter(entry => entry.options.name === name && (!filter || entry.options.id === filter.only)).map(entry => React.createElement(entry.component, { ...props, renderSlot, key: entry.options.id ?? name, t: locale.bind(entry.options.locale) }));
function Shell() { React.useSyncExternalStore(locale.subscribe, locale.getSnapshot); return React.createElement(Root, { wide: true, reconnect() {}, useConnectionState: select => select('connected'), useSessions: select => select({ phase: 'loading' }), useOnboardingSteps: select => select([]), useSections: select => select(entries.filter(entry => entry.options.name === 'settings.section').map(({ options }) => ({ ...options, label: typeof options.label === 'function' ? options.label() : options.label })).sort((a, b) => a.order - b.order)), renderSlot, t: locale.bind('settings') }); }
const render = () => renderRoot.render(React.createElement(Shell));
function theme(mode, skin = null) {
  document.documentElement.removeAttribute('style'); delete document.documentElement.dataset.tockteamSkin;
  for (const key of [...document.body.style]) if (key.startsWith('--dsw-')) document.body.style.removeProperty(key);
  document.body.toggleAttribute('data-ds-dark-theme', mode === 'dark');
  document.documentElement.style.colorScheme = mode;
  document.documentElement.style.setProperty('--tockteam-titlebar-height', '0px');
  document.documentElement.style.setProperty('--tockteam-rail-width', '0px');
  document.documentElement.style.setProperty('--tockteam-primary-sidebar-width', '280px');
  if (skin) { for (const [key, value] of Object.entries(skin.palettes[mode].tokens)) document.body.style.setProperty(key, value); document.documentElement.dataset.tockteamSkin = skin.id; }
}
document.documentElement.classList.add('tockteam-desktop-shell');
document.documentElement.dataset.tockteamSettingsPage = 'true';
new MutationObserver(() => { const panel = document.querySelector('[role="dialog"][aria-modal="true"]'); if (!panel || panel.dataset.tockteamSettingsPageSurface) return; panel.dataset.tockteamSettingsPageSurface = 'true'; panel.parentElement.dataset.tockteamSettingsPageShell = 'true'; const mask = panel.previousElementSibling; if (mask) mask.dataset.tockteamSettingsPageMask = 'true'; }).observe(document.getElementById('root'), { childList: true, subtree: true });
theme('dark'); render();
window.proof = { pages: launcherExtensionPages, locale, theme, skins: TOCKTEAM_SKINS, get closed() { return document.querySelector('[role="dialog"]') === null ? 1 : 0; }, reopen() { renderRoot.unmount(); location.reload(); } };
`
  const electronMain = `
const electron = globalThis[Symbol.for('pi.extended-display.electron')];
if (!electron?.app.commandLine.hasSwitch('use-mock-keychain')) throw new Error('Guarded Electron required');
const { app, BrowserWindow, ipcMain } = electron;
import { createServer } from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { registerWorkbenchLauncherIpcHandlers } from '${root}/src/launcher-window-ipc.ts';
import { LauncherPersistenceRepository } from '${root}/src/launcher-persistence.ts';
import { createTrustedRaycastSettings } from '${root}/src/trusted-raycast-settings.ts';
import { loadTrustedRaycastPreferences, saveTrustedRaycastPreferences } from '${root}/src/trusted-raycast-preferences.ts';
import { loadKaomojiPreferenceState, saveKaomojiPreferences } from '${root}/src/trusted-raycast-kaomoji-preferences.ts';
import { loadTrustedRaycastCanIUsePreferences, saveTrustedRaycastCanIUsePreferences } from '${root}/src/trusted-raycast-can-i-use-preference-store.ts';
import { CAN_I_USE_SETTINGS_TARGETS } from '${root}/src/trusted-raycast-settings-catalog.ts';
import { DESKTOP_APP_UPDATE_CHANNELS, createDisabledDesktopAppUpdateState } from '${root}/src/desktop-app-update.ts';
const evidence = ${JSON.stringify(evidence)};
void (async () => { await app.whenReady();
const repository = await LauncherPersistenceRepository.open({ userDataPath: join(evidence, 'profile'), secureStorageAvailable: false });
const preferencePath = id => join(evidence, id + '.json');
const trustState = { active: true, installed: true, enabled: false, candidateAvailable: true, candidateDigest: '', digest: 'a'.repeat(64), digestApproved: true, hasPrevious: false, previewed: true, recovery: '', staged: false };
let installationFixture = 'all';
const extensionSettings = createTrustedRaycastSettings({
  read: id => id === 'google-translate' ? loadTrustedRaycastPreferences(preferencePath(id)) : id === 'kaomoji-search' ? loadKaomojiPreferenceState(preferencePath(id)).values : loadTrustedRaycastCanIUsePreferences(preferencePath(id)),
  write: (id, values) => id === 'google-translate' ? saveTrustedRaycastPreferences(preferencePath(id), values) : id === 'kaomoji-search' ? saveKaomojiPreferences(preferencePath(id), values) : saveTrustedRaycastCanIUsePreferences(preferencePath(id), values, { canonicalTargets: CAN_I_USE_SETTINGS_TARGETS }),
  trust: id => { if (installationFixture === 'error' && id === 'kaomoji-search') throw Error('fixture read failed'); return { ...trustState, installed: installationFixture !== 'none' && (installationFixture !== 'missing' || id !== 'kaomoji-search') }; },
  setEnabled: async (_id, enabled) => { trustState.enabled = enabled; },
});
const files = new Map([['/settings-shell.js', 'settings-shell.js'], ['/fixture.js', 'fixture.js'], ['/react.js', 'react.js'], ['/react-dom.js', 'react-dom.js'], ['/react-dom-client.js', 'react-dom-client.js'], ['/jsx-runtime.js', 'jsx-runtime.js']]);
const html = '<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src \\'self\\'; script-src \\'self\\' \\'unsafe-inline\\'; style-src \\'self\\' \\'unsafe-inline\\'; img-src \\'self\\' data:; font-src \\'self\\' data:"><link rel="stylesheet" href="/style.css"><script type="importmap">'+JSON.stringify({ imports: { react: '/react.js', 'react-dom': '/react-dom.js', 'react-dom/client': '/react-dom-client.js', 'react/jsx-runtime': '/jsx-runtime.js' } })+'</script></head><body class="bg-surface text-foreground" style="margin:0;overflow:hidden"><div id="root" style="padding:2px;box-sizing:border-box"></div><script type="module" src="/fixture.js"></script></body></html>';
const server = createServer((request, response) => { if (request.headers.host !== '127.0.0.1:' + server.address().port || (request.headers.origin && request.headers.origin !== origin)) { response.writeHead(403); response.end(); return; } if (request.method === 'POST' && ['/fixture/extensions/all', '/fixture/extensions/missing', '/fixture/extensions/none', '/fixture/extensions/error'].includes(request.url)) { installationFixture = request.url.split('/').pop(); response.writeHead(204); response.end(); return; } const file = files.get(request.url); response.setHeader('Content-Type', file ? 'text/javascript' : request.url === '/style.css' ? 'text/css' : 'text/html'); response.end(file ? readFileSync(join(evidence, file)) : request.url === '/style.css' ? readFileSync(join(evidence, 'style.css')) : html); });
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = 'http://127.0.0.1:' + server.address().port;
const window = new BrowserWindow({ show: false, width: 1512, height: 949, useContentSize: true, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, preload: '${root}/dist/preload.cjs' } });
const guard = event => { if (event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame || event.senderFrame.url !== origin + '/settings/tocklauncher/extensions') throw Error('untrusted'); };
registerWorkbenchLauncherIpcHandlers({ ipcMain, assertTrustedMainIpc: guard, controller: { getState: () => ({ visible: false }), show: async () => {} }, extensionSettings, onRouteReady: () => {}, settings: {
 getSnapshot: () => ({ ...repository.snapshot(), secureStorageAvailable: false }), updateSetting: async (key, value) => { if (key === 'extension[Calculator].precision' && value === 13) throw Error('fixture rejected write'); await repository.updateSetting(key, value); return { ok: true }; },
 importSettings: async () => ({ ok: true, canceled: true }), exportSettings: async () => ({ ok: true, canceled: true }), resetSettings: async () => ({ ok: true, canceled: true }), selectExternalSettings: async () => ({ ok: true, canceled: true }), revokeExternalSettings: async () => ({ ok: true }), selectCustomBrowser: async () => ({ ok: true, canceled: true }), revokeCustomBrowser: async () => ({ ok: true }),
} });
ipcMain.handle('desktop:launch-on-start:get', event => { guard(event); return false; });
ipcMain.handle(DESKTOP_APP_UPDATE_CHANNELS.getState, event => { guard(event); return createDisabledDesktopAppUpdateState('0.0.0'); });
await window.loadURL('about:blank');
window.showInactive();
writeFileSync(join(evidence, 'ready.json'), JSON.stringify({ origin, pid: process.pid }), { flag: 'wx', mode: 0o600 });
app.on('before-quit', () => { server.closeAllConnections(); server.close(); });
})().catch(error => { console.error(error); app.exit(1); });
`
  try {
    // Settings uses the pinned DSH theme sheets, not the isolated launcher's palette.
    const themeBundle = await readFile(join(root, '.stage/dsh-runtime/node_modules/.pnpm/node_modules/@deepseek-ai/dsh-client-ui-theme/lib/client.js'), 'utf8')
    const themeSheets = [...themeBundle.matchAll(/var (?:base|corner_shape|design_platform|scrollbar|gradient_shadow_text|shiki)_css_default = ("(?:\\.|[^"\\])*");/gu)].map(match => JSON.parse(match[1]!))
    assert.equal(themeSheets.length, 6, 'all pinned theme stylesheets found')
    await writeFile(join(evidence, 'style.css'), (await Promise.all(assets.filter(file => file.endsWith('.css')).map(file => readFile(join(assetsRoot, file), 'utf8')))).join('\n') + '\n' + themeSheets.join('\n') + '\n' + await buildTailwindCss(root))
    await writeFile(join(evidence, 'settings-shell.js'), await readFile(join(root, '.stage/dsh-runtime/node_modules/.pnpm/node_modules/@deepseek-ai/dsh-client-ui-settings-general/lib/client.js')))
    await mkdir(join(evidence, 'profile'))
    await writeFile(join(evidence, 'profile/skins.json'), JSON.stringify({ activeId: null, fallbackTheme: 'dark' }))
    await build({ stdin: { contents: browser, resolveDir: root, loader: 'tsx' }, outfile: join(evidence, 'fixture.js'), bundle: true, format: 'esm', platform: 'browser', jsx: 'automatic', external: ['react', 'react/*', 'react-dom', 'react-dom/*'], logLevel: 'silent' })
    for (const [specifier, filename] of [['react', 'react.js'], ['react-dom', 'react-dom.js'], ['react-dom/client', 'react-dom-client.js'], ['react/jsx-runtime', 'jsx-runtime.js']]) {
      const names = Object.keys(uiRequire(specifier!)).filter(name => /^[A-Za-z_$][A-Za-z0-9_$]*$/u.test(name) && name !== 'default')
      const contents = `import runtime from ${JSON.stringify(uiRequire.resolve(specifier!))}; export const { ${names.join(',')} } = runtime; export default runtime;`
      const banner = specifier === 'react' ? '' : `import React from 'react'; ${specifier === 'react-dom/client' ? "import ReactDOM from 'react-dom';" : ''} const require = name => { if (name === 'react') return React; ${specifier === 'react-dom/client' ? "if (name === 'react-dom') return ReactDOM;" : ''} throw Error(name); };`
      await build({ stdin: { contents, resolveDir: root }, outfile: join(evidence, filename!), bundle: true, format: 'esm', platform: 'browser', banner: { js: banner }, external: specifier === 'react' ? [] : ['react', 'react-dom'], define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'silent' })
    }
    await build({ stdin: { contents: electronMain, resolveDir: root, loader: 'ts' }, outfile: join(evidence, 'main.cjs'), bundle: true, format: 'cjs', platform: 'node', external: ['electron'], logLevel: 'silent' })
    return join(evidence, 'main.cjs')
  } finally {
    stop()
  }
}

// Attach before loading the workbench, so startup exceptions are covered as well.
export async function verifyExtensionSettingsProof(evidence: string, expected: Owner, status: () => Receipt, chromium: any) {
  const checkpoint = () => assertSettingsOwner(expected, status())
  const browser = await chromium.connectOverCDP(checkpoint(), { timeout: 12_000 })
  const errors: string[] = []
  try {
    const context = browser.contexts()[0]
    context.setDefaultTimeout(9_000)
    const page = context.pages()[0] ?? await context.waitForEvent('page')
    assert.equal(context.pages().length, 1)
    assert.equal(page.url(), 'about:blank')
    page.on('pageerror', (error: Error) => errors.push(error.message))
    page.on('console', (entry: { type(): string, text(): string }) => {
      if (entry.type() === 'error' || entry.type() === 'warning') errors.push(entry.text())
    })
    const ready = JSON.parse(await readFile(join(evidence, 'ready.json'), 'utf8'))
    assert.equal(ready.pid, expected.pid)
    assert.match(ready.origin, /^http:\/\/127\.0\.0\.1:\d{1,5}$/u)
    const route = ready.origin + '/settings/tocklauncher/extensions'
    await page.route('**/*', async (request: any) => {
      const url = new URL(request.request().url())
      if (url.origin === ready.origin || url.protocol === 'data:') return await request.continue()
      errors.push('Unexpected Settings request')
      await request.abort()
    })
    checkpoint()
    await page.goto(route)
    const checked = await checkExtensionSettings(page, route, checkpoint)
    assert.equal(page.url(), route)
    assert.deepEqual(errors, [])
    const final = status()
    assertSettingsOwner(expected, final)
    assert.ok(final.events.some(event => event.visible && event.displayId === expected.displayId))
    return { ...checked, errors, owner: expected }
  } catch (cause) {
    if (errors.length) throw new AggregateError([cause, ...errors.map(error => new Error(error))], 'Settings renderer failed')
    throw cause
  } finally {
    await browser.close()
  }
}

type Retirement = { stopped: boolean, id: string, rootPid: number, remaining: number[] }

export async function publishExtensionSettingsProof(evidence: string, result: Awaited<ReturnType<typeof verifyExtensionSettingsProof>>, stopped: Retirement) {
  assert.equal(stopped.id, result.owner.id)
  assert.equal(stopped.rootPid, result.owner.pid)
  assert.equal(stopped.stopped, true)
  assert.deepEqual(stopped.remaining, [])
  const { screenshot, ...proof } = result
  assert.deepEqual(pngDimensions(screenshot), [3024, 1898])
  assert.deepEqual(proof.errors, [])
  assert.equal(proof.capture.route, '/settings/tocklauncher/extensions')
  assert.deepEqual(proof.capture.viewport, [1512, 949, 2])
  assert.deepEqual([proof.capture.colorScheme, proof.capture.skin, proof.capture.bodySkin], ['dark', null, null])
  assert.equal(proof.capture.extensionId, 'google-translate')
  assert.ok(proof.capture.visible && proof.capture.saved && proof.capture.advancedExpanded)
  const session = 'extension-settings-' + process.pid
  const runtimeProof: Record<string, unknown> = {}
  const repository = await LauncherPersistenceRepository.open({ userDataPath: join(evidence, 'profile'), secureStorageAvailable: false })
  let persisted
  try { persisted = repository.snapshot().values } finally { await repository.close() }
  const calculator = createLauncherLocalExtensions({ enabledExtensionIds: () => ['Calculator'], getSetting: <T,>(key: string, fallback: T): T => (persisted[key] ?? fallback) as T, copyText: async () => {} })
  assert.equal((await calculator.searchInstant('1/3')).after.find(item => item.sourceExtension === 'Calculator')?.name, '0.333333')
  runtimeProof.calculator = '0.333333'
  for (const id of ['google-translate', 'kaomoji-search', 'can-i-use'] as const) {
    const path = join(evidence, `${id}.json`)
    const values = id === 'google-translate' ? loadTrustedRaycastPreferences(path) : id === 'kaomoji-search' ? loadKaomojiPreferenceState(path).values : loadTrustedRaycastCanIUsePreferences(path)
    const descriptor = trustedRaycastDescriptors[id]
    const runtimeRoot = join(evidence, 'runtime-' + id)
    const candidateDir = join(root, 'dist', id === 'google-translate' ? 'trusted-raycast' : id === 'kaomoji-search' ? 'trusted-raycast-kaomoji' : 'trusted-raycast-can-i-use')
    const messages: TrustedRaycastViewMessage[] = []; const errors: string[] = []
    let store: TrustedRaycastTrustStore
    const manager = new TrustedRaycastManager({ runtimeDir: () => store.runtimeDir(), nodePath: process.execPath, preferencesConfigured: () => true, readSelectedText: async () => ({ unavailable: 'No native selection in this proof.' }), onMessage: (_owner, message) => { messages.push(message) }, onError: (_owner, error) => { errors.push(error.message) } })
    store = new TrustedRaycastTrustStore({ descriptor, candidateDir, installRoot: join(runtimeRoot, 'install'), stateFile: join(runtimeRoot, 'trust.json'), preview: staged => manager.previewRuntime(staged, id) })
    try {
      store.stage(); await store.preview(); store.apply(); store.enable()
      await manager.start({ webContentsId: 123 }, { extensionId: id, command: descriptor.command, sessionId: session + id, generation: 'saved-settings', preferences: values })
      const projection = messages.findLast(message => message.root)?.root
      assert.ok(projection, id + ' published a real command projection')
      assert.deepEqual(errors, [])
      if (id === 'google-translate') assert.ok(JSON.stringify(projection).includes('Auto-Detect -> German, French'))
      if (id === 'kaomoji-search') assert.ok(JSON.stringify(projection).includes('"type":"raycast-grid"'))
      if (id === 'can-i-use') {
        const runtime = createTrustedRaycastCanIUseRuntime(join(root, 'plugins/trusted-raycast/vendor'), session, values)
        assert.deepEqual(JSON.parse(runtime.initialMessage).snapshot.targets, ['chrome 100', 'firefox 100']); runtime.close()
      }
      runtimeProof[id] = { root: projection.type, errors }
    } finally { await manager.close() }
  }
  const staging = join(evidence, 'staging')
  const destination = join(evidence, 'captures')
  await mkdir(staging, { mode: 0o700 })
  try {
    await writeFile(join(staging, 'translate-dark.png'), screenshot, { flag: 'wx', mode: 0o600 })
    const record = {
      ...proof, runtime: runtimeProof, processTreeStopped: true, pixels: pngDimensions(screenshot),
      sha256: createHash('sha256').update(screenshot).digest('hex'),
    }
    await writeFile(join(staging, 'proof.json'), JSON.stringify(record, null, 2), { flag: 'wx', mode: 0o600 })
    await publishTrustedRaycastProofExclusive(staging, destination)
  } finally {
    await rm(staging, { recursive: true, force: true })
  }
}
