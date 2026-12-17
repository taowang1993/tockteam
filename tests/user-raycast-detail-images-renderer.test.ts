import assert from 'node:assert/strict'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { launcherOriginalThemeTokens, type LauncherThemeProjection } from '../src/launcher-theme.ts'
import { TOCKTEAM_SKINS, tockTeamSkin } from '../plugins/skins/src/skins.ts'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(() => setImmediate(resolve)))
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
const vector = (fill: string): string => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><rect width="20" height="20" fill="${fill}"/></svg>`).toString('base64')}`
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const node = (type: string, props: Record<string, unknown> = {}, children: Node[] = []): Node => ({ type, props, children })
const imageProps = (source = png, extra: Record<string, unknown> = {}): Record<string, unknown> => ({ iconLight: source, iconDark: source, ...extra })
const label = (props: Record<string, unknown>): Node => node('raycast-detail-label', props)
const tag = (props: Record<string, unknown>): Node => node('raycast-detail-tag', props)
const tagList = (...tags: Node[]): Node => node('raycast-detail-tag-list', { title: 'Actions' }, tags)
const metadata = (...children: Node[]): Node => node('raycast-detail-metadata', {}, children)
const detail = (markdown: string, ...children: Node[]): Node => node('raycast-detail', { markdown }, children)
const root = (...children: Node[]): Node => node('root', {}, children)
const detailTree = (...children: Node[]): Node => root(detail('Metadata artwork', metadata(...children)))
const labelIcon = (extra: Record<string, unknown> = {}): Node => label({ title: 'Author', text: 'Ada Lovelace', colorLight: 'raycast-red', colorDark: 'raycast-red', colorAdjustContrast: true, ...imageProps(), ...extra })
const tagIcon = (extra: Record<string, unknown> = {}): Node => tag({ text: 'Open Profile', actionEventId: 'action-0', colorLight: '#345678', colorDark: '#abcdef', colorAdjustContrast: false, ...imageProps(), ...extra })

async function setup(root: Node) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const applyTheme = (projection: LauncherThemeProjection): void => {
    const tokens = projection.skinId === null ? launcherOriginalThemeTokens(projection.mode) : tockTeamSkin(projection.skinId)!.palettes[projection.mode].tokens
    document.documentElement.style.colorScheme = projection.mode
    if (projection.skinId === null) delete document.documentElement.dataset.tockteamSkin
    else document.documentElement.dataset.tockteamSkin = projection.skinId
    for (const [name, value] of Object.entries(tokens)) document.documentElement.style.setProperty(name, value)
  }
  applyTheme({ mode: 'dark', skinId: null, revision: 0 })
  let listener: ((message: UserRaycastMessage) => void) | undefined, revision = -1, sessionId = 'detail-session'
  const events: unknown[] = []
  const emit = (tree: Node, type: 'ready' | 'patch' = 'patch', nextSession = sessionId): void => {
    sessionId = nextSession; revision = type === 'ready' ? 0 : revision + 1
    listener?.({ type, extensionId: 'detail-images', sessionId, revision, root: tree })
  }
  const outcome = (eventId: string, succeeded: boolean, message = ''): void => listener?.({ type: 'outcome', extensionId: 'detail-images', sessionId, revision, eventId, succeeded, message })
  const bridge = {
    userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => emit(root, 'ready'), userRaycastClose: async () => {},
    userRaycastEvent: async (event: unknown) => { events.push(event) },
    onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, view, events, emit, outcome, applyTheme, close: () => { view.dispose(); dom.window.close() } }
}

test('Detail metadata Label and Tag icon packets retain their text and actions while rendering bounded artwork', async () => {
  const detailLabel = node('raycast-detail-label', {
    title: 'Author', text: 'Ada Lovelace', colorLight: 'raycast-red', colorDark: 'raycast-red', colorAdjustContrast: true,
    iconLight: png, iconDark: png, iconTooltip: 'Author Portrait',
  })
  const tag = node('raycast-detail-tag', {
    text: 'Open Profile', actionEventId: 'action-0', colorLight: '#345678', colorDark: '#abcdef', colorAdjustContrast: false,
    iconLight: png, iconDark: png, iconTooltip: 'Open Profile Icon',
  })
  const metadata = node('raycast-detail-metadata', {}, [detailLabel, node('raycast-detail-tag-list', { title: 'Actions' }, [tag])])
  const f = await setup(node('root', {}, [node('raycast-detail', { markdown: 'Metadata artwork' }, [metadata])]))
  try {
    const panel = f.document.querySelector<HTMLElement>('[aria-label="Detail Metadata"]')!
    assert.ok(panel, 'Detail metadata should render')
    assert.deepEqual([...panel.querySelectorAll('dt')].map(item => item.textContent), ['Author', 'Actions'])
    const labelValue = panel.querySelector('dd')!
    assert.equal(labelValue.textContent, 'Ada Lovelace', 'the Label text remains readable')
    const tagControl = panel.querySelector<HTMLButtonElement>('[data-user-raycast-action="action-0"]')!
    assert.ok(tagControl, 'the Tag action remains a button')
    assert.equal(tagControl.textContent, 'Open Profile', 'the Tag action label remains readable')
    assert.equal(f.events.length, 0, 'rendering image metadata does not activate its Tag')

    assert.ok(labelValue.querySelector('[data-slot="detail-metadata-icon"] img'), 'a Label icon packet renders inside bounded metadata artwork')
    assert.ok(tagControl.querySelector('[data-slot="detail-metadata-icon"] img'), 'a Tag icon packet renders inside bounded metadata artwork')
    for (const owner of [labelValue, tagControl]) {
      const icon = owner.querySelector<HTMLElement>('[data-slot="detail-metadata-icon"]')!, image = icon.querySelector<HTMLImageElement>('img')!
      assert.equal(icon.style.width, '16px'); assert.equal(icon.style.height, '16px'); assert.equal(image.style.objectFit, 'contain')
      assert.equal(icon.getAttribute('role'), 'img'); assert.ok(icon.getAttribute('aria-label')); assert.equal(image.alt, '')
      assert.ok(image.closest('[aria-hidden="true"]'))
    }
  } finally { f.close() }
})

test('Detail metadata icons repaint through all eight palettes while preserving focused controls and icon containers', async () => {
  const themedLabel = labelIcon({ iconLight: vector('raycast-primary-text'), iconDark: vector('raycast-primary-text'), iconRenderingLight: 'template', iconRenderingDark: 'template', iconTintLight: 'raycast-blue', iconTintDark: 'raycast-red', iconTintAdjustContrast: true })
  const themedTag = tagIcon({ iconLight: vector('raycast-primary-text'), iconDark: vector('raycast-primary-text'), iconRenderingLight: 'template', iconRenderingDark: 'template', iconTintLight: 'raycast-blue', iconTintDark: 'raycast-red', iconTintAdjustContrast: true })
  const f = await setup(detailTree(themedLabel, tagList(themedTag)))
  try {
    const labelValue = f.document.querySelector('dd')!
    const tagButton = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="action-0"]')!
    const labelIconSlot = labelValue.querySelector<HTMLElement>('[data-slot="detail-metadata-icon"]')!
    const tagIconSlot = tagButton.querySelector<HTMLElement>('[data-slot="detail-metadata-icon"]')!
    tagButton.focus()
    const palettes = (['dark', 'light'] as const).flatMap(mode => [null, ...TOCKTEAM_SKINS.map(skin => skin.id)].map(skinId => ({ mode, skinId, revision: 0 })))
    assert.equal(palettes.length, 8)
    for (const palette of palettes) {
      f.applyTheme(palette); await flush()
      assert.equal(f.document.activeElement, tagButton, `${palette.mode}/${palette.skinId}: keep action focus`)
      assert.equal(f.document.querySelector('dd'), labelValue)
      assert.equal(f.document.querySelector('[data-user-raycast-action="action-0"]'), tagButton)
      assert.equal(labelValue.querySelector('[data-slot="detail-metadata-icon"]'), labelIconSlot)
      assert.equal(tagButton.querySelector('[data-slot="detail-metadata-icon"]'), tagIconSlot)
      const expectedTint = userRaycastImageTint(palette.mode === 'dark' ? 'raycast-red' : 'raycast-blue', palette)!
      const swatch = f.document.createElement('span'); swatch.style.backgroundColor = expectedTint
      assert.equal(labelIconSlot.querySelector<HTMLElement>('[data-grid-image-tint]')?.style.backgroundColor, swatch.style.backgroundColor)
      const ink = f.document.createElement('span'), expectedLabelInk = userRaycastImageTint('raycast-red', palette)!
      ink.style.color = expectedLabelInk
      assert.equal(labelValue.style.color, ink.style.color, `${palette.mode}/${palette.skinId}: label text uses its enum color`)
      const expectedTagInk = userRaycastImageTint({ light: '#345678', dark: '#abcdef', adjustContrast: false }, palette)!
      ink.style.color = expectedTagInk
      assert.equal(tagButton.style.color, ink.style.color, `${palette.mode}/${palette.skinId}: tag text uses the selected raw color`)
      swatch.style.backgroundColor = `color-mix(in srgb, ${expectedTagInk} 16%, transparent)`
      assert.notEqual(swatch.style.backgroundColor, '', 'the DOM parser supports the transparent tag background')
      assert.equal(tagButton.style.backgroundColor, swatch.style.backgroundColor, `${palette.mode}/${palette.skinId}: tag background follows its text color`)
      for (const slot of [labelIconSlot, tagIconSlot]) {
        const image = slot.querySelector<HTMLImageElement>('img')!
        const svg = Buffer.from(image.src.split(',')[1]!, 'base64').toString('utf8')
        const expectedPaint = userRaycastImageTint('raycast-primary-text', palette)!
        assert.ok(svg.includes(`fill="${expectedPaint}"`), `${palette.mode}/${palette.skinId}: repaint template SVG`)
        assert.equal(image.alt, '')
        assert.ok(image.closest('[aria-hidden="true"]'), 'shared image frame is decorative')
      }
    }
  } finally { f.close() }
})

test('a metadata tag shows its healthy appearance after an image error in the same command', async () => {
  const f = await setup(detailTree(tagList(tagIcon({ iconLight: vector('#247a98') }))))
  try {
    const tag = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="action-0"]')!
    tag.focus()
    const first = tag.querySelector<HTMLImageElement>('img')!
    first.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'Some Detail metadata could not be displayed.')

    f.applyTheme({ mode: 'light', skinId: null, revision: 1 })
    await flush()
    const healthy = tag.querySelector<HTMLImageElement>('img')
    assert.ok(healthy, 'the healthy tag artwork must load on the mounted button')
    assert.match(Buffer.from(healthy.src.split(',')[1]!, 'base64').toString(), /#247a98/i)
    healthy.dispatchEvent(new f.dom.window.Event('load'))
    assert.equal(tag.querySelector('[data-detail-metadata-error]'), null)
    assert.equal(tag.textContent, 'Open Profile')
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
    assert.equal(f.document.activeElement, tag)
    assert.equal(f.events.length, 0)
  } finally { f.close() }
})

test('Detail metadata fallback survives palette-only repaint and stale image errors cannot change replaced, reopened, or disposed views', async () => {
  const fallback = vector('#00ff00')
  const artwork = (source = png): Node => labelIcon({ iconLight: source, iconDark: source, iconFallbackLight: fallback, iconFallbackDark: fallback, iconMask: 'circle' })
  const f = await setup(detailTree(artwork()))
  try {
    const image = () => f.document.querySelector<HTMLImageElement>('[data-slot="detail-metadata-icon"] img')!
    const primary = image()
    primary.dispatchEvent(new f.dom.window.Event('error')); await flush()
    const fallbackImage = image()
    assert.notEqual(fallbackImage, primary)
    assert.match(fallbackImage.src, /^data:image\/svg\+xml;base64,/u)
    f.applyTheme({ mode: 'dark', skinId: TOCKTEAM_SKINS[0]!.id, revision: 1 }); await flush()
    assert.equal(image(), fallbackImage, 'palette-only repaint retains the fallback image')
    f.applyTheme({ mode: 'light', skinId: null, revision: 2 }); await flush()
    const afterTheme = image()
    assert.notEqual(afterTheme, fallbackImage)
    fallbackImage.dispatchEvent(new f.dom.window.Event('error')); primary.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(image(), afterTheme, 'theme replacement retires old image callbacks')

    f.emit(detailTree(artwork(vector('#123456'))))
    const afterPatch = image()
    afterTheme.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(image(), afterPatch, 'same-session patch retires old image callbacks')
    f.emit(detailTree(artwork(vector('#654321'))), 'ready', 'detail-session-reopened')
    const afterReopen = image()
    afterPatch.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(image(), afterReopen, 'reopening retires old session callbacks')
    f.view.dispose()
    afterReopen.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(image(), afterReopen, 'disposal retires pending image callbacks')
  } finally { f.close() }
})

test('malformed Detail Label and Tag icon packets never load and valid patches recover only their own feedback', async () => {
  const broken = (props: Record<string, unknown>, kind: 'label' | 'tag'): Node => kind === 'label'
    ? label({ title: 'Author', text: 'Ada Lovelace', colorLight: 'raycast-red', colorDark: 'raycast-red', colorAdjustContrast: true, ...props })
    : tag({ text: 'Open Profile', actionEventId: 'action-0', colorLight: '#345678', colorDark: '#abcdef', colorAdjustContrast: false, ...props })
  const invalid: Array<[string, (kind: 'label' | 'tag') => Node]> = [
    ['missing source pair', kind => broken({ iconLight: png }, kind)],
    ['partial color pair', kind => broken({ ...imageProps(), ...(kind === 'label' ? { colorDark: undefined } : { colorDark: undefined }) }, kind)],
    ['remote source', kind => broken(imageProps('https://example.invalid/icon.png'), kind)],
    ['unsafe SVG', kind => broken(imageProps(vector('url(https://example.invalid/)')), kind)],
    ['unknown rendering flag', kind => broken({ ...imageProps(), iconRenderingLight: 'stretch', iconRenderingDark: 'stretch' }, kind)],
    ['orphan tint', kind => broken({ ...imageProps(), iconTintLight: 'raycast-blue' }, kind)],
  ]
  const tree = (packet?: Node): Node => detailTree(packet ? packet.type === 'raycast-detail-label' || packet.type === 'raycast-detail-tag-list' ? packet : tagList(packet) : labelIcon())
  const f = await setup(tree())
  try {
    for (const [name, create] of invalid) for (const kind of ['label', 'tag'] as const) {
      const packet = create(kind)
      f.emit(tree(packet)); await flush()
      const owner = f.document.querySelector(kind === 'label' ? 'dd' : '[data-user-raycast-action="action-0"]')!
      assert.equal(owner.querySelector('[data-slot="detail-metadata-icon"] img'), null, `${name}/${kind}: invalid resource is not loaded`)
      assert.ok(owner.textContent?.includes(kind === 'label' ? 'Ada Lovelace' : 'Open Profile'), `${name}/${kind}: retain readable metadata`)
      assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'Some Detail metadata could not be displayed.', `${name}/${kind}: report owned feedback`)
      f.emit(tree(kind === 'label' ? labelIcon() : tagList(tagIcon()))); await flush()
      assert.ok(f.document.querySelector('[data-slot="detail-metadata-icon"] img'), `${name}/${kind}: valid patch restores icon`)
      assert.equal(userRaycastUnhiddenAlert(f.document), null, `${name}/${kind}: valid patch clears its error`)
    }
    f.emit(tree(broken({ ...imageProps(), iconRenderingLight: 'stretch', iconRenderingDark: 'stretch' }, 'label'))); await flush()
    f.outcome('unrelated-action', false, 'Some Detail metadata could not be displayed.'); await flush()
    f.emit(tree(labelIcon())); await flush()
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'Some Detail metadata could not be displayed.', 'recovery does not clear matching text owned by an unrelated action outcome')
  } finally { f.close() }
})

test('icon-only Detail Tag actions keep their accessible name, focus, and action behavior through pending and outcome states', async () => {
  const iconOnly = tag({ actionEventId: 'action-1', iconTooltip: 'Save Item', colorLight: '#345678', colorDark: '#abcdef', colorAdjustContrast: false, ...imageProps() })
  const f = await setup(detailTree(tagList(iconOnly, tag({ actionEventId: 'action-2', ...imageProps() }), tag(imageProps()))))
  try {
    const control = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="action-1"]')!
    assert.equal(control.getAttribute('aria-label'), 'Save Item')
    assert.equal(f.document.querySelector('[data-user-raycast-action="action-2"]')?.getAttribute('aria-label'), 'Tag')
    assert.ok(f.document.querySelector('[role="listitem"][aria-label="Tag"] [data-slot="detail-metadata-icon"] img'), 'an inert icon-only tag also has a stable accessible label')
    assert.equal(control.querySelectorAll('button, a, input').length, 0)
    assert.equal(control.querySelector('[data-slot="detail-metadata-icon"]')?.getAttribute('role'), 'img')
    control.focus(); control.click(); await flush()
    assert.equal((f.events[0] as { eventId?: string }).eventId, 'action-1')
    assert.equal(control.disabled, true, 'pending action disables the same button')
    f.outcome('action-1', false, 'Action failed'); await flush()
    assert.equal(control.disabled, false, 'outcome restores the same button')
    assert.equal(f.document.activeElement, control, 'restore focus after outcome')
    assert.equal(control.getAttribute('aria-label'), 'Save Item')
    assert.equal(f.document.querySelector<HTMLImageElement>('[data-slot="detail-metadata-icon"] img')?.alt, '')
  } finally { f.close() }
})

test('selected-item Detail Tag icons follow the selected row and retire old controls', async () => {
  const item = (id: string): Node => node('raycast-list-item', { id, title: id }, [detail(id, metadata(tagList(tagIcon({ actionEventId: 'action-0', text: `Open ${id}` }))))])
  const tree = (): Node => root(node('raycast-list', { isShowingDetail: true, selectedItemId: 'first' }, [item('first'), item('second')]))
  const f = await setup(tree())
  try {
    const pane = () => f.document.querySelector<HTMLElement>('[aria-label="Selected Item Detail"]')!
    const tagButton = () => pane().querySelector<HTMLButtonElement>('[data-slot="detail-metadata-icon"]')?.closest<HTMLButtonElement>('button')!
    const first = tagButton()
    const firstImage = first.querySelector('img')!
    assert.ok(first)
    first.focus()
    f.document.querySelector<HTMLElement>('[data-item-id="second"]')!.click(); await flush()
    const second = tagButton()
    assert.notEqual(second, first)
    assert.equal(first.isConnected, false, 'selection retires the prior Tag button')
    assert.equal(second.textContent, 'Open second')
    assert.ok(second.querySelector('[data-slot="detail-metadata-icon"] img'))
    const secondImage = second.querySelector('img')!
    firstImage.dispatchEvent(new f.dom.window.Event('error')); await flush()
    assert.equal(second.querySelector('img'), secondImage, 'a retired pane image cannot repaint the selected tag')
    assert.equal(userRaycastUnhiddenAlert(f.document), null)
    first.click(); await flush()
    assert.equal(f.events.length, 0, 'a retired selected Detail callback cannot run')
    second.click(); await flush()
    assert.equal((f.events.at(-1) as { eventId?: string }).eventId, 'action-0')
  } finally { f.close() }
})

test('recovering Detail artwork leaves the other image alert visible until that image recovers', async () => {
  const run = async (last: 'action' | 'metadata') => {
    const action = node('raycast-action', { title: 'Open Profile', actionEventId: 'action-0', ...imageProps() })
    const picture = labelIcon()
    const f = await setup(root(detail('Artwork warnings', metadata(picture), node('raycast-action-panel', {}, [action]))))
    try {
      const icons = {
        action: '[data-slot="detail-actions"] [data-slot="action-icon"]',
        metadata: '[data-slot="detail-metadata-icon"]',
      }
      const warning = {
        action: 'This action icon cannot be displayed.',
        metadata: 'Some Detail metadata could not be displayed.',
      }
      const other = last === 'action' ? 'metadata' : 'action'
      const image = (kind: keyof typeof icons) => f.document.querySelector<HTMLImageElement>(icons[kind] + ' img')!
      image(other).dispatchEvent(new f.dom.window.Event('error'))
      image(last).dispatchEvent(new f.dom.window.Event('error'))
      assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, warning[last])

      f.applyTheme({ mode: 'light', skinId: null, revision: 1 })
      await flush()
      image(last).dispatchEvent(new f.dom.window.Event('load'))
      assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, warning[other], 'restore the unresolved artwork warning')
      image(other).dispatchEvent(new f.dom.window.Event('load'))
      assert.equal(userRaycastUnhiddenAlert(f.document), null)
    } finally { f.close() }
  }
  await run('metadata')
  await run('action')
})

test('Detail tags keep a visible fallback and a working action when only the empty text field fits', async () => {
  const action = tag({ text: '', actionEventId: 'action-1' })
  const tinted = tag({ text: '', colorLight: '#345678', colorDark: '#abcdef', colorAdjustContrast: false })
  const f = await setup(detailTree(tagList(action, tinted, tag({ text: 'Lake' }))))
  try {
    const button = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="action-1"]')!
    assert.equal(button.textContent, 'Tag')
    assert.equal(button.getAttribute('aria-label'), 'Tag')
    const entries = [...f.document.querySelectorAll<HTMLElement>('[role="listitem"]')]
    assert.deepEqual(entries.map(entry => entry.textContent), ['Tag', 'Tag', 'Lake'])
    assert.equal(entries[1]?.getAttribute('aria-label'), 'Tag')
    assert.equal(f.document.querySelector('[data-detail-metadata-error], [data-slot="detail-metadata-icon"]'), null)
    button.click(); await flush()
    assert.equal((f.events[0] as { eventId?: string }).eventId, 'action-1')
  } finally { f.close() }
})
