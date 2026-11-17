import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const commandManifest = {
  name: 'detail-compatibility-proof',
  author: 'Fixture Author',
  title: 'Detail Compatibility Proof',
  commands: [{ name: 'show', title: 'Detail Compatibility Proof', mode: 'view' }],
}

const rawMarkup = '<img src="data:,detail-proof" onerror="void 0">'
const markdown = [
  '# Readable Detail', '',
  '**Bold** and *Italic* with `Literal Inline Code`.', '',
  '> A quoted note.', '',
  '3. First item',
  '   - Nested item',
  '4. Second item', '',
  '```ts',
  'const value = "<script>Not Executable</script>";',
  'const longLine = "' + 'detail-proof-'.repeat(15) + '";',
  '```', '',
  '---', '',
  '| Name | State |',
  '| --- | --- |',
  '| Fixture | Ready |', '',
  '[Unsafe Link](javascript:0) and ![Unsafe Image](javascript:0)', '',
  rawMarkup,
].join('\n')

const commandSource = `const React = require('react')
const { Detail, List, Action, ActionPanel, useNavigation, Icon, Color } = require('@raycast/api')
const h = React.createElement
const pause = ms => new Promise(resolve => setTimeout(resolve, ms))
const label = (title, text) => h(Detail.Metadata.Label, { title, text })
const metadata = (...rows) => h(Detail.Metadata, null, ...rows)
const tag = (text, onAction) => h(Detail.Metadata.TagList.Item, { text, onAction })
const tags = (...items) => h(Detail.Metadata.TagList, { title: 'Proof Tags' }, ...items)
const artwork = () => [
  h(Detail.Metadata.Label, { title: 'Artwork Label', text: { value: 'Colored Label', color: Color.Red },
    icon: { source: Icon.Star, tintColor: Color.Blue } }),
  h(Detail.Metadata.TagList, { title: 'Artwork Tags' }, h(Detail.Metadata.TagList.Item, {
    text: 'Artwork Tag', icon: { source: Icon.Star, tintColor: Color.Blue },
    color: { light: Color.Red, dark: Color.Blue, adjustContrast: false },
  })),
]

function SelectedDetails() {
  const [selection, setSelection] = React.useState('Waiting for First Row')
  const [retiredCalls, setRetiredCalls] = React.useState(0)
  const [currentCalls, setCurrentCalls] = React.useState(0)
  const onSelectionChange = async id => {
    if (id === 'first') {
      await pause(900)
      setSelection('First Row Acknowledged')
    }
    if (id === 'second') {
      await pause(400)
      setSelection('Second Row Acknowledged')
    }
  }
  return h(List, { selectedItemId: 'first', isShowingDetail: true, onSelectionChange, searchBarPlaceholder: selection },
    h(List.Item, { id: 'first', title: 'First Row', detail: h(List.Item.Detail, {
      markdown: '# First Row Detail',
      metadata: metadata(tags(tag('Retired Tag', () => setRetiredCalls(count => count + 1)))),
    }) }),
    h(List.Item, { id: 'second', title: 'Second Row', detail: h(List.Item.Detail, {
      markdown: '# Second Row Detail',
      metadata: metadata(
        label('Retired Tag Calls', 'Retired Tag Calls ' + retiredCalls),
        label('Current Tag Calls', 'Current Tag Calls ' + currentCalls),
        tags(tag('Current Tag', () => setCurrentCalls(count => count + 1))),
        ...artwork(),
      ),
    }) }),
  )
}

exports.default = function Command() {
  const [body, setBody] = React.useState(${JSON.stringify(markdown)})
  const [status, setStatus] = React.useState('Retry Tag Ready')
  const attempts = React.useRef(0)
  const { push } = useNavigation()
  const retry = async () => {
    const attempt = ++attempts.current
    setStatus('Attempt ' + attempt + ' Running')
    await pause(750)
    if (attempt === 1) {
      setStatus('Retry Tag Failed')
      throw Error('Detail Tag Failed Once')
    }
    setStatus('Retry Tag Succeeded')
  }
  return h(Detail, { markdown: body,
    metadata: metadata(
      label('Source', 'Signed First-Party Command'),
      h(Detail.Metadata.Separator),
      label('Tag Status', status),
      tags(tag('Static <b>Tag</b>'), tag('Retry Tag', retry)),
      ...artwork(),
    ),
    actions: h(ActionPanel, null,
      h(Action, { title: 'Show Selected Detail', onAction: () => push(h(SelectedDetails)) }),
      h(Action, { title: 'Submit Deep Markdown', onAction: () => setBody('> '.repeat(40) + 'Too Deep') }),
    ),
  })
}
`

const digest = '2859898259e2e584a3ed053a85603aa651c6795eb680f01bcbf3b67ed0a7cba3'
const sourceSeal = {
  schemaVersion: 1,
  sha256: '453e7b69216abf7641e06a5866559c50dcd1b2d142e695342d6aa34786bde9d8',
  files: 2,
  directories: 1,
  symlinks: 0,
  bytes: 4039,
}

export function prepareDetailProof(fixture, userData) {
  const write = (name, bytes) => writeFileSync(join(fixture, name), bytes, { mode: 0o600, flag: 'wx' })
  write('package.json', JSON.stringify(commandManifest))
  write('show.js', commandSource)
  assert.deepEqual(fingerprintMacBundle(fixture), sourceSeal)
  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, 'show')
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.title, candidate.digest],
    [commandManifest.name, 'show', commandManifest.title, digest])
  install.approve(digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  const identity = { installationId: 'legacy', extensionId: candidate.extensionId, command: candidate.command, digest, sourceSeal }
  return { fixture, identity, startupArgs: [] }
}

export async function readLoadedRenderer(page, cdp) {
  const url = await page.evaluate(() => new URL('./launcher.js', location.href).href)
  const scripts = new Set()
  const observe = event => { if (event.url === url) scripts.add(event.scriptId) }
  cdp.on('Debugger.scriptParsed', observe)
  try {
    await cdp.send('Debugger.enable')
    assert.equal(scripts.size, 1, 'The Launcher must have loaded one exact renderer script')
    const [scriptId] = scripts
    const { scriptSource } = await cdp.send('Debugger.getScriptSource', { scriptId })
    const bytes = Buffer.from(scriptSource)
    return { url, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }
  } finally {
    cdp.off('Debugger.scriptParsed', observe)
    await cdp.send('Debugger.disable')
  }
}

export async function readMarkdown() {
  await document.fonts.ready
  const region = document.querySelector('[aria-label="Extension Detail"]')
  const body = region.querySelector('[data-slot="detail-text"]')
  const heading = body.querySelector('h1'), ordered = body.querySelector('ol'), code = body.querySelector('pre')
  const { left, right, top, bottom } = region.getBoundingClientRect()
  return {
    width: innerWidth, height: innerHeight, dpr: devicePixelRatio, left, right, top, bottom,
    bodyRight: body.getBoundingClientRect().right,
    heading: heading?.textContent, headingSize: parseFloat(getComputedStyle(heading).fontSize),
    bodySize: parseFloat(getComputedStyle(body).fontSize),
    bold: body.querySelector('strong')?.textContent, italic: body.querySelector('em')?.textContent,
    inline: body.querySelector('p code')?.textContent, quote: body.querySelector('blockquote')?.textContent?.trim(),
    orderedStart: ordered?.start, orderedStyle: getComputedStyle(ordered).listStyleType,
    nested: body.querySelector('ol ul li')?.textContent, code: code?.textContent, codeOverflow: getComputedStyle(code).overflowX,
    codeClientWidth: code.clientWidth, codeScrollWidth: code.scrollWidth,
    codeRight: code.getBoundingClientRect().right,
    horizontalRules: body.querySelectorAll('hr').length,
    table: [...body.querySelectorAll('table th, table td')].map(cell => cell.textContent),
    unavailable: [...body.querySelectorAll('[data-slot="detail-link-unavailable"],[data-slot="detail-image-unavailable"]')].map(node => node.textContent),
    activeHtml: body.querySelectorAll('script,img,a,iframe,svg,[href],[src],[onerror]').length,
    bodyText: body.textContent,
  }
}

function readRetryTag(expectedStatus) {
  const region = document.querySelector('[aria-label="Extension Detail"]')
  const tag = region?.querySelector('[aria-label="Proof Tags"] button')
  const status = [...(region?.querySelectorAll('[aria-label="Detail Metadata"] dd') ?? [])].map(node => node.textContent)
  if (!tag || (expectedStatus && !status.includes(expectedStatus))) return null
  return { status: status[1], disabled: tag.disabled, eventId: tag.dataset.userRaycastAction, focused: document.activeElement === tag }
}

function readSelectedDetail() {
  const region = document.querySelector('[aria-label="Selected Item Detail"]')
  const tag = region?.querySelector('[aria-label="Proof Tags"] button')
  return {
    selected: document.querySelector('[data-item-id][aria-selected="true"]')?.dataset.itemId ?? null,
    placeholder: document.querySelector('[aria-label="Search Extension"]')?.placeholder ?? null,
    heading: region?.querySelector('h1')?.textContent ?? null,
    tag: tag?.textContent ?? null,
    eventId: tag?.dataset.userRaycastAction ?? null,
    focused: document.activeElement === tag,
    counts: [...(region?.querySelectorAll('[aria-label="Detail Metadata"] dd') ?? [])].slice(0, 2).map(node => node.textContent),
  }
}

export async function readDetailMetadataArtwork(selected = false) {
  await document.fonts.ready
  const roots = document.querySelectorAll(selected ? '[aria-label="Selected Item Detail"]' : '[aria-label="Extension Detail"]')
  const root = roots.length === 1 ? roots[0] : null
  const panels = root?.querySelectorAll('[aria-label="Detail Metadata"]') ?? []
  const panel = panels.length === 1 ? panels[0] : null
  const row = [...(panel?.querySelectorAll('dl') ?? [])].find(node => node.querySelector('dt')?.textContent === 'Artwork Label')
  const label = row?.querySelector('dd[data-slot="detail-metadata-value"]')
  const tag = [...(panel?.querySelectorAll('[data-slot="detail-metadata-value"]') ?? [])].find(node => node.textContent === 'Artwork Tag')
  const rgba = color => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1
    const context = canvas.getContext('2d', { willReadFrequently: true })
    if (!context) return null
    context.fillStyle = color; context.fillRect(0, 0, 1, 1)
    return [...context.getImageData(0, 0, 1, 1).data]
  }
  const value = node => {
    if (!node) return null
    const frame = node.querySelector('[data-slot="detail-metadata-icon"]'), image = frame?.querySelector('img')
    const paint = frame?.querySelector('[data-grid-image-tint]'), rect = frame?.getBoundingClientRect(), style = getComputedStyle(node)
    return { text: node.textContent, color: style.color, colorRgba: rgba(style.color),
      background: style.backgroundColor, backgroundRgba: rgba(style.backgroundColor),
      icon: frame && image && paint && rect ? { width: rect.width, height: rect.height,
        insideViewport: rect.left >= 0 && rect.top >= 0 && rect.right <= innerWidth && rect.bottom <= innerHeight,
        decoded: image.complete && image.naturalWidth > 0 && image.naturalHeight > 0,
        naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight,
        tintRgba: rgba(getComputedStyle(paint).backgroundColor), maskPresent: getComputedStyle(paint).maskImage !== 'none' } : null }
  }
  const observed = { selected, width: innerWidth, height: innerHeight, dpr: devicePixelRatio,
    appearance: document.documentElement.style.colorScheme, skinId: document.documentElement.dataset.tockteamSkin ?? null,
    rootCount: roots.length, metadataCount: panels.length, errors: root?.querySelectorAll('[data-detail-metadata-error="true"]').length ?? 0,
    label: value(label), tag: value(tag) }
  return { ...observed, ready: observed.rootCount === 1 && observed.metadataCount === 1 && observed.errors === 0
    && observed.label?.icon?.decoded === true && observed.tag?.icon?.decoded === true }
}

async function observeMetadataArtwork(page, selected, phase, shot) {
  const scope = selected ? 'selected' : 'standalone'
  phase('detail-' + scope + '-metadata-artwork')
  const value = await waitFor(() => page.evaluate(readDetailMetadataArtwork, selected), value => value.ready, 10000)
  assert.deepEqual([value.width, value.height, value.dpr], [1512, 949, 2])
  assert.equal(value.appearance, 'dark'); assert.equal(value.skinId, null)
  assert.equal(value.label.text, 'Colored Label'); assert.equal(value.tag.text, 'Artwork Tag')
  const red = color => color?.length === 4 && color[0] > color[1] && color[0] > color[2] && color[3] === 255
  const blue = color => color?.length === 4 && color[2] > color[0] && color[2] > color[1] && color[3] === 255
  assert.ok(red(value.label.colorRgba), 'The label must paint red text')
  assert.ok(blue(value.tag.colorRgba), 'The dark appearance must paint the tag blue')
  const background = value.tag.backgroundRgba
  assert.ok(background?.length === 4 && background[2] > background[0] && background[2] > background[1]
    && background[3] > 0 && background[3] < 255, 'The dark tag background must retain its translucent blue color')
  for (const item of [value.label, value.tag]) {
    assert.deepEqual([item.icon.width, item.icon.height], [16, 16])
    assert.equal(item.icon.insideViewport, true); assert.equal(item.icon.maskPresent, true)
    assert.ok(blue(item.icon.tintRgba), 'Both decoded icon masks must paint blue')
  }
  await shot('packaged-detail-' + scope + '-metadata-artwork-dark.png')
  return value
}

export async function runDetailProof(page, { fixtures, phase, shot, activeChildren, cdp }) {
  const { fixture, identity } = fixtures
  const search = page.locator('#launcher-search')
  const collectionSearch = page.getByRole('searchbox', { name: 'Search Extension', exact: true })
  const panel = page.locator('[aria-label="Extension Detail"]')
  const heading = name => panel.getByRole('heading', { name, exact: true })
  const button = name => page.getByRole('button', { name, exact: true })
  const selectedTag = name => page.locator('[aria-label="Selected Item Detail"]').getByRole('button', { name, exact: true })
  const alert = page.getByRole('alert')
  const externalRequests = []
  const observe = request => { if (/^https?:/u.test(request.url())) externalRequests.push(request.url()) }
  page.on('request', observe)
  try {
    phase('detail-open')
    const loadedRenderer = await readLoadedRenderer(page, cdp)
    assert.deepEqual(activeChildren(), [])
    await search.fill(commandManifest.title)
    await page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"][aria-selected="true"]`).waitFor()
    await search.press('Enter')
    await heading('Readable Detail').waitFor()
    const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
    const install = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
    assert.deepEqual([install.selectedId, install.digest, install.enabled], [identity.installationId, identity.digest, true])

    phase('detail-markdown')
    const semantic = await page.evaluate(readMarkdown)
    assert.deepEqual([semantic.width, semantic.height, semantic.dpr], [1512, 949, 2])
    assert.deepEqual([semantic.heading, semantic.bold, semantic.italic, semantic.inline, semantic.quote],
      ['Readable Detail', 'Bold', 'Italic', 'Literal Inline Code', 'A quoted note.'])
    assert.ok(semantic.headingSize > semantic.bodySize)
    assert.deepEqual([semantic.orderedStart, semantic.orderedStyle, semantic.nested, semantic.codeOverflow, semantic.horizontalRules],
      [3, 'decimal', 'Nested item', 'auto', 1])
    assert.ok(semantic.code.includes('<script>Not Executable</script>'))
    assert.deepEqual(semantic.table, ['Name', 'State', 'Fixture', 'Ready'])
    assert.deepEqual(semantic.unavailable, ['Link Unavailable', 'Image Unavailable'])
    assert.equal(semantic.activeHtml, 0)
    assert.ok(semantic.bodyText.includes(rawMarkup))
    assert.ok(semantic.left >= 0 && semantic.right <= semantic.width && semantic.bottom <= semantic.height)
    await panel.getByText('Static <b>Tag</b>', { exact: true }).waitFor()
    assert.equal(await panel.getByRole('button', { name: 'Static <b>Tag</b>', exact: true }).count(), 0)
    await shot('packaged-detail-commonmark.png')
    const standaloneArtwork = await observeMetadataArtwork(page, false, phase, shot)
    let narrow
    try {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 480, height: 949, deviceScaleFactor: 2, mobile: false })
      await page.waitForFunction(() => innerWidth === 480)
      narrow = await page.evaluate(readMarkdown)
      assert.equal(narrow.width, 480)
      assert.ok(narrow.left >= 0 && narrow.right <= 480 && narrow.bodyRight <= 480)
      assert.ok(narrow.codeClientWidth > 0 && narrow.codeScrollWidth > narrow.codeClientWidth)
      assert.ok(narrow.codeRight <= narrow.bodyRight && narrow.codeOverflow === 'auto')
      assert.equal(narrow.activeHtml, 0)
    } finally {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
    }

    phase('detail-tag-retry')
    const showSelected = button('Show Selected Detail')
    const retryTag = button('Retry Tag')
    await showSelected.focus()
    await showSelected.press('Shift+Tab')
    const initialTag = await page.evaluate(readRetryTag)
    assert.ok(initialTag?.focused && initialTag.eventId && !initialTag.disabled)
    await retryTag.press('Enter')
    const firstPending = await waitFor(() => page.evaluate(readRetryTag, 'Attempt 1 Running'), state => state?.disabled, 5000)
    assert.equal(firstPending.eventId, initialTag.eventId)
    const firstFailure = alert.filter({ hasText: 'Detail Tag Failed Once' })
    await firstFailure.waitFor()
    const failed = await firstFailure.textContent()
    assert.equal(await retryTag.isEnabled(), true)
    await retryTag.press('Space')
    const secondPending = await waitFor(() => page.evaluate(readRetryTag, 'Attempt 2 Running'), state => state?.disabled, 5000)
    assert.equal(secondPending.eventId, initialTag.eventId)
    const recovered = await waitFor(() => page.evaluate(readRetryTag, 'Retry Tag Succeeded'), state => state && !state.disabled, 5000)
    await firstFailure.waitFor({ state: 'hidden' })
    assert.equal(recovered.eventId, initialTag.eventId)

    phase('detail-selected-tag-ownership')
    await showSelected.click()
    await heading('First Row Detail').waitFor()
    const before = await page.evaluate(readSelectedDetail)
    assert.deepEqual([before.selected, before.placeholder, before.tag], ['first', 'Waiting for First Row', 'Retired Tag'])
    assert.ok(before.eventId)
    const started = performance.now()
    await selectedTag('Retired Tag').press('Enter')
    await collectionSearch.press('ArrowDown')
    const changed = await page.evaluate(readSelectedDetail)
    const elapsedMs = performance.now() - started
    assert.ok(elapsedMs < 900)
    assert.deepEqual([changed.selected, changed.placeholder, changed.heading, changed.tag],
      ['second', 'Waiting for First Row', 'Second Row Detail', 'Current Tag'])
    assert.ok(changed.eventId && changed.eventId !== before.eventId)
    assert.equal(await selectedTag('Retired Tag').count(), 0)
    const currentTag = selectedTag('Current Tag')
    await currentTag.focus()
    const acknowledged = await waitFor(() => page.evaluate(readSelectedDetail), state => state.placeholder === 'Second Row Acknowledged', 8000)
    assert.deepEqual([acknowledged.selected, acknowledged.tag, acknowledged.eventId, acknowledged.focused],
      ['second', 'Current Tag', changed.eventId, true])
    const retiredAlert = alert.filter({ hasText: 'Detail action is no longer visible' })
    await retiredAlert.waitFor()
    const retiredError = await retiredAlert.textContent()
    assert.deepEqual(acknowledged.counts, ['Retired Tag Calls 0', 'Current Tag Calls 0'])
    await currentTag.press('Space')
    const completed = await waitFor(() => page.evaluate(readSelectedDetail), state => state.counts.includes('Current Tag Calls 1'), 5000)
    await retiredAlert.waitFor({ state: 'hidden' })
    assert.deepEqual(completed.counts, ['Retired Tag Calls 0', 'Current Tag Calls 1'])
    const selectedArtwork = await observeMetadataArtwork(page, true, phase, shot)
    await shot('packaged-detail-selected-tag.png')

    await button('Back').click()
    await heading('Readable Detail').waitFor()
    const back = await page.evaluate(readRetryTag)
    assert.deepEqual([back.status, back.eventId], ['Retry Tag Succeeded', initialTag.eventId])
    assert.deepEqual(activeChildren(), [child])

    phase('detail-deep-markdown-rejection')
    await button('Submit Deep Markdown').click()
    const deepError = alert.filter({ hasText: 'Markdown exceeds the structure limit.' })
    await deepError.waitFor()
    const deepRejection = await deepError.textContent()
    assert.equal(await panel.count(), 0, 'The child must reject the over-depth projection before it reaches the renderer')
    await button('Back to Search').click()
    await search.waitFor()
    await waitFor(activeChildren, children => children.length === 0, 15000)
    assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
    assert.deepEqual(externalRequests, [])
    return { children: [child], loadedRenderer, semantic, narrow, metadataArtwork: { standalone: standaloneArtwork, selected: selectedArtwork },
      retry: { initialTag, firstPending, failed, secondPending, recovered },
      stale: { before, changed, elapsedMs, acknowledged, retiredError, completed }, back, deepRejection, externalRequests }
  } finally {
    page.off('request', observe)
  }
}
