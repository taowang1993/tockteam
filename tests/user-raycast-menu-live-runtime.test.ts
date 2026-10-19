import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

type ProjectedNode = { type: string; props: Record<string, unknown>; children: ProjectedNode[] }
const nodes = (root: unknown): ProjectedNode[] => {
  const found: ProjectedNode[] = []
  const visit = (value: unknown): void => {
    if (!value || typeof value !== 'object') return
    const node = value as ProjectedNode
    if (typeof node.type === 'string' && node.props && Array.isArray(node.children)) {
      found.push(node)
      for (const child of node.children) visit(child)
    }
  }
  visit(root)
  return found
}
const waitUntil = async (predicate: () => boolean, label: string): Promise<void> => {
  const deadline = Date.now() + 5000
  while (!predicate()) {
    if (Date.now() >= deadline) throw new Error(`Timed out waiting for ${label}`)
    await delay(10)
  }
}

test('a tracked menu keeps settled rows through loading, then applies fresh rows and callbacks', { timeout: 20000 }, async t => {
  const module = `exports.default=()=>{
    const[phase,setPhase]=React.useState(0),[loading,setLoading]=React.useState(false)
    const advance=async event=>{await api.updateCommandMetadata({subtitle:'Original closure '+phase+' '+event.type});setLoading(true);setTimeout(()=>{setPhase(1);setLoading(false)},35)}
    const root={title:phase?'Fresh Menu':'Original Menu',tooltip:phase?'Fresh Help':'Original Help',icon:phase?api.Icon.Star:api.Icon.Clock,isLoading:loading}
    if(loading)return React.createElement(api.MenuBarExtra,root,null)
    if(!phase)return React.createElement(api.MenuBarExtra,root,
      React.createElement(api.MenuBarExtra.Item,{title:'Advance',subtitle:'Original Subtitle',tooltip:'Original Row Help',shortcut:{modifiers:['cmd'],key:'r'},icon:api.Icon.Clock,onAction:advance}),
      React.createElement(api.MenuBarExtra.Item,{title:'Removed Row',onAction:()=>api.updateCommandMetadata({subtitle:'Removed callback ran'})}))
    return React.createElement(api.MenuBarExtra,root,
      React.createElement(api.MenuBarExtra.Item,{title:'Added Row',subtitle:'New First',icon:api.Icon.Star}),
      React.createElement(api.MenuBarExtra.Submenu,{title:'Fresh Group',tooltip:'Fresh Group Help'},
        React.createElement(api.MenuBarExtra.Item,{title:'Fresh Action',subtitle:'Fresh Subtitle',tooltip:'Fresh Row Help',shortcut:{modifiers:['cmd','shift'],key:'f'},icon:api.Icon.Star,onAction:event=>api.updateCommandMetadata({subtitle:'Fresh closure '+phase+' '+event.type})})))
  }`
  const f = await commandOwnerFixture(t, module, 'menu-bar', {}, 'menu-live-runtime')
  try {
    await f.open()
    await f.ready()
    const original = f.menuSnapshots.at(-1)!
    assert.equal(original.title, 'Original Menu')
    assert.equal(original.tooltip, 'Original Help')
    const advance = original.rows.find(row => row.title === 'Advance')!
    const removed = original.rows.find(row => row.title === 'Removed Row')!
    assert.ok(advance.eventId); assert.ok(removed.eventId)
    assert.equal(advance.subtitle, 'Original Subtitle')
    assert.equal(advance.tooltip, 'Original Row Help')
    assert.equal(advance.key, 'r')

    f.menuTracking(true)
    f.menuClick(original.generation, advance.eventId, 'left-click')
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Original closure 0 left-click')
    const loading = await f.waitRuntime(message => message.type === 'patch'
      && (message.root as ProjectedNode).children[0]?.props.isLoading === true
      && (message.root as ProjectedNode).children[0]?.children.length === 0)
    assert.equal(loading.type, 'patch', 'the loading render clears its current row tree')
    const held = f.menuSnapshots.at(-1)!
    assert.notEqual(held.generation, original.generation, 'loading publishes a fresh inert snapshot generation')
    assert.deepEqual(held.rows.map(row => row.title), original.rows.map(row => row.title))

    const settled = await f.waitRuntime(message => message.type === 'patch'
      && (message.root as ProjectedNode).children[0]?.props.title === 'Fresh Menu'
      && nodes(message.root).some(node => node.type === 'raycast-menu-item' && node.props.title === 'Fresh Action'))
    assert.equal(settled.type, 'patch')
    const fresh = f.menuSnapshots.at(-1)!
    assert.notEqual(fresh.generation, original.generation)
    assert.equal(fresh.title, 'Fresh Menu')
    assert.equal(fresh.tooltip, 'Fresh Help')
    assert.notEqual(fresh.symbol, original.symbol)
    assert.deepEqual(fresh.rows.map(row => row.title), ['Added Row', 'Fresh Group'], 'the fresh tree reorders and replaces rows with a submenu')
    const group = fresh.rows.find(row => row.title === 'Fresh Group')!
    const freshAction = group.children.find(row => row.title === 'Fresh Action')!
    assert.equal(freshAction.subtitle, 'Fresh Subtitle')
    assert.equal(freshAction.tooltip, 'Fresh Row Help')
    assert.equal(freshAction.key, 'f')
    assert.equal(freshAction.modifiers, 9)
    assert.ok(freshAction.symbol)

    const priorMetadataCount = f.runtimeMessages.filter(message => message.type === 'metadata').length
    f.menuClick(original.generation, removed.eventId, 'right-click')
    await delay(50)
    assert.equal(f.runtimeMessages.filter(message => message.type === 'metadata').length, priorMetadataCount,
      'an old generation and removed callback cannot run after the fresh tree is published')

    f.menuClick(fresh.generation, freshAction.eventId, 'right-click')
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Fresh closure 1 right-click')
    await delay(130)
    assert.equal(f.owner.liveCommandCount, 1, 'native tracking keeps the changing menu runtime alive')
    assert.deepEqual(f.errors, [])
    assert.equal(f.nativeCalls(), 0)

    f.menuTracking(false)
    await waitUntil(() => f.owner.liveCommandCount === 0, 'tracked menu idle retirement')
  } finally {
    f.menuTracking(false)
    await f.owner.close()
  }
})
