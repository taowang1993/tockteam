import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Script } from 'node:vm'
import { UserRaycastInstallCatalog } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-release-prep/build-canonical-0a3fbf12/source-export-cow/src/user-raycast-catalog.ts'
import { validMenuIcon } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-release-prep/build-canonical-0a3fbf12/source-export-cow/src/user-raycast-menu.ts'

const sourceRoot = '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-release-prep/build-canonical-0a3fbf12/source-export-cow'
const sourceIcon = join(sourceRoot, 'assets/icons/16x16.png')
const nativeSha256 = '934052097fa8e6e7c7c598576c8f3d691bb8d35dca9b6d7b7aaebb5434024742'
const asarSha256 = '24da1724e81412da9fb1ad2109c77482c8369794266fd842a8ed0e74f43228f5'
const commandName = 'refresh'
const author = 'First-Party Scheduled Menu Fixture'
const refreshIntervalMs = 60 * 60 * 1000
const refreshAgeMs = 6 * refreshIntervalMs

const fixtures = Object.freeze([
  Object.freeze({
    extensionId: 'scheduled-menu-refresh-primary',
    title: 'Scheduled Menu Refresh Primary',
    buttonTitle: 'Primary Refresh Pending',
    refreshedTitle: 'Primary Refresh Complete',
    pulseTitles: [
      'Primary Refresh Pulse 1',
      'Primary Refresh Pulse 2',
      'Primary Refresh Pulse 3',
      'Primary Refresh Pulse 4',
    ],
    query: 'primary scheduled query 李',
    fallbackText: 'primary scheduled fallback 李',
    launchContext: Object.freeze({ source: 'scheduled-menu-refresh-proof', fixture: 'primary', sequence: 1 }),
    fixtureContext: Object.freeze({ role: 'primary', token: 'refresh-primary-owned-token' }),
    leaf: 'scheduled-refresh-primary',
  }),
  Object.freeze({
    extensionId: 'scheduled-menu-refresh-sibling',
    title: 'Scheduled Menu Refresh Sibling',
    buttonTitle: 'Sibling Refresh Pending',
    refreshedTitle: 'Sibling Refresh Complete',
    pulseTitles: [
      'Sibling Refresh Pulse 1',
      'Sibling Refresh Pulse 2',
      'Sibling Refresh Pulse 3',
      'Sibling Refresh Pulse 4',
    ],
    query: 'sibling scheduled query 李',
    fallbackText: 'sibling scheduled fallback 李',
    launchContext: Object.freeze({ source: 'scheduled-menu-refresh-proof', fixture: 'sibling', sequence: 2 }),
    fixtureContext: Object.freeze({ role: 'sibling', token: 'refresh-sibling-owned-token' }),
    leaf: 'scheduled-refresh-sibling',
  }),
])

const sha256 = value => createHash('sha256').update(value).digest('hex')

function assertPrivateDirectory(path) {
  assert.ok(path.startsWith('/'))
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(realpathSync(path), path)
}

function commandSource(spec, supportPath, startedPath, settledPath, releasePath, pulsePaths) {
  const expected = {
    extensionId: spec.extensionId,
    command: commandName,
    supportPath,
    launchType: 'background',
    arguments: { query: spec.query },
    fallbackText: spec.fallbackText,
    launchContext: spec.launchContext,
    fixtureContext: spec.fixtureContext,
    initialTitle: spec.buttonTitle,
    pulseTitles: spec.pulseTitles,
    refreshedTitle: spec.refreshedTitle,
    startedPath,
    settledPath,
    releasePath,
    pulsePaths,
  }
  return `'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const React = require('react')
const api = require('@raycast/api')
const { setTimeout: delay } = require('node:timers/promises')
const expected = ${JSON.stringify(expected)}
const environment = api.environment
const marker = 'Release Scheduled Menu Refresh\\n'
global.fetch = () => { throw Error('Network is prohibited in the scheduled menu fixture') }
assert.equal(environment.extensionName, expected.extensionId)
assert.equal(environment.commandName, expected.command)
assert.equal(environment.commandMode, 'menu-bar')
assert.equal(environment.launchType, 'background')
assert.equal(environment.supportPath, expected.supportPath)
assert.equal(path.isAbsolute(environment.supportPath), true)
assert.equal(path.resolve(environment.supportPath), environment.supportPath)
assert.equal(fs.realpathSync(environment.supportPath), environment.supportPath)
const supportStat = fs.lstatSync(environment.supportPath)
assert.ok(supportStat.isDirectory() && !supportStat.isSymbolicLink())
assert.equal(supportStat.uid, process.getuid())
assert.equal(supportStat.mode & 0o077, 0)
const assertProps = props => {
  assert.equal(props.launchType, 'background')
  assert.deepEqual(props.arguments, expected.arguments)
  assert.equal(props.fallbackText, expected.fallbackText)
  assert.deepEqual(props.launchContext, expected.launchContext)
  assert.deepEqual(environment.launchContext, expected.launchContext)
  assert.equal(Object.isFrozen(props.arguments), true)
  assert.equal(Object.isFrozen(props.launchContext), true)
}
const writeExclusive = (target, value) => {
  assert.equal(path.dirname(target), environment.supportPath)
  fs.writeFileSync(target, JSON.stringify(value) + '\\n', { flag: 'wx', mode: 0o600 })
  const stat = fs.lstatSync(target)
  assert.ok(stat.isFile() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o777, 0o600)
  assert.equal(fs.realpathSync(target), target)
}
async function waitForOwnedRelease() {
  const deadline = Date.now() + 95000
  while (true) {
    if (fs.existsSync(expected.releasePath) && fs.lstatSync(expected.releasePath).size === Buffer.byteLength(marker)) break
    assert.ok(Date.now() < deadline, 'Timed out waiting for the owned scheduled-refresh release')
    await delay(40)
  }
  const stat = fs.lstatSync(expected.releasePath)
  assert.ok(stat.isFile() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o777, 0o600)
  assert.equal(fs.realpathSync(expected.releasePath), expected.releasePath)
  assert.equal(fs.readFileSync(expected.releasePath, 'utf8'), marker)
}
let effectStarted = false
const recordedPulses = new Set()
exports.default = function ScheduledMenuRefresh(props) {
  const [loading, setLoading] = React.useState(true)
  const [pulse, setPulse] = React.useState(0)
  React.useEffect(() => {
    if (effectStarted) return
    effectStarted = true
    assertProps(props)
    writeExclusive(expected.startedPath, {
      pid: process.pid,
      at: Date.now(),
      extensionId: expected.extensionId,
      launchType: environment.launchType,
      fixtureContext: {
        ...expected.fixtureContext,
        query: props.arguments.query,
        fallbackText: props.fallbackText,
        launchContext: props.launchContext,
      },
      props: {
        launchType: props.launchType,
        arguments: props.arguments,
        fallbackText: props.fallbackText,
        launchContext: props.launchContext,
      },
    })
    for (const [index, afterMs] of [12000, 24000, 36000, 48000].entries()) {
      setTimeout(() => setPulse(index + 1), afterMs)
    }
    void (async () => {
      await waitForOwnedRelease()
      assertProps(props)
      writeExclusive(expected.settledPath, {
        pid: process.pid,
        at: Date.now(),
        extensionId: expected.extensionId,
      })
      setLoading(false)
    })().catch(error => {
      setLoading(false)
      console.error('Scheduled menu refresh fixture failed:', String(error).slice(0, 1024))
      throw error
    })
  }, [])
  React.useEffect(() => {
    if (pulse === 0 || recordedPulses.has(pulse)) return
    assert.equal(loading, true, 'Loading pulses must occur while the menu is still loading')
    assert.ok(Number.isInteger(pulse) && pulse >= 1 && pulse <= 4)
    writeExclusive(expected.pulsePaths[pulse - 1], {
      pid: process.pid,
      at: Date.now(),
      extensionId: expected.extensionId,
      pulse,
    })
    recordedPulses.add(pulse)
  }, [pulse, loading])
  return React.createElement(api.MenuBarExtra, {
    title: loading ? (pulse === 0 ? expected.initialTitle : expected.pulseTitles[pulse - 1]) : expected.refreshedTitle,
    isLoading: loading,
    icon: api.Icon.Circle,
  })
}
`
}

export async function prepareMenuRefreshProof(fixture, userData) {
  const root = dirname(userData)
  assert.equal(fixture, join(root, 'first-party-command', 'entrypoint-admission-proof'))
  assert.equal(dirname(dirname(fixture)), root)
  for (const path of [root, dirname(fixture), fixture, userData]) assertPrivateDirectory(path)
  assert.deepEqual(readdirSync(fixture), [], 'The private fixture folder must be empty before seeding')
  const userDataEntries = readdirSync(userData).sort()
  assert.ok(userDataEntries.every(entry => entry === 'launcher' || entry === 'skins.json'), 'Unexpected private user-data entries')
  if (userDataEntries.includes('skins.json')) {
    assert.deepEqual(JSON.parse(readFileSync(join(userData, 'skins.json'), 'utf8')), { activeId: null, fallbackTheme: 'dark' })
  }
  const launcher = join(userData, 'launcher')
  if (userDataEntries.includes('launcher')) {
    assertPrivateDirectory(launcher)
    assert.deepEqual(readdirSync(launcher), [], 'The private launcher-state folder must be empty before seeding')
  } else mkdirSync(launcher, { mode: 0o700 })
  assertPrivateDirectory(launcher)

  const iconBytes = readFileSync(sourceIcon)
  assert.ok(validMenuIcon(iconBytes), 'Pinned first-party menu fixture icon is invalid')
  const catalog = new UserRaycastInstallCatalog({ root: join(launcher, 'user-raycast-catalog'), legacyRoot: join(launcher, 'user-raycast-install') })
  const seed = async spec => {
    const extensionRoot = join(fixture, spec.leaf)
    mkdirSync(extensionRoot, { mode: 0o700 })
    assertPrivateDirectory(extensionRoot)
    const manifest = Buffer.from(JSON.stringify({
      name: spec.extensionId,
      title: spec.title,
      author,
      version: '1.0.0',
      type: 'commonjs',
      commands: [{
        name: commandName,
        title: spec.title,
        mode: 'menu-bar',
        interval: '1h',
        arguments: [{ name: 'query', type: 'text', placeholder: 'Required scheduled query', required: true }],
      }],
      icon: 'icon.png',
    }) + '\n')
    const commandPath = join(extensionRoot, commandName + '.js')
    const expectedInstallationId = sha256(Buffer.from(JSON.stringify([spec.extensionId, author])))
    const supportPath = join(launcher, 'user-raycast-catalog', expectedInstallationId, 'state', spec.extensionId + '.support')
    const startedPath = join(supportPath, 'refresh-started.json')
    const settledPath = join(supportPath, 'refresh-settled.json')
    const releasePath = join(supportPath, 'release-refresh')
    const pulsePaths = [1, 2, 3, 4].map(pulse => join(supportPath, `loading-pulse-${pulse}.json`))
    const commandBytes = Buffer.from(commandSource(spec, supportPath, startedPath, settledPath, releasePath, pulsePaths))
    const files = [
      { path: 'package.json', bytes: manifest.length, sha256: sha256(manifest) },
      { path: commandName + '.js', bytes: commandBytes.length, sha256: sha256(commandBytes) },
      { path: 'icon.png', bytes: iconBytes.length, sha256: sha256(iconBytes) },
    ]
    new Script(commandBytes.toString('utf8'), { filename: commandPath })
    for (const [name, bytes] of [['package.json', manifest], [commandName + '.js', commandBytes], ['icon.png', iconBytes]]) {
      writeFileSync(join(extensionRoot, name), bytes, { mode: 0o600, flag: 'wx' })
      const stat = lstatSync(join(extensionRoot, name))
      assert.ok(stat.isFile() && !stat.isSymbolicLink())
      assert.equal(stat.uid, process.getuid())
      assert.equal(stat.mode & 0o777, 0o600)
    }
    const candidate = await catalog.prepare(extensionRoot, commandName)
    assert.equal(candidate.extensionId, spec.extensionId)
    assert.equal(candidate.title, spec.title)
    assert.equal(candidate.command, commandName)
    assert.equal(candidate.mode, 'menu-bar')
    assert.match(candidate.digest, /^[a-f0-9]{64}$/u)
    const { id: installationId, install } = await catalog.approve(candidate.digest)
    assert.equal(installationId, expectedInstallationId, 'The catalog identity differs from the pinned namespace')
    assert.equal(catalog.selected().id, installationId)
    assert.equal(install.status().installed, true)
    assert.equal(install.status().enabled, false)
    install.enable()
    const input = {
      launchType: 'userInitiated',
      arguments: { query: spec.query },
      launchContext: spec.launchContext,
      fallbackText: spec.fallbackText,
    }
    const prepared = install.prepareCommandLaunch(commandName, input, candidate.digest)
    assert.deepEqual(prepared.launch, input)
    assert.equal(prepared.launch.launchType, 'userInitiated', 'The persisted activation must remain user-initiated')
    assert.equal(prepared.interval, refreshIntervalMs)
    const launch = prepared.launch
    install.activateMenu(commandName, launch, candidate.digest)
    install.updateMenuButton(spec.extensionId, commandName, candidate.digest, launch, {
      type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: {
        title: spec.buttonTitle,
        tooltip: 'Owned scheduled menu refresh fixture',
      }, children: [] }],
    })
    const seededLastRun = Date.now() - refreshAgeMs
    install.updateMenuRefresh(commandName, candidate.digest, launch, { lastRun: seededLastRun, failures: 0 })
    const selected = install.status()
    assert.equal(selected.installed, true)
    assert.equal(selected.enabled, true)
    assert.equal(selected.digest, candidate.digest)
    const snapshot = catalog.savedMenuSnapshot(installationId)
    assert.ok(snapshot?.enabled)
    assert.equal(snapshot.records.length, 1)
    assert.equal(snapshot.records[0].command, commandName)
    assert.equal(snapshot.records[0].digest, candidate.digest)
    assert.deepEqual(snapshot.records[0].launch, launch)
    assert.equal(snapshot.records[0].button?.title, spec.buttonTitle)
    assert.deepEqual(snapshot.records[0].refresh, { lastRun: seededLastRun, failures: 0 })
    const supportPathActual = join(dirname(install.statePath(spec.extensionId)), spec.extensionId + '.support')
    assert.equal(supportPath, join(launcher, 'user-raycast-catalog', installationId, 'state', spec.extensionId + '.support'))
    assert.equal(supportPathActual, supportPath)
    assert.equal(existsSync(supportPath), false, 'No support state or worker may be created before the scheduled launch')
    for (const path of [startedPath, settledPath, releasePath, ...pulsePaths]) assert.equal(existsSync(path), false)
    return Object.freeze({
      installationId,
      extensionId: spec.extensionId,
      command: commandName,
      digest: candidate.digest,
      title: spec.buttonTitle,
      extensionTitle: spec.title,
      buttonTitle: spec.buttonTitle,
      refreshedTitle: spec.refreshedTitle,
      launch,
      supportPath,
      startedPath,
      settledPath,
      releasePath,
      pulsePaths: Object.freeze(pulsePaths),
      seededLastRun,
      fixtureFiles: Object.freeze(files.map(file => Object.freeze(file))),
    })
  }

  const primary = await seed(fixtures[0])
  const sibling = await seed(fixtures[1])
  assert.notEqual(primary.installationId, sibling.installationId)
  assert.notEqual(primary.extensionId, sibling.extensionId)
  assert.notEqual(primary.digest, sibling.digest)
  assert.notEqual(primary.launch.arguments.query, sibling.launch.arguments.query)
  assert.notEqual(primary.launch.fallbackText, sibling.launch.fallbackText)
  assert.notDeepEqual(primary.launch.launchContext, sibling.launch.launchContext)
  assert.notEqual(primary.title, sibling.title)
  assert.notEqual(primary.buttonTitle, sibling.buttonTitle)
  assert.notEqual(primary.refreshedTitle, sibling.refreshedTitle)
  assert.deepEqual(readdirSync(fixture).sort(), [fixtures[0].leaf, fixtures[1].leaf])

  return {
    fixture,
    userData,
    catalog,
    identities: Object.freeze({ primary, sibling, nativeSha256, asarSha256 }),
    nonce: randomBytes(24).toString('hex'),
    startupArgs: [],
  }
}
