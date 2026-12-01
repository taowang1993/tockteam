import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
// @ts-expect-error Existing first-party builder uses JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { resolveUserRaycastImageAsset } from '../src/user-raycast-image-assets.ts'
import { USER_RAYCAST_IMAGE_BYTES, isUserRaycastGridImageProjection } from '../src/user-raycast-grid-content.ts'
import { canonicalUserRaycastSVG, isUserRaycastSVGSource } from '../src/user-raycast-svg.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'
import { createUserRaycastGridImage, paintUserRaycastGridImage } from '../src/user-raycast-grid-image-renderer.ts'
import { userRaycastBrowserImagePalette } from '../src/user-raycast-image-browser-palette.ts'
import { createUserRaycastGridColor, paintUserRaycastGridColor } from '../src/user-raycast-grid-color-renderer.ts'
import { isUserRaycastGridColorProjection } from '../src/user-raycast-grid-content.ts'
import { launcherOriginalThemeTokens, type LauncherThemeProjection } from '../src/launcher-theme.ts'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const data = `data:image/png;base64,${png.toString('base64')}`
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const owner = { webContentsId: 17 }
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80"><defs><linearGradient id="fade"><stop offset="0" stop-color="#647ee5"/><stop offset="1" stop-color="#258754"/></linearGradient><path id="shape" d="M10 10H110V70H10Z"/></defs><use href="#shape" fill="url(#fade)"/></svg>'
const darkSvg = svg.replace('#647ee5', '#f08143')
const darkSvgData = 'data:image/svg+xml;base64,' + Buffer.from(darkSvg).toString('base64')
const svgData = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
const paletteSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80"><defs><linearGradient id="raycast-gradient"><stop offset="0" stop-color="raycast-primary-text"/><stop offset="1" style="stop-color:raycast-red"/></linearGradient></defs><rect id="palette-shape" width="120" height="80" fill="url(#raycast-gradient)" style="stroke:raycast-primary-text"/></svg>'
const paletteSvgData = `data:image/svg+xml;base64,${Buffer.from(paletteSvg).toString('base64')}`
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom') as {
  JSDOM: new (html?: string, options?: { pretendToBeVisual?: boolean }) => { window: Window & typeof globalThis & { close(): void } }
}

test('approved raster assets resolve without browser paths and reject traversal, links, oversized files and wrong formats', () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-grid-assets-')), assets = join(root, 'assets')
  try {
    mkdirSync(assets); mkdirSync(join(assets, 'nested'))
    writeFileSync(join(assets, 'nested', 'pixel.png'), png)
    writeFileSync(join(assets, 'nested', 'image tile.svg'), svg)
    writeFileSync(join(assets, 'nested', 'image tile@dark.svg'), darkSvg)
    writeFileSync(join(assets, 'nested', 'image tile@dark@dark.svg'), paletteSvg)
    const assetURL = pathToFileURL(join(assets, 'nested', 'image tile.svg')).href
    assert.equal(resolveUserRaycastImageAsset(assetURL, assets, undefined, true), canonicalUserRaycastSVG(darkSvgData))
    assert.equal(resolveUserRaycastImageAsset('nested/image tile@dark.svg', assets, undefined, true), canonicalUserRaycastSVG(darkSvgData))
    writeFileSync(join(assets, '..pixel.png'), png)
    for (const source of ['nested/pixel.png', join(assets, 'nested', 'pixel.png'), pathToFileURL(join(assets, 'nested', 'pixel.png')).href, data, '..pixel.png']) {
      assert.equal(resolveUserRaycastImageAsset(source, assets), data)
    }
    writeFileSync(join(root, 'outside.png'), png)
    writeFileSync(join(root, 'outside.svg'), darkSvg)
    symlinkSync(join(root, 'outside.svg'), join(assets, 'nested', 'pixel@dark.png'))
    assert.equal(resolveUserRaycastImageAsset('nested/pixel.png', assets, undefined, true), data)
    symlinkSync(join(root, 'outside.png'), join(assets, 'link.png'))
    symlinkSync(root, join(assets, 'link-directory'))
    writeFileSync(join(assets, 'large.png'), Buffer.alloc(USER_RAYCAST_IMAGE_BYTES + 1))
    writeFileSync(join(assets, 'script.svg'), '<svg onload="alert(1)"/>')
    for (const source of ['../outside.png', join(root, 'outside.png'), 'link.png', 'link-directory/outside.png', 'large.png', 'script.svg', 'https://example.invalid/image.png', 'file://remote/private/image.png', 'data:text/html;base64,PHNjcmlwdD4=', 'nested/pixel.png\0']) {
      assert.throws(() => resolveUserRaycastImageAsset(source, assets), source)
    }
    assert.throws(() => resolveUserRaycastImageAsset('missing.png', assets), /ENOENT/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('a selected approved command sends inert artwork from snapshot assets through the real child and Host admission', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-grid-command-')), folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), messages: any[] = []
  const children = observeSpawnedChildren(t)
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, onMessage: (_owner, message) => messages.push(message) })
  let original: CapturedChildRetirement | undefined
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    writeFileSync(join(folder, 'assets', 'pixel.png'), png)
    writeFileSync(join(folder, 'assets', 'artwork.svg'), svg)
    writeFileSync(join(folder, 'assets', 'artwork@dark.svg'), darkSvg)
    writeFileSync(join(folder, 'assets', 'palette@dark.svg'), 'Invalid optional SVG')
    writeFileSync(join(folder, 'assets', 'palette.svg'), paletteSvg)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'grid-artwork', title: 'Grid Artwork', commands: [{ name: 'browse', title: 'Browse', mode: 'view' }] }))
    writeFileSync(join(folder, 'browse.js'), `
      const React = require('react'); const { Grid, Image, Icon } = require('@raycast/api');
      exports.default = () => React.createElement(Grid, {fit:Grid.Fit.Fill},
        React.createElement(Grid.Item, {id:'asset',title:'Approved Artwork',content:{value:{source:{dark:'pixel.png'},mask:Image.Mask.Circle,fallback:'pixel.png'},tooltip:'Owned Artwork'}}),
        React.createElement(Grid.Item, {id:'vector-asset',title:'Vector Asset',content:'artwork.svg'}),
        React.createElement(Grid.Item, {id:'vector-inline',title:'Vector Inline',content:${JSON.stringify(svgData)}}),
        React.createElement(Grid.Item, {id:'palette-asset',title:'Palette Asset',content:'palette.svg'}),
        React.createElement(Grid.Item, {id:'palette-inline',title:'Palette Inline',content:${JSON.stringify(paletteSvgData)}}),
        React.createElement(Grid.Item, {id:'builtin-primary',title:'Built-in Primary',content:{source:{light:Icon.Star,dark:'🙂'},fallback:{light:'pixel.png',dark:Icon.Checkmark}}}),
        React.createElement(Grid.Item, {id:'builtin-fallback',title:'Built-in Fallback',content:{source:'pixel.png',fallback:Icon.Checkmark}}),
        React.createElement(Grid.Item, {id:'emoji',title:'Emoji',content:'🙂'}),
        React.createElement(Grid.Item, {id:'raw-tint',title:'Raw Tint',content:{source:'pixel.png',tintColor:'raycast-primary-text'}}),
        React.createElement(Grid.Item, {id:'dynamic-tint',title:'Dynamic Tint',content:{source:'pixel.png',tintColor:{light:'raycast-blue',dark:'raycast-red'}}}),
        React.createElement(Grid.Item, {id:'dynamic-tint-false',title:'Dynamic Tint Contrast Off',content:{source:'pixel.png',tintColor:{light:'#eeeeee',dark:'#202020',adjustContrast:false}}}),
        React.createElement(Grid.Item, {id:'tint-fallback',title:'Tint Fallback',content:{source:'pixel.png',fallback:'pixel.png',tintColor:{light:'raycast-green',dark:'raycast-orange'}}}),
        React.createElement(Grid.Item, {id:'null-tint',title:'Null Tint',content:{source:'pixel.png',tintColor:null}}),
        React.createElement(Grid.Item, {id:'undefined-tint',title:'Undefined Tint',content:{source:'pixel.png',tintColor:undefined}}),
        React.createElement(Grid.Item, {id:'svg-tint',title:'SVG Tint',content:{source:'palette.svg',tintColor:'raycast-blue'}}),
        React.createElement(Grid.Item, {id:'builtin-tint',title:'Built-in Tint',content:{source:Icon.Star,tintColor:'raycast-blue'}}),
        React.createElement(Grid.Item, {id:'emoji-tint',title:'Emoji Tint',content:{source:'🙂',tintColor:'raycast-blue'}}),
        React.createElement(Grid.Item, {id:'dynamic-swatch-default',title:'Dynamic Swatch Default',content:{value:{color:{light:'#777777',dark:'#888888'}},tooltip:'Dynamic swatch'}}),
        React.createElement(Grid.Item, {id:'modern-swatch-native',title:'Modern Swatch Native',content:{value:{color:{light:'oklch(0.65 0.12 40)',dark:'oklch(0.72 0.14 220)',adjustContrast:false}},tooltip:'Native modern swatch'}}),
        React.createElement(Grid.Item, {id:'static-swatch-oklch',title:'Static Swatch OKLCH',content:{value:{color:'oklch(0.7 0.15 30)'},tooltip:'Static OKLCH swatch'}}),
        React.createElement(Grid.Item, {id:'one-sided-swatch',title:'One Sided Swatch',content:{value:{color:{light:'#33aa55'}},tooltip:'One sided swatch'}}),
        React.createElement(Grid.Item, {id:'explicit-same',title:'Explicit Artwork',content:{source:{light:'artwork.svg',dark:'artwork.svg'}}}),
        React.createElement(Grid.Item, {id:'auto-fallback',title:'Automatic Fallback',content:{source:'missing.svg',fallback:'artwork.svg'}}),
        React.createElement(Grid.Item, {id:'explicit-fallback',title:'Explicit Fallback',content:{source:'missing.svg',fallback:{dark:'artwork.svg'}}}),
        React.createElement(Grid.Item, {id:'explicit-distinct',title:'Distinct Explicit Artwork',content:{source:{light:'palette.svg',dark:'artwork.svg'},fallback:{light:'pixel.png',dark:'artwork.svg'}}}));
    `)
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'browse'); install.approve(selected.digest); install.enable()
    const start = manager.start(owner), pid = manager.childPid
    if (pid) original = children.capture(pid)
    await start
    assert.ok(pid)
    const ready = messages.find(message => message.type === 'ready')
    assert.ok(ready, JSON.stringify(messages))
    const nodes: any[] = []
    const collect = (node: any): void => { if (node.type === 'raycast-grid-item') nodes.push(node); for (const child of node.children ?? []) if (typeof child === 'object') collect(child) }
    collect(ready.root)
    assert.equal(nodes.length, 25);
    for (const [id, dark] of [['explicit-same', svgData], ['auto-fallback', darkSvgData], ['explicit-fallback', svgData]]) {
      const node = nodes.find(item => item.props.id === id)!
      assert.deepEqual([node.props.contentLight, node.props.contentDark], [canonicalUserRaycastSVG(svgData), canonicalUserRaycastSVG(dark!)], id)
      assert.equal(isUserRaycastGridImageProjection(node.props), true)
    }
    const distinct = nodes.find(item => item.props.id === 'explicit-distinct')!.props
    const expectedArtwork = canonicalUserRaycastSVG(svgData)
    assert.deepEqual([distinct.contentLight, distinct.contentDark], [canonicalUserRaycastSVG(paletteSvgData), expectedArtwork])
    assert.deepEqual([distinct.contentFallbackLight, distinct.contentFallbackDark], [data, expectedArtwork])
    assert.equal(isUserRaycastGridImageProjection(distinct), true)
    assert.equal(isUserRaycastGridImageProjection(nodes[0].props), true)
    for (const node of nodes.slice(1, 3)) {
      assert.equal(isUserRaycastGridImageProjection(node.props), true)
      assert.equal(node.props.contentLight, canonicalUserRaycastSVG(svgData))
      assert.equal(node.props.contentDark, canonicalUserRaycastSVG(node.props.id === 'vector-asset' ? darkSvgData : svgData), 'A bundled asset uses its @dark sibling in the dark appearance')
      assert.equal(isUserRaycastSVGSource(node.props.contentLight), true)
    }
    const rawPalette = canonicalUserRaycastSVG(paletteSvgData)
    for (const node of nodes.slice(3, 5)) {
      assert.equal(isUserRaycastGridImageProjection(node.props), true)
      assert.equal(node.props.contentLight, rawPalette)
      assert.equal(node.props.contentDark, rawPalette)
      assert.equal(isUserRaycastSVGSource(node.props.contentLight), true)
      assert.match(Buffer.from(node.props.contentLight.split(',')[1]!, 'base64').toString(), /raycast-primary-text/u)
      assert.match(Buffer.from(node.props.contentLight.split(',')[1]!, 'base64').toString(), /raycast-red/u)
    }
    const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true })
    try {
      const { document } = dom.window
      document.documentElement.style.cssText = 'color-scheme: dark; --dsw-alias-label-primary: #eeeeee; --dsw-alias-label-secondary: #999999; --dsw-alias-bg-overlay: #202020'
      const palette = userRaycastBrowserImagePalette(document)
      for (const node of nodes.slice(3, 5)) {
        const frame = createUserRaycastGridImage(document, node.props, 'contain', () => true, () => assert.fail('palette artwork failed'))
        document.body.append(frame); paintUserRaycastGridImage(frame)
        const image = frame.querySelector('img')!
        const resolved = Buffer.from(image.getAttribute('src')!.split(',')[1]!, 'base64').toString()
        assert.match(resolved, new RegExp(`stop-color="${palette['raycast-primary-text']}"`, 'u'))
        assert.match(resolved, new RegExp(`style="stop-color:${palette['raycast-red']}"`, 'u'))
        assert.match(resolved, /id="palette-shape"[^>]*fill="url\(#raycast-gradient\)"/u)
        assert.match(resolved, /style="stroke:#eeeeeeff"/u)
      }
    } finally { dom.window.close() }
    assert.equal(nodes[0].props.contentLight, data); assert.equal(nodes[0].props.contentDark, data)
    assert.equal(nodes[0].props.contentFallbackLight, data); assert.equal(nodes[0].props.contentFallbackDark, data)
    assert.equal(nodes[0].props.contentMask, 'circle'); assert.equal(nodes[0].props.contentTooltip, 'Owned Artwork')
    const builtinPrimary = nodes[5].props
    assert.equal(isUserRaycastGridImageProjection(builtinPrimary), true)
    for (const key of ['contentLight', 'contentDark']) {
      assert.equal(isUserRaycastSVGSource(builtinPrimary[key]), true)
      assert.equal(canonicalUserRaycastSVG(builtinPrimary[key]), builtinPrimary[key])
    }
    assert.equal(builtinPrimary.contentRenderingLight, 'template')
    assert.equal(builtinPrimary.contentRenderingDark, undefined)
    assert.equal(builtinPrimary.contentFallbackLight, data)
    assert.equal(isUserRaycastSVGSource(builtinPrimary.contentFallbackDark), true)
    assert.equal(builtinPrimary.contentFallbackRenderingLight, undefined)
    assert.equal(builtinPrimary.contentFallbackRenderingDark, 'template')
    const builtinFallback = nodes[6].props
    assert.equal(isUserRaycastGridImageProjection(builtinFallback), true)
    assert.equal(builtinFallback.contentLight, data); assert.equal(builtinFallback.contentDark, data)
    for (const key of ['contentFallbackLight', 'contentFallbackDark']) {
      assert.equal(isUserRaycastSVGSource(builtinFallback[key]), true)
      assert.equal(canonicalUserRaycastSVG(builtinFallback[key]), builtinFallback[key])
    }
    assert.equal(builtinFallback.contentRenderingLight, undefined); assert.equal(builtinFallback.contentRenderingDark, undefined)
    assert.equal(builtinFallback.contentFallbackRenderingLight, 'template')
    assert.equal(builtinFallback.contentFallbackRenderingDark, 'template')
    const emoji = nodes[7].props
    assert.equal(isUserRaycastGridImageProjection(emoji), true)
    for (const key of ['contentLight', 'contentDark']) {
      assert.equal(isUserRaycastSVGSource(emoji[key]), true)
      assert.equal(canonicalUserRaycastSVG(emoji[key]), emoji[key])
    }
    assert.equal(emoji.contentRenderingLight, undefined)
    assert.equal(emoji.contentRenderingDark, undefined)
    assert.equal(emoji.contentFallbackRenderingLight, undefined)
    assert.equal(emoji.contentFallbackRenderingDark, undefined)
    const rawTint = nodes[8].props
    assert.equal(isUserRaycastGridImageProjection(rawTint), true)
    assert.equal(rawTint.contentTintLight, 'raycast-primary-text')
    assert.equal(rawTint.contentTintDark, 'raycast-primary-text')
    assert.equal(rawTint.contentTintAdjustContrast, true)
    const dynamicTint = nodes[9].props
    assert.equal(dynamicTint.contentTintLight, 'raycast-blue')
    assert.equal(dynamicTint.contentTintDark, 'raycast-red')
    assert.equal(dynamicTint.contentTintAdjustContrast, true)
    const noContrastTint = nodes[10].props
    assert.equal(noContrastTint.contentTintLight, '#eeeeee')
    assert.equal(noContrastTint.contentTintDark, '#202020')
    assert.equal(noContrastTint.contentTintAdjustContrast, false)
    const fallbackTint = nodes[11].props
    assert.equal(fallbackTint.contentLight, data)
    assert.equal(fallbackTint.contentDark, data)
    assert.equal(fallbackTint.contentFallbackLight, data)
    assert.equal(fallbackTint.contentFallbackDark, data)
    assert.equal(fallbackTint.contentTintLight, 'raycast-green')
    assert.equal(fallbackTint.contentTintDark, 'raycast-orange')
    assert.equal(fallbackTint.contentTintAdjustContrast, true)
    for (const props of [nodes[12].props, nodes[13].props]) {
      assert.equal(isUserRaycastGridImageProjection(props), true)
      assert.equal(Object.hasOwn(props, 'contentTintLight'), false)
      assert.equal(Object.hasOwn(props, 'contentTintDark'), false)
      assert.equal(Object.hasOwn(props, 'contentTintAdjustContrast'), false)
    }
    const svgTint = nodes[14].props, builtinTint = nodes[15].props, emojiTint = nodes[16].props
    assert.equal(svgTint.contentDark, rawPalette, 'Explicit tint keeps the child SVG theme neutral')
    assert.equal(builtinTint.contentRenderingDark, 'template', 'The child retains its generated template identity')
    assert.equal(emojiTint.contentRenderingDark, undefined)
    for (const props of [svgTint, builtinTint, emojiTint]) {
      assert.equal(isUserRaycastGridImageProjection(props), true)
      assert.equal(isUserRaycastSVGSource(props.contentDark), true)
      assert.equal(props.contentTintLight, 'raycast-blue'); assert.equal(props.contentTintDark, 'raycast-blue')
      assert.equal(props.contentTintAdjustContrast, true)
    }
    const dynamicSwatch = nodes[17].props, modernSwatch = nodes[18].props, staticOklchSwatch = nodes[19].props, oneSidedSwatch = nodes[20].props
    for (const props of [dynamicSwatch, modernSwatch, staticOklchSwatch, oneSidedSwatch]) {
      assert.equal(isUserRaycastGridColorProjection(props), true)
      assert.equal(isUserRaycastGridImageProjection(props), false)
      for (const key of ['contentLight', 'contentDark', 'contentTintLight', 'contentTintDark', 'contentFallbackLight', 'contentFallbackDark']) assert.equal(Object.hasOwn(props, key), false)
    }
    assert.equal(dynamicSwatch.contentColorLight, '#777777')
    assert.equal(dynamicSwatch.contentColorDark, '#888888')
    assert.equal(dynamicSwatch.contentColorAdjustContrast, true)
    assert.equal(modernSwatch.contentColorLight, 'oklch(0.65 0.12 40)')
    assert.equal(modernSwatch.contentColorDark, 'oklch(0.72 0.14 220)')
    assert.equal(modernSwatch.contentColorAdjustContrast, false)
    assert.equal(staticOklchSwatch.contentColorLight, 'oklch(0.7 0.15 30)')
    assert.equal(staticOklchSwatch.contentColorDark, 'oklch(0.7 0.15 30)')
    assert.equal(staticOklchSwatch.contentColorAdjustContrast, true)
    assert.equal(oneSidedSwatch.contentColorLight, '#33aa55')
    assert.equal(oneSidedSwatch.contentColorDark, '#33aa55')
    assert.equal(oneSidedSwatch.contentColorAdjustContrast, true)
    const tintedDom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true })
    try {
      const { document } = tintedDom.window
      document.documentElement.style.cssText = 'color-scheme: dark; --dsw-alias-label-primary: #eeeeee; --dsw-alias-label-secondary: #aaaaaa; --dsw-alias-bg-overlay: #202020'
      const palette = userRaycastBrowserImagePalette(document)
      for (const [props, expectedTint] of [[rawTint, palette['raycast-primary-text']], [dynamicTint, palette['raycast-red']], [noContrastTint, '#202020ff'],
        [svgTint, palette['raycast-blue']], [builtinTint, palette['raycast-blue']], [emojiTint, palette['raycast-blue']], [fallbackTint, palette['raycast-orange']]] as const) {
        const frame = createUserRaycastGridImage(document, props, 'contain', () => true, () => assert.fail('tinted artwork failed'))
        document.body.append(frame); paintUserRaycastGridImage(frame)
        const image = frame.querySelector('img')!
        const tintLayer = frame.querySelector<HTMLElement>('[data-grid-image-tint]')!
        const normalizedTint = document.createElement('span'); normalizedTint.style.backgroundColor = expectedTint
        assert.equal(image.style.objectFit, 'contain')
        assert.equal(image.style.opacity, '0'); assert.equal(tintLayer.style.maskMode, 'alpha')
        assert.equal(tintLayer.style.maskImage.includes('url('), true)
        assert.equal(tintLayer.style.backgroundColor, normalizedTint.style.backgroundColor)
        if (props === fallbackTint) {
          image.dispatchEvent(new tintedDom.window.Event('error'))
          const fallbackImage = frame.querySelector('img')!
          assert.notEqual(fallbackImage, image)
          assert.equal(frame.querySelector('img')!.getAttribute('src'), data)
          assert.equal(frame.querySelector<HTMLElement>('[data-grid-image-tint]')!.style.backgroundColor, normalizedTint.style.backgroundColor)
          document.documentElement.style.setProperty('--dsw-alias-bg-overlay', '#ffffff')
          paintUserRaycastGridImage(frame)
          normalizedTint.style.backgroundColor = userRaycastBrowserImagePalette(document)['raycast-orange']
          assert.equal(frame.querySelector('img'), fallbackImage, 'A current palette repaint retains the actual child fallback')
          assert.equal(frame.querySelector<HTMLElement>('[data-grid-image-tint]')!.style.backgroundColor, normalizedTint.style.backgroundColor)
        }
      }
    } finally { tintedDom.window.close() }
    const colorDom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true })
    try {
      const { document } = colorDom.window
      const applyOriginalTheme = (mode: 'light' | 'dark'): void => {
        document.documentElement.style.colorScheme = mode
        for (const [name, value] of Object.entries(launcherOriginalThemeTokens(mode))) document.documentElement.style.setProperty(name, value)
      }
      const theme = (mode: 'light' | 'dark'): LauncherThemeProjection => ({ mode, skinId: null, revision: 0 })
      applyOriginalTheme('dark')
      for (const [props, expectedValue] of [[dynamicSwatch, { light: dynamicSwatch.contentColorLight, dark: dynamicSwatch.contentColorDark }],
        [staticOklchSwatch, { light: staticOklchSwatch.contentColorLight, dark: staticOklchSwatch.contentColorDark }],
        [oneSidedSwatch, { light: oneSidedSwatch.contentColorLight, dark: oneSidedSwatch.contentColorDark }]] as const) {
        applyOriginalTheme('dark')
        const expected = userRaycastImageTint(expectedValue, theme('dark'))!
        const normalized = document.createElement('span'); normalized.style.backgroundColor = expected
        const swatch = createUserRaycastGridColor(document, props, () => true, () => assert.fail('adjusted Grid swatch failed'))
        document.body.append(swatch); paintUserRaycastGridColor(swatch)
        assert.equal(swatch.style.backgroundColor, normalized.style.backgroundColor, JSON.stringify({ props, expected, actual: swatch.style.backgroundColor, context: theme('dark') }))
        if (props === dynamicSwatch) {
          applyOriginalTheme('light')
          paintUserRaycastGridColor(swatch)
          const lightExpected = document.createElement('span')
          lightExpected.style.backgroundColor = userRaycastImageTint(expectedValue, theme('light'))!
          assert.equal(swatch.style.backgroundColor, lightExpected.style.backgroundColor)
          assert.equal(document.body.contains(swatch), true, 'Palette repaint updates the existing swatch')
        }
      }
      applyOriginalTheme('dark')
      const nativeSwatch = createUserRaycastGridColor(document, modernSwatch, () => true, () => assert.fail('native Grid swatch failed'))
      document.body.append(nativeSwatch); paintUserRaycastGridColor(nativeSwatch)
      assert.equal(nativeSwatch.style.backgroundColor, modernSwatch.contentColorDark)
    } finally { colorDom.window.close() }
    assert.equal(JSON.stringify(ready.root).includes(root), false)
  } finally {
    await manager.close()
    if (original) { original.assertRetired(); t.diagnostic(`Retired SDK fixture child: ${original.pid}`) }
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false, 'Owned Grid fixture root must be removed')
    t.diagnostic(`Removed SDK fixture root: ${basename(root)}`)
  }
})
