import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { Script } from 'node:vm'
import { prioritizeOpenRouterModelsSettings } from '../scripts/models-settings-default.mjs'

const repository = join(dirname(fileURLToPath(import.meta.url)), '..')
// Resolve through the declaring package. pnpm shortens virtual-store names on Windows.
const tui = createRequire(join(repository, 'upstream/dsh-TUI/package.json'))
const webApp = createRequire(tui.resolve('@deepseek-ai/dsh-web-app/package.json'))
const installed = dirname(webApp.resolve('@deepseek-ai/dsh-client-ui-settings-models/package.json'))
const manifest = readFileSync(join(installed, 'package.json'), 'utf8')
assert.equal(JSON.parse(manifest).name, '@deepseek-ai/dsh-client-ui-settings-models')
assert.equal(JSON.parse(manifest).version, '0.1.2-rc.1')
const original = readFileSync(join(installed, 'lib', 'client.js'), 'utf8')
const originalDigest = createHash('sha256').update(original).digest('hex')

function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-openrouter-models-'))
  const packageRoot = join(root, 'node_modules', '@deepseek-ai', 'dsh-client-ui-settings-models')
  mkdirSync(join(packageRoot, 'lib'), { recursive: true })
  writeFileSync(join(packageRoot, 'package.json'), manifest)
  writeFileSync(join(packageRoot, 'lib', 'client.js'), original)
  return { root, packageRoot, client: join(packageRoot, 'lib', 'client.js') }
}

test('fresh Models settings foreground OpenRouter and request its key without losing DeepSeek', () => {
  const { root, client } = fixture()
  try {
    prioritizeOpenRouterModelsSettings(root)
    const adapted = readFileSync(client, 'utf8')
    assert.match(adapted, /const configured = state\.rows\.filter\(\(row\) => row\.configured\)\.sort\(\(left, right\) => Number\(right\.entry\.provider === "openrouter"\) - Number\(left\.entry\.provider === "openrouter"\)\)/u)
    assert.match(adapted, /function needsSetup\(row, anyUsable\) \{\s+if \(anyUsable \|\| row\.entry\.provider !== "openrouter"\) return false;/u)
    assert.equal(adapted.split('candidate.entry.provider === "openrouter" && candidate.entry.settingsNs === "llm-pi-ai"').length - 1, 2)
    assert.match(adapted, /const namespace = state\.namespaces\.get\("llm-pi-ai"\);/u)
    assert.match(adapted, /id: "openrouter",\s+order: 0,/u)
    assert.match(adapted, /onboardingDescription: "Configure OpenRouter to start building\."/u)
    assert.match(adapted, /onboardingDescription: "配置 OpenRouter 模型，即可开始使用。"/u)
    assert.match(adapted, /children: t\("defaultModelNotice"\)/u, 'the Models page explains the default separately from custom catalog rows')
    assert.match(adapted, /defaultModelNotice: "New setups default to OpenRouter · openrouter\/free\./u)
    assert.match(adapted, /defaultModelNotice: "新安装默认使用 OpenRouter · openrouter\/free。/u)
    assert.match(adapted, /props\.credentialRequired === true \? t\("keyPlaceholder"\) : family === "pi-ai" \? t\("keyPlaceholderNative"\)/u)
    assert.match(adapted, /if \(ns === "llm-deepseek"\) return "deepseek";/u)
    assert.equal(readFileSync(join(installed, 'lib', 'client.js'), 'utf8'), original)
    prioritizeOpenRouterModelsSettings(root)
    assert.equal(readFileSync(client, 'utf8'), adapted)

    const previousStage = adapted
      .replace('\n\t\t\tconst revealGeneration = (0, react.useRef)(0);', '')
      .replace('\n\t\t\t\tsetRevealBusy(false);\n\t\t\t\tsetSavedKey(void 0);', '\n\t\t\t\tsetSavedKey(void 0);')
      .replace('\n\t\t\t\t\trevealGeneration.current += 1;', '')
      .replace('\n\t\t\t\t\t\t\t\t\tconst generation = ++revealGeneration.current;\n', '\n')
      .replace('\n\t\t\t\t\t\t\t\t\t\tif (generation !== revealGeneration.current) return;\n', '\n')
      .replace('\n\t\t\t\t\t\t\t\t\t\tif (generation === revealGeneration.current) setFailure(t("savedKeyUnavailable"));', '\n\t\t\t\t\t\t\t\t\t\tsetFailure(t("savedKeyUnavailable"));')
      .replace('} finally { if (generation === revealGeneration.current) setRevealBusy(false); }', '} finally { setRevealBusy(false); }')
    assert.equal(createHash('sha256').update(previousStage).digest('hex'), '9515495eedc63274b6d53cb27360e1a3a77b871e4c6f29599c24d5d897932648', 'the compatibility fixture is the prior staged adaptation')
    writeFileSync(client, previousStage)
    prioritizeOpenRouterModelsSettings(root)
    assert.equal(readFileSync(client, 'utf8'), adapted, 'the current adapter normalizes the previous staged copy before applying the fix')
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('Desktop owns its onboarding flow while Web keeps the native welcome and key prompts', () => {
  const { root, client } = fixture()
  try {
    prioritizeOpenRouterModelsSettings(root)
    const adapted = readFileSync(client, 'utf8')
    assert.match(adapted, /if \(window\.dshDesktop === void 0\) ctx\.slots\.inject\("settings\.onboarding", \(\) => ctx\.slots\.register\(\{\s+name: "settings\.onboarding",\s+id: "welcome-notice",/u)
    assert.match(adapted, /if \(window\.dshDesktop === void 0\) ctx\.slots\.inject\("settings\.onboarding", \(\) => ctx\.slots\.register\(\{\s+name: "settings\.onboarding",\s+id: "openrouter",/u)
    const start = adapted.indexOf('if (window.dshDesktop === void 0) ctx.slots.inject("settings.onboarding"')
    const end = adapted.indexOf('}, DeepSeekOnboardingDialog));', start) + '}, DeepSeekOnboardingDialog));'.length
    const register = new Script(`(ctx, window) => {
      const welcomeInjected = {}, deepSeekOnboardingInjected = {}
      const WelcomeNotice = () => null, DeepSeekOnboardingDialog = () => null
      ${adapted.slice(start, end)}
    }`).runInNewContext() as (ctx: unknown, window: unknown) => void
    for (const [window, expected] of [
      [{ dshDesktop: {} }, []],
      [{}, ['welcome-notice', 'openrouter']],
    ] as const) {
      const ids: string[] = []
      register({ slots: { inject: (_name: string, callback: () => void) => callback(), register: ({ id }: { id: string }) => ids.push(id) } }, window)
      assert.deepEqual(ids, expected)
    }
    assert.equal(readFileSync(join(installed, 'lib', 'client.js'), 'utf8'), original)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('OpenRouter shows its built-in default in Models without creating a custom catalog entry', () => {
  const { root, client } = fixture()
  try {
    prioritizeOpenRouterModelsSettings(root)
    const adapted = readFileSync(client, 'utf8')
    assert.match(adapted, /models\.length === 0 && props\.overridden !== true && probe\.provider === "openrouter"/u)
    assert.match(adapted, /children: "openrouter\/free"/u)
    assert.match(adapted, /children: t\("defaultModelLabel"\)/u)
    assert.match(adapted, /modelsEmpty: "No custom models are listed here\./u)
    new Script(adapted)
    assert.equal(readFileSync(join(installed, 'lib', 'client.js'), 'utf8'), original)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('a changed pinned client or an alias outside the staged runtime fails without touching either', () => {
  const { root, client } = fixture()
  try {
    const changed = original + '\n// unexpected upstream change\n'
    writeFileSync(client, changed)
    assert.throws(() => prioritizeOpenRouterModelsSettings(root), /pinned|shape|hash/u)
    assert.equal(readFileSync(client, 'utf8'), changed)
  } finally { rmSync(root, { recursive: true, force: true }) }

  const other = fixture()
  try {
    rmSync(other.packageRoot, { recursive: true })
    symlinkSync(installed, other.packageRoot, 'dir')
    assert.throws(() => prioritizeOpenRouterModelsSettings(other.root), /outside/u)
    assert.equal(createHash('sha256').update(readFileSync(join(installed, 'lib', 'client.js'))).digest('hex'), originalDigest)
  } finally { rmSync(other.root, { recursive: true, force: true }) }
})

test('saved key stays masked until explicitly revealed in Desktop; Web keeps the old behavior', () => {
  const { root, client } = fixture()
  try {
    prioritizeOpenRouterModelsSettings(root)
    const adapted = readFileSync(client, 'utf8')
    for (const [fragment, behavior] of [
      ['keyStored: "••••••••"', 'masked saved-key placeholder'],
      ['const [showKeyDraft, setShowKeyDraft] = (0, react.useState)(false);', 'visibility starts hidden'],
      ['type: savedKey !== void 0 || showKeyDraft ? "text" : "password"', 'password field reveals only on click'],
      ['disabled: disabled || keyLocked || revealBusy || keyDraft.length === 0 && (keyState?.configured !== true || !canRevealSaved)', 'Web requires a typed key and pending Desktop reads cannot repeat'],
      ['window.dshDesktop?.revealSavedModelKey', 'Desktop-only reveal capability'],
      ['setSavedKey(stored)', 'saved key becomes visible only after explicit reveal'],
      ['readOnly: savedKey !== void 0', 'revealed key cannot be edited or resaved accidentally'],
      ['spellCheck: false', 'a revealed key is never spellchecked'],
      ['setSavedKey(void 0)', 'eye hides the saved value again'],
      ['if (keyDraft.length > 0) { setShowKeyDraft((shown) => !shown); return; }', 'typed replacement still toggles'],
      ['if (event.target.value.length === 0) setShowKeyDraft(false);', 'clearing the draft hides it again'],
      ['t("hideSavedKey")', 'accessible saved-key hide label'],
      ['t("showSavedKey")', 'accessible saved-key show label'],
      ['M2.062 12.348', 'Lucide Eye icon'],
      ['M10.733 5.076', 'Lucide EyeOff icon'],
    ] as const) assert.ok(adapted.includes(fragment), behavior)
    const eyeStart = adapted.indexOf('if (savedKey !== void 0) { setSavedKey(void 0); return; }')
    assert.notEqual(eyeStart, -1)
    const eyeEnd = adapted.indexOf('children: (0, react_jsx_runtime.jsx)("svg"', eyeStart)
    assert.ok(eyeEnd > eyeStart)
    const eyeClick = adapted.slice(eyeStart, eyeEnd)
    assert.doesNotMatch(eyeClick, /setBusy\(/u, 'revealing a key must not dim Cancel and Apply or relabel Apply')
    assert.match(eyeClick, /setRevealBusy\(true\)/u, 'only the eye enters a pending state')
    assert.match(eyeClick, /setRevealBusy\(false\)/u, 'the eye exits its pending state')
    assert.match(adapted, /readOnly: savedKey !== void 0 \|\| revealBusy/u, 'the key cannot be changed during the read')
    assert.match(adapted, /const apply = async \(\) => \{\s+setBusy\(true\)/u, 'a real save still disables the form')
    assert.doesNotMatch(adapted, /remote\.credentials\.resolve/u)
    assert.equal(readFileSync(join(installed, 'lib', 'client.js'), 'utf8'), original)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('a pending reveal cannot expose a saved key after the same provider editor changes key reference', async () => {
  const { root, client } = fixture()
  const globalProperties = new Map<string, PropertyDescriptor | undefined>()
  let dom: any
  let reactRoot: { render(element: unknown): void; unmount(): void } | undefined
  try {
    const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom') as { JSDOM: new (html: string, options: object) => any }
    dom = new JSDOM('<!doctype html><html><head></head><body><div id="root"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' })
    for (const name of ['window', 'document', 'navigator', 'IS_REACT_ACT_ENVIRONMENT']) globalProperties.set(name, Object.getOwnPropertyDescriptor(globalThis, name))
    prioritizeOpenRouterModelsSettings(root)
    const adapted = readFileSync(client, 'utf8')
    const exportAnchor = '\n\t\texports.apply = apply;'
    assert.equal(adapted.split(exportAnchor).length - 1, 1, 'the pinned client exposes one stable test instrumentation point')
    const instrumented = adapted.replace(exportAnchor, '\n\t\texports.__testProviderEditor = ProviderEditor;' + exportAnchor)

    Object.defineProperty(globalThis, 'window', { configurable: true, writable: true, value: dom.window })
    Object.defineProperty(globalThis, 'document', { configurable: true, writable: true, value: dom.window.document })
    Object.defineProperty(globalThis, 'navigator', { configurable: true, writable: true, value: dom.window.navigator })
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, writable: true, value: true })

    const packageRequire = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
    const React = packageRequire('react') as { createElement(type: unknown, props: unknown): unknown; act(callback: () => Promise<void>): Promise<void> }
    const ReactDOM = packageRequire('react-dom/client') as { createRoot(container: Element): { render(element: unknown): void; unmount(): void } }
    let componentUnmounted = false
    let postUnmountStateUpdates = 0
    const ReactForClient = new Proxy(React as any, {
      get(target, property, receiver) {
        if (property === 'useState') return (initial: unknown) => {
          const [value, setValue] = target.useState(initial)
          return [value, (next: unknown) => {
            if (componentUnmounted) postUnmountStateUpdates += 1
            setValue(next)
          }]
        }
        return Reflect.get(target, property, receiver)
      }
    })
    let clientExports: Record<string, unknown> | undefined
    dom.window.__ModuleLoader__ = {
      load({ factory }: { factory(require: (specifier: string) => unknown): Record<string, unknown> }) {
        clientExports = factory(specifier => {
          if (specifier === 'react') return ReactForClient
          if (specifier === 'react/jsx-runtime') return packageRequire(specifier)
          if (specifier === '@deepseek-ai/dsh-client-ui-primitives' || specifier === '@deepseek-ai/dsh-client-store') return {}
          throw new Error(`unexpected pinned client dependency: ${specifier}`)
        })
      }
    }
    new Script(instrumented).runInNewContext({ window: dom.window, document: dom.window.document, structuredClone, console })
    const ProviderEditor = clientExports?.__testProviderEditor
    assert.equal(typeof ProviderEditor, 'function', 'test renders ProviderEditor from the actual adapted pinned client')

    const deferred = <T,>() => {
      let resolve!: (value: T) => void
      let reject!: (reason?: unknown) => void
      const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail })
      return { promise, resolve, reject }
    }
    const descriptions: Array<{ keyRef: string; resolve(value: { configured: boolean; writable: boolean }): void; reject(reason?: unknown): void; promise: Promise<{ configured: boolean; writable: boolean }> }> = []
    const reveals: Array<{ keyRef: string; resolve(value: string | null): void; reject(reason?: unknown): void; promise: Promise<string | null> }> = []
    dom.window.dshDesktop = {
      revealSavedModelKey(keyRef: string) {
        const request = deferred<string | null>()
        reveals.push({ keyRef, ...request })
        return request.promise
      }
    }
    const operations = {
      describeCredential(keyRef: string) {
        const request = deferred<{ configured: boolean; writable: boolean }>()
        descriptions.push({ keyRef, ...request })
        return request.promise
      }
    }
    const settingsPath = ['providers', 'acme']
    const schema = {
      getPath(source: any, path: string[]) { return path.reduce((value, key) => value?.[key], source) },
      rehydrate(value: unknown) { return value },
      nodeAtPath(_root: unknown, path: string[]) { return path.join('/') === settingsPath.join('/') ? {} : undefined },
      hasPath(source: any, path: string[]) { return path.every((key, index) => path.slice(0, index + 1).reduce((value, at) => value?.[at], source) !== undefined) },
      deletePath(source: any, path: string[]) { return source },
      setPath(source: any, path: string[], value: unknown) { return source },
      validate() { return undefined }
    }
    const namespace = (keyRef: string) => ({
      ns: 'llm-pi-ai',
      revision: keyRef === 'ACME_KEY' ? 1 : 2,
      schema: {},
      user: {},
      base: {},
      value: { providers: { acme: { apiKeyEnv: keyRef } } }
    })
    const translations: Record<string, string> = {
      keyInput: 'API Key',
      keyPlaceholder: 'Enter Your API Key',
      keyPlaceholderNative: 'Use Provider Login',
      showNewKey: 'Show New API Key',
      hideNewKey: 'Hide New API Key',
      showSavedKey: 'Show Saved API Key',
      hideSavedKey: 'Hide Saved API Key',
      savedKeyInput: 'Saved API Key',
      savedKeyPrivate: 'Saved Keys Are Private',
      savedKeyUnavailable: 'Saved Key Unavailable',
      apply: 'Apply',
      applying: 'Applying',
      cancel: 'Cancel',
      customized: 'Custom Settings',
      baseUrl: 'Base URL',
      baseUrlDefault: 'Default Base URL'
    }
    const props = (keyRef: string) => ({
      provider: 'acme',
      displayName: 'Acme',
      namespace: namespace(keyRef),
      schema,
      settingsPath,
      operations,
      t: (key: string) => translations[key] ?? key,
      credentialOnly: true,
      onClose: () => undefined
    })
    reactRoot = ReactDOM.createRoot(dom.window.document.getElementById('root'))
    const render = async (keyRef: string) => React.act(async () => {
      reactRoot!.render(React.createElement(ProviderEditor, { ...props(keyRef), key: 'acme' }))
    })
    const input = () => dom.window.document.querySelector('input[aria-label="API Key"], input[aria-label="Saved API Key"]') as HTMLInputElement | null
    const button = (label: string) => dom.window.document.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement | null

    await render('ACME_KEY')
    assert.equal(descriptions[0]?.keyRef, 'ACME_KEY')
    await React.act(async () => { descriptions[0]!.resolve({ configured: true, writable: true }) })
    assert.equal(button('Show Saved API Key')?.disabled, false)
    await React.act(async () => { button('Show Saved API Key')!.click() })
    assert.equal(reveals[0]?.keyRef, 'ACME_KEY')
    assert.equal(input()?.readOnly, true, 'the field reflects the pending reveal state')

    await render('ACME_NEXT_KEY')
    assert.equal(descriptions[1]?.keyRef, 'ACME_NEXT_KEY')
    await React.act(async () => { descriptions[1]!.resolve({ configured: true, writable: true }) })
    assert.equal(input()?.value, '', 'the new key reference starts without the old revealed value')
    assert.equal(button('Show Saved API Key')?.disabled, false, 'the new reference is not blocked by the old reveal')
    await React.act(async () => { button('Show Saved API Key')!.click() })
    assert.equal(reveals[1]?.keyRef, 'ACME_NEXT_KEY')
    await React.act(async () => { reveals[0]!.resolve('fake-old-key') })

    assert.equal(input()?.value, '', 'a late result for the old key reference must never be rendered')
    assert.equal(input()?.type, 'password')
    assert.equal(input()?.readOnly, true, 'the old request must not clear the new reference pending state')
    assert.equal(button('Show Saved API Key')?.disabled, true)
    await React.act(async () => { reveals[1]!.resolve('fake-new-key') })
    assert.equal(input()?.value, 'fake-new-key', 'only the reveal requested for the current reference is shown')
    assert.equal(input()?.type, 'text')

    await React.act(async () => { button('Hide Saved API Key')!.click() })
    await React.act(async () => { button('Show Saved API Key')!.click() })
    assert.equal(reveals[2]?.keyRef, 'ACME_NEXT_KEY')
    await render('ACME_FINAL_KEY')
    assert.equal(descriptions[2]?.keyRef, 'ACME_FINAL_KEY')
    await React.act(async () => { descriptions[2]!.resolve({ configured: true, writable: true }) })
    await React.act(async () => { button('Show Saved API Key')!.click() })
    assert.equal(reveals[3]?.keyRef, 'ACME_FINAL_KEY')
    await React.act(async () => { reveals[2]!.reject(new Error('fake stale reveal failure')) })
    assert.equal(dom.window.document.querySelector('.zGbnIq_error'), null, 'a stale rejection does not become a current-reference error')
    assert.equal(input()?.readOnly, true, 'a stale rejection does not clear the current request busy state')
    await React.act(async () => { reveals[3]!.resolve('fake-final-key') })
    assert.equal(input()?.value, 'fake-final-key')

    await React.act(async () => { button('Hide Saved API Key')!.click() })
    await React.act(async () => { button('Show Saved API Key')!.click() })
    assert.equal(reveals[4]?.keyRef, 'ACME_FINAL_KEY')
    await React.act(async () => { reactRoot!.unmount() })
    reactRoot = undefined
    componentUnmounted = true
    await React.act(async () => { reveals[4]!.resolve('fake-unmounted-key') })
    assert.equal(postUnmountStateUpdates, 0, 'effect cleanup invalidates an outstanding reveal when the editor unmounts')
    assert.equal(readFileSync(join(installed, 'lib', 'client.js'), 'utf8'), original, 'the test never changes the installed pinned source')
  } finally {
    try {
      if (reactRoot !== undefined) {
        const react = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('react') as { act(callback: () => Promise<void>): Promise<void> }
        await react.act(async () => { reactRoot!.unmount() })
      }
    } finally {
      dom?.window.close()
      for (const [name, descriptor] of globalProperties) {
        if (descriptor === undefined) Reflect.deleteProperty(globalThis, name)
        else Object.defineProperty(globalThis, name, descriptor)
      }
      rmSync(root, { recursive: true, force: true })
    }
  }
})

test('breaks a staged hardlink without modifying its original source', () => {
  const { root, client } = fixture()
  try {
    const source = join(root, 'original-client.js')
    writeFileSync(source, original)
    rmSync(client)
    linkSync(source, client)
    prioritizeOpenRouterModelsSettings(root)
    assert.equal(readFileSync(source, 'utf8'), original)
    assert.notEqual(readFileSync(client, 'utf8'), original)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

for (const folder of ['@deepseek-ai+dsh-client-ui-settings-models@0.1.2-rc.1', '@deepseek-ai+dsh-client-ui-_' + 'a'.repeat(32)]) test(`validates every staged copy before modifying any (${folder})`, () => {
  const { root, client } = fixture()
  try {
    const second = join(root, 'node_modules', '.pnpm', folder, 'node_modules', '@deepseek-ai', 'dsh-client-ui-settings-models')
    mkdirSync(join(second, 'lib'), { recursive: true })
    writeFileSync(join(second, 'package.json'), manifest)
    writeFileSync(join(second, 'lib', 'client.js'), original + '\n// drift')
    assert.throws(() => prioritizeOpenRouterModelsSettings(root), /pinned Models UI hash changed/u)
    assert.equal(readFileSync(client, 'utf8'), original)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('full, quick, and Nix staging install the OpenRouter Models setting', () => {
  const stage = readFileSync(new URL('../scripts/stage-dsh.mjs', import.meta.url), 'utf8')
  const nix = readFileSync(new URL('../nix/dsh-runtime-pinned.nix', import.meta.url), 'utf8')
  assert.equal(stage.split('prioritizeOpenRouterModelsSettings(runtime)').length - 1, 2)
  assert.ok(nix.includes('node ${../scripts/models-settings-default.mjs} "$PWD"'))
})
