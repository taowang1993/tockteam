// Headless endurance check. The catalog, file reader, folder walk and controllers
// are real. Native status items and command dispatch are deliberately simulated.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { join, resolve } from 'node:path'
import { setImmediate as tick, setTimeout as sleep } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'
import { actions, all, scenarios, neighbor, check } from './cases.mjs'
import { trialSchedule } from '../2026-12-19-raycast-menu-first-timer/first.mjs'

const [parent, binary, mode, stopText] = process.argv.slice(2)
assert.ok((mode === 'pilot' || mode === 'overnight') && typeof global.gc === 'function')
assert.equal(realpathSync(parent),parent)
assert.equal(lstatSync(parent).uid,process.getuid())
assert.deepEqual(readdirSync(parent),[])
const bridge = createHash('sha256').update(readFileSync(binary)).digest('hex')
assert.equal(bridge,'da3b470046466ee32757b807f238cb3028bd41bb0d845c6bb095d8d3f34ddc1e')
const addon = createRequire(import.meta.url)(binary)
assert.equal(addon.abiVersion,6)
const moduleURL = name => pathToFileURL(resolve('src/user-raycast-' + name + '.ts')).href
const { UserRaycastInstallCatalog } = await import(moduleURL('catalog'))
const entry = moduleURL('desktop-menus')
const original = await import(entry)
const variant = entry + '?delay=1'
const hook = registerHooks({ load(url, context, next) {
  const result = next(url, context)
  return url === variant ? { ...result, source: trialSchedule(String(result.source),1) } : result
} })
const trial = await import(variant)
hook.deregister()
assert.notEqual(original.createUserRaycastDesktopMenus,trial.createUserRaycastDesktopMenus)

// Use a known empty legacy directory so only the 64 keyed installs have possible state.
mkdirSync(join(parent,'legacy'),{ mode:0o700 })
const catalog = new UserRaycastInstallCatalog({root:join(parent,'catalog'),legacyRoot:join(parent,'legacy')})
const icon = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+Xq9sAAAAASUVORK5CYII=','base64')
const command = 'bench'
const tree = (title, children=[]) => ({ type:'root', props:{}, children:[
  { type:'raycast-menu-bar', props:{ title, icon:'Circle' }, children }
] })
function writeButton({ install, extensionId, digest, launch }, title) {
  install.updateMenuButton(extensionId,command,digest,launch,tree(title))
}
function activate(row) {
  row.install.activateMenu(command,row.launch,row.digest)
  writeButton(row,row.title)
}
async function seed() {
  const source = join(parent,'source')
  mkdirSync(source,{ mode:0o700 })
  writeFileSync(join(source,'icon.png'),icon)
  writeFileSync(join(source,'bench.js'),'throw Error("Fixture must never run")')
  const commands = [{ name:command, title:'Benchmark Command', mode:'menu-bar',
    arguments:[{ name:'query', type:'text', required:true }] }]
  const byId = new Map()
  for (const i of all) {
    const name = 'benchmark-' + String(i).padStart(3,'0')
    writeFileSync(join(source,'package.json'),JSON.stringify({ name, title:'Benchmark ' + i, author:'Fixture Author', commands }))
    const { digest, extensionId } = await catalog.prepare(source,command)
    const { id, install } = await catalog.approve(digest)
    install.enable()
    byId.set(id,{ install, extensionId, digest, launch:{ launchType:'userInitiated', arguments:{ query:'Synthetic query 李 ' + name } } })
  }
  assert.equal(byId.size,64)
  const rows = [...byId.values()]
  for (let i = 0; i < rows.length; i++) activate({ ...rows[i], title:'Seed ' + i })
  const ids = [...catalog.savedMenuDiscoveryGroups()].flat()
  assert.deepEqual(new Set(ids),new Set(byId.keys()))
  assert.equal(ids.length,64)
  return ids.map((id,i) => {
    const row = { ...byId.get(id), title:'Saved ' + i }
    writeButton(row,row.title)
    return row
  })
}
const roster = await seed()

// Interrupt only at a real gap in the schedule. The first possible gap is the
// microtask after all controllers are reserved. Later gaps follow a full group.
async function exercise(task) {
  const { index, action, delay } = task
  const at = index - index%8, target = roster[index], removed = roster[neighbor(index)]
  const { createUserRaycastDesktopMenus } = delay ? trial : original
  const handles = [], errors = [], opens = [], updates = [], tracking = []
  let current = true, armed = true, changed = false, pending, failure
  let reads = 0, joins = 0, walks = 0, attempts = 0, retried = false
  const read = jobs => {
    assert.equal(jobs.length,8)
    assert.equal(joins,reads,'Only one native group may be active')
    const join = addon.startSavedMenuBatch(jobs)
    reads++
    assert.equal(typeof join.ready,'function')
    return Object.assign(() => {
      joins++
      return join()
    }, { ready:() => join.ready() })
  }
  const menus = createUserRaycastDesktopMenus({
    catalog, readDiscoveryBatch:read, readSavedMenuBatch:read,
    getSavedMenuDirectoryWalk:() => path => { walks++; return addon.walkSavedMenuDirectory(path) },
    icon:bytes => bytes,
    onError:error => errors.push(error.message),
    send:() => errors.push('unexpected dispatch'),
    onTracking:(_owner,id,open) => tracking.push([id,open]),
    open:async (destination, saved, opening) => { opens.push({ destination, saved, opening }) },
    createNative(_click,track) {
      const id = handles.length
      const h = { track, closed:false, closes:0 }
      handles.push(h)
      if (id === 63 && at === 0) arm()
      return {
        update(wire) {
          if (h.closed) errors.push('write after close')
          const { title } = JSON.parse(wire)
          updates.push(/^Saved [0-9]+$/.test(title) ? Number(title.slice(6)) : title)
          if (updates.length === at) arm()
        },
        close() {
          h.closes++
          if (h.closed) errors.push('duplicate close')
          if (id === index && task.action === 'retry' && changed && !retried) {
            retried = true
            throw Error('Injected close failure')
          }
          h.closed = true
        }
      }
    }
  })
  function arm() {
    if (!armed) return
    armed = false
    queueMicrotask(() => {
      try {
        assert.equal(handles.length,64)
        assert.deepEqual(updates,all.slice(0,at))
        assert.equal(reads,16)
        assert.equal(joins,reads)
        // Interacting with a reserved but unpublished button cannot run a command.
        handles[index].track(true)
        handles[index].track(false)
        assert.deepEqual(opens,[])
        changed = true
        switch (action) {
          case 'edit':
            writeButton(target,'Edited ' + index)
            removed.install.deactivateMenu(command,removed.digest)
            break
          case 'launch':
            activate({ ...target, launch:{ arguments:{ query:'New launch ' + index } } })
            break
          case 'disable': target.install.disable(); break
          case 'retire': case 'retry': current = false; break
          case 'close': menus.close(); break
          case 'replace': pending = restore(); break
          case 'adopt': {
            const root = tree('Live ' + index,[{ type:'raycast-menu-item', props:{ title:'Run', actionEventId:'action-1' }, children:[] }])
            const { install, extensionId, digest, launch } = target
            menus.accept({ webContentsId:31 },{ type:'ready', extensionId, sessionId:'active',
              revision:1, root },{ install, digest, launch, command })
            menus.close('unrelated')
            break
          }
        }
      } catch (error) { current = false; failure = error }
    })
  }
  const restore = () => { attempts++; return menus.restore(() => current) }
  const surviving = () => handles.flatMap((h,i) => h.closed ? [] : [i])
  function verifyClosed() {
    assert.deepEqual(surviving(),[])
    for (const [i,h] of handles.entries()) {
      assert.equal(h.closes,retried && i === index ? 2 : 1)
      h.track(true)
      h.track(false)
    }
    assert.deepEqual([opens,errors,tracking],[[],[],[]])
    assert.equal(joins,reads)
    assert.equal(reads,16*attempts)
  }
  function probe(i, pos, title) {
    const item = handles[i]
    item.track(true)
    item.track(true)
    assert.equal(opens.length,1)
    const { saved, destination, opening } = opens.pop()
    assert.equal(saved.button.title,title)
    assert.equal(saved.digest,roster[pos].digest)
    assert.deepEqual(saved.launch,roster[pos].launch)
    assert.ok(destination.install.sameInstallation(roster[pos].install))
    assert.equal(opening.signal.aborted,false)
    item.track(false)
    assert.equal(opening.signal.aborted,true)
  }
  try {
    const start = performance.now()
    let restored
    try { restored = await restore() }
    catch (error) {
      assert.equal(action,'retry')
      assert.equal(error.message,'Injected close failure')
      restored = 'retry'
    }
    if (failure) throw failure
    assert.ok(changed)
    if (pending) assert.equal(await pending,true)
    const interruptedMs = performance.now() - start
    check(task,{ restored, updates, surviving:surviving() })
    assert.equal(retried,action === 'retry')
    assert.deepEqual([opens,errors,tracking],[[],[],[]])
    if (action === 'edit') {
      handles[neighbor(index)].track(true)
      assert.deepEqual(opens,[])
      probe(index,index,'Edited ' + index)
    }
    if (action === 'replace') probe(64+index,index,target.title)
    if (action === 'retry') {
      handles[index].track(true)
      assert.deepEqual(opens,[])
    }
    menus.close()
    verifyClosed()
    if (action === 'edit') { writeButton(target,target.title); activate(removed) }
    if (action === 'launch') activate(target)
    if (action === 'disable') target.install.enable()
    current = true
    const first = handles.length, before = updates.length
    const recoverAt = performance.now()
    assert.equal(await restore(),true)
    const recoveredMs = performance.now() - recoverAt
    assert.deepEqual(updates.slice(before),all)
    assert.deepEqual(surviving(),all.map(i=>first+i))
    probe(first+index,index,target.title)
    menus.close()
    menus.close()
    verifyClosed()
    return { interruptedMs, recoveredMs, reads, joins, walks, attempts, reserved:handles.length, updates:updates.length }
  } finally {
    menus.close()
    if (pending) await Promise.allSettled([pending])
  }
}

function record(event, data) {
  console.log(JSON.stringify({ event, at:new Date().toISOString(), ...data }))
}

async function sample(completed) {
  // Measure between restores and outside the timings. Collect only at checkpoints.
  await tick()
  global.gc()
  await tick()
  global.gc()
  const { rss, heapUsed, external, arrayBuffers } = process.memoryUsage()
  const resources = process.getActiveResourcesInfo().sort()
  const files = readdirSync('/dev/fd').length
  assert.ok(!resources.some(x => ['Timeout','Immediate'].includes(x)))
  record('checkpoint',{ completed, rss, heapUsed, external, arrayBuffers, files, resources })
}

const tasks = mode === 'overnight' ? scenarios() : actions.flatMap(action => [
  { action, delay:1, index:7 }, { action, delay:0, index:8 }, { action, delay:1, index:63 }
])
const until = Number(stopText)
const start = Date.now()
const pace = mode === 'pilot' ? 0 : (until-start)/(tasks.length-1)
if (mode === 'overnight') assert.ok(pace >= 1000 && pace <= 45000)
record('start',{ pid:process.pid, mode, pace, bridge, count:tasks.length })
await sample(0)
for (const [sequence,task] of tasks.entries()) {
  const next = start + sequence*pace
  if (next > Date.now()) await sleep(next-Date.now())
  const lag = Date.now() - next
  record('begin',{ sequence, ...task })
  const row = await exercise(task)
  record('pass',{ sequence, lag, ...row })
  if ((sequence+1) % (mode === 'pilot' ? 6 : 30) === 0) await sample(sequence+1)
}
record('done',{ count:tasks.length, elapsedMs:Date.now()-start })
