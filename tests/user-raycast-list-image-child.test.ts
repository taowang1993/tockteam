import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { observeSpawnedChildren } from './fixtures/user-raycast-child-retirement.ts'
import { createRequire } from 'node:module'
import { Script } from 'node:vm'
// @ts-expect-error Existing first-party builder uses JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'
import { userRaycastItemIconContent } from '../src/user-raycast-item-icon.ts'
import { isUserRaycastGridImageProjection } from '../src/user-raycast-grid-content.ts'
import { canonicalUserRaycastSVG, isUserRaycastSVGSource } from '../src/user-raycast-svg.ts'
import { createUserRaycastGridImage, paintUserRaycastGridImage } from '../src/user-raycast-grid-image-renderer.ts'
import { userRaycastBrowserImagePalette } from '../src/user-raycast-image-browser-palette.ts'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const data = `data:image/png;base64,${png.toString('base64')}`
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const owner = { webContentsId: 83 }
const passiveSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M3 3h18v18H3z" fill="#3977aa"/></svg>'
const passiveSvgData = `data:image/svg+xml;base64,${Buffer.from(passiveSvg).toString('base64')}`
const paletteSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M2 2h20v20H2z" fill="raycast-primary-text"/></svg>'
const paletteSvgData = `data:image/svg+xml;base64,${Buffer.from(paletteSvg).toString('base64')}`
const directHostIconCommand = (extra: Record<string, unknown>): string => {
  const props = { id: 'direct-host', title: 'Direct Host', iconLight: data, iconDark: data, ...extra }
  return `const React = require('react'); const { List } = require('@raycast/api');\nexports.default = () => React.createElement(List, null, React.createElement('raycast-list-item', ${JSON.stringify(props)}));\n`
}
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom') as {
  JSDOM: new (html?: string, options?: { pretendToBeVisual?: boolean }) => { window: Window & typeof globalThis & { close(): void } }
}

test('approved List item icons cross the child and Host as inert image packets and reach the shared renderer', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-list-icon-child-')), folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), messages: any[] = []
  const nodePath = resolve('.stage/node-runtime/bin/node')
  const manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
  let pid: number | undefined
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    writeFileSync(join(folder, 'assets', 'pixel.png'), png)
    writeFileSync(join(folder, 'assets', 'passive.svg'), passiveSvg)
    writeFileSync(join(folder, 'assets', 'palette.svg'), paletteSvg)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'list-image-child-proof', title: 'List Image Child Proof', commands: [{ name: 'browse', title: 'Browse', mode: 'view' }] }))
    writeFileSync(join(folder, 'browse.js'), `
      const React = require('react'); const { List, Icon, Image } = require('@raycast/api');
      exports.default = () => React.createElement(List, null,
        React.createElement(List.Item, {id:'asset-wrapper',title:'Asset Wrapper',icon:{value:{source:{dark:'pixel.png'},fallback:'pixel.png',mask:Image.Mask.Circle,tintColor:'raycast-primary-text'},tooltip:'<b>Literal Icon Tip</b>'}}),
        React.createElement(List.Item, {id:'data-icon',title:'Data Icon',icon:${JSON.stringify(data)}}),
        React.createElement(List.Item, {id:'passive-svg',title:'Passive SVG',icon:'passive.svg'}),
        React.createElement(List.Item, {id:'palette-svg',title:'Palette SVG',icon:'palette.svg'}),
        React.createElement(List.Item, {id:'builtin-template',title:'Built-in Template',icon:Icon.Star}),
        React.createElement(List.Item, {id:'emoji',title:'Emoji',icon:'🙂'}),
        React.createElement(List.Item, {id:'light-dark',title:'Light and Dark',icon:{source:{light:'pixel.png',dark:'passive.svg'},tintColor:{light:'raycast-green',dark:'raycast-orange'}}}),
        React.createElement(List.Item, {id:'one-sided',title:'One Sided',icon:{source:{light:'pixel.png'}}}),
        React.createElement(List.Item, {id:'no-adjust',title:'No Contrast Adjustment',icon:{source:'pixel.png',tintColor:{light:'#eeeeee',dark:'#202020',adjustContrast:false}}}),
        React.createElement(List.Item, {id:'null-tint',title:'Null Tint',icon:{source:'pixel.png',tintColor:null}}),
        React.createElement(List.Item, {id:'null-wrapper',title:'Null Wrapper',icon:{value:null,tooltip:'Ignored Null Tip'}}),
        React.createElement(List.Item, {id:'null-icon',title:'Null Icon',icon:null}),
        React.createElement(List.Item, {id:'forged-rendering',title:'Forged Rendering',icon:Icon.Star,iconRenderingLight:'forged',iconLight:'file:///etc/passwd'}),
        React.createElement('raycast-list-item', {id:'direct-valid',title:'Direct Valid',iconLight:${JSON.stringify(data)},iconDark:${JSON.stringify(data)}}));
    `)
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'browse'); install.approve(selected.digest); install.enable()
    await manager.start(owner); pid = manager.childPid
    assert.ok(pid); t.diagnostic(`Owned List fixture process group: ${pid}`)
    const ready = messages.find(message => message.type === 'ready')
    assert.ok(ready, JSON.stringify(messages))
    const nodes: any[] = []
    const collect = (node: any): void => { if (node.type === 'raycast-list-item') nodes.push(node); for (const child of node.children ?? []) if (typeof child === 'object') collect(child) }
    collect(ready.root)
    assert.equal(nodes.length, 14)
    const items = Object.fromEntries(nodes.map(node => [node.props.id, node.props])) as Record<string, Record<string, unknown>>
    const asset = items['asset-wrapper']!
    assert.equal(asset.iconLight, data); assert.equal(asset.iconDark, data)
    assert.equal(asset.iconFallbackLight, data); assert.equal(asset.iconFallbackDark, data)
    assert.equal(asset.iconMask, 'circle'); assert.equal(asset.iconTooltip, '<b>Literal Icon Tip</b>')
    assert.equal(asset.iconTintLight, 'raycast-primary-text'); assert.equal(asset.iconTintDark, 'raycast-primary-text')
    assert.equal(asset.iconTintAdjustContrast, true)
    assert.equal(items['data-icon']!.iconLight, data); assert.equal(items['data-icon']!.iconDark, data)
    const passive = items['passive-svg']!
    assert.equal(passive.iconLight, canonicalUserRaycastSVG(passiveSvgData)); assert.equal(passive.iconDark, canonicalUserRaycastSVG(passiveSvgData))
    assert.equal(isUserRaycastSVGSource(passive.iconLight), true)
    const palette = items['palette-svg']!
    assert.equal(palette.iconLight, canonicalUserRaycastSVG(paletteSvgData)); assert.equal(palette.iconDark, canonicalUserRaycastSVG(paletteSvgData))
    assert.equal(isUserRaycastSVGSource(palette.iconLight), true)
    const builtin = items['builtin-template']!
    assert.equal(builtin.iconRenderingLight, 'template'); assert.equal(builtin.iconRenderingDark, 'template')
    for (const source of [builtin.iconLight, builtin.iconDark]) { assert.ok(typeof source === 'string'); assert.equal(isUserRaycastSVGSource(source), true); assert.equal(canonicalUserRaycastSVG(source), source) }
    const emoji = items.emoji!
    for (const source of [emoji.iconLight, emoji.iconDark]) { assert.ok(typeof source === 'string'); assert.equal(isUserRaycastSVGSource(source), true); assert.equal(canonicalUserRaycastSVG(source), source) }
    const lightDark = items['light-dark']!
    assert.equal(lightDark.iconLight, data); assert.equal(lightDark.iconDark, canonicalUserRaycastSVG(passiveSvgData))
    assert.equal(lightDark.iconTintLight, 'raycast-green'); assert.equal(lightDark.iconTintDark, 'raycast-orange'); assert.equal(lightDark.iconTintAdjustContrast, true)
    const oneSided = items['one-sided']!
    assert.equal(oneSided.iconLight, data); assert.equal(oneSided.iconDark, data)
    const noAdjust = items['no-adjust']!
    assert.equal(noAdjust.iconTintLight, '#eeeeee'); assert.equal(noAdjust.iconTintDark, '#202020'); assert.equal(noAdjust.iconTintAdjustContrast, false)
    const nullTint = items['null-tint']!
    for (const key of ['iconTintLight', 'iconTintDark', 'iconTintAdjustContrast']) assert.equal(Object.hasOwn(nullTint, key), false)
    for (const key of ['null-wrapper', 'null-icon']) {
      assert.equal(Object.keys(items[key]!).some(name => name.startsWith('icon')), false)
    }
    const forged = items['forged-rendering']!
    assert.equal(forged.iconRenderingLight, 'template')
    assert.notEqual(forged.iconLight, 'file:///etc/passwd')
    assert.equal(items['direct-valid']!.title, 'Direct Valid')
    assert.equal(items['direct-valid']!.iconLight, data); assert.equal(items['direct-valid']!.iconDark, data)
    for (const props of Object.values(items)) {
      assert.equal(Object.keys(props).some(key => key.startsWith('content')), false)
      for (const value of Object.values(props)) if (typeof value === 'string') assert.equal(value.includes(folder), false)
      if (['null-wrapper', 'null-icon'].includes(String(props.id))) continue
      const image = userRaycastItemIconContent(props)
      assert.equal(isUserRaycastGridImageProjection(image), true)
    }
    assert.equal(JSON.stringify(ready.root).includes(folder), false)

    const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true })
    try {
      const { document } = dom.window
      document.documentElement.style.cssText = 'color-scheme: dark; --dsw-alias-label-primary: #eeeeee; --dsw-alias-label-secondary: #aaaaaa; --dsw-alias-bg-overlay: #202020'
      const paletteColors = userRaycastBrowserImagePalette(document)
      const frames = new Map<string, HTMLElement>()
      for (const id of ['asset-wrapper', 'data-icon', 'passive-svg', 'palette-svg', 'builtin-template', 'emoji', 'light-dark', 'one-sided', 'no-adjust', 'null-tint', 'direct-valid']) {
        const props = userRaycastItemIconContent(items[id]!)
        const frame = createUserRaycastGridImage(document, { ...props, title: '' }, 'contain', () => true, () => assert.fail(`${id} image failed`))
        document.body.append(frame); paintUserRaycastGridImage(frame); frames.set(id, frame)
        const image = frame.querySelector('img')!
        assert.ok(image, `${id} should use the shared image renderer`)
        assert.equal(image.style.objectFit, 'contain')
        if (props.contentMask === 'circle') assert.equal(frame.style.borderRadius, '50%')
      }
      assert.equal(frames.get('asset-wrapper')!.querySelector('img')!.title, '<b>Literal Icon Tip</b>')
      assert.equal(frames.get('asset-wrapper')!.querySelector('img')!.alt, '<b>Literal Icon Tip</b>')
      const builtinFrame = frames.get('builtin-template')!
      assert.equal(builtinFrame.querySelector<HTMLElement>('[data-grid-image-tint]')!.style.maskMode, 'alpha')
      const paletteFrame = frames.get('palette-svg')!
      const initialPaletteImage = paletteFrame.querySelector('img')!
      const resolved = Buffer.from(initialPaletteImage.getAttribute('src')!.split(',')[1]!, 'base64').toString()
      assert.match(resolved, new RegExp(paletteColors['raycast-primary-text'], 'u'))
      document.documentElement.style.setProperty('--dsw-alias-label-primary', '#abcdef')
      paintUserRaycastGridImage(paletteFrame)
      const repaintedPaletteImage = paletteFrame.querySelector('img')!
      assert.notEqual(repaintedPaletteImage, initialPaletteImage, 'Palette update repaints the resolved SVG')
      assert.match(Buffer.from(repaintedPaletteImage.getAttribute('src')!.split(',')[1]!, 'base64').toString(), /#abcdefff/u)
      const lightDarkFrame = frames.get('light-dark')!
      assert.equal(lightDarkFrame.querySelector('img')!.getAttribute('src'), canonicalUserRaycastSVG(passiveSvgData))
      document.documentElement.style.colorScheme = 'light'; paintUserRaycastGridImage(lightDarkFrame)
      assert.equal(lightDarkFrame.querySelector('img')!.getAttribute('src'), data)
      const noAdjustFrame = frames.get('no-adjust')!
      assert.equal(noAdjustFrame.querySelector<HTMLElement>('[data-grid-image-tint]')!.style.backgroundColor, 'rgb(32, 32, 32)')
      const fallbackFrame = frames.get('asset-wrapper')!, originalImage = fallbackFrame.querySelector('img')!
      originalImage.dispatchEvent(new dom.window.Event('error'))
      assert.notEqual(fallbackFrame.querySelector('img'), originalImage)
      assert.equal(fallbackFrame.querySelector('img')!.getAttribute('src'), data)
    } finally { dom.window.close() }
  } finally {
    await manager.close()
    if (pid) { children.capture(pid!).assertRetired(); t.diagnostic(`Stopped List fixture process group: ${pid}`) }
    rmSync(root, { recursive: true, force: true })
  }
})

test('direct List host icon packets are rejected by the child serializer or Host projection guard', async t => {
  const children = observeSpawnedChildren(t)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-list-icon-rejection-')), folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const nodePath = resolve('.stage/node-runtime/bin/node')
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'list-image-rejection-proof', title: 'List Image Rejection Proof', commands: [
      { name: 'direct-valid', title: 'Direct Valid', mode: 'view' },
      { name: 'forged-rendering', title: 'Forged Rendering', mode: 'view' },
      { name: 'orphan-tint', title: 'Orphan Tint', mode: 'view' },
    ] }))
    const sources = {
      'direct-valid': directHostIconCommand({}),
      'forged-rendering': directHostIconCommand({ iconRenderingLight: 'template' }),
      'orphan-tint': directHostIconCommand({ iconTintLight: 'red' }),
    } as const
    for (const [command, source] of Object.entries(sources)) {
      new Script(source, { filename: `${command}.js` })
      writeFileSync(join(folder, `${command}.js`), source)
    }
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'direct-valid'); install.approve(selected.digest); install.enable()
    const validMessages: any[] = []
    const validManager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => validMessages.push(message) })
    let validPid: number | undefined
    try {
      const startup = validManager.start({ webContentsId: 84 }, undefined, undefined, 'direct-valid')
      validPid = validManager.childPid
      assert.ok(validPid, 'Direct valid host node starts under the same fixture package')
      await startup
      const ready = validMessages.find(message => message.type === 'ready')
      assert.ok(ready, 'Direct host node with a valid icon packet reaches the Host')
      const nodes: any[] = []
      const collect = (node: any): void => { if (node.type === 'raycast-list-item') nodes.push(node); for (const child of node.children ?? []) if (typeof child === 'object') collect(child) }
      collect(ready.root)
      assert.equal(nodes.length, 1)
      assert.equal(nodes[0].props.iconLight, data); assert.equal(nodes[0].props.iconDark, data)
      assert.equal(JSON.stringify(ready.root).includes(root), false)
    } finally {
      await validManager.close()
      if (validPid) { children.capture(validPid!).assertRetired(); t.diagnostic(`Stopped direct-valid fixture process group: ${validPid}`) }
    }
    for (const [command, expected] of [
      ['forged-rendering', /Invalid caller-supplied item icon image rendering mode/u],
      ['orphan-tint', /Invalid extension projection/u],
    ] as const) {
      const messages: any[] = []
      const manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
      let pid: number | undefined
      try {
        const startup = manager.start({ webContentsId: command === 'forged-rendering' ? 85 : 86 }, undefined, undefined, command)
        pid = manager.childPid
        assert.ok(pid, `${command} child should start before the relevant guard rejects its packet`)
        let startError: unknown
        try { await startup } catch (error) { startError = error }
        assert.ok(startError, `${command} manager.start should reject`)
        t.diagnostic(`${command} start rejection: ${String(startError)}`)
        assert.match(String(startError), expected)
        assert.equal(messages.some(message => message.type === 'ready' || message.type === 'patch'), false)
        const rejection = messages.find(message => message.type === 'error')
        assert.ok(rejection, `${command} should produce a rejection receipt`)
        assert.match(rejection.message, expected)
      } finally {
        await manager.close()
        if (pid) { children.capture(pid!).assertRetired(); t.diagnostic(`Stopped ${command} fixture process group: ${pid}`) }
      }
    }
  } finally { rmSync(root, { recursive: true, force: true }) }
})
