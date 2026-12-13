import { proofCliOptions } from './fixtures/raycast-proof-cli.ts'
import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createHash } from 'node:crypto'
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { stop } from 'esbuild'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { launcherOriginalThemeTokens } from '../src/launcher-theme.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren } from './fixtures/user-raycast-child-retirement.ts'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
// @ts-expect-error Reusable first-party packaged proof runner.
import { packagedProofScene } from '../scripts/raycast-packaged-desktop-proof.mjs'
// @ts-expect-error First-party direct Desktop scene.
import { prepareCollectionEmptyViewProof, readCollectionEmptyViewState, verifyCollectionEmptyViewFixture } from '../scripts/raycast-collection-empty-view-proof-scene.mjs'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const { JSDOM } = require('jsdom')
const loadingQuery = 'empty-view-loading-proof'
const noMatchQuery = 'empty-view-no-match-proof'
const testTimeout = { timeout: 45000 }

type ProjectionNode = { type: string; props: Record<string, unknown>; children: Array<ProjectionNode | string> }
const flatten = (node: ProjectionNode): ProjectionNode[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : flatten(child))]
after(() => stop())

test('collection Empty View selects one exclusive packaged proof scene', () => {
  assert.equal(packagedProofScene({ collectionEmptyViewOnly: true }), 'collection-empty-view')
  for (const other of [
    'collectionGridColorSvgOnly', 'collectionGridArtworkOnly', 'collectionGridOnly', 'collectionChoicesOnly',
    'collectionViewportOnly', 'submenuFormOnly', 'detailOnly', 'nativeOnly',
  ]) {
    assert.throws(() => packagedProofScene({ collectionEmptyViewOnly: true, [other]: true }), /exclusive proof scene/u)
  }
})

test('collection Empty View refuses disposable-install modes before reading a package', t => {
  for (const flags of [['--disposable-installed'], ['--disposable-installed', '--single-install']]) {
    const result = spawnSync(process.execPath, [
      resolve(import.meta.dirname, '../scripts/raycast-packaged-desktop-proof.mjs'),
      '--main-display-authorized', '--collection-empty-view-only', '--package-proof=/absent/empty-view-proof.json', ...flags,
    ], proofCliOptions)
    t.diagnostic(JSON.stringify({ status: result.status, signal: result.signal, flags }))
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Collection Empty View.*direct private signed app/u)
    assert.doesNotMatch(result.stderr, /ENOENT|Require a private package proof/u)
  }
})

test('the embedded Empty View fixture uses normal approval and rejects changed source', t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-collection-empty-view-proof.noindex-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const fixture = join(root, 'fixture'), userData = join(root, 'user-data')
  mkdirSync(fixture, { mode: 0o700 }); mkdirSync(userData, { mode: 0o700 })
  const prepared = prepareCollectionEmptyViewProof(fixture, userData)
  const install = new UserRaycastInstall(join(userData, 'launcher/user-raycast-install'))
  const status = install.status()
  assert.deepEqual([status.installed, status.enabled, status.digest], [true, true, prepared.identity.digest])
  assert.deepEqual(readdirSync(fixture).sort(), ['package.json', 'show.js'])
  const sha = (name: string) => createHash('sha256').update(readFileSync(join(fixture, name))).digest('hex')
  assert.equal(sha('package.json'), '1cbadce93c4d71c0e112f2bcb5d72bd5318b3fb5d1c535ccf78140d2ebb36891')
  assert.equal(sha('show.js'), '44c64e4ba174dbd086ac48ed4ceac1860a740293f6011aea15c8b7fa82e3820e')
  assert.equal(prepared.identity.digest, '3d4240785645a3f9979d4222a295b0030028c21d8234e1fa81afa0bb2ebf19b5')
  assert.deepEqual(prepared.identity.sourceSeal, { schemaVersion: 1, sha256: 'f66310b670fcc3856cb59f535a561f6b957e486f5780553fc2ae3578747293c5', files: 2, directories: 1, symlinks: 0, bytes: 2945 })
  assert.throws(() => verifyCollectionEmptyViewFixture({ ...prepared, identity: { ...prepared.identity, digest: 'a'.repeat(64) } }))
  verifyCollectionEmptyViewFixture(prepared)
  appendFileSync(join(fixture, 'show.js'), '\n// Changed fixture.\n')
  assert.throws(() => verifyCollectionEmptyViewFixture(prepared), /Empty View fixture file changed|Empty View fixture digest changed/u)
})

test('the approved Empty View fixture flows through its real child, Manager, and renderer', testTimeout, async t => {
  const spawned = observeSpawnedChildren(t)
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-collection-empty-view-runtime.noindex-')))
  const fixture = join(root, 'fixture'), userData = join(root, 'user-data'), runtime = join(root, 'runtime')
  mkdirSync(fixture, { mode: 0o700 }); mkdirSync(userData, { mode: 0o700 })
  const owner = { webContentsId: 71 }
  const messages: UserRaycastMessage[] = [], errors: string[] = [], nativeRequests: string[] = []
  const unexpectedNative = (kind: string): never => { nativeRequests.push(kind); throw new Error('Unexpected native effect: ' + kind) }
  let listener: ((message: UserRaycastMessage) => void) | undefined
  let childPid: number | undefined
  let manager: UserRaycastManager | undefined
  let dom: ReturnType<typeof JSDOM> | undefined
  let view: ReturnType<typeof createUserRaycastView> | undefined
  try {
    const prepared = prepareCollectionEmptyViewProof(fixture, userData)
    const install = new UserRaycastInstall(join(userData, 'launcher/user-raycast-install'))
    await buildUserRaycast(runtime)
    const activeManager = new UserRaycastManager({
      install,
      runtime,
      nodePath: resolve('.stage/node-runtime/bin/node'),
      artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
      onMessage: (_owner, message) => { messages.push(message); listener?.(message) },
      onError: (_owner, error) => errors.push(error.message),
      copyText: () => unexpectedNative('copyText'), writeClipboard: () => unexpectedNative('writeClipboard'),
      openWebURL: () => unexpectedNative('openWebURL'), showInFinder: () => unexpectedNative('showInFinder'),
      openFile: () => unexpectedNative('openFile'), openApplication: () => unexpectedNative('openApplication'),
      trashPaths: () => unexpectedNative('trashPaths'), openPreferences: () => unexpectedNative('openPreferences'),
      closeMainWindow: () => unexpectedNative('closeMainWindow'),
    })
    manager = activeManager
    const domInstance = new JSDOM('<!doctype html><html><body></body></html>', { runScripts: 'outside-only' })
    dom = domInstance
    const document = domInstance.window.document as Document
    document.documentElement.style.colorScheme = 'dark'
    document.body.setAttribute('data-ds-dark-theme', '')
    for (const [name, value] of Object.entries(launcherOriginalThemeTokens('dark'))) document.documentElement.style.setProperty(name, value)
    const status = install.status()
    const bridge = {
      userRaycastState: async () => ({ installed: status.installed, enabled: status.enabled, digest: status.digest, hasPrevious: status.hasPrevious }),
      userRaycastOpen: async () => { const startup = activeManager.start(owner); childPid = activeManager.childPid; await startup },
      userRaycastClose: async () => { await activeManager.closeOwner(owner) },
      userRaycastEvent: async (event: UserRaycastEvent) => { await activeManager.send(owner, event) },
      onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => { listener = callback; return () => { listener = undefined } },
    } as unknown as LauncherPreloadBridge
    view = createUserRaycastView(document, bridge, () => {})
    document.body.append(view.element)
    await new Promise(resolve => setImmediate(resolve))
    const open = document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')
    assert.ok(open)
    open.click()

    const inspect = domInstance.window.Function(`return (${readCollectionEmptyViewState.toString()})`)() as () => ReturnType<typeof readCollectionEmptyViewState>
    const latestRoot = (): ProjectionNode | undefined => {
      const message = messages.findLast(value => value.type === 'ready' || value.type === 'patch')
      return message && 'root' in message ? message.root as ProjectionNode : undefined
    }
    const latestNodes = (): ProjectionNode[] => latestRoot() ? flatten(latestRoot()!) : []
    const currentCollection = (): ProjectionNode | undefined => latestNodes().find(node => node.type === 'raycast-grid' || node.type === 'raycast-list')
    const state = () => inspect()
    const waitForState = async (predicate: () => boolean, label: string) => {
      const deadline = Date.now() + 8000
      while (!predicate() && errors.length === 0 && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
      assert.deepEqual(errors, [])
      assert.ok(predicate(), `${label}; recent messages: ${JSON.stringify(messages.slice(-3))}`)
    }
    let activeEventId = ''
    const waitForDOMAction = async (title: string, description: string, enabledTitle = title) => {
      await waitForState(() => {
        const outcome = messages.findLast(message => message.type === 'outcome' && message.eventId === activeEventId)
        const button = [...document.querySelectorAll<HTMLButtonElement>('[aria-label="Empty View Actions"] button[data-user-raycast-action]')]
          .find(candidate => candidate.textContent?.trim() === enabledTitle)
        return outcome?.succeeded === true && state().empty?.description === description && button?.disabled === false
      }, `${title} must update the visible EmptyView and acknowledge ${enabledTitle}`)
      const outcome = messages.findLast(message => message.type === 'outcome' && message.eventId === activeEventId)
      assert.equal(outcome?.succeeded, true, outcome && 'message' in outcome ? String(outcome.message) : title)
    }
    const activate = async (title: string, description: string, enabledTitle = title) => {
      const buttons = [...document.querySelectorAll<HTMLButtonElement>('[aria-label="Empty View Actions"] button[data-user-raycast-action]')]
      const button = buttons.find(candidate => candidate.textContent?.trim() === title && !candidate.disabled)
      assert.ok(button, `${title} must be visible and enabled`)
      assert.ok(button.dataset.userRaycastAction)
      activeEventId = button.dataset.userRaycastAction
      button.click()
      await waitForDOMAction(title, description, enabledTitle)
    }

    await waitForState(() => currentCollection() !== undefined && childPid !== undefined && state().visibleItemCount === 2,
      'The approved command must begin with two searchable rows')
    assert.ok(childPid)
    assert.deepEqual([currentCollection()?.type, currentCollection()?.props.filtering], ['raycast-grid', true])
    const setQuery = async (value: string) => {
      const search = document.querySelector<HTMLInputElement>('input[aria-label="Search Extension"]')
      assert.ok(search && search.isConnected && !search.disabled, 'The current Search input must be connected and enabled')
      search.value = value
      search.dispatchEvent(new domInstance.window.Event('input', { bubbles: true }))
      await waitForState(() => {
        const currentSearch = document.querySelector<HTMLInputElement>('input[aria-label="Search Extension"]')
        return currentCollection()?.props.searchText === value && currentSearch !== null && currentSearch.isConnected
          && !currentSearch.disabled && currentSearch.value === value
      }, `The command must acknowledge query ${value} in the current Search input`)
    }

    await setQuery(noMatchQuery)
    await waitForState(() => state().empty?.title === 'Grid Empty Results' && state().visibleItemCount === 0,
      'Filtering real Grid rows to zero must render the declared EmptyView')
    await activate('Acknowledge Grid Empty View', 'Grid empty action callbacks: 1 · Grid Empty View Action Acknowledged')
    assert.equal(activeManager.childPid, childPid)

    await setQuery(loadingQuery)
    await waitForState(() => currentCollection()?.props.isLoading === true && state().loading?.visible === true && state().empty === null,
      'Grid loading must hide EmptyView text and actions in the renderer')
    assert.ok(latestNodes().some(node => node.type === 'raycast-empty'), 'The child projection may retain EmptyView while the renderer hides it during loading')
    assert.equal(document.querySelector('[aria-label="Empty View Actions"]'), null)
    assert.equal(activeManager.childPid, childPid, 'Grid loading must retain the same command child')
    assert.deepEqual(nativeRequests, [], 'The fixture invokes no configured native effect provider')

    await setQuery(noMatchQuery)
    await waitForState(() => {
      const restored = state()
      return currentCollection()?.props.isLoading === false && restored.empty?.title === 'Grid Empty Results'
        && restored.empty.description === 'Grid empty action callbacks: 1 · Grid Empty View Action Acknowledged'
        && restored.visibleItemCount === 0 && restored.empty.buttons.length === 2
        && restored.empty.buttons.every((button: { disabled: boolean; hidden: boolean }) => !button.disabled && !button.hidden)
    }, 'Clearing Grid loading must restore the acknowledged EmptyView actions')
    assert.equal(activeManager.childPid, childPid, 'Restoring Grid EmptyView must retain the same command child')

    await activate('Show List Empty View', 'List empty action callbacks: 2 · Switched to List Empty View', 'Acknowledge List Empty View')
    assert.equal(currentCollection()?.type, 'raycast-list')
    await activate('Acknowledge List Empty View', 'List empty action callbacks: 3 · List Empty View Action Acknowledged')
    assert.equal(activeManager.childPid, childPid)

    await setQuery(loadingQuery)
    await waitForState(() => currentCollection()?.props.isLoading === true && state().loading?.visible === true && state().empty === null,
      'Loading must hide EmptyView text and actions in the renderer')
    assert.equal(document.querySelector('[aria-label="Empty View Actions"]'), null)
    assert.equal(activeManager.childPid, childPid, 'Loading must retain the same command child')
    assert.deepEqual(nativeRequests, [], 'The fixture invokes no configured native effect provider')

    const back = [...document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.trim() === 'Back to Search')
    assert.ok(back)
    back.click()
    await waitForState(() => activeManager.childPid === undefined, 'Back to Search must retire the command')
    spawned.capture(childPid).assertRetired({ group: true })
    verifyCollectionEmptyViewFixture(prepared)
    assert.deepEqual(nativeRequests, [])
  } finally {
    try { view?.dispose() } finally {
      try {
        await manager?.close()
      } finally {
        try {
          await stop()
          for (const receipt of spawned.matching(args => args.some(argument => argument.endsWith('/child.mjs')))) receipt.assertRetired({ group: true })
          rmSync(root, { recursive: true, force: true })
        } finally { dom?.window.close() }
      }
    }
  }
})
