import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { Script } from 'node:vm'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { observeSpawnedChildren } from './fixtures/user-raycast-child-retirement.ts'
// @ts-expect-error Existing first-party builder uses JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'
import { createUserRaycastListAccessory } from '../src/user-raycast-list-accessory-renderer.ts'
import { launcherOriginalThemeTokens } from '../src/launcher-theme.ts'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const data = `data:image/png;base64,${png.toString('base64')}`
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }

test('approved public List.Item accessories arrive as closed inert leaf projections', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-list-accessory-child-'))
  const folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), messages: any[] = []
  const nodePath = resolve('.stage/node-runtime/bin/node')
  const manager = new UserRaycastManager({ install, runtime, nodePath, artifact, onMessage: (_owner, message) => messages.push(message) })
  let pid: number | undefined
  const children = observeSpawnedChildren(t)
  let receipt: ReturnType<typeof children.capture> | undefined
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    writeFileSync(join(folder, 'assets', 'pixel.png'), png)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'list-accessory-child-proof', title: 'List Accessory Child Proof', commands: [{ name: 'browse', title: 'Browse', mode: 'view' }] }))
    const source = `const React = require('react'); const { List, Icon, Image } = require('@raycast/api');
      exports.default = () => React.createElement(List, { isShowingDetail: true }, React.createElement(List.Item, {
        id:'accessory-row', title:'Accessory Row', icon:Icon.Star, accessories:[
          {text:'Literal Text', tooltip:'Literal tooltip'},
          {text:{value:'Colored Text', color:{light:'#123456', dark:'#abcdef'}}},
          {date:new Date('2026-10-18T12:00:00.000Z'), tooltip:'Date tooltip'},
          {tag:'Plain Tag'},
          {tag:{value:new Date('2026-10-18T12:00:00.000Z'), color:{light:'#223344', dark:'#ddeeff'}}},
          {icon:Icon.Star},
          {icon:{source:'missing-primary.png', fallback:'pixel.png', mask:Image.Mask.Circle, tintColor:'raycast-primary-text'}, tooltip:'Raster tooltip'},
          {text:null, icon:Icon.Checkmark}
        ]
      }));`
    new Script(source, { filename: 'browse.js' })
    writeFileSync(join(folder, 'browse.js'), source)
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'browse'); install.approve(selected.digest); install.enable()
    const startup = manager.start({ webContentsId: 87 }); pid = manager.childPid; if (pid) receipt = children.capture(pid)
    assert.ok(pid, 'The fixture child starts before projection assertions')
    t.diagnostic(`Owned List accessory fixture process group: ${pid}`)
    await startup
    const ready = messages.find(message => message.type === 'ready')
    assert.ok(ready, JSON.stringify(messages))
    const items: Node[] = []
    const collect = (node: Node): void => { if (node.type === 'raycast-list-item') items.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }
    collect(ready.root)
    assert.equal(items.length, 1)
    const row = items[0]!
    assert.equal(row.props.title, 'Accessory Row')
    assert.equal(row.props.iconRenderingLight, 'template')
    const accessories = row.children.filter((child): child is Node => typeof child !== 'string' && child.type === 'raycast-list-accessory')
    // This is the intended RED against the pre-accessory projection: accessories currently stay in
    // legacy JSON on the row instead of becoming direct public leaf nodes.
    assert.equal(accessories.length, 8, `Expected 8 accessory leaves; observed ${accessories.length}`)
    assert.deepEqual(accessories.map(node => node.props.kind), ['text', 'text', 'date', 'tag', 'tag-date', 'icon', 'icon', 'icon'])
    assert.deepEqual(accessories.map(node => node.props.value), ['Literal Text', 'Colored Text', '2026-10-18T12:00:00.000Z', 'Plain Tag', '2026-10-18T12:00:00.000Z', undefined, undefined, undefined])
    assert.equal(accessories[0]!.props.tooltip, 'Literal tooltip')
    assert.equal(accessories[2]!.props.tooltip, 'Date tooltip')
    assert.equal(accessories[1]!.props.colorLight, '#123456')
    assert.equal(accessories[1]!.props.colorDark, '#abcdef')
    assert.equal(accessories[1]!.props.colorAdjustContrast, true)
    assert.equal(accessories[4]!.props.colorLight, '#223344')
    assert.equal(accessories[4]!.props.colorDark, '#ddeeff')
    assert.equal(accessories[4]!.props.colorAdjustContrast, true)
    assert.equal(accessories[5]!.props.iconRenderingLight, 'template')
    assert.equal(accessories[5]!.props.iconRenderingDark, 'template')
    assert.equal(accessories[6]!.props.iconLight, data)
    assert.equal(accessories[6]!.props.iconDark, data)
    assert.equal(accessories[6]!.props.iconMask, 'circle')
    assert.equal(accessories[6]!.props.iconTintLight, 'raycast-primary-text')
    assert.equal(accessories[6]!.props.iconTintDark, 'raycast-primary-text')
    assert.equal(accessories[6]!.props.iconTintAdjustContrast, true)
    assert.equal(accessories[6]!.props.tooltip, 'Raster tooltip')
    assert.equal(accessories[7]!.props.iconRenderingLight, 'template')
    assert.equal(accessories[7]!.props.iconRenderingDark, 'template')
    assert.equal(Object.hasOwn(row.props, 'accessories'), false, 'Raw legacy accessory JSON must not be forwarded')
    for (const accessory of accessories) {
      for (const value of Object.values(accessory.props)) if (typeof value === 'string') assert.equal(value.includes(root), false, 'Projection must not expose fixture paths')
      assert.deepEqual(Object.keys(accessory.props).sort(), Object.keys(accessory.props).filter(key => /^(kind|value|tooltip|colorLight|colorDark|colorAdjustContrast|iconLight|iconDark|iconFallbackLight|iconFallbackDark|iconRenderingLight|iconRenderingDark|iconFallbackRenderingLight|iconFallbackRenderingDark|iconMask|iconTintLight|iconTintDark|iconTintAdjustContrast|iconTooltip)$/.test(key)).sort())
    }
    assert.equal(JSON.stringify(ready.root).includes(root), false)
    const dom = new JSDOM('<!doctype html><html><body></body></html>')
    try {
      const document = dom.window.document as Document
      document.documentElement.style.colorScheme = 'dark'
      for (const [name, value] of Object.entries(launcherOriginalThemeTokens('dark'))) document.documentElement.style.setProperty(name, value)
      const displayed = accessories.map(node => createUserRaycastListAccessory(document, node.props, () => true, () => assert.fail('Approved accessory failed browser admission')))
      document.body.append(...displayed)
      assert.equal(displayed[0]!.textContent, 'Literal Text')
      assert.equal(displayed[0]!.title, 'Literal tooltip')
      assert.equal(displayed[1]!.textContent, 'Colored Text'); assert.ok(displayed[1]!.style.color)
      assert.equal(displayed[2]!.querySelector('time')?.dateTime, '2026-10-18T12:00:00.000Z')
      assert.equal(displayed[3]!.dataset.accessoryTag, 'true'); assert.equal(displayed[3]!.textContent, 'Plain Tag')
      assert.equal(displayed[4]!.querySelector('time')?.dateTime, '2026-10-18T12:00:00.000Z')
      assert.ok(displayed[5]!.querySelector('[data-grid-image-tint]'))
      assert.equal(displayed[6]!.querySelector('img')?.src, data)
      assert.equal(displayed[6]!.querySelector<HTMLElement>('[data-grid-image-light]')?.style.clipPath, 'circle(closest-side)')
      assert.ok(displayed[7]!.querySelector('[data-grid-image-tint]'))
    } finally { dom.window.close() }
  } finally {
    await manager.close()
    if (receipt) { receipt.assertRetired(); t.diagnostic(`Retired SDK fixture child: ${receipt.pid}`) }
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false, 'The exact temporary fixture root is removed')
    t.diagnostic(`Removed SDK fixture root: ${basename(root)}`)
  }
})
