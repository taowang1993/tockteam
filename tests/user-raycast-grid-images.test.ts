import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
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

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const data = `data:image/png;base64,${png.toString('base64')}`
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const owner = { webContentsId: 17 }
const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80"><defs><linearGradient id="fade"><stop offset="0" stop-color="#647ee5"/><stop offset="1" stop-color="#258754"/></linearGradient><path id="shape" d="M10 10H110V70H10Z"/></defs><use href="#shape" fill="url(#fade)"/></svg>'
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
    writeFileSync(join(assets, '..pixel.png'), png)
    for (const source of ['nested/pixel.png', join(assets, 'nested', 'pixel.png'), pathToFileURL(join(assets, 'nested', 'pixel.png')).href, data, '..pixel.png']) {
      assert.equal(resolveUserRaycastImageAsset(source, assets), data)
    }
    writeFileSync(join(root, 'outside.png'), png)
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
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, onMessage: (_owner, message) => messages.push(message) })
  let pid: number | undefined
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    writeFileSync(join(folder, 'assets', 'pixel.png'), png)
    writeFileSync(join(folder, 'assets', 'artwork.svg'), svg)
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
        React.createElement(Grid.Item, {id:'emoji',title:'Emoji',content:'🙂'}));
    `)
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'browse'); install.approve(selected.digest); install.enable()
    await manager.start(owner); pid = manager.childPid
    assert.ok(pid); t.diagnostic(`Owned Grid fixture process group: ${pid}`)
    const ready = messages.find(message => message.type === 'ready')
    assert.ok(ready, JSON.stringify(messages))
    const nodes: any[] = []
    const collect = (node: any): void => { if (node.type === 'raycast-grid-item') nodes.push(node); for (const child of node.children ?? []) if (typeof child === 'object') collect(child) }
    collect(ready.root)
    assert.equal(nodes.length, 8); assert.equal(isUserRaycastGridImageProjection(nodes[0].props), true)
    for (const node of nodes.slice(1, 3)) {
      assert.equal(isUserRaycastGridImageProjection(node.props), true)
      assert.equal(node.props.contentLight, canonicalUserRaycastSVG(svgData))
      assert.equal(node.props.contentDark, canonicalUserRaycastSVG(svgData))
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
    assert.equal(JSON.stringify(ready.root).includes(root), false)
  } finally {
    await manager.close()
    if (pid) { assert.throws(() => process.kill(-pid!, 0), /ESRCH/); t.diagnostic(`Stopped Grid fixture process group: ${pid}`) }
    rmSync(root, { recursive: true, force: true })
  }
})
