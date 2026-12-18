// Run from the repository root. This uses the real catalog and the restore
// function from Main, with a controlled clock and observable native handles.
import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'

const { UserRaycastInstallCatalog } = await import(pathToFileURL(resolve('src/user-raycast-catalog.ts')))
const { createUserRaycastDesktopMenus } = await import(pathToFileURL(resolve('src/user-raycast-desktop-menus.ts')))
const main = readFileSync('src/main.ts', 'utf8')
const from = main.indexOf('function restoreUserRaycastMenus(')
const end = main.indexOf('function destroyUserRaycastMenu(', from)
assert.ok(from > 0 && end > from)
const restore = '(' + stripTypeScriptTypes(main.slice(from, end)) + ')'
const turn = () => new Promise(resolve => setImmediate(resolve))
const tree = title => ({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title }, children: [] }] })

async function makeCatalog(t) {
  const root = mkdtempSync(join(tmpdir(), 'tl-menu-groups.noindex-'))
  const id = lstatSync(root)
  t.after(() => {
    const stat = lstatSync(root)
    assert.ok(stat.isDirectory() && id.dev === stat.dev && id.ino === stat.ino)
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
  })
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const source = join(root, 'source')
  mkdirSync(source)
  writeFileSync(join(source, 'icon.png'), readFileSync('assets/icon.png'))
  writeFileSync(join(source, 'run.js'), "throw Error('A saved menu cannot import this fixture')")
  for (let n = 0; n < 64; n++) {
    const name = 'schedule-menu-' + String(n).padStart(3, '0')
    writeFileSync(join(source, 'package.json'), JSON.stringify({
      name, author: 'Fixture', title: name, commands: [{ name: 'run', mode: 'menu-bar' }],
    }))
    const candidate = await catalog.prepare(source, 'run')
    const { install } = await catalog.approve(candidate.digest)
    install.enable()
    const launch = { arguments: {} }
    install.activateMenu('run', launch, candidate.digest)
    install.updateMenuButton(candidate.extensionId, 'run', candidate.digest, launch, tree(name))
  }
  const titles = [...catalog.iterateSavedMenuSnapshots()]
    .flatMap(row => row.snapshot?.records.map(r => r.button?.title) ?? [])
  assert.equal(titles.length, 64)
  return { catalog, titles }
}

async function checkBreak(t, { catalog, titles }, reason, stop) {
  const printed = [], handles = [], opens = [], errors = []
  const start = Promise.withResolvers(), release = Promise.withResolvers()
  const menus = createUserRaycastDesktopMenus({
    catalog,
    icon: bytes => bytes,
    open: async (_target, _saved, opening) => {
      opens.push(opening.signal)
      await release.promise
    },
    send: () => assert.fail(),
    onTracking: () => assert.fail(),
    onError: e => errors.push(e),
    createNative: (_, tracking) => {
      const handle = { tracking, closed: 0 }
      handles.push(handle)
      return {
        update(wire) {
          printed.push(JSON.parse(wire).title)
          if (printed.length === 8) start.resolve()
        },
        close() { handle.closed++ },
      }
    },
  })
  let syncs = 0
  const context = {
    userRaycastCatalog: catalog, userRaycastDesktopMenu: menus, quitting: false,
    userRaycastRefresh: { sync() { syncs++ } }, appendLog: (...args) => errors.push(args),
  }
  const pending = runInNewContext(restore, context)()
  try {
    await Promise.race([start.promise, pending])
    for (let i = 8; i < stop; i += 8) {
      assert.equal(printed.length, i)
      t.mock.timers.tick(8)
      await turn()
    }
    assert.equal(handles.length, 64)
    assert.deepEqual(printed, titles.slice(0, stop))
    assert.equal(syncs, 0)
    handles[stop].tracking(true)
    assert.equal(opens.length, 0)
    handles[stop - 1].tracking(true)
    assert.equal(opens.length, 1)
    assert.equal(opens[0].aborted, false)
    if (reason === 'quit') context.quitting = true
    if (reason === 'catalog replacement') context.userRaycastCatalog = {}
    if (reason === 'close') menus.close()
    for (let i = stop; i < 64; i += 8) {
      t.mock.timers.tick(8)
      await turn()
    }
    await pending
    const ok = reason === 'finish'
    assert.equal(syncs, ok ? 1 : 0)
    assert.equal(opens[0].aborted, !ok)
    assert.ok(handles.every(h => h.closed === (ok ? 0 : 1)))
    menus.close()
    assert.equal(opens[0].aborted, true)
    release.resolve()
    for (const h of handles) h.tracking(true)
    t.mock.timers.tick(500)
    await turn()
    assert.deepEqual(printed, titles.slice(0, ok ? 64 : stop))
    assert.equal(opens.length, 1)
    assert.ok(handles.every(h => h.closed === 1))
    assert.deepEqual(errors, [])
    t.diagnostic(reason + ' after ' + stop + ' updates passed')
  } finally {
    menus.close()
    release.resolve()
  }
}

test('Each of seven breaks allows Main to retire the original restore and abort an opening', async t => {
  const fixture = await makeCatalog(t)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const reason of ['quit', 'catalog replacement', 'close', 'finish']) {
    for (let stop = 8; stop <= 56; stop += 8) await checkBreak(t, fixture, reason, stop)
  }
})
