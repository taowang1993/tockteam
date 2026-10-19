import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import { TOCKTEAM_SKINS } from '../plugins/skins/src/skins.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]

test('a public first-party command exposes frozen dynamic Brown and projects it through existing icon and accessory paths', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `
    const {Color,Icon,List}=api;
    exports.default=()=>{
      if(!Color.Brown||typeof Color.Brown!=='object')throw Error('Missing Dynamic Brown');
      if(!Object.isFrozen(Color)||!Object.isFrozen(Color.Brown))throw Error('Mutable Color Namespace');
      if(Color.Blue!=='raycast-blue'||Object.keys(Color).length!==10)throw Error('Changed Literal Colors');
      return React.createElement(List,null,React.createElement(List.Item,{title:'Brown',
        icon:{source:Icon.Circle,tintColor:Color.Brown},accessories:[{tag:{value:'Brown Tag',color:Color.Brown}}]
      }));
    };
  `)
  await f.open()
  const frame = await f.ready(), tree = nodes(frame.root as Node)
  const item = tree.find(node => node.type === 'raycast-list-item')!
  const accessory = tree.find(node => node.type === 'raycast-list-accessory')!
  assert.ok(item); assert.ok(accessory)
  assert.equal(item.props.iconTintLight, 'brown'); assert.equal(item.props.iconTintDark, 'brown')
  assert.equal(item.props.iconTintAdjustContrast, true)
  assert.equal(accessory.props.colorLight, 'brown'); assert.equal(accessory.props.colorDark, 'brown')
  assert.equal(accessory.props.colorAdjustContrast, true); assert.equal(accessory.props.value, 'Brown Tag')
  const brown = { light: String(item.props.iconTintLight), dark: String(item.props.iconTintDark) }
  const appearances = [
    ...(['light', 'dark'] as const).map(mode => ({ mode, skinId: null })),
    ...TOCKTEAM_SKINS.flatMap(skin => (['light', 'dark'] as const).map(mode => ({ mode, skinId: skin.id }))),
  ]
  for (const { mode, skinId } of appearances) {
    const theme = { mode, skinId, revision: 1 }
    assert.equal(userRaycastImageTint({ ...brown, adjustContrast: false }, theme), '#a52a2aff')
    const adjusted = userRaycastImageTint(brown, theme)!
    assert.match(adjusted, /^#[0-9a-f]{8}$/u)
    assert.ok(Number.parseInt(adjusted.slice(1, 3), 16) > Number.parseInt(adjusted.slice(3, 5), 16), 'Brown retains its red-leading hue')
    assert.equal(adjusted.slice(3, 5), adjusted.slice(5, 7), 'Equal green and blue channels remain equal during contrast adjustment')
  }
  assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  await f.owner.close()
})
