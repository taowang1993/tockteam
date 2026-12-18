import test from 'node:test'
import assert from 'node:assert/strict'
import { loadVariant } from './variant.mjs'

const { MenuCatalog, createMenus } = await loadVariant(true,0)

function fixture(t, groups, supplied) {
  const catalog = Object.create(MenuCatalog.prototype)
  const helper = path => { throw Error('Refused ' + path) }
  let resolutions = 0, fail = false, active = true, final = 0
  const checks = [], updates = [], errors = []
  const reader = () => { throw Error('Unexpected batch') }
  const snapshot = id => ({
    enabled:true, candidate:{ digest:id }, icon:Buffer.from('89504e470d0a1a0a0000000d494844520000000100000001','hex'),
    records:[{ command:'bench', digest:id, launch:{}, button:{ title:'Menu ' + id, icon:'Circle', tooltip:'' } }]
  })
  catalog.savedMenuDiscoveryGroups = function* () { yield* groups }
  catalog.installation = id => ({ id, sameInstallation:other => id === other.id })
  catalog.prepareMenuScan = (ids,read,current,walk) => {
    assert.equal(read,reader)
    checks.push(walk)
    if (fail) walk?.('discovery')
    return visit => ids.every(id=>visit(id,snapshot(id)))
  }
  catalog.prepareFinalSavedMenuSnapshots = (ids,read,current,walk) => {
    final++
    return catalog.prepareMenuScan(ids,read,current,walk)
  }
  const menus = createMenus({ catalog, readSavedMenuBatch:reader, readDiscoveryBatch:reader,
    getSavedMenuDirectoryWalk:() => { resolutions++; return supplied ? helper : undefined },
    createNative:() => ({ update:wire=>updates.push(JSON.parse(wire).title), close(){} }),
    icon:bytes=>bytes, onError:error=>errors.push(error.message)
  })
  t.after(()=>{ menus.close(); assert.deepEqual(errors,[]) })
  return { checks, updates, helper, stats:()=>[resolutions,final],
    restore:()=>menus.restore(()=>active), close:()=>menus.close(), refuse:()=>{fail=true}, cancel:()=>{active=false} }
}

const groups = [['a','b'], ['c','d']]
test('Resolve the optional walk once across all grouped reads, and again on the next restore', async t => {
  const f = fixture(t,groups,true)
  for (let i = 1; i <= 2; i++) {
    assert.equal(await f.restore(),true)
    assert.deepEqual(f.checks,Array(3*i).fill(f.helper))
    assert.deepEqual(f.stats(),[i,i])
    assert.equal(f.updates.length,4*i)
    f.close()
  }
})
test('Skip the helper for singletons and use it on the grouped final pass', async t => {
  const f = fixture(t,[['legacy'],['a','b'],['last']],true)
  assert.equal(await f.restore(),true)
  assert.deepEqual(f.checks,[undefined,f.helper,undefined,f.helper])
  assert.deepEqual(f.stats(),[1,1])
  assert.deepEqual(f.updates,['Menu legacy','Menu a','Menu b','Menu last'])
})
test('A single installation keeps its existing route',async t=>{
  const f = fixture(t,[['only']],true)
  assert.equal(await f.restore(),true)
  assert.deepEqual(f.checks,[undefined,undefined])
  assert.deepEqual(f.stats(),[0,1])
})
test('An absent helper keeps all checks on the original route',async t=>{
  const f = fixture(t,groups,false)
  assert.equal(await f.restore(),true)
  assert.deepEqual(f.checks,[undefined,undefined,undefined])
  assert.deepEqual(f.stats(),[1,1])
})
test('A discovery refusal stops before final validation or drawing',async t=>{
  const f = fixture(t,groups,true)
  f.refuse()
  await assert.rejects(f.restore(),/Refused discovery/)
  assert.deepEqual(f.updates,[])
  assert.deepEqual(f.stats(),[1,0])
})
test('Cancellation before discovery performs no work',async t=>{
  const f = fixture(t,groups,true)
  f.cancel()
  assert.equal(await f.restore(),false)
  assert.deepEqual(f.checks,[])
  assert.deepEqual(f.stats(),[0,0])
})
