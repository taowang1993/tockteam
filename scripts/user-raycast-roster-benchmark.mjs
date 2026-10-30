#!/usr/bin/env node
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { chmodSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { SAVED_VIEW_COMMAND, savedRosterPreferences, savedRosterCommands, seedSavedRosterState, measureSavedMenuRestore, observeSavedRefreshScheduler, captureRosterFixture, removeRosterFixture } from './user-raycast-roster-saved-state.mjs'

const mode = process.argv[2]
if (process.argv.length !== 3 || !['--smoke', '--max-capacity', '--smoke-existing-state', '--max-capacity-existing-state', '--smoke-saved-menus', '--max-capacity-saved-menus', '--smoke-near-capacity-saved-menus'].includes(mode)) {
  console.error('Usage: node scripts/user-raycast-roster-benchmark.mjs --smoke|--max-capacity|--smoke-existing-state|--max-capacity-existing-state|--smoke-saved-menus|--max-capacity-saved-menus|--smoke-near-capacity-saved-menus (Node >=24)')
  process.exitCode = 2
} else {
  const repoRoot = realpathSync(fileURLToPath(new URL('..', import.meta.url)))
  const { UserRaycastInstall } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-install.ts')).href)
  const { UserRaycastInstallCatalog } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-catalog.ts')).href)
  const { UserRaycastInstallSelection } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-install-selection.ts')).href)
  const { createUserRaycastLauncherSearch } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-launcher-search.ts')).href)
  const { parseUserRaycastDeepLink } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-deep-link.ts')).href)
  const { resolveUserRaycastDeepLinkTarget } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-deep-link-target.ts')).href)
  const { createUserRaycastDesktopMenus } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-desktop-menus.ts')).href)
  const { UserRaycastMenuRefreshScheduler } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-menu-refresh-scheduler.ts')).href)
  const { UserRaycastCommandLaunchError } = await import(pathToFileURL(join(repoRoot, 'src/user-raycast-launch.ts')).href)
  const { argumentMainBindings } = await import(pathToFileURL(join(repoRoot, 'scripts/user-raycast-argument-proof.mjs')).href)

  const MAX_BUNDLE_BYTES = 16 * 1024 * 1024 - 4096
  const MAX_MANIFEST_BYTES = 128 * 1024
  const MAX_SOURCE_FILES = 127
  const MAX_COMMANDS = 128
  const createdRoot = join(tmpdir(), `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  mkdirSync(createdRoot, { mode: 0o700 })
  chmodSync(createdRoot, 0o700)
  const rootStat = lstatSync(createdRoot)
  const rootIdentity = Object.freeze({ dev: rootStat.dev, ino: rootStat.ino })
  const rootRealPath = realpathSync(createdRoot)
  console.log(JSON.stringify({ event: 'fixture-start', ownedRootReceipt: { path: createdRoot, ...rootIdentity } }))
  const controller = new AbortController()
  const abort = () => controller.abort()
  const ensureCurrent = () => { if (controller.signal.aborted) throw Error('Benchmark cancelled') }
  process.on('SIGINT', abort)
  process.on('SIGTERM', abort)
  let report
  let failure
  let fixtureSnapshot

  const sourceHash = path => createHash('sha256').update(readFileSync(join(repoRoot, path))).digest('hex')
  let sourceSha256
  const measure = async call => {
    ensureCurrent()
    let active = true
    let previous = performance.now()
    let firstGapMs
    let maxEventLoopGapMs = 0
    let nextTick
    const tick = () => {
      if (!active) return
      const now = performance.now()
      const gap = now - previous
      previous = now
      firstGapMs ??= gap
      maxEventLoopGapMs = Math.max(maxEventLoopGapMs, gap)
      nextTick = setImmediate(tick)
    }
    nextTick = setImmediate(tick)
    const started = performance.now()
    try {
      const result = call()
      const value = result && typeof result.then === 'function' ? await result : result
      ensureCurrent()
      const wallMs = performance.now() - started
      // Keep the gap observer active until at least one tick after a synchronous operation.
      await new Promise(resolve => setImmediate(resolve))
      ensureCurrent()
      active = false
      clearImmediate(nextTick)
      return Object.freeze({ value, wallMs, initialTimerLatenessMs: firstGapMs ?? null, maxEventLoopGapMs })
    } finally {
      active = false
      clearImmediate(nextTick)
    }
  }
  const manifestBytes = ({ extensionId, title, owner, commands, version, padToLimit = false, menuProfile = false }) => {
    const data = { name: extensionId, title, author: owner, version, commands, ...(menuProfile ? { preferences: savedRosterPreferences } : {}), ...(padToLimit ? { padding: '' } : {}) }
    if (padToLimit) {
      const empty = Buffer.byteLength(JSON.stringify(data))
      if (empty > MAX_MANIFEST_BYTES) throw Error(`Manifest metadata exceeds ${MAX_MANIFEST_BYTES} bytes before inert padding`)
      data.padding = 'x'.repeat(MAX_MANIFEST_BYTES - empty)
    }
    const output = Buffer.from(JSON.stringify(data))
    if (padToLimit) assert.equal(output.length, MAX_MANIFEST_BYTES)
    return output
  }
  const commandList = (count, builtCount = count, longMetadata = false) => Array.from({ length: count }, (_, index) => {
    const name = `bench${String(index).padStart(3, '0')}`
    const built = index < builtCount
    return {
      name,
      mode: 'view',
      ...(longMetadata ? { title: 'T'.repeat(512), subtitle: 'S'.repeat(400) } : {}),
      ...(built ? {} : { description: 'Declared but intentionally unbuilt' }),
    }
  })
  const jsContents = (totalBytes, count = 126, guarded = false) => {
    const sentinel = guarded ? Buffer.from("\nthrow Error('Benchmark extension JavaScript must never execute')\n") : Buffer.alloc(0)
    const minimum = 4 + sentinel.length
    return Array.from({ length: count }, (_, index) => {
      const length = index === 0 ? totalBytes - (count - 1) * minimum : minimum
      return Buffer.concat([Buffer.from('/*'), Buffer.alloc(length - minimum, 0x78), Buffer.from('*/'), sentinel])
    })
  }
  const writeSource = (folder, { extensionId, owner, commandCount = 1, builtCount = commandCount, version = '1', maxBundle = false, menuProfile = false }) => {
    mkdirSync(folder, { mode: 0o700 })
    const compiledCount = maxBundle ? menuProfile ? 125 : 126 : builtCount
    const rawCommands = maxBundle ? commandList(MAX_COMMANDS, compiledCount, true) : commandList(commandCount, builtCount)
    const commands = menuProfile ? savedRosterCommands(rawCommands) : rawCommands
    const icon = menuProfile ? readFileSync(join(repoRoot, 'assets/icon.png')) : undefined
    const title = 'B'.repeat(maxBundle ? 128 : 64)
    const manifest = manifestBytes({ extensionId, owner, title, commands, version, padToLimit: maxBundle, menuProfile })
    writeFileSync(join(folder, 'package.json'), manifest, { flag: 'wx', mode: 0o600 })
    if (icon) writeFileSync(join(folder, 'icon.png'), icon, { flag: 'wx', mode: 0o600 })
    if (maxBundle) {
      const contents = jsContents(MAX_BUNDLE_BYTES - manifest.length - (icon?.length ?? 0), compiledCount, menuProfile)
      contents.forEach((content, index) => writeFileSync(join(folder, `${commands[index].name}.js`), content, { flag: 'wx', mode: 0o600 }))
      const inputBytes = manifest.length + (icon?.length ?? 0) + contents.reduce((sum, content) => sum + content.length, 0)
      assert.equal(inputBytes, MAX_BUNDLE_BYTES)
      assert.equal(contents.length + 1 + (icon ? 1 : 0), MAX_SOURCE_FILES)
    } else {
      for (let index = 0; index < builtCount; index++) {
        const name = commands[index].name
        writeFileSync(join(folder, `${name}.js`), menuProfile ? "throw Error('Benchmark extension JavaScript must never execute')" : `/* inert benchmark fixture ${extensionId} ${name} */`, { flag: 'wx', mode: 0o600 })
      }
    }
    return Object.freeze({ commands, builtCount: compiledCount, inputBytes: manifest.length + (icon?.length ?? 0) + commands.slice(0, compiledCount).reduce((sum, command) => {
      try { return sum + readFileSync(join(folder, `${command.name}.js`)).length } catch { return sum }
    }, 0), manifestBytes: manifest.length, sourceSnapshot: captureRosterFixture(folder) })
  }
  const scanOwnedTree = root => {
    let bytes = 0, files = 0, directories = 1, entries = 0
    const walk = (directory, depth = 0) => {
      if (depth > 24) throw Error('Fixture exceeds its cleanup depth bound')
      for (const name of readdirSync(directory)) {
        if (++entries > 100000) throw Error('Fixture exceeds its cleanup entry bound')
        const path = join(directory, name), stat = lstatSync(path)
        if (stat.isSymbolicLink()) throw Error('Unexpected fixture link; preserving data for inspection')
        if (stat.isDirectory()) { directories++; walk(path, depth + 1) }
        else if (stat.isFile()) { files++; bytes += stat.size }
        else throw Error('Unexpected fixture entry; preserving data for inspection')
      }
    }
    walk(root)
    return { bytes, files, directories, symlinks: 0 }
  }

  try {
    sourceSha256 = Object.fromEntries([
      'src/user-raycast-catalog.ts', 'src/user-raycast-install.ts', 'src/user-raycast-install-selection.ts',
      'src/user-raycast-launcher-search.ts', 'src/user-raycast-deep-link.ts', 'src/user-raycast-deep-link-target.ts',
      'src/user-raycast-desktop-menus.ts', 'src/user-raycast-desktop-menu.ts', 'src/user-raycast-menu.ts',
      'src/user-raycast-shortcut.ts', 'src/user-raycast-launch.ts', 'src/user-raycast-menu-action-keys.ts',
      'src/user-raycast-image-constants.ts', 'src/user-raycast-menu-state.ts', 'src/trusted-raycast-artifact-admission.ts',
      'src/user-raycast-owned-directory.ts', 'src/user-raycast-menu-refresh-scheduler.ts', 'src/user-raycast-refresh-policy.ts',
      'src/main.ts', 'scripts/user-raycast-argument-proof.mjs',
      'scripts/user-raycast-roster-benchmark.mjs', 'scripts/user-raycast-roster-saved-state.mjs', 'assets/icon.png',
    ].map(path => [path, sourceHash(path)]))
    const smoke = mode.startsWith('--smoke')
    const savedMenus = mode.endsWith('-saved-menus')
    const existingState = savedMenus || mode === '--smoke-existing-state' || mode === '--max-capacity-existing-state'
    const keyedCount = smoke ? 2 : 64
    const largeTarget = !smoke || mode === '--smoke-near-capacity-saved-menus'
    const catalogRoot = join(createdRoot, 'catalog')
    const legacyRoot = join(createdRoot, 'legacy')
    const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
    const keyed = []
    for (let index = 0; index < keyedCount; index++) {
      ensureCurrent()
      const extensionId = `benchmark-${String(index).padStart(3, '0')}`
      const owner = `Benchmark Owner ${String(index).padStart(3, '0')}`
      const folder = join(createdRoot, `source-${String(index).padStart(3, '0')}`)
      const config = largeTarget
        ? { extensionId, owner, commandCount: MAX_COMMANDS, builtCount: savedMenus ? 125 : 126, maxBundle: true, menuProfile: savedMenus }
        : { extensionId, owner, commandCount: index === 0 ? 3 : savedMenus ? 2 : 1, builtCount: index === 0 ? 3 : savedMenus ? 2 : 1, menuProfile: savedMenus }
      const first = writeSource(folder, { ...config, version: '1' })
      const candidate = await catalog.prepare(folder, 'bench000')
      ensureCurrent()
      const installed = await catalog.approve(candidate.digest)
      ensureCurrent()
      installed.install.enable()
      let finalDigest = candidate.digest
      if (largeTarget) {
        // Re-stage the same bounded input with distinct inert bytes to retain a full previous version.
        removeRosterFixture(folder, first.sourceSnapshot)
        const version2 = writeSource(folder, { ...config, version: '2' })
        assert.equal(version2.inputBytes, first.inputBytes)
        const updated = await catalog.prepare(folder, 'bench000')
        ensureCurrent()
        const refreshed = await catalog.approve(updated.digest)
        ensureCurrent()
        refreshed.install.enable()
        assert.equal(refreshed.id, installed.id)
        assert.equal(refreshed.install.status().hasPrevious, true)
        finalDigest = updated.digest
      }
      keyed.push(Object.freeze({ id: installed.id, install: installed.install, extensionId, owner, command: savedMenus ? SAVED_VIEW_COMMAND : 'bench000', builtCount: first.builtCount, digest: finalDigest }))
      if ((index + 1) % 8 === 0 || smoke) console.log(JSON.stringify({ event: 'seed-progress', keyedInstallations: index + 1 }))
    }

    const legacyExtensionId = 'benchmark-legacy'
    const legacyOwner = 'Benchmark Legacy Owner'
    const legacySource = join(createdRoot, 'source-legacy')
    const legacyConfig = largeTarget
      ? { extensionId: legacyExtensionId, owner: legacyOwner, commandCount: MAX_COMMANDS, builtCount: savedMenus ? 125 : 126, maxBundle: true, menuProfile: savedMenus }
      : { extensionId: legacyExtensionId, owner: legacyOwner, commandCount: savedMenus ? 2 : 1, builtCount: savedMenus ? 2 : 1, menuProfile: savedMenus }
    const legacySourceInfo = writeSource(legacySource, legacyConfig)
    const legacyInstall = new UserRaycastInstall(legacyRoot)
    ensureCurrent()
    const legacyCandidate = legacyInstall.prepare(legacySource, 'bench000')
    legacyInstall.approve(legacyCandidate.digest)
    legacyInstall.enable()
    let legacyDigest = legacyCandidate.digest
    if (largeTarget) {
      removeRosterFixture(legacySource, legacySourceInfo.sourceSnapshot)
      writeSource(legacySource, { ...legacyConfig, version: '2' })
      const updated = legacyInstall.prepare(legacySource, 'bench000')
      legacyInstall.approve(updated.digest)
      legacyInstall.enable()
      assert.equal(legacyInstall.status().hasPrevious, true)
      legacyDigest = updated.digest
    }

    let seededPrivateStateFolders = 0, privateMetadata
    if (savedMenus) {
      privateMetadata = await seedSavedRosterState([...keyed, { install: legacyInstall, extensionId: legacyExtensionId, digest: legacyDigest, builtCount: legacySourceInfo.builtCount }], keyedCount, ensureCurrent)
      seededPrivateStateFolders = keyedCount + 1
    } else if (existingState) {
      for (const { installation, extensionId } of [...keyed.map(item => ({ installation: item.install, extensionId: item.extensionId })), { installation: legacyInstall, extensionId: legacyExtensionId }]) {
        installation.statePath(extensionId)
        assert.equal(installation.mayHaveSavedMenuState(), true)
        seededPrivateStateFolders++
      }
    }

    fixtureSnapshot = captureRosterFixture(createdRoot)
    const search = createUserRaycastLauncherSearch(() => catalog)
    const fallbackCount = Math.min(32, keyed.length)
    const choices = Object.freeze(keyed.slice(0, fallbackCount).map(target => Object.freeze({ installationId: target.id, command: target.command })))
    const fallbackSearch = createUserRaycastLauncherSearch(() => catalog, { readFallbacks: () => choices, writeFallbacks: () => undefined })
    const selection = new UserRaycastInstallSelection({ catalog, close: async () => {}, blocked: () => false })
    const selectedBefore = catalog.selected().id
    const selectedPrimaryBefore = catalog.selected().install.launchInfo()?.command
    const targetIdentity = keyed[0]
    assert.ok(targetIdentity)
    const ownerSegment = encodeURIComponent(targetIdentity.owner)
    const parsedLink = parseUserRaycastDeepLink(`tockteam://extensions/${ownerSegment}/${targetIdentity.extensionId}/${targetIdentity.command}`)
    assert.ok(parsedLink, 'the benchmark deep link should pass the real public parser')

    const samples = smoke ? 1 : 3
    const expectedRows = largeTarget ? (keyedCount + 1) * (savedMenus ? 125 : 126) : savedMenus ? 3 + (keyedCount - 1) * 2 + 2 : 3 + keyedCount - 1 + 1
    const observed = { rootLoadIndexedItems: [], chosenFallbackSearch: [], readOnlyOwnLinkResolution: [], managementSelectionState: [], preferencePreparationToPublish: [], inertDesktopMenuRestore: [], mainMenuRefreshSync: [], ...(savedMenus ? { savedDesktopMenuRestore: [], mainSavedMenuRefreshSync: [] } : {}) }
    const timing = observation => ({ wallMs: observation.wallMs, initialTimerLatenessMs: observation.initialTimerLatenessMs, maxEventLoopGapMs: observation.maxEventLoopGapMs })
    for (let sample = 0; sample < samples; sample++) {
      ensureCurrent()
      const searchObservation = await measure(() => search.loadIndexedItems(controller.signal))
      assert.equal(searchObservation.value.length, expectedRows)
      observed.rootLoadIndexedItems.push({ ...timing(searchObservation), rowCount: searchObservation.value.length })
      const fallbackObservation = await measure(() => fallbackSearch.searchFallbacks('bench'))
      assert.equal(fallbackObservation.value.length, fallbackCount)
      observed.chosenFallbackSearch.push({ ...timing(fallbackObservation), resultCount: fallbackObservation.value.length })
      const resolutionObservation = await measure(() => resolveUserRaycastDeepLinkTarget(catalog, parsedLink, () => !controller.signal.aborted))
      assert.equal(resolutionObservation.value.installationId, targetIdentity.id)
      assert.equal(resolutionObservation.value.command, targetIdentity.command)
      assert.equal(resolutionObservation.value.digest, targetIdentity.digest)
      observed.readOnlyOwnLinkResolution.push({ ...timing(resolutionObservation), installationId: resolutionObservation.value.installationId })
      const selectionObservation = await measure(() => selection.state())
      assert.equal(selectionObservation.value.selectedId, selectedBefore)
      assert.equal(selectionObservation.value.installations?.length, keyedCount + 1)
      observed.managementSelectionState.push({ ...timing(selectionObservation), installationCount: selectionObservation.value.installations.length })

      const targetInstall = targetIdentity.install
      const owner = Number.parseInt(randomUUID().replaceAll('-', '').slice(0, 12), 16)
      const editorId = randomUUID().replaceAll('-', '')
      const editorController = new AbortController()
      const publicationGate = Promise.withResolvers()
      let publicationCount = 0, published = false, publishedView
      let completionObserved, closeEditorId
      let publishTimeout
      const preparationDeadlineMs = 30_000
      const setPreparationFailure = error => { if (!published) publicationGate.reject(error) }
      const cancelPreparation = () => {
        editorController.abort()
        setPreparationFailure(Error('Preference editor preparation was cancelled'))
      }
      const completed = async () => {
        let timeout
        try {
          return await Promise.race([completionObserved, new Promise((_, reject) => {
            timeout = setTimeout(() => reject(Error('Preference editor completion did not settle')), preparationDeadlineMs)
          })])
        } finally { clearTimeout(timeout) }
      }
      const preparation = async () => {
        controller.signal.addEventListener('abort', cancelPreparation, { once: true })
        publishTimeout = setTimeout(() => {
          cancelPreparation()
        }, preparationDeadlineMs)
        try {
          const pending = selection.openPreferences(targetInstall, targetIdentity.command, targetIdentity.digest, {
            owner,
            editorId,
            isCurrent: () => !controller.signal.aborted && !editorController.signal.aborted,
            signal: editorController.signal,
            publish: view => {
              try {
                assert.equal(publicationCount, 0, 'the exact editor view is published once')
                assert.equal(view.type, 'open')
                assert.equal(view.editorId, editorId)
                assert.equal(view.id, targetIdentity.id)
                assert.equal(view.digest, targetIdentity.digest)
                assert.equal(view.command, targetIdentity.command)
                publicationCount++
                published = true
                publishedView = view
                publicationGate.resolve()
              } catch (error) {
                publicationGate.reject(error)
                throw error
              }
            },
            close: id => { closeEditorId = id },
          })
          // Attach rejection handling immediately; completion is intentionally held until exact dismissal.
          completionObserved = Promise.resolve(pending).then(
            value => {
              if (!published) setPreparationFailure(Error('Preference editor completed without publishing'))
              return Object.freeze({ fulfilled: true, value })
            },
            error => {
              setPreparationFailure(error)
              return Object.freeze({ fulfilled: false, error })
            },
          )
        } catch (error) {
          setPreparationFailure(error)
        }
        return publicationGate.promise
      }

      let preferenceObservation
      try {
        preferenceObservation = await measure(preparation)
        assert.equal(publicationCount, 1)
        assert.equal(publishedView?.editorId, editorId)
        assert.equal(selection.dismissPreferences(owner, editorId), true, 'dismissal addresses only the exact measured editor')
        assert.equal(closeEditorId, editorId)
        const completion = await completed()
        assert.equal(completion.fulfilled, false, 'dismissal rejects the pending presentation completion')
        assert.match(String(completion.error), /closed before they could be shown/u)
      } finally {
        clearTimeout(publishTimeout)
        controller.signal.removeEventListener('abort', cancelPreparation)
        editorController.abort()
        selection.dismissPreferences(owner, editorId)
        if (completionObserved) await completed()
      }
      observed.preferencePreparationToPublish.push({ ...timing(preferenceObservation), publicationCount, dismissedEditorId: closeEditorId })

      if (savedMenus) {
        const result = await measureSavedMenuRestore(createUserRaycastDesktopMenus, catalog, keyedCount, measure)
        const { observation, ...counts } = result
        observed.savedDesktopMenuRestore.push({ ...timing(observation), ...counts })
      } else {
        const nativeBoundaryCalls = Object.fromEntries(['createNative', 'icon', 'open', 'send', 'onTracking', 'onError'].map(name => [name, 0]))
        const denyNativeBoundary = name => (..._args) => {
          nativeBoundaryCalls[name]++
          throw Error(`Unexpected inert-menu boundary call: ${name}`)
        }
        const desktopMenus = createUserRaycastDesktopMenus({
          catalog,
          createNative: denyNativeBoundary('createNative'),
          icon: denyNativeBoundary('icon'),
          open: denyNativeBoundary('open'),
          send: denyNativeBoundary('send'),
          onTracking: denyNativeBoundary('onTracking'),
          onError: denyNativeBoundary('onError'),
        })
        let menuRestoreObservation
        try {
          menuRestoreObservation = await measure(() => desktopMenus.restore())
          assert.deepEqual(nativeBoundaryCalls, { createNative: 0, icon: 0, open: 0, send: 0, onTracking: 0, onError: 0 })
        } finally {
          desktopMenus.close()
        }
        observed.inertDesktopMenuRestore.push({ ...timing(menuRestoreObservation), nativeBoundaryCalls })
      }

      const mainRefreshSource = argumentMainBindings({ menuRefresh: true }).refreshSetup
      const refreshBoundaries = { refreshCalls: 0, errors: [] }
      const schedulerObservation = savedMenus ? observeSavedRefreshScheduler(UserRaycastMenuRefreshScheduler) : undefined
      const refreshContext = {
        UserRaycastMenuRefreshScheduler: schedulerObservation?.Scheduler ?? UserRaycastMenuRefreshScheduler,
        UserRaycastCommandLaunchError,
        userRaycastCatalog: catalog,
        userRaycastSelection: selection,
        userRaycast: { refreshSavedMenu: (..._args) => { refreshBoundaries.refreshCalls++; throw Error('Unexpected inert-menu refresh execution') } },
        appendLog: (_channel, message) => refreshBoundaries.errors.push(message),
        quitting: false,
        userRaycastSourceBusy: false,
      }
      const refreshSetup = runInNewContext(ts.transpileModule(`(${mainRefreshSource})`, {
        compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS },
      }).outputText, refreshContext)
      let refreshObservation
      try {
        refreshObservation = await measure(() => refreshSetup.sync())
        assert.equal(refreshBoundaries.refreshCalls, 0)
        assert.deepEqual(refreshBoundaries.errors, [])
        if (schedulerObservation) {
          assert.equal(schedulerObservation.counters.sourceMenuRecords, keyedCount)
          assert.equal(schedulerObservation.counters.timerArms, 1)
          assert.equal(schedulerObservation.counters.timerCallbacks, 0)
        }
      } finally {
        await refreshSetup.stop()
        schedulerObservation?.assertStopped()
      }
      const refreshResult = { ...timing(refreshObservation), refreshCalls: refreshBoundaries.refreshCalls, loggedErrors: refreshBoundaries.errors.length }
      if (schedulerObservation) observed.mainSavedMenuRefreshSync.push({ ...refreshResult, ...schedulerObservation.counters })
      else observed.mainMenuRefreshSync.push(refreshResult)
      console.log(JSON.stringify({ event: 'sample-finished', sample: sample + 1, samples }))
    }
    assert.equal(catalog.selected().id, selectedBefore, 'read-only measurements must not change management selection')
    assert.equal(catalog.selected().install.launchInfo()?.command, selectedPrimaryBefore, 'read-only measurements must preserve the saved primary command')

    report = {
      mode: mode.slice(2),
      scenario: savedMenus ? 'saved-menu-buttons-and-private-metadata' : existingState ? 'existing-state-without-menus' : 'original-view-only-roster',
      samples,
      baseline: 'current-working-tree',
      sourceSha256,
      fixture: {
        keyedInstallations: keyedCount,
        legacyInstallations: 1,
        rootLoadRows: expectedRows,
        distinctChosenFallbacks: fallbackCount,
        maxCandidateInputBytes: largeTarget ? MAX_BUNDLE_BYTES : null,
        maxManifestBytes: largeTarget ? MAX_MANIFEST_BYTES : null,
        maxDeclaredCommands: largeTarget ? MAX_COMMANDS : null,
        maxBuiltCommands: largeTarget ? savedMenus ? 125 : 126 : null,
        maxUnbuiltCommands: largeTarget ? savedMenus ? 3 : 2 : null,
        maxSourceFilesIncludingPackage: largeTarget ? MAX_SOURCE_FILES : null,
        savedSelectionAddsOneFile: largeTarget,
        maxCurrentAndPreviousEachNearCapacity: largeTarget,
        installationsWithNearCapacityCurrentAndPrevious: largeTarget ? keyedCount + 1 : 0,
        maxManifestPadding: largeTarget ? 'Inert JSON string padding fills package.json to 128 KiB; it is not functional metadata.' : null,
        selectedCommandTitleBytes: largeTarget ? 512 : null,
        selectedCommandSubtitleBytes: largeTarget ? savedMenus ? 510 : 400 : null,
        inertJavaScript: savedMenus ? 'JavaScript fixtures throw if imported or executed; discovery never imports or executes them.' : 'JavaScript fixtures contain comment bytes only and are never imported or executed.',
        menuFixture: savedMenus ? 'Exactly one saved activated button per keyed installation; the legacy menu is not activated. Native ports are simulated, command runtimes are never started.' : 'All installed commands are view commands; there are no saved or activated menu records.',
        ...(savedMenus ? { savedMenuButtons: keyedCount, privateMetadata, menuIconAddsOneSourceFile: true } : {}),
        totalFixtureBytesOnDisk: scanOwnedTree(createdRoot).bytes,
        seededPrivateStateFolders,
        privateStatePayload: savedMenus ? 'Canonical namespaces with real subtitle metadata, saved preferences, menu activation/button, launch arguments/context and refresh history written through public APIs.' : existingState ? 'empty canonical namespace folders for private state, created by each installation public statePath(extensionId); no files or menu records.' : 'No private state namespaces seeded by this benchmark.',
      },
      measurements: observed,
      memory: process.memoryUsage(),
      limitations: [
        'Timings are finite same-machine measurements, not performance assertions or broad performance claims; fixture creation warms filesystem data.',
        '128 KiB manifest padding is inert and does not model a manifest containing 128 KiB of functional metadata.',
        savedMenus ? 'Subtitle, preference and saved-menu state are functional synthetic data; maximum argument/preference/metadata bytes, nested-directory depth and directory-entry counts are not established.' : 'Saved private subtitle stores, maximum nested-directory depth and directory-entry count, native painting and other-machine performance are not covered.',
        'No command JavaScript is imported or executed; this does not measure app startup, Electron, or command runtime behavior.',
        savedMenus ? 'Simulated native menu ports and future timers measure saved-button publication and refresh record reconciliation. No OS menus are opened, and no runtime code or elapsed timer callbacks are run.' : 'Menu restoration and extracted Main refresh sync use a view-only roster with no activated menus. They measure inert roster discovery only, not per-active-menu reconciliation, native menu behavior, or runtime refresh.',
      ],
    }
    for (const [path, digest] of Object.entries(sourceSha256)) assert.equal(sourceHash(path), digest, `Source changed during measurement: ${path}`)
  } catch (error) {
    failure = error instanceof Error ? error.message : String(error)
  }

  process.removeListener('SIGINT', abort)
  process.removeListener('SIGTERM', abort)
  let cleanup
  try {
    const current = lstatSync(createdRoot)
    if (current.isSymbolicLink() || !current.isDirectory() || current.dev !== rootIdentity.dev || current.ino !== rootIdentity.ino || realpathSync(createdRoot) !== rootRealPath) {
      throw Error('Fixture root identity changed; preserving it for inspection')
    }
    if (!fixtureSnapshot) throw Error('Fixture setup did not seal its expected contents; preserving data for inspection')
    cleanup = Object.freeze(removeRosterFixture(createdRoot, fixtureSnapshot))
  } catch (error) {
    cleanup = Object.freeze({ removed: false, verifiedIdentity: false, error: error instanceof Error ? error.message : String(error) })
    failure ??= cleanup.error
  }
  const output = {
    ...(report ?? {}),
    ...(failure ? { error: failure } : {}),
    ownedRootReceipt: Object.freeze({ path: createdRoot, ...rootIdentity, cleanup }),
  }
  console.log(JSON.stringify(output))
  if (failure) process.exitCode = 1
}
