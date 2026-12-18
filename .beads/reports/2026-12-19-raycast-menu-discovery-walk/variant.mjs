import { registerHooks } from 'node:module'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { trialSchedule } from '../2026-12-19-raycast-menu-first-timer/first.mjs'

const hash = value => createHash('sha256').update(value).digest('hex')
function change(source,from,to) {
  assert.equal(source.split(from).length,2)
  return source.replace(from,to)
}
export async function loadVariant(native,delay) {
  assert.ok([0,1].includes(delay))
  const suffix = '?check=' + Number(native) + '-' + delay
  const path = name => pathToFileURL(resolve('src/user-raycast-' + name + '.ts')).href + suffix
  const catalog = path('catalog'), menus = path('desktop-menus')
  const hook = registerHooks({ load(url,context,next) {
    const loaded = next(url,context)
    if (url !== catalog && url !== menus) return loaded
    let source = String(loaded.source)
    assert.equal(hash(source),url === catalog ? '19600ae1dae7c6e4796d8d8e869c9f5633ed65f3372ba936b2c5d8a5c91f8a6d' :
      '2a65f3c74081cf06ce1fc757fe3828cd691e65d4ae7f92ffb86f2b7aa30d99d5')
    if (url === menus && delay) source = trialSchedule(source,delay)
    if (native) source = url === catalog ? passWalk(source) : requestWalk(source)
    return { ...loaded, source }
  } })
  try {
    const { UserRaycastInstallCatalog:MenuCatalog } = await import(catalog)
    const { createUserRaycastDesktopMenus:createMenus } = await import(menus)
    return { MenuCatalog, createMenus }
  } finally { hook.deregister() }
}

function passWalk(source) {
  const head = 'async discoverSavedMenuGroup(ids: readonly string[], readBatch: UserRaycastSavedMenuBatchReader, isCurrent: () => boolean'
  return change(change(source,head + ')',head + ', walk?: SavedMenuDirectoryWalk)'),
    'await this.prepareMenuScan(ids, readBatch, isCurrent)', 'await this.prepareMenuScan(ids, readBatch, isCurrent, walk)')
}

function requestWalk(source) {
  source = change(source, 'async function* discover(current: () => boolean)',
    'async function* discover(current: () => boolean, getWalk: () => SavedMenuDirectoryWalk | undefined)')
  source = change(source,'discoverSavedMenuGroup(ids, options.readDiscoveryBatch, current)',
    'discoverSavedMenuGroup(ids, options.readDiscoveryBatch, current, ids.length > 1 ? getWalk() : undefined)')
  source = change(source,'for await (const item of discover(current))',`let resolved = false, walkHelper: SavedMenuDirectoryWalk | undefined
      const getWalk = () => {
        if (!resolved) { walkHelper = options.getSavedMenuDirectoryWalk?.(); resolved = true }
        return walkHelper
      }
      for await (const item of discover(current, getWalk))`)
  return change(source, 'byInstallation.size > 1 ? options.getSavedMenuDirectoryWalk?.()', 'byInstallation.size > 1 ? getWalk()')
}
