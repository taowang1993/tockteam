import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Script } from 'node:vm'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle, fingerprintMacBundleFile } from './raycast-private-bundle.mjs'

const writer = { name: 'save', title: 'Save SDK Storage Fixture', work: 'saveValues' }
const reader = { name: 'inspect', title: 'Inspect SDK Storage Fixture', work: 'readValues' }
const peer = { name: 'inspect', title: 'Inspect Peer Storage Fixture', work: 'peerValues' }
const oldValues = { legacy: 'Legacy Record', empty: '' }
const localValues = { legacy: oldValues.legacy, flag: false, count: 0, text: 'Offline Café' }
const peerLocal = { flag: true, text: 'Peer Record' }
const cacheValue = 'New Cache Record'
const title = {
  saved: 'Storage Values Saved', read: 'Storage Values Read', cleared: 'Capacity and Clear Verified',
  newPeer: 'Peer Storage Started Empty', oldPeer: 'Peer Storage Reopened', failure: 'Storage Fixture Failed',
}
const clearLabel = 'Verify Capacity and Clear'
const keyHash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')

function commandSource(extension, command) {
  return `const assert = require('node:assert/strict')
const { join } = require('node:path')
const React = require('react')
const { Action, ActionPanel, Cache, Detail, LocalStorage, environment, allLocalStorageItems,
  clearLocalStorage, getLocalStorageItem, removeLocalStorageItem, setLocalStorageItem } = require('@raycast/api')
global.fetch = () => { throw Error('Network prohibited in the storage fixture') }
const h = React.createElement
const title = ${JSON.stringify(title)}
const legacy = ${JSON.stringify(oldValues)}
const expected = ${JSON.stringify(localValues)}
const peerLocal = ${JSON.stringify(peerLocal)}
const cacheValue = ${JSON.stringify(cacheValue)}
assert.equal(environment.extensionName, ${JSON.stringify(extension)})
assert.equal(environment.entryPointName, ${JSON.stringify(command.name)})
const root = join(environment.supportPath, Cache.STORAGE_DIRECTORY_NAME)
const customDirectory = join(root, 'custom')
const commandCache = () => new Cache({ namespace: environment.entryPointName })
const limitedCache = () => new Cache({ namespace: 'capacity', capacity: 4 })
const defaultCache = () => new Cache()
const customCache = () => new Cache({ directory: customDirectory })
const sharedNamed = () => new Cache({ namespace: 'fixture-neighbor' })

async function saveValues() {
  const cache = defaultCache()
  assert.deepEqual(await allLocalStorageItems(), legacy)
  assert.equal(await getLocalStorageItem('legacy'), legacy.legacy)
  assert.equal(cache.get('legacy'), legacy.legacy)
  assert.equal(new Cache({ namespace: 'legacy-scope' }).get('archived'), 'Legacy Named Record')
  assert.equal(cache.storageDirectory, join(root, 'default'))
  assert.throws(() => new Cache({ directory: environment.supportPath }), /Invalid Cache Directory/u)
  cache.set('legacy', cacheValue)
  assert.equal(await LocalStorage.getItem('legacy'), legacy.legacy)
  await LocalStorage.setItem('flag', false)
  await setLocalStorageItem('count', 0)
  await LocalStorage.setItem('text', expected.text)
  await removeLocalStorageItem('empty')
  assert.equal(await LocalStorage.getItem('empty'), undefined)
  const detached = await LocalStorage.allItems()
  assert.deepEqual(detached, expected)
  detached.flag = true
  assert.equal(await getLocalStorageItem('flag'), false)

  const notices = new Cache({ namespace: 'fixture-notices' }), events = []
  assert.equal(notices.isEmpty, true)
  sharedNamed().set('empty', 'Neighbor Record')
  const unsubscribe = notices.subscribe((key, value) => {
    if (key !== undefined) assert.equal(notices.get(key), value)
    events.push([key, value])
  })
  try {
    notices.set('empty', '')
    assert.equal(notices.has('empty'), true)
    assert.equal(notices.isEmpty, false)
    assert.equal(notices.get('empty'), '')
    assert.equal(notices.remove('empty'), true)
    assert.equal(notices.remove('empty'), false)
    notices.set('quiet', 'Quiet Record')
    notices.clear({ notifySubscribers: false })
    assert.equal(notices.isEmpty, true)
    notices.set('loud', 'Loud Record')
    notices.clear()
  } finally { unsubscribe() }
  notices.set('retired', 'Unobserved Record')
  notices.clear({ notifySubscribers: false })
  assert.deepEqual(events, [['empty', ''], ['empty', undefined], ['quiet', 'Quiet Record'], ['loud', 'Loud Record'], [undefined, undefined]])
  assert.equal(sharedNamed().get('empty'), 'Neighbor Record')

  const custom = customCache()
  assert.equal(custom.storageDirectory, join(customDirectory, 'default'))
  assert.equal(custom.get('legacy'), undefined)
  custom.set('private', 'Custom Record')
  assert.equal(cache.get('private'), undefined)
  commandCache().set('entry', 'Writer Record')
  const limited = limitedCache()
  limited.set('a', 'A')
  limited.set('b', 'B')
  assert.equal(limited.get('a'), 'A')
  return display(title.saved, await LocalStorage.allItems(), cache.get('legacy'), ['Cache Events', String(events.length)])
}

async function readValues() {
  const local = await allLocalStorageItems(), cache = defaultCache()
  assert.deepEqual(local, expected)
  assert.equal(cache.get('legacy'), cacheValue)
  assert.equal(sharedNamed().get('empty'), 'Neighbor Record')
  assert.equal(customCache().get('private'), 'Custom Record')
  assert.equal(commandCache().has('entry'), false)
  assert.equal(commandCache().isEmpty, true)
  assert.equal(new Cache({ namespace: 'save' }).get('entry'), 'Writer Record')
  return display(title.read, local, cache.get('legacy'), ['Command Namespace', 'Reader Empty'])
}

async function verifyCapacityAndClear() {
  const limited = limitedCache()
  assert.ok(limited.has('a') && limited.has('b') && !limited.has('c'))
  limited.set('c', 'C')
  assert.equal(limited.has('b'), false)
  assert.equal(limited.get('a'), 'A')
  assert.equal(limited.get('c'), 'C')
  assert.throws(() => limited.set('over', 'Limit'), /exceeds its logical or encoded capacity/u)
  await clearLocalStorage()
  const local = await LocalStorage.allItems()
  assert.deepEqual(local, {})
  assert.equal(await getLocalStorageItem('flag'), undefined)
  const cache = defaultCache().get('legacy')
  assert.equal(cache, cacheValue)
  assert.equal(customCache().get('private'), 'Custom Record')
  return display(title.cleared, local, cache, ['Evicted Cache Key', 'b'])
}

async function peerValues() {
  const previous = await LocalStorage.allItems(), cache = defaultCache()
  const empty = Object.keys(previous).length === 0
  if (empty) {
    assert.equal(cache.isEmpty, true)
    assert.equal(cache.get('legacy'), undefined)
    await setLocalStorageItem('flag', peerLocal.flag)
    await LocalStorage.setItem('text', peerLocal.text)
    cache.set('legacy', 'Peer Cache Record')
  } else assert.deepEqual(previous, peerLocal)
  const local = await LocalStorage.allItems()
  assert.deepEqual(local, peerLocal)
  assert.equal(cache.get('legacy'), 'Peer Cache Record')
  return display(empty ? title.newPeer : title.oldPeer, local, cache.get('legacy'))
}

function display(heading, local, cache, extra) {
  const fields = [['Local Flag', String(local.flag)], ['Local Count', String(local.count)],
    ['Local Text', local.text ?? 'Empty'], ['Legacy Local Value', local.legacy ?? 'Empty'], ['Default Cache', cache]]
  if (extra) fields.push(extra)
  return { heading, fields }
}
exports.default = function StorageFixture() {
  const [result, setResult] = React.useState({ heading: 'Reading SDK Storage', fields: [] })
  const failure = error => setResult({ heading: title.failure, fields: [['Check Result', String(error.message).replaceAll(environment.supportPath, '[Fixture]').slice(0, 160)]] })
  React.useEffect(() => { void ${command.work}().then(setResult, failure) }, [])
  const actions = ${command === reader} && result.heading === title.read ? h(ActionPanel, null, h(Action, {
    title: ${JSON.stringify(clearLabel)}, onAction: async () => { await verifyCapacityAndClear().then(setResult, failure) },
  })) : undefined
  const metadata = h(Detail.Metadata, null, ...result.fields.map(([label, text]) => h(Detail.Metadata.Label, { key: label, title: label, text })))
  return h(Detail, { markdown: '# ' + result.heading, metadata, actions })
}
`
}

function assertPrivateDirectory(path) {
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o077) === 0)
  assert.equal(realpathSync(path), path)
}

export async function prepareSdkStorageProof(fixture, userData) {
  assert.equal(userData, join(dirname(fixture), 'user-data'))
  for (const path of [dirname(fixture), fixture, userData]) assertPrivateDirectory(path)
  assert.deepEqual(readdirSync(fixture), [])
  assert.ok(readdirSync(userData).every(name => name === 'skins.json'), 'Storage proof requires a fresh private profile')
  const launcher = join(userData, 'launcher')
  mkdirSync(launcher, { mode: 0o700 })
  const catalog = new UserRaycastInstallCatalog({ root: join(launcher, 'user-raycast-catalog'), legacyRoot: join(launcher, 'user-raycast-install') })
  const prepare = async (extensionId, commands) => {
    const source = join(fixture, extensionId)
    mkdirSync(source, { mode: 0o700 })
    const write = (name, data) => writeFileSync(join(source, name), data, { mode: 0o600, flag: 'wx' })
    write('package.json', JSON.stringify({ name: extensionId, title: commands[0].title, author: 'Fixture Author',
      commands: commands.map(({ name, title }) => ({ name, title, mode: 'view' })) }))
    for (const command of commands) {
      const contents = commandSource(extensionId, command)
      new Script(contents, { filename: command.name + '.js' })
      write(command.name + '.js', contents)
    }
    const candidate = await catalog.prepare(source, commands[0].name)
    assert.equal(candidate.extensionId, extensionId)
    const { id, install } = await catalog.approve(candidate.digest)
    install.enable()
    const state = install.statePath(extensionId)
    const identity = { id, extensionId, digest: candidate.digest, commands: commands.map(command => command.name), sourceSeal: fingerprintMacBundle(source) }
    return { source, state, identity }
  }
  const primary = await prepare('sdk-storage-proof', [writer, reader])
  const second = await prepare('sdk-storage-peer-proof', [peer])
  assert.notEqual(primary.identity.id, second.identity.id)
  const namedKey = `cache:${keyHash('legacy-scope')}:${keyHash('archived')}`
  writeFileSync(primary.state, JSON.stringify({ ...oldValues, [namedKey]: 'Legacy Named Record' }), { mode: 0o600, flag: 'wx' })
  const legacy = fingerprintMacBundleFile(primary.state)
  return { primary, second, legacy, identity: { primary: primary.identity, peer: second.identity, legacy } }
}

function assertStored(fixtures, cleared) {
  assert.deepEqual(fingerprintMacBundleFile(fixtures.primary.state), fixtures.legacy)
  for (const [extension, expected] of [[fixtures.primary, cleared ? {} : localValues], [fixtures.second, peerLocal]]) {
    assert.deepEqual(fingerprintMacBundle(extension.source), extension.identity.sourceSeal)
    const path = extension.state + '.local-storage.v1.json'
    assert.equal(realpathSync(path), path)
    const file = lstatSync(path)
    assert.ok(file.isFile() && file.uid === process.getuid() && file.nlink === 1 && file.size <= 65536)
    assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), { version: 1, values: expected })
    const cache = join(dirname(extension.state), extension.identity.extensionId + '.support', 'tockteam-cache-v1', 'index.v1.sqlite')
    const database = lstatSync(cache)
    assert.ok(database.isFile() && database.uid === process.getuid() && database.nlink === 1 && database.size > 0)
  }
}

export function verifySdkStorageBeforeReopen(fixtures) {
  assertStored(fixtures, false)
}

export async function runSdkStorageProof(page, { fixtures, phase, shot, activeChildren, reopened = false }) {
  const search = page.locator('#launcher-search')
  const detail = page.getByRole('region', { name: 'Extension Detail', exact: true })
  const children = []
  const waitForHeading = async heading => {
    const current = await waitFor(() => detail.getByRole('heading', { level: 1 }).textContent({ timeout: 1000 }).catch(() => null),
      value => value === heading || value === title.failure, 15000)
    assert.equal(current, heading, (await detail.innerText()).slice(0, 800))
  }
  const visit = async (extension, command, heading, file, check) => {
    phase('sdk-storage-' + file)
    assert.deepEqual(activeChildren(), [])
    await search.fill(command.title)
    await page.locator(`[data-result-id="user-raycast:${extension.identity.id}:${command.name}"][aria-selected="true"]`).waitFor()
    await search.press('Enter')
    await waitForHeading(heading)
    const [child] = await waitFor(activeChildren, value => value.length === 1, 15000)
    await shot('packaged-sdk-storage-' + file + '.png')
    await check?.()
    assert.deepEqual(activeChildren(), [child])
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    await search.waitFor()
    await waitFor(activeChildren, value => value.length === 0, 15000)
    children.push(child)
  }
  if (!reopened) {
    await visit(fixtures.primary, writer, title.saved, 'saved')
    await visit(fixtures.primary, reader, title.read, 'read')
    await visit(fixtures.second, peer, title.newPeer, 'peer-initial')
  } else {
    await visit(fixtures.primary, reader, title.read, 'reopened', async () => {
      const clear = detail.getByRole('button', { name: clearLabel, exact: true })
      await clear.and(page.locator(':enabled')).waitFor()
      await clear.click()
      await waitForHeading(title.cleared)
      await shot('packaged-sdk-storage-cleared.png')
    })
    await visit(fixtures.second, peer, title.oldPeer, 'peer-reopened')
  }
  assertStored(fixtures, reopened)
  return { children, legacyBytesPreserved: true, typedValuesPersisted: true, peerIsolated: true,
    commandNamespaceIsolated: true, ...(reopened ? { capacityEvictionAfterRestart: true, localCleared: true, cacheRetained: true } : { cacheNotifications: 5 }) }
}
