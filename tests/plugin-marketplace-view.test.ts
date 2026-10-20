import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import type { DesktopBridge } from '../src/contracts.ts'
import { deriveMarketplaceCatalogView } from '../plugins/plugin-marketplace/src/client/catalog-view.ts'
import { MARKETPLACE_MESSAGES } from '../plugins/plugin-marketplace/src/client/i18n.ts'
import type { MarketplacePlugin, MarketplaceSnapshot } from '../plugins/plugin-marketplace/src/protocol.ts'

const root = resolve(fileURLToPath(new URL('..', import.meta.url)))
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const marketplaceComponentBundle = buildSync({
  stdin: {
    contents: `
      export { apply } from ${JSON.stringify(resolve(root, 'plugins/plugin-marketplace/src/client/plugin.tsx'))}
      export { act, createElement } from 'react'
      export { createRoot } from 'react-dom/client'
      export { flushSync } from 'react-dom'
    `,
    resolveDir: root,
    sourcefile: 'marketplace-component-test.tsx',
    loader: 'tsx',
  },
  bundle: true,
  format: 'iife',
  globalName: 'MarketplaceComponentTest',
  jsx: 'automatic',
  logLevel: 'silent',
  nodePaths: [
    resolve(root, 'plugins/plugin-marketplace/node_modules'),
    resolve(root, 'plugins/ui/node_modules'),
  ],
  platform: 'browser',
  write: false,
}).outputFiles[0]!.text

function plugin(overrides: Partial<MarketplacePlugin> & Pick<MarketplacePlugin, 'id'>): MarketplacePlugin {
  return {
    category: 'plugins',
    currentCommit: null,
    description: `${overrides.id} description`,
    enabled: false,
    installed: false,
    latestCommit: null,
    mechanism: 'bundle',
    protected: false,
    pushedAt: null,
    repository: `example/${overrides.id}`,
    runtimeRisk: 'profile-bundle',
    stats: null,
    tags: [],
    title: overrides.id,
    trust: 'community',
    updateAvailable: false,
    url: `https://github.com/example/${overrides.id}`,
    ...overrides,
  }
}

const catalog = [
  plugin({
    category: 'system',
    enabled: true,
    id: 'built-in',
    installed: true,
    protected: true,
    tags: ['managed'],
  }),
  plugin({ category: 'skills', id: 'available', tags: ['searchable'] }),
  plugin({ id: 'disabled', installed: true, updateAvailable: true }),
]

test('Marketplace built-in visibility and repository metadata copy are localized', () => {
  assert.equal(MARKETPLACE_MESSAGES.en['show-builtins'], 'Show Built-in Plugins')
  assert.equal(MARKETPLACE_MESSAGES.zh['show-builtins'], '显示内置插件')
  assert.equal(MARKETPLACE_MESSAGES.en['open-issues'], 'Open Issues and Pull Requests')
  assert.equal(MARKETPLACE_MESSAGES.zh['open-issues'], '开放 Issue 与 PR')
  assert.equal(MARKETPLACE_MESSAGES.en.license, 'License')
  assert.equal(MARKETPLACE_MESSAGES.zh.license, '许可证')
})

const filters = {
  categoryFilter: 'all',
  search: '',
  showBuiltins: false,
  statusFilter: 'all' as const,
}

test('Marketplace catalog views hide built-ins and derive every filter from visible plugins', () => {
  const hidden = deriveMarketplaceCatalogView(catalog, filters)
  assert.deepEqual(hidden.visibleCatalog.map(plugin => plugin.id), ['available', 'disabled'])
  assert.deepEqual(hidden.categories, ['plugins', 'skills'])
  assert.deepEqual(hidden.statusCounts, {
    all: 2,
    available: 1,
    disabled: 1,
    installed: 1,
    updates: 1,
  })
  assert.deepEqual(
    deriveMarketplaceCatalogView(catalog, { ...filters, search: 'managed' }).plugins,
    [],
  )
  assert.deepEqual(
    deriveMarketplaceCatalogView(catalog, { ...filters, search: 'searchable' })
      .plugins.map(plugin => plugin.id),
    ['available'],
  )
  for (const [statusFilter, expected] of [
    ['available', ['available']],
    ['disabled', ['disabled']],
    ['installed', ['disabled']],
    ['updates', ['disabled']],
  ] as const) {
    assert.deepEqual(
      deriveMarketplaceCatalogView(catalog, { ...filters, statusFilter })
        .plugins.map(plugin => plugin.id),
      expected,
    )
  }

  const shown = deriveMarketplaceCatalogView(catalog, {
    ...filters,
    categoryFilter: 'system',
    showBuiltins: true,
  })
  assert.deepEqual(shown.visibleCatalog.map(plugin => plugin.id), ['built-in', 'available', 'disabled'])
  assert.deepEqual(shown.categories, ['plugins', 'skills', 'system'])
  assert.equal(shown.categoryFilter, 'system')
  assert.equal(shown.statusCounts.all, 3)

  const hiddenAgain = deriveMarketplaceCatalogView(catalog, {
    ...filters,
    categoryFilter: shown.categoryFilter,
  })
  assert.equal(hiddenAgain.categoryFilter, 'all')
  assert.deepEqual(hiddenAgain.plugins.map(plugin => plugin.id), ['available', 'disabled'])
})

function deferred<T>() {
  let resolvePromise!: (value: T) => void
  let rejectPromise!: (error: unknown) => void
  const promise = new Promise<T>((resolve, reject) => {
    resolvePromise = resolve
    rejectPromise = reject
  })
  return { promise, resolve: resolvePromise, reject: rejectPromise }
}

async function createMarketplaceHarness() {
  const pluginOne = plugin({ id: 'plugin-one', title: 'Plugin One' })
  const pluginTwo = plugin({ id: 'plugin-two', title: 'Plugin Two' })
  let currentSnapshot: MarketplaceSnapshot = {
    auth: { detail: 'ready', status: 'ready' as const },
    busy: false,
    catalog: [pluginOne, pluginTwo],
    catalogGeneratedAt: null,
    error: null,
    installed: [],
    lastAction: null,
    lifecycle: { candidate: null, current: { profile: 'desktop', state: 'live' as const }, previous: null },
    plan: null,
    preview: null,
    sourceLocks: [],
    undoAvailable: false,
  }
  const firstStats = deferred<typeof currentSnapshot>()
  const secondStats = deferred<typeof currentSnapshot>()
  const dispatches: Array<{ type: string; pluginId?: string }> = []
  const bridge = {
    getInfo: async () => ({ preview: null }),
    pluginMarketplace: {
      getSnapshot: async () => currentSnapshot,
      dispatch: (command: { type: string; pluginId?: string }) => {
        dispatches.push(command)
        if (command.type === 'load-repository-stats' && command.pluginId === pluginOne.id) return firstStats.promise
        if (command.type === 'load-repository-stats' && command.pluginId === pluginTwo.id) return secondStats.promise
        return Promise.resolve(currentSnapshot)
      },
    },
  }
  const dom = new JSDOM('<!doctype html><body><main></main></body>', {
    pretendToBeVisual: true,
    runScripts: 'outside-only',
  })
  Object.defineProperty(dom.window, 'IS_REACT_ACT_ENVIRONMENT', { value: true, configurable: true })
  class TestMessageChannel {
    port1: { onmessage: ((event: { data: unknown }) => void) | null } = { onmessage: null }
    port2 = { postMessage: (data: unknown) => { queueMicrotask(() => this.port1.onmessage?.({ data })) } }
  }
  ;(dom.window as Window & { MessageChannel?: typeof TestMessageChannel }).MessageChannel = TestMessageChannel
  ;(dom.window as Window & { dshDesktop?: DesktopBridge }).dshDesktop = bridge as unknown as DesktopBridge
  const consoleErrors: string[] = []
  const originalConsoleError = dom.window.console.error.bind(dom.window.console)
  dom.window.console.error = (...args: unknown[]) => {
    consoleErrors.push(args.map(String).join(' '))
    originalConsoleError(...args)
  }
  dom.window.eval(marketplaceComponentBundle)
  const api = (dom.window as unknown as { MarketplaceComponentTest: {
    act(callback: () => void | Promise<void>): Promise<void>
    apply(context: { effect(effect: () => (() => void) | void): void; get(name: string): unknown }): void
    createElement(type: unknown, props: unknown): unknown
    createRoot(element: Element): { render(node: unknown): void; unmount(): void }
    flushSync(callback: () => void): void
  } }).MarketplaceComponentTest
  let registeredComponent: unknown
  let registeredProps: unknown
  const cleanupEffects: Array<() => void> = []
  const translate = (key: string, params?: Record<string, unknown>): string => {
    const message = MARKETPLACE_MESSAGES.en[key as keyof typeof MARKETPLACE_MESSAGES.en] ?? key
    return message.replace(/\{([^}]+)\}/gu, (match, name: string) => String(params?.[name] ?? match))
  }
  const locale = {
    bind: () => translate,
    getSnapshot: () => ({ active: 'en' as const, revision: 0 }),
    register: () => () => undefined,
    subscribe: () => () => undefined,
  }
  const slots = {
    inject: (_name: string, register: () => unknown) => { register() },
    register: (options: { inject(): unknown }, component: unknown) => {
      registeredProps = options.inject()
      registeredComponent = component
    },
  }
  api.apply({
    effect: effect => {
      const cleanup = effect()
      if (cleanup !== undefined) cleanupEffects.push(cleanup)
    },
    get: name => name === 'locale' ? locale : slots,
  })
  assert.equal(typeof registeredComponent, 'function', `slot registration missed: ${String(registeredComponent)}`)
  const main = dom.window.document.querySelector('main')!
  const root = api.createRoot(main)
  const sleep = async () => new Promise(resolve => { setTimeout(resolve, 10) })
  const waitFor = async (condition: () => boolean): Promise<void> => {
    await api.act(async () => {
      for (let attempt = 0; attempt < 30 && !condition(); attempt += 1) await sleep()
      assert.equal(condition(), true, `expected Marketplace UI state was not reached: ${dom.window.document.body.textContent?.slice(0, 500)}; dispatches=${JSON.stringify(dispatches)}`)
    })
  }
  const statsCommands = () => dispatches
    .filter(command => command.type === 'load-repository-stats')
    .map(command => command.pluginId)
  const working = () => Array.from(dom.window.document.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
    .some(button => button.textContent?.trim() === MARKETPLACE_MESSAGES.en.working)
  const finishStats = (pluginId: string): void => {
    const stats = { forks: 1, language: 'TypeScript', license: 'MIT', openIssues: 2, stars: 3, updatedAt: null }
    currentSnapshot = {
      ...currentSnapshot,
      catalog: currentSnapshot.catalog.map(entry => entry.id === pluginId ? { ...entry, stats } : entry),
    }
    if (pluginId === pluginOne.id) firstStats.resolve(currentSnapshot)
    else secondStats.resolve(currentSnapshot)
  }
  const rejectStats = (pluginId: string, error: Error): void => {
    if (pluginId === pluginOne.id) firstStats.reject(error)
    else secondStats.reject(error)
  }
  let closed = false

  const harness = {
    close: async () => {
      if (closed) return
      closed = true
      await api.act(() => { api.flushSync(() => root.unmount()) })
      for (const cleanup of cleanupEffects) cleanup()
      dom.window.close()
    },
    consoleErrors,
    document: dom.window.document as Document,
    finishStats,
    pluginOne,
    pluginTwo,
    rejectStats,
    sleep,
    statsCommands,
    waitFor,
    working,
    act: async (callback: () => void) => {
      await api.act(async () => {
        callback()
        await sleep()
      })
    },
    clickPlugin: async (id: string) => {
      await api.act(async () => {
        api.flushSync(() => (dom.window.document.querySelector(`[data-tockteam-marketplace-plugin="${id}"]`) as HTMLButtonElement).click())
        await sleep()
      })
    },
    mount: async () => {
      await api.act(async () => {
        api.flushSync(() => root.render(api.createElement(registeredComponent, registeredProps)))
        await sleep()
      })
      await waitFor(() => dom.window.document.querySelector('[data-tockteam-marketplace-plugin="plugin-one"]') !== null)
    },
  }

  await harness.mount()
  return harness
}

test('Marketplace queues selected repository stats until the active request settles', async () => {
  const h = await createMarketplaceHarness()
  try {
    await h.clickPlugin(h.pluginOne.id)
    await h.waitFor(() => h.statsCommands().length === 1)
    assert.deepEqual(h.statsCommands(), [h.pluginOne.id])
    assert.equal(h.working(), true, 'the first stats load should make the active request visible')

    await h.clickPlugin(h.pluginTwo.id)
    assert.deepEqual(
      h.statsCommands(),
      [h.pluginOne.id],
      'selecting another stats-null plugin must queue it instead of dispatching concurrently',
    )
    assert.equal(h.working(), true, 'pending must remain visible while the first request is unresolved')

    await h.act(() => h.finishStats(h.pluginOne.id))
    await h.waitFor(() => h.statsCommands().length === 2)
    assert.deepEqual(h.statsCommands(), [h.pluginOne.id, h.pluginTwo.id])
    assert.equal(h.working(), true, 'pending must remain visible while the queued request runs')

    await h.act(() => h.finishStats(h.pluginTwo.id))
    await h.waitFor(() => !h.working())
    assert.equal(h.document.querySelector('[aria-label="Plugin Two details"]') !== null, true)
    assert.equal(h.document.body.textContent?.includes('Marketplace is already busy'), false)
  } finally {
    await h.close()
  }
})

test('Marketplace clears an earlier stats error when the queued selected plugin succeeds', async () => {
  const h = await createMarketplaceHarness()
  try {
    await h.clickPlugin(h.pluginOne.id)
    await h.waitFor(() => h.statsCommands().length === 1)
    await h.clickPlugin(h.pluginTwo.id)
    assert.deepEqual(h.statsCommands(), [h.pluginOne.id])

    await h.act(() => h.rejectStats(h.pluginOne.id, new Error('first stats unavailable')))
    await h.waitFor(() => h.statsCommands().length === 2)
    assert.equal(h.document.body.textContent?.includes('first stats unavailable'), false)
    assert.equal(h.working(), true)

    await h.act(() => h.finishStats(h.pluginTwo.id))
    await h.waitFor(() => !h.working())
    assert.equal(h.document.body.textContent?.includes('first stats unavailable'), false)
    assert.equal(h.document.querySelector('[aria-label="Plugin Two details"]') !== null, true)
  } finally {
    await h.close()
  }
})

test('Marketplace drops queued stats dispatches after unmount', async () => {
  const h = await createMarketplaceHarness()
  try {
    await h.clickPlugin(h.pluginOne.id)
    await h.waitFor(() => h.statsCommands().length === 1)
    await h.clickPlugin(h.pluginTwo.id)
    assert.deepEqual(h.statsCommands(), [h.pluginOne.id])

    h.consoleErrors.length = 0
    await h.close()
    await h.act(() => h.finishStats(h.pluginOne.id))
    await h.sleep()
    assert.deepEqual(h.statsCommands(), [h.pluginOne.id], 'the queued second request must not start after unmount')
    assert.deepEqual(h.consoleErrors, [], 'settling an active request after unmount must not log UI state warnings')
  } finally {
    await h.close()
  }
})
