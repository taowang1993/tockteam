import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { Script } from 'node:vm'
import { test } from 'node:test'
import { observeSpawnedChildren } from './fixtures/user-raycast-child-retirement.ts'
// @ts-expect-error Existing first-party builder uses JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64')
const data = `data:image/png;base64,${png.toString('base64')}`
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }

test('approved public List action icons arrive as normalized inert image projections', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-action-images-child-'))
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
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'action-images-child-proof', title: 'Action Images Child Proof', commands: [{ name: 'browse', title: 'Browse', mode: 'view' }] }))
    const source = `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{List,Action,ActionPanel,Icon,Image,Detail}=require('@raycast/api');
      const shortcut=key=>({modifiers:['cmd'],key}); const noop=()=>{};
      const rich={source:{light:'pixel.png',dark:'pixel.png'},fallback:'pixel.png',tintColor:{light:'raycast-green',dark:'raycast-orange'},mask:Image.Mask.Circle};
      const actions=[
        React.createElement(Action,{key:'generic',title:'Generic',icon:Icon.Star,shortcut:shortcut('g'),onAction:noop}),
        React.createElement(Action.CopyToClipboard,{key:'copy',title:'Copy',content:'safe fixture text',icon:rich,shortcut:shortcut('c'),onCopy:noop}),
        React.createElement(Action.Open,{key:'open',title:'Open',target:'https://example.invalid/open',icon:Icon.Checkmark,shortcut:shortcut('o'),onOpen:noop}),
        React.createElement(Action.OpenWith,{key:'open-with',title:'Open With Custom',path:'assets/pixel.png',icon:Icon.Star,shortcut:shortcut('w'),onOpen:noop}),
        React.createElement(Action.ShowInFinder,{key:'finder',title:'Finder Custom',path:'assets/pixel.png',icon:Icon.Checkmark,shortcut:shortcut('f'),onShow:noop}),
        React.createElement(Action.Trash,{key:'trash',title:'Trash Custom',paths:['assets/pixel.png'],icon:Icon.Star,shortcut:shortcut('t'),onTrash:noop}),
        React.createElement(Action.OpenInBrowser,{key:'browser',title:'Browser',url:'https://example.invalid/',icon:Icon.Checkmark,shortcut:shortcut('b'),onOpen:noop}),
        React.createElement(Action.Paste,{key:'paste',title:'Paste',content:'safe fixture text',icon:Icon.Star,shortcut:shortcut('p'),onPaste:noop}),
        React.createElement(Action.Push,{key:'push',title:'Push',target:React.createElement(Detail,{markdown:'inert target'}),icon:Icon.Checkmark,shortcut:shortcut('u'),onPush:noop}),
        React.createElement(Action.SubmitForm,{key:'submit',title:'Submit',icon:Icon.Star,shortcut:shortcut('s'),onSubmit:noop}),
        React.createElement(Action.PickDate,{key:'date',title:'Pick Date',icon:Icon.Checkmark,shortcut:shortcut('d'),onChange:noop}),
        React.createElement(Action.PickDate,{key:'date-default',title:'Pick Date Default',shortcut:shortcut('1'),onChange:noop}),
        React.createElement(Action.OpenWith,{key:'open-with-default',title:'Open With Default',path:'assets/pixel.png',shortcut:shortcut('2'),onOpen:noop}),
        React.createElement(Action.ShowInFinder,{key:'finder-default',title:'Finder Default',path:'assets/pixel.png',shortcut:shortcut('3'),onShow:noop}),
        React.createElement(Action.Trash,{key:'trash-default',title:'Trash Default',paths:['assets/pixel.png'],shortcut:shortcut('4'),onTrash:noop})
      ];
      exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{id:'action-row',title:'Action Row',actions:React.createElement(ActionPanel,null,...actions)}));`
    new Script(source, { filename: 'browse.js' })
    writeFileSync(join(folder, 'browse.js'), source)
    await buildUserRaycast(runtime)
    const selected = install.prepare(folder, 'browse'); install.approve(selected.digest); install.enable()
    const startup = manager.start({ webContentsId: 87 }); pid = manager.childPid; if (pid) receipt = children.capture(pid)
    assert.ok(pid, 'The fixture child starts before projection assertions')
    t.diagnostic(`Owned action-image fixture process group: ${pid}`)
    await startup
    const ready = messages.find(message => message.type === 'ready')
    assert.ok(ready, JSON.stringify(messages))
    assert.equal(messages.some(message => message.type === 'native'), false, 'Rendering action icons must not invoke native callbacks')
    const actions: Node[] = []
    const collect = (node: Node): void => { if (node.type === 'raycast-action') actions.push(node); for (const child of node.children ?? []) if (typeof child !== 'string') collect(child) }
    collect(ready.root)
    assert.equal(actions.length, 15)
    const expected = [
      ['Generic', 'g', 'template'], ['Copy', 'c', 'raster'], ['Open', 'o', 'template'], ['Open With Custom', 'w', 'template'],
      ['Finder Custom', 'f', 'template'], ['Trash Custom', 't', 'template'], ['Browser', 'b', 'template'], ['Paste', 'p', 'template'],
      ['Push', 'u', 'template'], ['Submit', 's', 'template'], ['Pick Date', 'd', 'template'], ['Pick Date Default', '1', 'template'],
      ['Open With Default', '2', 'template'], ['Finder Default', '3', 'template'], ['Trash Default', '4', 'template'],
    ] as const
    assert.deepEqual(actions.map(node => node.props.title), expected.map(([title]) => title))
    for (let index = 0; index < actions.length; index++) {
      const props = actions[index]!.props, [title, key] = expected[index]!
      assert.equal(props.title, title)
      assert.equal(props.shortcut, JSON.stringify({ modifiers: ['cmd'], key }))
      assert.match(String(props.actionEventId), /^action-\d+$/u, `${title} has a private action handle`)
      for (const value of Object.values(props)) if (typeof value === 'string') assert.equal(value.includes(root), false, `${title} must not expose fixture paths`)
    }
    const custom = actions[1]!.props
    assert.equal(custom.iconLight, data); assert.equal(custom.iconDark, data)
    assert.equal(custom.iconFallbackLight, data); assert.equal(custom.iconFallbackDark, data)
    assert.equal(custom.iconMask, 'circle')
    assert.equal(custom.iconTintLight, 'raycast-green'); assert.equal(custom.iconTintDark, 'raycast-orange')
    assert.equal(custom.iconTintAdjustContrast, true)
    for (const index of [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]) {
      assert.equal(actions[index]!.props.iconRenderingLight, 'template', `${expected[index]![0]} light built-in template`)
      assert.equal(actions[index]!.props.iconRenderingDark, 'template', `${expected[index]![0]} dark built-in template`)
    }
    assert.equal(actions[11]!.props.iconFallbackRenderingLight, undefined, 'Default PickDate has no fabricated fallback')
    assert.equal(actions[12]!.props.iconFallbackRenderingLight, undefined, 'Default OpenWith has no fabricated fallback')
    assert.equal(actions[13]!.props.iconFallbackRenderingLight, undefined, 'Default Finder has no fabricated fallback')
    assert.equal(actions[14]!.props.iconFallbackRenderingLight, undefined, 'Default Trash has no fabricated fallback')
    for (const { props } of actions) assert.equal(Object.hasOwn(props, 'icon'), false, `${String(props.title)} must not forward the raw ImageLike prop`)
    assert.equal(JSON.stringify(ready.root).includes(root), false)
  } finally {
    await manager.close()
    if (receipt) { receipt.assertRetired(); t.diagnostic(`Retired SDK fixture child: ${receipt.pid}`) }
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false, 'The exact temporary fixture root is removed')
    t.diagnostic(`Removed SDK fixture root: ${basename(root)}`)
  }
})
