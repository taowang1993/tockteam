import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { basename, resolve } from 'node:path'
import test from 'node:test'
import { TOCKTEAM_SKINS } from '../plugins/skins/src/skins.ts'

const root = resolve('.agents/uiux/tocktutor')
const html = readFileSync(resolve(root, 'tocktutor.html'), 'utf8')
const proof = JSON.parse(readFileSync(resolve(root, 'content-alignment.json'), 'utf8'))
const historical = { ...proof, ...proof.tocktutorGalleryRefresh?.previousProof }
const images = [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gu)].map(match => match[1]!)
const links = [...html.matchAll(/<a class="screenshot-link" href="([^"]+)"/gu)].map(match => match[1]!)
const sha256 = (bytes: string | Buffer): string => createHash('sha256').update(bytes).digest('hex')
const imagePath = (source: string): string => resolve(root, decodeURIComponent(source.split('?', 1)[0]!))
const resolveRecordedPath = (path: string, ...segments: string[]): string => {
  // Preserve the original capture records, but look up their assets in this checkout.
  const relative = path.replaceAll('\\', '/').replace(/^.*\/(?=\.(?:beads\/reports|agents\/uiux)\/)/u, '')
  return resolve(relative, ...segments)
}
const imageName = (source: string): string => basename(decodeURIComponent(new URL(source, 'https://gallery.invalid').pathname))
const imageNames = images.map(imageName)
const hasImage = (name: string): boolean => imageNames.includes(name)
const archivedGalleryCapture = (name: string, expectedSha256: string) => {
  const reading = proof.readingIconsRefresh?.previousCaptures[name]
  if (reading?.sha256 === expectedSha256) {
    return { capture: reading, path: resolve('tests/fixtures/tocktutor-gallery-history/reading-before-passive-outline.png') }
  }
  const search = proof.searchDividerRefresh?.previousCaptures[name]
  if (search?.sha256 === expectedSha256) {
    return { capture: search, path: resolve(proof.searchDividerRefresh.previousScreenshot) }
  }
  const source = proof.sourceModeRefresh?.previousCaptures[name]
  if (source?.sha256 === expectedSha256) {
    return { capture: source, path: resolve(proof.sourceModeRefresh.captureProof, '..', 'previous-source.png') }
  }
  const recovery = proof.fileRecoveryDialogRefresh?.previousCaptures[name]
  if (recovery?.sha256 === expectedSha256) {
    return { capture: recovery, path: resolveRecordedPath(proof.fileRecoveryDialogRefresh.captureProof, '..', 'previous-recovery.png') }
  }
  const newNote = proof.newNoteRefresh?.previousCaptures[name]
  if (newNote?.sha256 === expectedSha256) {
    return { capture: newNote, path: resolve(proof.newNoteRefresh.previousScreenshot) }
  }
  const noteActions = proof.noteActionsPolishRefresh?.previousCaptures[name]
  if (noteActions?.sha256 === expectedSha256) {
    return { capture: noteActions, path: resolve(proof.noteActionsPolishRefresh.captureProof, '..', 'previous-menu.png') }
  }
  return undefined
}

test('preserves the full TockTutor refresh and supersedes only explicitly retaken references', () => {
  const refresh = proof.tocktutorGalleryRefresh
  assert.ok(refresh, 'The complete TockTutor refresh has live capture evidence')
  assert.equal(refresh.status, 'verified-current')
  const originalNames = Object.keys(refresh.previousProof.captures).sort()
  assert.deepEqual(refresh.publicationAllowlist, originalNames.filter(name => name.startsWith('tocktutor-') && !refresh.removedCaptures.includes(name)))
  assert.equal(refresh.publicationAllowlist.length, 33)
  assert.deepEqual(Object.keys(refresh.preservedReferenceHashes).sort(), originalNames.filter(name => name.startsWith('obsidian-') && !refresh.removedCaptures.includes(name)))
  assert.equal(Object.keys(refresh.preservedReferenceHashes).length, 29)
  assert.deepEqual(refresh.removedCaptures, [
    'obsidian-backlinks.png', 'obsidian-outline.png', 'obsidian-quick-switcher.png', 'obsidian-reading-embed.png',
    'tocktutor-backlinks.png', 'tocktutor-bookmarks-tags.png', 'tocktutor-main-workspace.png', 'tocktutor-new-note-dialog.png',
    'tocktutor-properties-links.png', 'tocktutor-reading-embed.png', 'tocktutor-tag-tab-polish.png',
  ])
  assert.equal(refresh.reusesExistingBuild, true)
  assert.equal(refresh.appSourceEdits, false)
  assert.equal(refresh.rebuild, false)
  for (const name of refresh.removedCaptures) {
    assert.ok(!imageNames.includes(name), name)
    assert.equal(existsSync(resolve(root, 'screenshots', name)), false, name)
    assert.ok(refresh.previousProof.captures[name], name)
  }
  const pairedProof = proof.propertyAccessoriesRefresh && JSON.parse(readFileSync(resolve(proof.propertyAccessoriesRefresh.captureProof), 'utf8'))
  for (const [name, hash] of Object.entries(refresh.preservedReferenceHashes)) {
    const previous = proof.propertyAccessoriesRefresh?.previousReferences[name]
    assert.equal(sha256(readFileSync(previous ? resolve(previous.path) : resolve(root, 'screenshots', name))), hash, name)
    assert.deepEqual(previous ? pairedProof.previousCaptures[name] : proof.captures[name], refresh.previousProof.captures[name], name)
  }
  for (const name of refresh.publicationAllowlist) {
    const capture = proof.captures[name]
    const original = refresh.previousProof.captures[name]
    assert.equal(capture.captureScope, 'real-desktop', name)
    const captureRefresh = Object.values<{ id?: string; publicationAllowlist?: string[] }>(proof).find(candidate => candidate?.id === capture.refreshId && candidate.publicationAllowlist?.includes(name))
    assert.ok(captureRefresh, `${name} names a saved refresh that published it`)
    assert.ok(Date.parse(capture.capturedAt) >= Date.parse(refresh.startedAt), name)
    assert.deepEqual(capture.geometry, { width: 1512, height: 949, deviceScaleFactor: 2 }, name)
    assert.deepEqual(original.geometry, { width: 1512, height: 949, deviceScaleFactor: 2 }, name)
    assert.equal(capture.theme, 'dark', name)
    assert.equal(capture.skin, null, name)
    assert.equal(original.theme, 'dark', name)
    assert.equal(original.skin, null, name)
    assert.equal(capture.visibleState.rootColorScheme, 'dark', name)
    assert.equal(capture.visibleState.rootSkin, null, name)
    assert.equal(capture.visibleState.bodySkin, null, name)
    if (name === 'tocktutor-file-recovery.png') {
      assert.equal(capture.visibleState.dialog, 'File Recovery', name)
      assert.equal(capture.visibleState.snapshotPreviewVisible, true, name)
    } else assert.equal(capture.visibleState.assertionPassed, true, name)
    assert.deepEqual(capture.runtimeErrors, [], name)
    assert.ok(capture.route && capture.runtimeErrorMonitoring, name)
  }
  assert.equal(proof.captures['tocktutor-note-actions-menu.png'].visibleState.menus.length, 19)
  assert.equal(proof.captures['tocktutor-editor-source.png'].visibleState.sourceVisible, true)
  for (const heading of ['Data', 'Code and Notes', 'Small Heading']) {
    assert.ok(proof.captures['tocktutor-live-preview-lower.png'].visibleState.visibleHeadings.includes(heading), heading)
  }
  assert.equal(proof.captures['tocktutor-mermaid-reading.png'].visibleState.diagrams, 7)
  assert.equal(proof.captures['tocktutor-mermaid-live-preview.png'].visibleState.diagrams, 7)
  assert.equal(proof.captures['tocktutor-web-viewer.png'].visibleState.loading, false)
  assert.equal(proof.captures['tocktutor-web-viewer.png'].visibleState.goEnabled, true)
  assert.equal(proof.captures['tocktutor-web-viewer-reader.png'].visibleState.readerArticleVisible, true)
  assert.equal(proof.captures['tocktutor-web-viewer-reader.png'].visibleState.pageViewEnabled, true)
  assert.equal(proof.noteNavigationRefresh.status, 'verified-historical')
  assert.equal(proof.titlebarDividerRefresh.status, 'verified-historical')
  assert.equal(proof.readerViewRefresh.status, 'verified-historical')
  assert.ok(refresh.cleanup.length > 0)
  assert.ok(refresh.cleanup.every((run: { stopped: boolean; remaining: number[] }) => run.stopped && run.remaining.length === 0))
})

test('preserves the historical expanded, borderless Properties verification', () => {
  const refresh = proof.livePreviewExpandedRefresh
  assert.ok(refresh, 'The corrected captures have expanded-Properties evidence')
  const verified = JSON.parse(readFileSync(resolve(refresh.captureProof), 'utf8'))
  assert.equal(refresh.status, 'verified-historical')
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-editor-live-preview.png', 'tocktutor-live-preview-lower.png'])
  assert.equal(refresh.unrelatedExistingCapturesUnchanged, 60)
  assert.equal(refresh.propertiesDisclosureToggled, false)
  assert.equal(refresh.rebuild, true)
  assert.equal(refresh.compactBorderlessProperties, true)
  assert.equal(verified.interaction.editSaveReopen, true)
  assert.equal(verified.interaction.draftRetention, true)
  assert.equal(verified.focusAndNarrow.focus.visible, true)
  assert.equal(verified.focusAndNarrow.narrow.width, verified.focusAndNarrow.narrow.scrollWidth)
  assert.equal(verified.appearances.appearances.length, 8)
  for (const appearance of verified.appearances.appearances) {
    assert.ok(appearance.borders.every((border: string) => border === '0px'))
    assert.ok(appearance.minimumInputContrast >= 4.5)
    assert.ok(appearance.sourceHintContrast >= 4.5)
  }
  for (const [index, name] of refresh.publicationAllowlist.entries()) {
    const capture = verified.captures[name]
    assert.equal(capture.refreshId, refresh.id, name)
    assert.equal(capture.visibleState.propertiesExpanded, true, name)
    assert.equal(capture.path, 'comparison.md', name)
    assert.equal(capture.contentSha256, proof.comparisonNoteRevision.current.contentSha256, name)
    const archived = resolve(refresh.captureProof, '..', index === 0 ? 'upper.png' : 'lower.png')
    assert.equal(sha256(readFileSync(archived)), capture.sha256, name)
    assert.notEqual(capture.sha256, refresh.previousCaptures[name].sha256, name)
  }
  const upper = verified.captures['tocktutor-editor-live-preview.png'].visibleState
  assert.equal(upper.scrollTop, 0)
  assert.equal(upper.propertiesVisible, true)
  assert.equal(upper.propertyCount, 9)
  const lower = verified.captures['tocktutor-live-preview-lower.png'].visibleState
  assert.ok(lower.scrollTop > 0)
  for (const heading of ['Data', 'Code and Notes', 'Small Heading']) assert.ok(lower.visibleHeadings.includes(heading), heading)
  assert.deepEqual(refresh.cleanup.remaining, [])
  assert.equal(refresh.cleanup.stopped, true)
  assert.equal(verified.galleryVerification.bothPairsDecodedAndFullyVisible, true)
  for (const run of Object.values(verified.galleryCleanup) as { stopped: boolean; remaining: number[] }[]) {
    assert.equal(run.stopped, true)
    assert.deepEqual(run.remaining, [])
  }
  const section = /<section class="surface" id="live-preview">([\s\S]*?)<\/section>/u.exec(html)![1]!
  assert.match(section, /Properties expanded/u)
  assert.doesNotMatch(section, /Properties collapsed|No app rebuild or recapture/u)
})

test('preserves the completed-task verification and its archived earlier reference', () => {
  const name = 'tocktutor-editor-live-preview.png'
  const verified = JSON.parse(readFileSync(resolve('.beads/reports/2026-10-03-tocktutor-completed-task/proof.json'), 'utf8'))
  assert.equal(sha256(readFileSync(resolve('.beads/reports/2026-10-03-tocktutor-completed-task/live-preview.png'))), verified.screenshot.sha256)
  const refresh = proof.completedTaskRefresh
  assert.equal(refresh.status, 'verified-historical')
  assert.deepEqual(refresh.publicationAllowlist, [name])
  assert.equal(refresh.unrelatedExistingCapturesUnchanged, 61)
  assert.equal(refresh.reusesVerifiedCapture, true)
  assert.equal(refresh.applicationLaunchedForGalleryUpdate, false)
  assert.equal(refresh.galleryVerification.bothImagesDecoded, true)
  assert.deepEqual(refresh.galleryVerification.geometry, [1512, 949, 2])
  assert.deepEqual(refresh.galleryVerification.runtimeErrors, [])
  assert.equal(sha256(readFileSync(resolve(refresh.galleryVerification.screenshot))), refresh.galleryVerification.screenshotSha256)
  for (const run of Object.values(refresh.galleryCleanup) as { stopped: boolean; remaining: number[] }[]) {
    assert.equal(run.stopped, true)
    assert.deepEqual(run.remaining, [])
  }
  assert.equal(proof.captures[name].contentSha256, verified.comparisonFixture.sha256)
  assert.equal(proof.captures[name].visibleState.completedTask.decoration, 'line-through')
  assert.equal(proof.captures[name].visibleState.pendingTask.decoration, 'none')
  assert.notEqual(refresh.previousCapture.sha256, verified.screenshot.sha256)
  const reference = proof.propertyAccessoriesRefresh.previousReferences['obsidian-main-editor.png']
  assert.equal(sha256(readFileSync(resolve(reference.path))), proof.tocktutorGalleryRefresh.preservedReferenceHashes['obsidian-main-editor.png'])
  const section = /<section class="surface" id="live-preview">([\s\S]*?)<\/section>/u.exec(html)![1]!
  assert.match(section, /completed tasks[\s\S]*pending tasks/u)
  assert.match(section, /Obsidian · Live Preview<\/span><span class="badge">Current Reference/u)
})

test('matches both Live Preview pairs to all nine current properties with adjacent accessories', () => {
  const refresh = proof.propertyAccessoriesRefresh
  assert.ok(refresh, 'Fresh paired captures need current full-property evidence')
  assert.equal(refresh.status, 'verified-historical')
  const retake = JSON.parse(readFileSync(resolve(proof.propertyColorsRefresh.captureProof), 'utf8'))
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-editor-live-preview.png', 'tocktutor-live-preview-lower.png', 'obsidian-main-editor.png', 'obsidian-live-preview-lower.png'])
  assert.equal(refresh.unrelatedExistingCapturesUnchanged, 58)
  const verified = JSON.parse(readFileSync(resolve(refresh.captureProof), 'utf8'))
  assert.ok(verified.accessories.tagSuggestionsGap >= 0 && verified.accessories.tagSuggestionsGap <= 8)
  assert.ok(verified.accessories.warningGap >= 0 && verified.accessories.warningGap <= 12)
  assert.equal(verified.interaction.suggestionsAndFreeFormSaved, true)
  assert.equal(verified.interaction.escapeRestoresFocus, true)
  assert.equal(verified.narrow.overflow.length, 0)
  assert.equal(verified.appearances.appearances.length, 8)
  for (const name of refresh.publicationAllowlist) {
    const capture = name.startsWith('tocktutor-') ? retake.previousCaptures[name] : proof.captures[name]
    assert.deepEqual(capture, verified.captures[name], name)
    assert.equal(capture.refreshId, refresh.id, name)
    assert.equal(capture.path, 'comparison.md', name)
    assert.equal(capture.contentSha256, sha256(readFileSync(resolve(root, 'comparison.md'))), name)
    assert.equal(capture.visibleState.propertyCount, 9, name)
    assert.equal(capture.visibleState.propertiesExpanded, true, name)
    assert.equal(capture.theme, 'dark', name)
    assert.equal(capture.skin, null, name)
    assert.equal(capture.visibleState.rootSkin, null, name)
    assert.equal(capture.visibleState.bodySkin, null, name)
    if (name.startsWith('tocktutor-')) assert.equal(capture.visibleState.rootColorScheme, 'dark', name)
    else assert.equal(capture.visibleState.bodyColorScheme, 'dark', name)
  }
  const native = verified.nativeVerification.upper
  assert.ok(native.properties.every((property: { visible: boolean }) => property.visible))
  assert.deepEqual(native.properties.map((property: { key: string }) => property.key), ['status', 'favorite', 'area', 'tags', 'difficulty', 'due', 'meeting', 'rating', 'unsupported'])
  for (const surface of ['live-preview', 'live-preview-lower']) {
    const pair = proof.pairs.find((pair: { surface: string }) => pair.surface === surface)
    assert.equal(pair.sameNoteBytes, true, surface)
    assert.equal(pair.referenceStatus, 'current-matched-content', surface)
    assert.equal(pair.tocktutor.contentSha256, pair.obsidian.contentSha256, surface)
  }
  assert.equal(verified.galleryVerification.bothPairsDecodedAndFullyVisible, true)
  assert.ok(verified.cleanup.runs.every((run: { stopped: boolean; remaining: number[] }) => run.stopped && run.remaining.length === 0))
})

test('matches the Properties dropdown to the sidebar and lightens only the authored divider', () => {
  const refresh = proof.propertyColorsRefresh
  assert.equal(refresh.status, 'verified-current')
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-editor-live-preview.png', 'tocktutor-live-preview-lower.png'])
  assert.equal(refresh.unrelatedExistingCapturesUnchanged, 60)
  const verified = JSON.parse(readFileSync(resolve(refresh.captureProof), 'utf8'))
  const colors = verified.colors.state
  assert.equal(colors.buttonBackground, colors.sidebarBackground)
  assert.equal(colors.ruleBackground, colors.expectedRule)
  assert.notEqual(colors.ruleBackground, verified.red.state.ruleBackground)
  assert.equal(colors.arrowColor, verified.red.state.arrowColor)
  assert.equal(colors.ruleHeight, verified.red.state.ruleHeight)
  assert.equal(verified.focus.focus.focusVisible, true)
  assert.equal(verified.focus.escapeFocusRestored, true)
  assert.equal(verified.focus.outsideDismissed, true)
  assert.equal(verified.appearances.appearances.length, 8)
  for (const appearance of verified.appearances.appearances) {
    assert.equal(appearance.buttonBackground, appearance.sidebarBackground)
    assert.equal(appearance.ruleBackground, appearance.expectedRule)
    assert.ok(appearance.arrowContrast >= 3)
  }
  for (const [index, name] of refresh.publicationAllowlist.entries()) {
    const superseded = proof.quoteColorRefresh?.previousCaptures[name]
    const capture = superseded ?? proof.captures[name]
    assert.deepEqual(capture, verified.captures[name], name)
    const image = superseded ? resolve(proof.quoteColorRefresh.captureProof, '..', 'previous-lower.png') : resolve(root, 'screenshots', name)
    assert.equal(sha256(readFileSync(image)), capture.sha256, name)
    const png = readFileSync(resolve(refresh.captureProof, '..', index ? 'tt-lower.png' : 'tt-upper.png'))
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [3024, 1898])
    assert.equal(sha256(png), capture.sha256, name)
    assert.deepEqual(capture.visibleState.geometry, [1512, 949, 2])
    assert.equal(capture.visibleState.rootColorScheme, 'dark')
    assert.equal(capture.visibleState.rootSkin, null)
    assert.equal(capture.visibleState.bodySkin, null)
    assert.equal(capture.visibleState.propertyCount, 9)
    assert.equal(capture.visibleState.propertiesExpanded, true)
    assert.equal(capture.contentSha256, sha256(readFileSync(resolve(root, 'comparison.md'))))
    assert.deepEqual(capture.runtimeErrors, [])
    assert.deepEqual(capture.failedRequests, [])
    const prior = readFileSync(resolve(refresh.captureProof, '..', index ? 'previous-tt-lower.png' : 'previous-tt-upper.png'))
    assert.equal(sha256(prior), verified.previousCaptures[name].sha256)
  }
  assert.equal(Object.keys(verified.preservedCaptures).length, 60)
  for (const [name, prior] of Object.entries(verified.preservedCaptures) as [string, { sha256: string; metadata: { sha256: string } }][]) {
    const archivedImage = archivedGalleryCapture(name, prior.sha256)
    const image = archivedImage?.path ?? resolve(root, 'screenshots', name)
    assert.equal(sha256(readFileSync(image)), prior.sha256, name)
    const archived = archivedImage?.capture ?? proof.captures[name]
    assert.equal(archived.sha256, prior.sha256, name)
    assert.deepEqual(archived, prior.metadata, name)
  }
  assert.ok(verified.cleanup.runs.every((run: { stopped: boolean; remaining: number[] }) => run.stopped && !run.remaining.length))
  assert.equal(verified.cleanup.writer.groupAlive, false)
  assert.deepEqual(verified.cleanup.writer.remaining, [])
  assert.equal(verified.sdkAcceptanceClaimed, false)
})

test('accounts for every gallery and supplemental capture without stale links', () => {
  assert.ok(html.includes(proof.gallery.captureCountLabel))
  assert.match(html, /Built-in Dark Theme · No Active Skin/u)
  const titles = [...html.matchAll(/<h[1-6]\b[^>]*>([^<]+)<\/h[1-6]>/gu), ...html.matchAll(/<span class="caption-title">([^<]+)<\/span>/gu)]
  for (const [, title] of titles) assert.doesNotMatch(title!, /UIUX Comparison/u)
  assert.doesNotMatch(html, /Tag and Tab Polish|id="polish"/u)
  assert.equal(new Set(images).size, proof.gallery.uniqueImageSources)
  assert.equal(new Set(images).size, images.length, 'Each screenshot is shown only once')
  assert.deepEqual(images, links)
  const latestProof = JSON.parse(readFileSync(resolve(root, proof.gallery.latestCaptures), 'utf8'))
  const remainingProof = JSON.parse(readFileSync(resolve('.beads/reports/2026-10-07-tocktutor-remaining-comparisons/proof.json'), 'utf8'))
  const wordingProof = JSON.parse(readFileSync(resolve('.beads/reports/2026-10-07-tocktutor-note-actions-wording/proof.json'), 'utf8'))
  const graphProof = JSON.parse(readFileSync(resolve(root, proof.gallery.graphQueriesSupplement.proof), 'utf8'))
  for (const source of images) {
    const bytes = readFileSync(imagePath(source))
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [3024, 1898], source)
    const url = new URL(source, 'https://gallery.invalid')
    assert.match(url.search, /^(?:\?v=[a-f0-9]{12})?$/u, source)
    assert.equal(url.hash, '', source)
    const pathname = decodeURIComponent(url.pathname).replace(/^\/+/, '')
    const name = imageName(source)
    const target = imagePath(source)
    let capture
    if (pathname.startsWith('screenshots/')) capture = proof.captures[name]
    else if ([proof.gallery.surfaceReplacements['command-palette'], proof.gallery.newTabSurface.tocktutor].includes(pathname)) {
      capture = latestProof.captures.find((item: { path: string }) => item.path === name)
    } else if (pathname === proof.gallery.newTabSurface.obsidian) capture = latestProof.newTabComparison.obsidian
    else if (target === resolve(wordingProof.capture.publishedPath)) capture = wordingProof.capture
    else capture = remainingProof.captures.find((item: { destination: string }) => resolveRecordedPath(item.destination) === target)
      ?? graphProof.captures.find((item: { publishedPath: string }) => resolveRecordedPath(item.publishedPath) === target)
    assert.ok(capture, `The current gallery reference has saved capture metadata: ${source}`)
    assert.equal(sha256(bytes), capture.sha256, source)
    if ('bytes' in capture) assert.equal(bytes.length, capture.bytes, source)
    if ('pixels' in capture) assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], capture.pixels, source)
    if ('pngWidth' in capture) assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [capture.pngWidth, capture.pngHeight], source)
    if (url.searchParams.has('v')) {
      assert.equal(url.searchParams.get('v'), capture.sha256.slice(0, 12), source)
    }
  }
  const actual = readdirSync(resolve(root, 'screenshots')).sort()
  assert.deepEqual(actual, proof.gallery.allowlist)
  assert.deepEqual(actual, Object.keys(proof.captures).sort())
  assert.equal(actual.length, 62)
  assert.deepEqual(actual.filter(name => !images.some(source => imagePath(source) === resolve(root, 'screenshots', name))), [
    'tocktutor-attachments-embeds.png', 'tocktutor-backlinks-unlinked-expanded.png', 'tocktutor-command-palette.png',
    'tocktutor-file-recovery.png', 'tocktutor-graph-global.png', 'tocktutor-graph.png', 'tocktutor-note-actions-menu.png',
    'tocktutor-properties.png', 'tocktutor-search.png', 'tocktutor-web-viewer-reader.png',
  ])
  assert.deepEqual(proof.gallery.supplementalCaptures, ['tocktutor-web-viewer-reader.png'])
  assert.ok(proof.comparisons.every((comparison: { surface: string }) => comparison.surface !== 'polish'))
  assert.ok(proof.pairs.every((pair: { surface: string }) => pair.surface !== 'polish'))
  for (const href of [...html.matchAll(/\bhref="([^"]+)"/gu)].map(match => match[1]!)) {
    if (href.startsWith('#')) assert.ok(html.includes(`id="${href.slice(1)}"`), href)
    else if (!href.startsWith('data:') && !href.startsWith('https://')) assert.ok(existsSync(imagePath(href)), href)
  }
  assert.equal([...html.matchAll(/<span class="badge">Not Applicable<\/span>/gu)].length, 1)
  assert.match(html, /id="assistant"[\s\S]*?Obsidian · Claudian[\s\S]*?obsidian-assistant\.png/u)
  assert.match(html, /id="reviews"[\s\S]*?Not Applicable/u)
})

test('omits comparisons already covered by a more complete retained surface', () => {
  const headings = [...html.matchAll(/<section class="surface" id="([^"]+)"[\s\S]*?<h2>([^<]+)<\/h2>/gu)]
  assert.equal(headings.length, 29)
  assert.deepEqual(headings.slice(-2).map(([, id]) => id), ['imported-properties', 'new-tab'])
  assert.equal(headings.at(-2)?.[2], 'Imported Property Controls')
  assert.equal(headings.at(-1)?.[2], 'New Tab')
  assert.ok(headings.some(([, id, title]) => id === 'workspaces' && title === 'Workspaces and Panes'))
  assert.ok(!headings.some(([, id, title]) => ['workspace', 'right-sidebar'].includes(id!) || /^(?:Workspace|Shared Right Sidebar)$/u.test(title!)))
  assert.ok(![...html.matchAll(/<nav class="toc"[\s\S]*?<\/nav>/gu)][0]?.[0].match(/href="#(?:workspace|right-sidebar)"/u))
  for (const name of ['tocktutor-main-workspace.png', 'tocktutor-backlinks.png', 'obsidian-backlinks.png', 'tocktutor-reading-embed.png', 'obsidian-reading-embed.png']) {
    assert.ok(!hasImage(name), name)
    assert.ok(proof.tocktutorGalleryRefresh.removedCaptures.includes(name), name)
    assert.equal(existsSync(resolve(root, 'screenshots', name)), false, name)
  }
  for (const name of ['tocktutor-editor-live-preview.png', 'obsidian-main-editor.png', 'tocktutor-backlinks-unlinked-expanded.png', 'obsidian-backlinks-unlinked-expanded.png', 'tocktutor-attachments-embeds.png', 'obsidian-attachments-embeds.png', 'tocktutor-properties.png', 'tocktutor-imported-properties.png']) {
    assert.ok(hasImage(name), name)
  }
  for (const comparison of proof.comparisons) {
    for (const name of comparison.screenshots) assert.ok(hasImage(name) || name === 'tocktutor-command-palette.png' && existsSync(imagePath(proof.gallery.surfaceReplacements['command-palette'])), comparison.surface)
  }
  for (const pair of proof.pairs) {
    for (const side of [pair.tocktutor, pair.obsidian]) assert.ok(hasImage(side.screenshot) || side.screenshot === 'tocktutor-command-palette.png' && existsSync(imagePath(proof.gallery.surfaceReplacements['command-palette'])), pair.surface)
  }
})

test('preserves the historical shortened-menu and relocated-navigation verification', () => {
  const proof = historical
  const refresh = proof.noteNavigationRefresh
  const capture = proof.captures['tocktutor-note-actions-menu.png']
  assert.equal(refresh.status, 'verified-current')
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-note-actions-menu.png'])
  assert.equal(refresh.unrelatedExistingCapturesUnchanged, 72)
  assert.equal(refresh.screenshotSha256, capture.sha256)
  assert.equal(refresh.sameSavedBytes, true)
  assert.equal(capture.contentSha256, proof.captures['obsidian-note-actions.png'].contentSha256)
  assert.equal(capture.visibleState.menuEntries, 19)
  assert.ok(capture.visibleState.menuLabels.includes('Backlinks in Document'))
  assert.ok(capture.visibleState.menuLabels.includes('Open Linked View'))
  for (const label of ['File Recovery', 'Graph View', 'Web Viewer', 'Bookmarks', 'Outline', 'Backlinks', 'Tags', 'All Properties']) {
    assert.ok(!capture.visibleState.menuLabels.includes(label), label)
  }
  assert.deepEqual(refresh.sidebarLabels, ['Backlinks', 'Outgoing Links', 'Tags', 'All Properties', 'Outline', 'File Properties', 'Assistant'])
  assert.ok(refresh.paletteLabels.includes('All Properties') && refresh.paletteLabels.includes('File Properties'))
  assert.equal(refresh.separatePropertyScopes, true)
  assert.equal(refresh.appearanceChecks.length, 8)
  for (const sample of refresh.appearanceChecks) {
    assert.deepEqual(sample.geometry, [1512, 949, 2])
    assert.ok(sample.textContrast >= 4.5 && sample.selectedIconContrast >= 3)
    assert.equal(sample.systemDark, sample.mode !== 'dark')
    assert.equal(sample.overflow, false)
  }
  assert.deepEqual(refresh.narrow.overflow, [])
  assert.equal(refresh.outsideDismissed, true)
  assert.equal(refresh.focus.restored, true)
  assert.ok(parseFloat(refresh.focus.outline) >= 2)
  assert.deepEqual(refresh.runtimeErrors, [])
  assert.ok(refresh.cleanup.every((run: { stopped: boolean; remaining: number[] }) => run.stopped && run.remaining.length === 0))
  assert.equal(proof.noteActionsRefresh.status, 'verified-historical')
  assert.match(html, /Workspace menu|workspace menu/u)
})

test('preserves the historical Image Viewer interaction and appearance verification', () => {
  const proof = historical
  const section = /<section class="surface" id="image-viewer">([\s\S]*?)<\/section>/u.exec(html)![1]!
  assert.deepEqual([...section.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gu)].map(match => imageName(match[1]!)), [
    'tocktutor-image-viewer.png', 'obsidian-image-viewer.png',
  ])
  assert.doesNotMatch(section, /missing-reference|Reference Not Captured|still pending/u)
  const reference = proof.captures['obsidian-image-viewer.png']
  assert.equal(reference.product, 'Obsidian 1.13.7')
  assert.equal(reference.entry, '/Applications/Obsidian.app/Contents/Resources/app.asar')
  assert.equal(reference.runtime, 'Electron 42.3.0')
  assert.equal(reference.guardCommit, 'f0fb34a')
  assert.equal(reference.captureScope, 'real-desktop')
  assert.equal(reference.userStateUnchanged, true)
  assert.equal(reference.contentSha256, proof.captures['tocktutor-image-viewer.png'].contentSha256)
  assert.equal(reference.assetSha256, proof.captures['tocktutor-image-viewer.png'].assetSha256)
  const refresh = proof.migrationReview.imageViewerRefresh
  assert.equal(refresh.obsidianCleanup.verified, true)
  assert.deepEqual(refresh.obsidianCleanup.remaining, [])
  assert.deepEqual(refresh.appearanceChecks.map((check: { skin: string | null; theme: string }) => [check.skin, check.theme]), [
    [null, 'dark'], [null, 'light'],
    ...TOCKTEAM_SKINS.flatMap(skin => [[skin.id, 'dark'], [skin.id, 'light']]),
  ])
  for (const check of refresh.appearanceChecks) {
    assert.equal(check.documentSkin, null)
    assert.match(check.backdrop, /^color\(srgb .+ \/ 0\.95\)$/u)
    assert.ok(check.titleContrast >= 4.5)
    assert.ok(check.closeContrast >= 4.5)
    assert.deepEqual(check.geometry, [1512, 949, 2])
  }
  const layout = refresh.layout
  assert.equal(layout.matchesInstalledObsidianGeometry, false)
  assert.deepEqual(layout.dialog, { x: 0, y: 0, width: 1512, height: 949 })
  assert.ok(layout.header.y >= 40)
  assert.ok(layout.viewport.y >= layout.header.y + layout.header.height)
  assert.ok(layout.close.height >= 36)
  assert.equal(layout.closeText, '')
  assert.equal(layout.closeAccessibleName, 'Close')
  assert.equal(layout.close.width, layout.close.height)
  assert.equal(layout.closeCircular, true)
  assert.equal(refresh.backdropOpacity, 0.95)
  assert.equal(refresh.appContribution, 0.05)
  assert.equal(layout.controlsOutsideMedia, true)
  assert.equal(layout.uniformlyDimmed, true)
  assert.equal(layout.appVisibleBehind, true)
  assert.equal(refresh.interactions.chromeRestored, true)
  assert.equal(refresh.interactions.underlyingSidebarNotActivated, true)
  assert.deepEqual(refresh.interactions.verifiedModes, ['reading', 'source', 'live-preview'])
  assert.equal(proof.captures['tocktutor-image-viewer.png'].visibleState.toolbar, false)
  assert.match(section, /almost-hidden app/u)
  assert.match(section, /circular X/u)
  assert.doesNotMatch(section, /× Close/u)
  assert.doesNotMatch(section, /backdrop matches Obsidian|Both products.+full-window/u)
})

test('preserves the historical Image Resizing save and layout verification', () => {
  const proof = historical
  const section = /<section class="surface" id="image-resizing">([\s\S]*?)<\/section>/u.exec(html)![1]!
  assert.deepEqual([...section.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gu)].map(match => imageName(match[1]!)), [
    'tocktutor-image-resizing.png', 'obsidian-image-resizing.png',
  ])
  assert.doesNotMatch(section, /missing-reference|Reference Not Captured/u)
  const current = proof.captures['tocktutor-image-resizing.png']
  const reference = proof.captures['obsidian-image-resizing.png']
  assert.equal(reference.product, 'Obsidian 1.13.7')
  assert.equal(reference.captureScope, 'real-desktop')
  assert.equal(reference.contentSha256, current.contentSha256)
  assert.equal(reference.assetSha256, current.assetSha256)
  assert.deepEqual(reference.visibleState.widths, [240, 120, 96])
  assert.deepEqual(current.visibleState.widths, [240, 120, 96])
  assert.equal(current.visibleState.undoOneStep, true)
  assert.equal(current.visibleState.reopened, true)
  assert.equal(current.visibleState.alignedImages, true)
  const layout = proof.migrationReview.imageLayoutRefresh
  assert.equal(layout.before.image.x - layout.before.document.x, 302)
  assert.equal(layout.before.image.height, 100)
  for (const measured of layout.after.measurements) {
    assert.ok(Math.abs(measured.image.x - measured.document.x) < 1)
    assert.ok(Math.abs(measured.actions.x - measured.image.x) < 1)
  }
  const third = layout.after.measurements[2]
  assert.ok(Math.abs(third.image.height - 96 * 2592 / 3872) < 1)
  assert.equal(third.caption.align, 'start')
  assert.equal(layout.cleanup.verified, true)
  assert.deepEqual(layout.cleanup.remaining, [])
  const pair = proof.pairs.find((p: { surface: string }) => p.surface === 'image-resizing')
  assert.equal(pair.tocktutor.path, 'Images.md')
  assert.equal(pair.obsidian.path, 'Images.md')
  assert.equal(pair.tocktutor.contentSha256, pair.obsidian.contentSha256)
  assert.match(section, /Potala Palace/u)
})

test('preserves the historical Diagram Editing reference verification', () => {
  const proof = historical
  const section = /<section class="surface" id="mermaid-editing">([\s\S]*?)<\/section>/u.exec(html)![1]!
  assert.deepEqual([...section.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gu)].map(match => imageName(match[1]!)), [
    'tocktutor-mermaid-editing.png', 'obsidian-mermaid-editing.png',
  ])
  assert.doesNotMatch(section, /missing-reference|Reference Not Captured/u)
  const current = proof.captures['tocktutor-mermaid-editing.png'], native = proof.captures['obsidian-mermaid-editing.png']
  assert.equal(native.product, 'Obsidian 1.13.7')
  assert.equal(native.entry, '/Applications/Obsidian.app/Contents/Resources/app.asar')
  assert.equal(native.captureScope, 'real-desktop')
  assert.equal(native.contentSha256, current.contentSha256)
  assert.equal(native.mode, 'live-preview')
  assert.equal(native.visibleState.editing, true)
  assert.equal(native.visibleState.uppercaseFence, true)
  assert.equal(native.visibleState.visibleCode, current.visibleState.visibleCode)
  assert.ok(native.visibleState.neighborSvgNodes > 0)
  assert.equal(native.userStateUnchanged, true)
  const pair = proof.pairs.find((p: { surface: string }) => p.surface === 'mermaid-editing')
  assert.equal(pair.tocktutor.path, 'Diagrams.md')
  assert.equal(pair.tocktutor.contentSha256, pair.obsidian.contentSha256)
  assert.equal(proof.migrationReview.diagramEditingReference.cleanup.verified, true)
  assert.deepEqual(proof.migrationReview.diagramEditingReference.cleanup.remaining, [])
})

test('preserves the historical Imported Property Controls reference and layout verification', () => {
  const proof = historical
  const section = /<section class="surface" id="imported-properties">([\s\S]*?)<\/section>/u.exec(html)![1]!
  assert.deepEqual([...section.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gu)].map(match => imageName(match[1]!)), [
    'tocktutor-imported-properties.png', 'obsidian-imported-properties.png',
  ])
  assert.doesNotMatch(section, /missing-reference|Reference Not Captured/u)
  const native = proof.captures['obsidian-imported-properties.png']
  assert.equal(native.product, 'Obsidian 1.13.7')
  assert.equal(native.entry, '/Applications/Obsidian.app/Contents/Resources/app.asar')
  assert.equal(native.captureScope, 'real-desktop')
  assert.equal(native.contentSha256, proof.captures['tocktutor-imported-properties.png'].contentSha256)
  assert.equal(native.mode, 'live-preview')
  assert.equal(native.theme, 'dark')
  assert.equal(native.skin, null)
  assert.equal(native.visibleState.bodyColorScheme, 'dark')
  assert.equal(native.visibleState.fileProperties, true)
  assert.equal(native.visibleState.frontmatterCollapsed, true)
  assert.equal(native.visibleState.structuredValueWarning, 'Type mismatch, expected Text')
  assert.deepEqual(native.visibleState.values, {
    status: 'review', favorite: true, area: 'markdown', tags: ['comparison', 'typography'],
    difficulty: 'medium', due: '2026-10-01', meeting: '2026-10-01T14:45', rating: '1e+21',
    unsupported: '{"nested":"value"}',
  })
  const registry = JSON.stringify(proof.comparisonPropertiesRefresh.registryContent)
  assert.deepEqual(native.visibleState.propertyTypes, JSON.parse(registry).types)
  assert.equal(native.registrySha256, sha256(registry))
  assert.equal(native.registryUnchanged, true)
  assert.equal(native.userStateUnchanged, true)
  const pair = proof.pairs.find((p: { surface: string }) => p.surface === 'imported-properties')
  assert.equal(pair.tocktutor.path, 'comparison.md')
  assert.equal(pair.tocktutor.contentSha256, pair.obsidian.contentSha256)
  const reference = proof.migrationReview.importedPropertiesReference
  assert.equal(reference.samePropertyTypes, true)
  assert.equal(reference.unrelatedExistingCapturesUnchanged, 72)
  assert.deepEqual(reference.publicationAllowlist, ['obsidian-imported-properties.png'])
  assert.equal(reference.cleanup.verified, true)
  assert.deepEqual(reference.cleanup.remaining, [])
  assert.equal(reference.galleryVerification.bothImagesDecoded, true)
  assert.equal(reference.galleryVerification.missingReference, false)
  assert.equal(reference.galleryCleanup.serverStopped, true)
  assert.deepEqual(reference.galleryCleanup.remaining, [])
  const refresh = proof.migrationReview.importedPropertiesRefresh
  assert.ok(refresh, 'The pair has fresh capture evidence')
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-imported-properties.png', 'obsidian-imported-properties.png'])
  assert.equal(refresh.unrelatedExistingCapturesUnchanged, 71)
  assert.equal(refresh.sameSavedBytes, true)
  assert.equal(refresh.samePropertyTypes, true)
  assert.equal(refresh.reusesExistingBuild, true)
  const current = proof.captures['tocktutor-imported-properties.png']
  assert.equal(current.sourceCommit, proof.titlebarDividerRefresh.sourceCommit)
  assert.equal(current.sha256, proof.titlebarDividerRefresh.screenshotSha256s['tocktutor-imported-properties.png'])
  assert.equal(current.visibleState.rightSidebar, true)
  assert.equal(current.visibleState.fullHeightNote, true)
  assert.equal(current.visibleState.rootColorScheme, 'dark')
  assert.equal(current.visibleState.rootSkin, null)
  assert.equal(current.visibleState.bodySkin, null)
  const { unsupported: nativeObject, ...editableValues } = native.visibleState.values
  assert.equal(nativeObject, '{"nested":"value"}')
  assert.deepEqual(current.visibleState.values, editableValues)
  assert.equal(current.visibleState.unsupportedSourceFallback, true)
  assert.deepEqual(current.visibleState.propertyTypes, native.visibleState.propertyTypes)
  assert.equal(current.registrySha256, native.registrySha256)
  assert.equal(current.registryUnchanged, true)
  assert.equal(current.visibleState.segmentedToggle, false)
  assert.equal(current.visibleState.titlebarButtons, true)
  assert.equal(current.visibleState.compactRows, true)
  assert.deepEqual(current.visibleState.selector, [
    { label: 'Properties', selected: 'true' },
    { label: 'Assistant', selected: 'false' },
  ])
  assert.deepEqual(current.visibleState.toggle, { x: 1055, y: 6, width: 64, height: 28 })
  assert.ok(refresh.cleanup.every((run: { stopped: boolean; remaining: number[] }) => run.stopped && run.remaining.length === 0))
  assert.equal(refresh.galleryVerification.bothImagesDecoded, true)
  assert.equal(refresh.galleryVerification.surface30Absent, true)
  assert.deepEqual(refresh.galleryVerification.runtimeErrors, [])
  assert.equal(refresh.galleryCleanup.serverStopped, true)
  assert.deepEqual(refresh.galleryCleanup.remaining, [])
})

test('uses the expanded shared comparison note for the Properties screenshot pair', () => {
  const source = readFileSync(resolve(root, 'comparison.md'), 'utf8')
  assert.match(source, /^due: "2026-10-01"$/mu)
  assert.match(source, /^meeting: "2026-10-01T14:45"$/mu)
  assert.match(source, /^rating: 1e\+21$/mu)
  assert.match(source, /^unsupported: \{nested: value\}$/mu)
  const refresh = proof.comparisonPropertiesRefresh
  assert.equal(refresh.path, 'comparison.md')
  assert.equal(refresh.contentSha256, sha256(source))
  const pair = proof.pairs.find((pair: { surface: string }) => pair.surface === 'imported-properties')
  for (const side of [pair.tocktutor, pair.obsidian]) {
    assert.equal(side.path, 'comparison.md')
    assert.equal(side.contentSha256, sha256(source))
  }
  assert.ok(proof.captures[pair.tocktutor.screenshot].visibleState.visibleHeadings.includes('Markdown Rendering Lab'))
  assert.equal(proof.captures[pair.obsidian.screenshot].visibleState.noteHeading, 'Markdown Rendering Lab')
  const revision = proof.comparisonNoteRevision
  const body = source.slice(source.indexOf('\n---\n') + 5)
  assert.equal(revision.changedFrontmatterOnly, true)
  assert.equal(sha256(body), revision.previous.bodySha256)
  assert.equal(sha256(revision.previous.frontmatter + body), revision.previous.contentSha256)
  assert.equal(revision.current.contentSha256, sha256(source))
  assert.equal(revision.previous.bytes, 1324)
  assert.equal(refresh.noteBytes, Buffer.byteLength(source))
  assert.equal(refresh.visibleRows, 9)
})

test('preserves the historical Properties editing comparison verification', () => {
  const proof = historical
  const refresh = proof.comparisonPropertiesRefresh
  assert.ok(refresh, 'Current shared-note Properties has installed Obsidian comparison evidence')
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-imported-properties.png', 'obsidian-imported-properties.png'])
  assert.equal(refresh.reusesExistingBuild, true)
  assert.equal(refresh.unrelatedExistingCapturesUnchanged, 71)
  assert.equal(refresh.sameSavedBytes, true)
  assert.equal(refresh.samePropertyTypes, true)
  assert.equal(refresh.registryUnchanged, true)
  const current = proof.captures['tocktutor-imported-properties.png']
  const native = proof.captures['obsidian-imported-properties.png']
  assert.equal(current.sourceCommit, proof.titlebarDividerRefresh.sourceCommit)
  assert.equal(refresh.status, 'verified-historical')
  assert.equal(native.sha256, refresh.screenshotSha256s['obsidian-imported-properties.png'])
  assert.equal(native.entry, '/Applications/Obsidian.app/Contents/Resources/app.asar')
  assert.equal(current.contentSha256, native.contentSha256)
  assert.equal(current.registrySha256, native.registrySha256)
  assert.equal(current.visibleState.extraToolbar, false)
  assert.deepEqual(current.visibleState.rowMenuEntries, ['Rename Property', 'Copy Value', 'Remove Property'])
  assert.deepEqual(current.visibleState.typeMenuEntries, ['Text', 'List', 'Number', 'Checkbox', 'Date', 'Date & Time'])
  assert.ok(refresh.cleanup.every((run: { stopped: boolean; remaining: number[] }) => run.stopped && run.remaining.length === 0))
  assert.equal(refresh.galleryVerification.bothImagesDecoded, true)
  assert.deepEqual(refresh.galleryVerification.runtimeErrors, [])
  assert.equal(refresh.galleryCleanup.serverStopped, true)
  assert.equal(refresh.galleryCleanup.stopped, true)
  assert.deepEqual(refresh.galleryCleanup.remaining, [])
  assert.equal(refresh.reference.installationUnchanged, true)
  assert.match(html, /Properties Editing Refresh/u)
  assert.doesNotMatch(html, /tocktutor-properties-proof\/index\.html|(?:href|src)="[^"]*webobsidian/iu)
  assert.equal(existsSync(resolve('.beads/reports/2026-10-01-tocktutor-properties-proof/index.html')), false)
})

test('preserves the historical compact Properties row and titlebar verification', () => {
  const proof = historical
  const refresh = proof.propertiesLayoutRefresh
  const current = proof.captures['tocktutor-imported-properties.png']
  const native = proof.captures['obsidian-imported-properties.png']
  assert.equal(refresh.status, 'verified-historical')
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-imported-properties.png'])
  assert.equal(refresh.unrelatedExistingCapturesUnchanged, 72)
  assert.equal(refresh.installedReferenceUnchanged, true)
  assert.equal(refresh.noteBytes, 1413)
  assert.equal(refresh.sameSavedBytes, true)
  assert.equal(refresh.registryUnchanged, true)
  assert.deepEqual(refresh.geometry, [1512, 949, 2])
  assert.deepEqual(refresh.pixels, [3024, 1898])
  assert.equal(refresh.theme, 'dark')
  assert.equal(refresh.skin, null)
  assert.equal(refresh.keyboardSwitch, true)
  assert.equal(refresh.propertyDraftRetained, true)
  assert.equal(refresh.closedFocusExcluded, true)
  assert.deepEqual(refresh.narrow, { width: 240, scrollWidth: 240, clientWidth: 240, overflow: [] })
  assert.deepEqual(refresh.baselineRestored, { scheme: 'dark', skin: null })
  assert.deepEqual(refresh.runtimeErrors, [])
  assert.equal(current.visibleState.propertyRows.length, 9)
  for (const [index, row] of current.visibleState.propertyRows.entries()) {
    const reference = native.visibleState.propertyRows[index]
    assert.equal(row.key, reference.key)
    assert.ok(Math.abs(row.y - reference.y) <= 1, row.key)
    assert.equal(row.labelBounds.height, 29, row.key)
    assert.equal(row.labelBounds.y, row.controlBounds.y, row.key)
    assert.ok(row.controlBounds.x >= row.labelBounds.x + row.labelBounds.width, row.key)
  }
  assert.ok(current.visibleState.fieldBorders.every((field: { borderWidth: string; background: string }) => field.borderWidth === '0px' && field.background === 'rgba(0, 0, 0, 0)'))
  assert.deepEqual(refresh.appearanceChecks.map((check: { skin: string | null; mode: string }) => [check.skin, check.mode.toLowerCase()]), [
    [null, 'dark'], [null, 'light'], ...TOCKTEAM_SKINS.flatMap(skin => [[skin.id, 'dark'], [skin.id, 'light']]),
  ])
  for (const check of refresh.appearanceChecks) {
    assert.notEqual(check.mode.toLowerCase(), check.system)
    assert.ok(check.nameContrast >= 4.5)
    assert.ok(check.valueContrast >= 4.5)
    assert.ok(check.sourceHintContrast >= 4.5)
    assert.ok(check.selectedIconContrast >= 3)
    assert.deepEqual(check.geometry, [1512, 949, 2])
    assert.equal(check.overflow, false)
  }
  assert.ok(refresh.cleanup.every((run: { stopped: boolean; remaining: number[] }) => run.stopped && run.remaining.length === 0))
  assert.match(html, /Properties Layout Refresh/u)
})

test('preserves the historical eight-appearance native calendar verification', () => {
  const proof = historical
  const refresh = proof.propertyCalendarRefresh
  const current = proof.captures['tocktutor-imported-properties.png']
  assert.equal(refresh.status, 'verified-historical')
  assert.equal(current.sourceCommit, proof.titlebarDividerRefresh.sourceCommit)
  assert.equal(current.sha256, proof.titlebarDividerRefresh.screenshotSha256s['tocktutor-imported-properties.png'])
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-imported-properties.png'])
  assert.equal(refresh.installedReferenceUnchanged, true)
  assert.equal(refresh.unrelatedExistingCapturesUnchanged, 72)
  assert.equal(refresh.sameSavedBytes, true)
  assert.equal(refresh.registryUnchanged, true)
  assert.deepEqual(refresh.geometry, [1512, 949, 2])
  assert.deepEqual(refresh.pixels, [3024, 1898])
  assert.equal(refresh.nativePickerRetained, true)
  assert.deepEqual(refresh.nativeInputs.map((field: { key: string; value: string }) => [field.key, field.value]), [['due', '2026-10-01'], ['meeting', '2026-10-01T14:45']])
  assert.deepEqual(current.visibleState.leadingCalendars, refresh.nativeInputs)
  assert.equal(refresh.appearanceChecks.length, 8)
  for (const check of refresh.appearanceChecks) {
    assert.notEqual(check.mode.toLowerCase(), check.system)
    for (const field of check.nativeInputs) {
      assert.ok(field.picker.width > 0 && field.picker.height > 0)
      assert.ok(field.picker.x + field.picker.width <= field.date.x, field.key)
    }
    assert.deepEqual(check.geometry, [1512, 949, 2])
  }
  assert.ok(refresh.nativeFocus.every((field: { focused: boolean; outline: string }) => field.focused && parseFloat(field.outline) >= 2))
  assert.equal(existsSync(resolve(root, refresh.checkScript)), true)
  assert.deepEqual(refresh.runtimeErrors, [])
  assert.ok(refresh.cleanup.every((run: { stopped: boolean; remaining: number[] }) => run.stopped && run.remaining.length === 0))
  assert.equal(refresh.galleryCleanup.serverStopped, true)
  assert.deepEqual(refresh.galleryCleanup.remaining, [])
  assert.match(html, /calendar button before the date/u)
})

test('preserves the historical composer gap and footer verification', () => {
  const proof = historical
  const refresh = proof.composerGapRefresh
  assert.equal(refresh.status, 'verified-historical')
  assert.equal(proof.footerComposerRefresh.status, 'verified-historical')
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-assistant.png'])
  assert.equal(refresh.unrelatedExistingCapturesUnchanged, 72)
  assert.equal(refresh.installedReferencesUnchanged, true)
  assert.equal(refresh.composerPadding, 2)
  assert.equal(refresh.composerGap, 2)
  assert.equal(refresh.footerSafeArea, 28)
  assert.equal(refresh.noPromptSent, true)
  const current = proof.captures['tocktutor-assistant.png']
  assert.equal(current.sourceCommit, proof.titlebarDividerRefresh.sourceCommit)
  assert.equal(current.sha256, proof.titlebarDividerRefresh.screenshotSha256s['tocktutor-assistant.png'])
  assert.equal(current.visibleState.footer.right, 1512)
  assert.equal(current.visibleState.footer.bottom, 949)
  assert.equal(current.theme, 'dark')
  assert.equal(current.skin, null)
  assert.equal(current.contentSha256, proof.captures['obsidian-assistant.png'].contentSha256)
  assert.equal(current.visibleState.composer.bottom + refresh.composerPadding, 921)
  assert.equal(current.visibleState.composerGap, 2)
  assert.equal(refresh.appearanceChecks.length, 8)
  for (const check of refresh.appearanceChecks) {
    assert.equal(check.footerRight, 1512)
    assert.equal(check.footerBottom, 949)
    assert.equal(check.footerCount, 1)
    assert.equal(check.gap, 2)
    assert.ok(check.ratio >= 4.5)
    assert.notEqual(check.mode.toLowerCase(), check.system)
  }
  assert.equal(refresh.narrow.width, 240)
  assert.equal(refresh.narrow.gap, 2)
  assert.deepEqual(refresh.narrow.overflow, [])
  assert.equal(refresh.keyboardFocus.outline, '2px')
  assert.equal(refresh.keyboardFocus.hit, true)
  assert.equal(refresh.escapeRestored, true)
  assert.equal(refresh.outsideDismissed, true)
  assert.deepEqual(refresh.runtimeErrors, [])
  assert.equal(refresh.cleanup.stopped, true)
  assert.deepEqual(refresh.cleanup.remaining, [])
  assert.equal(refresh.galleryCleanup.serverStopped, true)
  assert.deepEqual(refresh.galleryCleanup.remaining, [])
  assert.match(html, /2 CSS pixels/u)
})

test('preserves the historical right-titlebar divider verification', () => {
  const proof = historical
  const refresh = proof.titlebarDividerRefresh
  assert.ok(refresh, 'Current right-titlebar divider has rendered Desktop evidence')
  assert.equal(refresh.status, 'verified-current')
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-imported-properties.png', 'tocktutor-assistant.png'])
  assert.equal(refresh.unrelatedExistingCapturesUnchanged, 71)
  assert.equal(refresh.installedReferencesUnchanged, true)
  assert.deepEqual(refresh.geometry, [1512, 949, 2])
  assert.deepEqual(refresh.pixels, [3024, 1898])
  assert.equal(refresh.appearanceChecks.length, 8)
  for (const sample of refresh.appearanceChecks) {
    assert.notEqual(sample.mode.toLowerCase(), sample.system)
    assert.deepEqual(sample.views.map((view: { view: string }) => view.view), ['assistant', 'file-properties'])
    for (const view of sample.views) {
      assert.deepEqual(view.rightDivider, view.leftDivider)
      assert.equal(view.rightDivider.width, '1px')
      assert.equal(view.rightDivider.style, 'solid')
      assert.equal(view.right.x, view.panel.x)
      assert.equal(view.right.width, view.panel.width)
      assert.equal(view.right.height, 40)
      assert.equal(view.rightOverflow, false)
      assert.equal(view.footer.right, 1512)
      assert.equal(view.footer.bottom, 949)
      assert.equal(view.footerSafeArea, 28)
    }
  }
  assert.ok(refresh.narrow.every((view: { right: { width: number }; rightOverflow: boolean }) => view.right.width === 240 && !view.rightOverflow))
  assert.equal(refresh.keyboardSwitch, true)
  assert.equal(refresh.closedFocusExcluded, true)
  assert.equal(refresh.rememberedView, true)
  assert.equal(refresh.noPromptSent, true)
  assert.ok(refresh.cleanup.every((run: { stopped: boolean; remaining: number[] }) => run.stopped && run.remaining.length === 0))
  assert.equal(refresh.galleryCleanup.serverStopped, true)
  assert.deepEqual(refresh.galleryCleanup.remaining, [])
  assert.deepEqual(refresh.runtimeErrors, [])
  assert.deepEqual(refresh.externalRequests, [])
  assert.equal(existsSync(resolve(root, refresh.checkScript)), true)
  assert.match(html, /Titlebar Divider Refresh/u)
})

test('preserves the historical migration comparisons and original source bindings', () => {
  const proof = historical
  const additions = proof.migrationReview
  assert.equal(additions.allowlist.length, 6)
  assert.equal(additions.registryUnchanged, true)
  assert.equal(additions.cleanup.verified, true)
  assert.deepEqual(additions.cleanup.remaining, [])
  for (const id of ['image-viewer', 'image-resizing', 'mermaid', 'mermaid-editing', 'imported-properties']) {
    assert.ok(html.includes(`id="${id}"`), id)
    assert.ok(html.includes(`href="#${id}"`), id)
  }
  assert.match(html, /remaining two additions are TockTutor feature evidence, not matched Obsidian comparisons/u)
  for (const name of additions.allowlist) {
    assert.ok(hasImage(name), name)
    assert.equal(proof.captures[name].captureScope, 'real-desktop')
    const expectedCommit = name === 'tocktutor-image-viewer.png' ? additions.imageViewerRefresh.sourceCommit
      : name === 'tocktutor-image-resizing.png' ? additions.imageLayoutRefresh.sourceCommit
        : name === 'tocktutor-imported-properties.png' ? proof.titlebarDividerRefresh.sourceCommit : additions.sourceCommit
    assert.equal(proof.captures[name].sourceCommit, expectedCommit)
  }
  const fixtures = resolve(root, additions.fixtures)
  const source = (name: string) => readFileSync(resolve(fixtures, name), 'utf8')
  assert.match(source('Viewer.md'), /Potala_palace23\.jpg/u)
  assert.equal(sha256(readFileSync(resolve(fixtures, 'Attachments/Potala_palace23.jpg'))), proof.captures['tocktutor-image-viewer.png'].assetSha256)
  assert.equal(proof.captures['tocktutor-image-viewer.png'].path, 'Viewer.md')
  assert.equal(additions.imageViewerRefresh.obsidianReference, 'obsidian-image-viewer.png')
  assert.match(html, /id="image-viewer"[\s\S]*?Antoine Taveneaux[\s\S]*?CC BY-SA 3\.0/u)
  assert.doesNotMatch(source('Images.md'), /tockteam\.png/u)
  assert.equal((source('Images.md').match(/Potala_palace23\.jpg/gu) ?? []).length, 3)
  const afterImages = source('Images.md').replace('Potala_palace23.jpg|200', 'Potala_palace23.jpg|240')
  const afterProperties = source('Properties.md').replace('due: null', 'due: "2026-10-01"').replace('finished: null', 'finished: true').replace('rating: 1e-7', 'rating: 1e+21')
  assert.equal(proof.propertiesEditingRefresh.contentSha256, sha256(afterProperties), 'Earlier separate Properties note retains its actual historical content hash')
  const afterDiagrams = source('Diagrams.md').replace('  A[Start] --> B[Finish]', '  A[Start] --> B[Finish]\n    B --> C[Reviewed]')
  for (const [name, content] of Object.entries({
    'tocktutor-image-viewer.png': source('Viewer.md'),
    'tocktutor-image-resizing.png': afterImages,
    'tocktutor-imported-properties.png': readFileSync(resolve(root, 'comparison.md'), 'utf8'),
    'tocktutor-mermaid-reading.png': source('Diagrams.md'),
    'tocktutor-mermaid-live-preview.png': source('Diagrams.md'),
    'tocktutor-mermaid-editing.png': afterDiagrams,
  })) assert.equal(proof.captures[name].contentSha256, sha256(content), name)
})

test('orders the numbered surfaces with Source Mode at Surface 03', () => {
  const sections = [...html.matchAll(/<section class="surface" id="([^"]+)">\s*<p class="section-number">Surface (\d+)<\/p>/gu)]
  assert.deepEqual(sections.map(([, id]) => id).slice(0, 4), ['reading', 'live-preview', 'source', 'note-actions'])
  assert.deepEqual(sections.map(([, , number]) => Number(number)), sections.map((_, index) => index + 1))
})

test('refreshes supplemental captures with verified pixels and honest runtime evidence', () => {
  for (const [name, value] of Object.entries(proof.captures)) {
    const capture = value as { sha256: string; bytes: number; runtimeErrors: string[]; runtimeErrorMonitoring: string }
    const bytes = readFileSync(resolve(root, 'screenshots', name))
    assert.equal(sha256(bytes), capture.sha256, name)
    assert.equal(bytes.length, capture.bytes, name)
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [3024, 1898], name)
    assert.deepEqual(capture.runtimeErrors, [], name)
    assert.ok(capture.runtimeErrorMonitoring.length > 0, name)
  }
  assert.equal(proof.cleanup.verified, true)
  assert.deepEqual(proof.cleanup.remaining, [])
  assert.equal(proof.cleanup.refinement.verified, true)
  assert.deepEqual(proof.cleanup.refinement.remaining, [])
  assert.equal(proof.cleanup.allMatchingProfileProcessesAbsent, true)
  assert.ok(proof.cleanup.pids.length > 0)
  assert.ok(proof.cleanup.focus.every((event: { faulted: boolean; focusInconclusiveCount: number }) => !event.faulted && event.focusInconclusiveCount === 0))
  assert.ok(proof.startupObservations.some((entry: { message: string }) => entry.message.includes('workspaces.startSession')))
})

test('retakes only Note Actions with verified icons, open fill, and eight appearances', () => {
  const refresh = proof.noteActionsPolishRefresh
  assert.ok(refresh, 'Note Actions has a fresh single-image retake')
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-note-actions-menu.png'])
  assert.match(html, /Note Actions Retake/u)
  const verified = JSON.parse(readFileSync(resolve(refresh.captureProof), 'utf8'))
  const capture = proof.captures[refresh.publicationAllowlist[0]]
  assert.deepEqual(capture, verified.capture)
  assert.equal(capture.contentSha256, proof.captures['obsidian-note-actions.png'].contentSha256)
  assert.equal(capture.mode, 'live-preview')
  assert.deepEqual(capture.visibleState.geometry, [1512, 949, 2])
  assert.equal(capture.visibleState.rootColorScheme, 'dark')
  assert.equal(capture.visibleState.rootSkin, null)
  assert.equal(capture.visibleState.bodySkin, null)
  assert.equal(capture.visibleState.triggerBackground, capture.visibleState.menuBackground)
  assert.equal(capture.visibleState.menus.length, 19)
  for (const [label, icon] of Object.entries(verified.requestedIcons)) assert.ok(capture.visibleState.icons[label].split(' ').includes(icon), label)
  assert.equal(verified.appearances.length, 8)
  for (const appearance of verified.appearances) {
    assert.equal(appearance.triggerBackground, appearance.menuBackground)
    assert.ok(appearance.minimumTextContrast >= 4.5 && appearance.triggerContrast >= 3)
    assert.notEqual(appearance.theme, appearance.systemTheme)
    if (appearance.theme === 'dark') assert.equal(appearance.brighterThanPrevious, true)
  }
  assert.equal(verified.interactions.escapeFocusRestored, true)
  assert.equal(verified.interactions.outsideDismissed, true)
  assert.deepEqual(capture.runtimeErrors, [])
  assert.deepEqual(capture.failedRequests, [])
  assert.equal(verified.cleanup.stopped, true)
  assert.deepEqual(verified.cleanup.remaining, [])
  for (const [name, saved] of Object.entries(verified.preservedCaptures) as [string, { sha256: string; metadataSha256: string }][]) {
    const newNotePrevious = proof.newNoteRefresh?.previousCaptures[name]?.sha256 === saved.sha256 ? proof.newNoteRefresh.previousCaptures[name] : undefined
    const recoveryPrevious = proof.fileRecoveryDialogRefresh?.previousCaptures[name]
    const archived = archivedGalleryCapture(name, saved.sha256)
    const previous = newNotePrevious ?? recoveryPrevious ?? archived?.capture
    const image = newNotePrevious ? resolve(proof.newNoteRefresh.previousScreenshot) : recoveryPrevious ? resolveRecordedPath(proof.fileRecoveryDialogRefresh.captureProof, '..', 'previous-recovery.png')
      : archived?.path ?? resolve(root, 'screenshots', name)
    assert.equal(sha256(readFileSync(image)), saved.sha256, name)
    assert.equal(sha256(JSON.stringify(previous ?? proof.captures[name])), saved.metadataSha256, name)
  }
})

test('retakes only Source Mode with current Desktop evidence and matching reference content', () => {
  const refresh = proof.sourceModeRefresh
  assert.ok(refresh, 'Source Mode has a fresh single-image retake')
  assert.match(html, /Source Mode Retake/u)
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-editor-source.png'])
  assert.deepEqual(Object.keys(refresh.previousCaptures), refresh.publicationAllowlist)
  const verified = JSON.parse(readFileSync(resolve(refresh.captureProof), 'utf8'))
  const capture = proof.captures[refresh.publicationAllowlist[0]]
  assert.deepEqual(capture, verified.capture)
  const bytes = readFileSync(resolve(root, 'screenshots', refresh.publicationAllowlist[0]))
  assert.equal(sha256(bytes), capture.sha256)
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [3024, 1898])
  assert.equal(capture.route, '/tocktutor/UIUX%20Comparison.md')
  assert.equal(capture.mode, 'source')
  assert.equal(capture.contentSha256, proof.captures['obsidian-source-mode.png'].contentSha256)
  assert.deepEqual(capture.geometry, { width: 1512, height: 949, deviceScaleFactor: 2 })
  for (const name of ['sourceVisible', 'rawHeadingVisible', 'rawTagsVisible', 'rawParagraphVisible']) assert.equal(capture.visibleState[name], true, name)
  assert.equal(capture.visibleState.rootColorScheme, 'dark')
  assert.equal(capture.visibleState.rootSkin, null)
  assert.equal(capture.visibleState.bodySkin, null)
  assert.deepEqual(capture.runtimeErrors, [])
  assert.deepEqual(capture.failedRequests, [])
  assert.equal(verified.cleanup.stopped, true)
  assert.deepEqual(verified.cleanup.remaining, [])
  assert.equal(Object.keys(verified.preservedCaptures).length, 61)
  for (const [name, saved] of Object.entries(verified.preservedCaptures)) {
    const value = saved as { sha256: string; metadataSha256: string }
    const newNotePrevious = proof.newNoteRefresh?.previousCaptures[name]?.sha256 === value.sha256 ? proof.newNoteRefresh.previousCaptures[name] : undefined
    const recoveryPrevious = proof.fileRecoveryDialogRefresh?.previousCaptures[name]
    const archived = archivedGalleryCapture(name, value.sha256)
    const noteActionsPrevious = proof.noteActionsPolishRefresh?.previousCaptures[name]
    const previous = newNotePrevious ?? recoveryPrevious ?? noteActionsPrevious ?? archived?.capture
    const image = newNotePrevious ? resolve(proof.newNoteRefresh.previousScreenshot) : recoveryPrevious ? resolveRecordedPath(proof.fileRecoveryDialogRefresh.captureProof, '..', 'previous-recovery.png')
      : noteActionsPrevious ? resolve(proof.noteActionsPolishRefresh.captureProof, '..', 'previous-menu.png')
        : archived?.path ?? resolve(root, 'screenshots', name)
    assert.equal(sha256(readFileSync(image)), value.sha256, name)
    assert.equal(sha256(JSON.stringify(previous ?? proof.captures[name])), value.metadataSha256, name)
  }
})

test('preserves the historical Source Mode and note-history verification', () => {
  const proof = historical
  const source = proof.captures['tocktutor-editor-source.png']
  assert.equal(source.route, '/tocktutor/UIUX%20Comparison.md')
  assert.equal(source.mode, 'source')
  assert.equal(source.visibleState.sourceVisible, true)
  assert.equal(source.visibleState.rawHeadingVisible, true)
  assert.equal(source.visibleState.rawTagsVisible, true)
  assert.equal(source.captureProof.titlebarHistoryButtons, 0)
  assert.equal(source.captureProof.noteHeaderHistoryButtons, 2)
  assert.deepEqual(source.captureProof.consoleErrors, [])
  assert.deepEqual(source.captureProof.pageErrors, [])
  assert.equal(source.captureProof.processTreeStopped, true)
})

test('preserves the historical lower Live Preview comparison verification', () => {
  const proof = historical
  const pair = proof.lowerNoteComparison.apps
  assert.ok(pair.tocktutor && pair.obsidian)
  assert.equal(pair.tocktutor.path, 'UIUX Comparison.md')
  assert.equal(pair.obsidian.path, 'UIUX Comparison.md')
  assert.equal(pair.tocktutor.mode, 'live-preview')
  assert.equal(pair.obsidian.mode, 'live-preview')
  assert.deepEqual(proof.lowerNoteComparison.visibleHeadings, ['Data', 'Code and Notes', 'Small Heading'])
  assert.equal(proof.lowerNoteComparison.cleanup.verified, true)
  assert.deepEqual(proof.lowerNoteComparison.cleanup.remaining, [])
  assert.deepEqual(proof.lowerNoteComparison.startupErrors, ['tockteam-desktop: failed to open workspace TypeError: workspaces.startSession is not a function'])
  for (const name of [pair.tocktutor.screenshot, pair.obsidian.screenshot]) {
    assert.ok(hasImage(name))
    const capture = proof.captures[name]
    assert.equal(capture.theme, 'dark', name)
    assert.equal(capture.skin, null, name)
    assert.equal(capture.mode, 'live-preview', name)
    assert.equal(capture.contentSha256, proof.lowerNoteComparison.contentSha256, name)
    assert.deepEqual(capture.visibleState.visibleHeadings, proof.lowerNoteComparison.visibleHeadings, name)
    assert.deepEqual(capture.runtimeErrors, [], name)
  }
})

test('preserves the historical Live Preview correction and Reader View verification', () => {
  const proof = historical
  const expected = 'Use bold, italic, bold italic, strikethrough, highlighting, and inline code in one paragraph.'
  const corrected = Object.entries(proof.captures).filter(([, capture]) => (capture as { visibleState?: { renderedParagraph?: string } }).visibleState?.renderedParagraph === expected)
  assert.equal(corrected.length, proof.livePreviewCorrection.updatedCount + 1)
  assert.ok(corrected.some(([name]) => name === 'tocktutor-tag-tab-polish.png'))
  const reader = proof.captures['tocktutor-web-viewer-reader.png']
  const refresh = proof.readerViewRefresh
  assert.equal(refresh.status, 'verified-current')
  assert.equal(reader.sourceCommit, refresh.sourceCommit)
  assert.equal(reader.contentSha256, proof.comparisonNoteRevision.previous.contentSha256)
  assert.equal(reader.visibleState.renderedParagraph, expected)
  assert.equal(reader.visibleState.readerArticleVisible, true)
  assert.equal(reader.visibleState.pageViewEnabled, true)
  assert.equal(reader.visibleState.readerTitle, 'Example Domain')
  assert.match(reader.visibleState.readerContent, /This domain is for use in documentation examples/u)
  assert.equal(reader.visibleState.rootColorScheme, 'dark')
  assert.equal(reader.visibleState.rootSkin, null)
  assert.equal(reader.visibleState.bodySkin, null)
  assert.deepEqual(reader.geometry, { width: 1512, height: 949, deviceScaleFactor: 2 })
  assert.equal(proof.livePreviewCorrection.readerView.resolvedBy, 'readerViewRefresh')
  assert.equal(refresh.cleanup.stopped, true)
  assert.deepEqual(refresh.cleanup.remaining, [])
  assert.deepEqual(refresh.runtimeErrors, [])
  assert.doesNotMatch(html, /Reader View.+(?:earlier capture|stayed loading)|earlier Reader View capture/u)
})

test('preserves the historical focused bullet-and-link retake', () => {
  const proof = historical
  const retake = proof.focusedStyleRetake
  assert.equal(retake.filename, 'tocktutor-tag-tab-polish.png')
  assert.equal(retake.updatedCount, 1)
  const capture = proof.captures[retake.filename]
  assert.equal(capture.styleEvidence.bullet, capture.styleEvidence.text)
  assert.equal(capture.styleEvidence.link, capture.styleEvidence.checked)
  assert.equal(capture.styleEvidence.linkWeight, '500')
  assert.equal(retake.processTreeStopped, true)
})

test('preserves the historical Live Preview color and checkbox verification', () => {
  const proof = historical
  const entries = Object.entries(proof.captures).filter(([, capture]) => (capture as { styleEvidence?: unknown }).styleEvidence)
  assert.equal(entries.length, proof.livePreviewStyleCorrection.updatedCount)
  assert.ok(entries.some(([name]) => name === 'tocktutor-tag-tab-polish.png'))
  for (const [name, capture] of entries) {
    const evidence = (capture as { styleEvidence: { link: string; ordered: string; checked: string; unchecked: string; glyph: number; favorite: number } }).styleEvidence
    assert.equal(evidence.link, evidence.checked, name)
    assert.equal(evidence.ordered, 'rgb(249, 250, 251)', name)
    assert.match(evidence.unchecked, /\/ 0\.55/u, name)
    assert.ok(Math.abs(evidence.glyph * 0.75 - evidence.favorite) < 0.05, name)
  }
})

test('binds shared Markdown and structured documents to the captured content', () => {
  const sharedHash = sha256(readFileSync(resolve(root, 'comparison.md')))
  const historicalHash = proof.comparisonNoteRevision.previous.contentSha256
  assert.equal(proof.fixtures['comparison.md'].tocktutor.sha256, historicalHash)
  assert.equal(proof.fixtures['UIUX Comparison.md'].tocktutor.sha256, historicalHash)
  assert.equal(proof.fixtures['UIUX Comparison.md'].obsidian.sha256, historicalHash)
  assert.equal(proof.fixtures['comparison.md'].status, 'historical-before-properties-expansion')
  for (const [name, value] of Object.entries(proof.fixtures)) {
    const fixture = value as { sameBytes: boolean; tocktutor: { sha256: string }; obsidian: { sha256: string } }
    if (name.endsWith('.md') || name.endsWith('.png')) {
      assert.equal(fixture.sameBytes, true, name)
      assert.equal(fixture.tocktutor.sha256, fixture.obsidian.sha256, name)
    }
    if (existsSync(resolve('plugins/tocktutor/parity/fixtures/vault', name))) {
      assert.equal(fixture.tocktutor.sha256, sha256(readFileSync(resolve('plugins/tocktutor/parity/fixtures/vault', name))), name)
    }
  }
  assert.deepEqual(proof.structuredPairs.map((pair: { path: string }) => pair.path), ['Bases/Lessons.base', 'Boards/Lesson.canvas'])
  assert.ok(proof.structuredPairs.every((pair: { sameSemanticContent: boolean; normalization: string }) => pair.sameSemanticContent && pair.normalization.length > 0))
  assert.equal(proof.graphAlignment.local.depth, 2)
  assert.equal(proof.graphAlignment.local.nodeCount, 4)
  assert.equal(proof.graphAlignment.local.nodes.length, 4)
  assert.equal(proof.graphAlignment.global.nodeCount, 8)
  assert.equal(proof.graphAlignment.global.nodes.length, 8)
  assert.ok(proof.graphAlignment.local.nodes.every((path: string) => proof.graphAlignment.global.nodes.includes(path)))
  assert.equal(proof.graphAlignment.obsidianSettings.hideUnresolved, true)
  assert.equal(proof.graphAlignment.obsidianSettings.globalSearch, '-file:Lessons.base')
  assert.ok(proof.pairs.length >= 23)
  for (const pair of proof.pairs) {
    if (pair.surface === 'search') {
      const previousPair = proof.searchDividerRefresh.previousPair
      assert.deepEqual(previousPair.tocktutor, {
        screenshot: 'tocktutor-search.png', path: 'UIUX Comparison.md', mode: 'live-preview', contentSha256: historicalHash,
      })
      assert.deepEqual(previousPair.obsidian, {
        screenshot: 'obsidian-search.png', path: 'UIUX Comparison.md', mode: 'live-preview', contentSha256: historicalHash,
      })
      assert.equal(pair.tocktutor.contentSha256, sharedHash, pair.surface)
      assert.equal(pair.obsidian.contentSha256, historicalHash, pair.surface)
    } else if (['comparison.md', 'UIUX Comparison.md'].includes(pair.tocktutor.path)) {
      assert.equal(pair.tocktutor.contentSha256, ['imported-properties', 'live-preview', 'live-preview-lower'].includes(pair.surface) ? sharedHash : historicalHash, pair.surface)
    }
  }
})

test('matches the quote bar to purple links and checked icons at Obsidian’s thin width', () => {
  const refresh = proof.quoteThinRefresh ?? proof.quoteColorRefresh
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-live-preview-lower.png'])
  const verified = JSON.parse(readFileSync(resolve(refresh.captureProof), 'utf8'))
  const capture = proof.captures[refresh.publicationAllowlist[0]]
  assert.deepEqual(capture, verified.capture)
  assert.equal(sha256(readFileSync(resolve(root, 'screenshots', refresh.publicationAllowlist[0]))), capture.sha256)
  assert.equal(capture.visibleState.width, '2px')
  assert.equal(capture.visibleState.color, 'rgb(166, 138, 249)')
  assert.equal(capture.visibleState.color, capture.visibleState.linkColor)
  assert.equal(capture.visibleState.color, capture.visibleState.checkmarkFill)
  assert.equal(verified.reference.cssWidth, 2)
  assert.equal(capture.visibleState.quoteVisible, true)
  assert.equal(capture.visibleState.propertiesExpanded, true)
  assert.equal(capture.visibleState.propertyCount, 9)
  assert.deepEqual(capture.visibleState.geometry, [1512, 949, 2])
  assert.equal(capture.visibleState.rootColorScheme, 'dark')
  assert.equal(capture.visibleState.rootSkin, null)
  assert.equal(capture.visibleState.bodySkin, null)
  assert.equal(capture.contentSha256, sha256(readFileSync(resolve(root, 'comparison.md'))))
  assert.deepEqual(capture.runtimeErrors, [])
  assert.deepEqual(capture.failedRequests, [])
  assert.equal(verified.red.color, capture.visibleState.color)
  assert.equal(verified.red.width, '4px')
  assert.deepEqual(verified.red.quoteBounds, capture.visibleState.quoteBounds)
  assert.equal(verified.appearances.length, 8)
  for (const appearance of verified.appearances) {
    assert.equal(appearance.width, '2px')
    assert.equal(appearance.color, appearance.expected)
    assert.equal(appearance.color, appearance.linkColor)
    assert.equal(appearance.color, appearance.checkmarkFill)
    assert.ok(appearance.contrast >= 3)
  }
  assert.equal(sha256(readFileSync(resolve(refresh.captureProof, '..', 'previous-lower.png'))), refresh.previousCaptures['tocktutor-live-preview-lower.png'].sha256)
  assert.equal(Object.keys(verified.preservedCaptures).length, 61)
  for (const [name, prior] of Object.entries(verified.preservedCaptures) as [string, { sha256: string; metadataSha256: string }][]) {
    const newNotePrevious = proof.newNoteRefresh?.previousCaptures[name]?.sha256 === prior.sha256 ? proof.newNoteRefresh.previousCaptures[name] : undefined
    const recoveryPrevious = proof.fileRecoveryDialogRefresh?.previousCaptures[name]
    const sourcePrevious = proof.sourceModeRefresh?.previousCaptures[name]
    const noteActionsPrevious = proof.noteActionsPolishRefresh?.previousCaptures[name]
    const archived = archivedGalleryCapture(name, prior.sha256)
    const previous = newNotePrevious ?? recoveryPrevious ?? sourcePrevious ?? noteActionsPrevious ?? archived?.capture
    const image = newNotePrevious ? resolve(proof.newNoteRefresh.previousScreenshot) : recoveryPrevious ? resolveRecordedPath(proof.fileRecoveryDialogRefresh.captureProof, '..', 'previous-recovery.png')
      : sourcePrevious ? resolve(proof.sourceModeRefresh.captureProof, '..', 'previous-source.png')
        : noteActionsPrevious ? resolve(proof.noteActionsPolishRefresh.captureProof, '..', 'previous-menu.png')
          : archived?.path ?? resolve(root, 'screenshots', name)
    assert.equal(sha256(readFileSync(image)), prior.sha256, name)
    assert.equal(sha256(JSON.stringify(previous ?? proof.captures[name])), prior.metadataSha256, name)
  }
  assert.ok(verified.cleanup.every((run: { stopped: boolean; remaining: number[] }) => run.stopped && !run.remaining.length))
  assert.match(html, /Purple Quote Bar/u)
})

test('retakes only File Recovery as a centered dialog with verified recovery, focus, and appearance evidence', () => {
  const refresh = proof.fileRecoveryDialogRefresh
  assert.ok(refresh, 'File Recovery has a fresh single-image dialog retake')
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-file-recovery.png'])
  assert.deepEqual(Object.keys(refresh.previousCaptures), refresh.publicationAllowlist)
  const section = /<section class="surface" id="recovery">([\s\S]*?)<\/section>/u.exec(html)?.[1] ?? ''
  assert.match(section, /<h2>File Recovery<\/h2>/u)
  assert.match(section, /<span class="badge">October 7<\/span>/u)
  const verified = JSON.parse(readFileSync(resolveRecordedPath(refresh.captureProof), 'utf8'))
  const capture = proof.captures[refresh.publicationAllowlist[0]]
  assert.deepEqual(capture, verified.capture)
  const bytes = readFileSync(resolve(root, 'screenshots', refresh.publicationAllowlist[0]))
  assert.equal(sha256(bytes), capture.sha256)
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [3024, 1898])
  assert.deepEqual(capture.visibleState.geometry, [1512, 949, 2])
  assert.equal(capture.visibleState.rootColorScheme, 'dark')
  assert.equal(capture.visibleState.rootSkin, null)
  assert.equal(capture.visibleState.bodySkin, null)
  assert.equal(capture.visibleState.dialog, 'File Recovery')
  assert.equal(capture.visibleState.snapshotPreviewVisible, true)
  assert.equal(capture.visibleState.dialogBounds.width, 1100)
  assert.equal(capture.visibleState.dialogBounds.height, 804)
  assert.equal(capture.visibleState.dialogBounds.x, 206)
  assert.equal(capture.visibleState.dialogBounds.y, 72.5)
  for (const name of ['workspace', 'commandPalette', 'sidebarTarget', 'refreshTargetPreserved', 'capture', 'restoreAsNew', 'clear', 'trashRestore', 'escapeFocusRestored', 'outsideDismissed', 'closeFocusRestored', 'keyboardSnapshots', 'inactiveDismissed']) {
    assert.equal(verified.interactions[name], true, name)
  }
  assert.equal(verified.appearances.length, 8)
  for (const appearance of verified.appearances) {
    assert.ok(appearance.minimumTextContrast >= 4.5, `${appearance.name} text`)
    assert.ok(appearance.minimumIconContrast >= 3, `${appearance.name} icons`)
    assert.notEqual(appearance.theme, appearance.systemTheme)
  }
  assert.equal(verified.narrow.overflow, false)
  assert.equal(verified.focus.visible, true)
  assert.equal(verified.reducedMotion, true)
  assert.deepEqual(capture.runtimeErrors, [])
  assert.deepEqual(capture.failedRequests, [])
  assert.equal(verified.cleanup.stopped, true)
  assert.deepEqual(verified.cleanup.remaining, [])
  for (const [name, saved] of Object.entries(verified.preservedCaptures) as [string, { sha256: string; metadataSha256: string }][]) {
    const previous = proof.newNoteRefresh?.previousCaptures[name]?.sha256 === saved.sha256 ? proof.newNoteRefresh.previousCaptures[name] : undefined
    const archived = archivedGalleryCapture(name, saved.sha256)
    const image = previous ? resolve(proof.newNoteRefresh.previousScreenshot) : archived?.path ?? resolve(root, 'screenshots', name)
    assert.equal(sha256(readFileSync(image)), saved.sha256, name)
    assert.equal(sha256(JSON.stringify(previous ?? archived?.capture ?? proof.captures[name])), saved.metadataSha256, name)
  }
})
