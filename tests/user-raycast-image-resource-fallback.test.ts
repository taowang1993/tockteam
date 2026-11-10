import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { Script } from 'node:vm'
import { createRequire } from 'node:module'
import { test } from 'node:test'
// @ts-expect-error Existing first-party builder uses JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { USER_RAYCAST_IMAGE_BYTES } from '../src/user-raycast-grid-content.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'
import { userRaycastItemIconContent } from '../src/user-raycast-item-icon.ts'
import { createUserRaycastGridImage, paintUserRaycastGridImage } from '../src/user-raycast-grid-image-renderer.ts'
import { isUserRaycastSVGSource } from '../src/user-raycast-svg.ts'
import { launcherOriginalThemeTokens } from '../src/launcher-theme.ts'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const data = `data:image/png;base64,${png.toString('base64')}`
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }

for (const surface of ['Grid', 'List'] as const) test(`${surface} uses an approved fallback when the primary asset cannot resolve`, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-image-resource-fallback-')), folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed')), messages: any[] = []
  const children = observeSpawnedChildren(t)
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, onMessage: (_owner, message) => messages.push(message) })
  let original: CapturedChildRetirement | undefined, unavailablePending = false
  try {
    mkdirSync(folder); mkdirSync(join(folder, 'assets'))
    writeFileSync(join(folder, 'assets', 'fallback.png'), png)
    if (surface === 'Grid') writeFileSync(join(folder, 'assets', 'oversized.png'), Buffer.concat([png, Buffer.alloc(USER_RAYCAST_IMAGE_BYTES + 1 - png.length)]))
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'resource-fallback', title: 'Resource Fallback', commands: [
      { name: 'browse', title: 'Browse', mode: 'view' }, { name: 'unavailable', title: 'Unavailable Images', mode: 'view' },
    ] }))
    const source = `const React = require('react'); const { ${surface}, Image, Color, Icon } = require('@raycast/api');
      exports.default = () => React.createElement(${surface}, null, React.createElement(${surface}.Item, {
        id:'fallback', title:'Fallback', ${surface === 'Grid' ? 'content' : 'icon'}:{source:'missing.png',fallback:'fallback.png',mask:Image.Mask.Circle,tintColor:Color.Red}
      }), React.createElement(${surface}.Item, {
        id:'partial', title:'Partial Fallback', ${surface === 'Grid' ? 'content' : 'icon'}:{source:'fallback.png',fallback:{light:'missing-light.png',dark:Icon.Star}}
      }), React.createElement(${surface}.Item, {
        id:'promoted-template', title:'Promoted Template', ${surface === 'Grid' ? 'content' : 'icon'}:{source:{light:'fallback.png',dark:'missing-dark.png'},fallback:{light:'missing-light.png',dark:Icon.Checkmark}}
      }), React.createElement(${surface}.Item, {
        id:'missing-optional', title:'Missing Optional Fallback', ${surface === 'Grid' ? 'content' : 'icon'}:{source:'fallback.png',fallback:'missing-fallback.png'}
      }));`
    new Script(source)
    writeFileSync(join(folder, 'browse.js'), source)
    const unavailableSource = surface === 'Grid'
      ? `const React = require('react'); const { Grid } = require('@raycast/api');
        exports.default = () => React.createElement(Grid, null,
          React.createElement(Grid.Item, { id:'available-sibling', title:'Available Sibling', content:'fallback.png' }),
          React.createElement(Grid.Item, { id:'unavailable', title:'Unavailable', content:{source:'missing-primary.png',fallback:'missing-fallback.png'} }),
          React.createElement(Grid.Item, { id:'oversized', title:'Oversized', content:'oversized.png' }),
          React.createElement(Grid.Item, { id:'half-available', title:'Half Available', content:{source:{light:'fallback.png',dark:'missing-dark.png'}} }),
        );`
      : `const React = require('react'); const { List } = require('@raycast/api');
        exports.default = () => React.createElement(List, null, React.createElement(List.Item, {
          id:'unavailable', title:'Unavailable', icon:{source:'missing-primary.png',fallback:'missing-fallback.png'}
        }));`
    new Script(unavailableSource)
    writeFileSync(join(folder, 'unavailable.js'), unavailableSource)
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'browse'); install.approve(selected.digest); install.enable()
    const start = manager.start({ webContentsId: surface === 'Grid' ? 91 : 92 }); original = children.capture(manager.childPid)
    await start
    const ready = messages.find(message => message.type === 'ready')
    assert.ok(ready, 'A missing primary with an approved fallback must still produce the view')
    const collectRows = (root: Node): Node[] => {
      const rows: Node[] = []
      const collect = (node: Node): void => {
        if (node.type === `raycast-${surface.toLowerCase()}-item`) rows.push(node)
        for (const child of node.children) if (typeof child !== 'string') collect(child)
      }
      collect(root)
      return rows
    }
    const rows = collectRows(ready.root)
    assert.equal(rows.length, 4)
    const props = surface === 'List' ? userRaycastItemIconContent(rows[0]!.props) : rows[0]!.props
    assert.equal(props.contentLight, data); assert.equal(props.contentDark, data)
    assert.equal(Object.hasOwn(props, 'contentFallbackLight'), false); assert.equal(Object.hasOwn(props, 'contentFallbackDark'), false)
    assert.equal(props.contentMask, 'circle'); assert.equal(props.contentTintAdjustContrast, true)
    const partial = surface === 'List' ? userRaycastItemIconContent(rows[1]!.props) : rows[1]!.props
    assert.equal(partial.contentLight, data); assert.equal(partial.contentDark, data)
    assert.equal(Object.hasOwn(partial, 'contentFallbackLight'), false)
    assert.ok(isUserRaycastSVGSource(partial.contentFallbackDark)); assert.equal(partial.contentFallbackRenderingDark, 'template')
    const promoted = surface === 'List' ? userRaycastItemIconContent(rows[2]!.props) : rows[2]!.props
    assert.equal(promoted.contentLight, data); assert.ok(isUserRaycastSVGSource(promoted.contentDark))
    assert.equal(Object.hasOwn(promoted, 'contentRenderingLight'), false); assert.equal(promoted.contentRenderingDark, 'template')
    assert.equal(Object.hasOwn(promoted, 'contentFallbackLight'), false); assert.equal(Object.hasOwn(promoted, 'contentFallbackDark'), false)
    const optional = surface === 'List' ? userRaycastItemIconContent(rows[3]!.props) : rows[3]!.props
    assert.equal(optional.contentLight, data); assert.equal(optional.contentDark, data)
    assert.equal(Object.hasOwn(optional, 'contentFallbackLight'), false); assert.equal(Object.hasOwn(optional, 'contentFallbackDark'), false)
    assert.equal(JSON.stringify(ready.root).includes(root), false)
    const dom = new JSDOM('<!doctype html><html><body></body></html>')
    try {
      const document = dom.window.document as Document
      document.documentElement.style.colorScheme = 'dark'
      for (const [name, value] of Object.entries(launcherOriginalThemeTokens('dark'))) document.documentElement.style.setProperty(name, value)
      const image = createUserRaycastGridImage(document, props, 'contain', () => true, () => assert.fail('Promoted fallback failed'))
      document.body.append(image)
      assert.equal(image.querySelector('img')?.src, data); assert.equal(image.style.clipPath, 'circle(closest-side)')
      const expected = document.createElement('span'); expected.style.backgroundColor = userRaycastImageTint('raycast-red', { mode: 'dark', skinId: null, revision: 0 })!
      assert.equal(image.querySelector<HTMLElement>('[data-grid-image-tint]')!.style.backgroundColor, expected.style.backgroundColor)
      let failures = 0
      const conditional = createUserRaycastGridImage(document, partial, 'contain', () => true, () => { failures++ })
      document.body.append(conditional)
      conditional.querySelector('img')!.dispatchEvent(new dom.window.Event('error'))
      const darkFallback = conditional.querySelector('img')!
      assert.equal(darkFallback.src, partial.contentFallbackDark); assert.ok(conditional.querySelector('[data-grid-image-tint]'))
      document.documentElement.style.colorScheme = 'light'; paintUserRaycastGridImage(conditional)
      const lightPrimary = conditional.querySelector('img')!
      assert.equal(lightPrimary.src, data); assert.equal(conditional.querySelector('[data-grid-image-tint]'), null)
      darkFallback.dispatchEvent(new dom.window.Event('error')); assert.equal(failures, 0)
      lightPrimary.dispatchEvent(new dom.window.Event('error')); assert.equal(failures, 1)
      document.documentElement.style.colorScheme = 'dark'
      const template = createUserRaycastGridImage(document, promoted, 'contain', () => true, () => assert.fail('Promoted template failed'))
      document.body.append(template)
      assert.ok(template.querySelector('[data-grid-image-tint]'))
      document.documentElement.style.colorScheme = 'light'; paintUserRaycastGridImage(template)
      assert.equal(template.querySelector('img')!.src, data); assert.equal(template.querySelector('[data-grid-image-tint]'), null)
    } finally { dom.window.close() }
    await manager.close()
    const unavailableMessages: any[] = []
    const unavailable = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, onMessage: (_owner, message) => unavailableMessages.push(message) })
    let unavailableOriginal: CapturedChildRetirement | undefined
    unavailablePending = true
    try {
      const start = unavailable.start({ webContentsId: surface === 'Grid' ? 93 : 94 }, undefined, undefined, 'unavailable')
      unavailableOriginal = children.capture(unavailable.childPid)
      if (surface === 'Grid') {
        await start
        const ready = unavailableMessages.find(message => message.type === 'ready')
        assert.ok(ready, 'Unavailable local Grid art must preserve the view and its good sibling')
        const unavailableRows = collectRows(ready.root)
        assert.equal(unavailableRows.length, 4)
        const byId = new Map(unavailableRows.map(row => [row.props.id, row.props]))
        const good = byId.get('available-sibling')!
        assert.equal(good.contentLight, data); assert.equal(good.contentDark, data)
        for (const id of ['unavailable', 'oversized']) {
          const props = byId.get(id)!
          assert.deepEqual([props.contentStateLight, props.contentStateDark], ['unavailable', 'unavailable'], id)
          assert.equal(Object.hasOwn(props, 'contentLight'), false, id)
          assert.equal(Object.hasOwn(props, 'contentDark'), false, id)
        }
        const half = byId.get('half-available')!
        assert.equal(half.contentLight, data); assert.equal(half.contentStateDark, 'unavailable')
        assert.equal(Object.hasOwn(half, 'contentDark'), false)
        assert.equal(JSON.stringify(ready.root).includes(root), false)
        const dom = new JSDOM('<!doctype html><html><body></body></html>')
        try {
          const document = dom.window.document as Document
          document.documentElement.style.colorScheme = 'light'
          const painted = createUserRaycastGridImage(document, good, 'contain', () => true, () => assert.fail('Available sibling failed to paint'))
          document.body.append(painted)
          assert.equal(painted.querySelector('img')?.src, data)
        } finally { dom.window.close() }
      } else {
        await assert.rejects(start, /ENOENT.*missing-primary\.png/u)
        assert.equal(unavailableMessages.some(message => message.type === 'ready' || message.type === 'patch'), false)
      }
    } finally {
      await unavailable.close()
      assert.ok(unavailableOriginal, 'The unavailable-assets command has an original child receipt')
      unavailableOriginal.assertRetired()
      unavailablePending = false
      t.diagnostic(`Retired SDK fixture child: ${unavailableOriginal.pid}`)
    }
  } finally {
    await manager.close()
    if (original) { original.assertRetired(); t.diagnostic(`Retired SDK fixture child: ${original.pid}`) }
    if (!unavailablePending) {
      rmSync(root, { recursive: true })
      assert.equal(existsSync(root), false, 'Owned image resource fixture root must be removed')
      t.diagnostic(`Removed SDK fixture root: ${basename(root)}`)
    }
  }
})
