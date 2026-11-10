import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Script } from 'node:vm'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle, fingerprintMacBundleFile } from './raycast-private-bundle.mjs'

const extension = 'sdk-environment-proof'
const owner = 'Fixture Café Team'
const installationId = hash('sha256', JSON.stringify([extension, owner]))
const inspect = { name: 'inspect', title: 'Inspect SDK Environment', mode: 'view' }
const background = { name: 'background', title: 'Check Background Environment', mode: 'no-view',
  arguments: [{ name: 'query', type: 'text', required: true }] }
const asset = 'Owned environment fixture asset\n'
const action = 'Verify Snapshot and Launch Background'
const readyHeading = 'Environment Snapshot Ready'
const verifiedHeading = 'Captured Appearance Verified'
const pending = 'background-environment.pending'
const complete = 'background-environment.json'
const release = 'release-background'
const releaseBytes = 'Continue Owned Background\n'
const backgroundProps = {
  launchType: 'background', arguments: { query: '  Background Café  ' },
  launchContext: { source: 'Fixture Action', nested: { values: [false, 0, null, ''] } },
  fallbackText: 'Fixture Fallback',
}
const expected = (command, launchType) => ({
  extensionName: extension, entryPointName: command.name, entryPointType: 'command', entryPointMode: command.mode,
  commandName: command.name, commandMode: command.mode, ownerOrAuthorName: owner, launchType,
  textSize: 'medium', isDevelopment: false, raycastVersionPresent: false,
})
const expectedBackground = { environment: { ...expected(background, 'background'), appearance: 'light', theme: 'light' }, launch: backgroundProps }
const supportRelative = join('user-data', 'launcher', 'user-raycast-catalog', installationId, 'state', extension + '.support')

function commandSource(command) {
  const prefix = `'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { environment, LaunchType, launchCommand, Action, ActionPanel, Detail } = require('@raycast/api')
global.fetch = () => { throw Error('Network prohibited in the environment fixture') }
const expected = ${JSON.stringify(expected(command, command === background ? 'background' : 'userInitiated'))}
function snapshot() {
  const fields = Object.fromEntries(Object.keys(expected).filter(key => key !== 'raycastVersionPresent').map(key => [key, environment[key]]))
  return { ...fields, raycastVersionPresent: 'raycastVersion' in environment, appearance: environment.appearance, theme: environment.theme }
}
const initial = snapshot()
assert.ok(Object.isFrozen(environment))
for (const key of [...Object.keys(expected), 'appearance', 'theme', 'launchContext', 'supportPath', 'assetsPath']) {
  assert.equal(Reflect.set(environment, key, 'forged'), false, key)
}
assert.equal(environment.raycastVersion, undefined)
assert.ok(['dark', 'light'].includes(initial.appearance))
assert.deepEqual(initial, { ...expected, appearance: initial.appearance, theme: initial.appearance })
const assets = path.join(fs.realpathSync(__dirname), 'assets')
assert.equal(environment.assetsPath, assets)
assert.equal(fs.realpathSync(assets), assets)
assert.equal(fs.readFileSync(path.join(assets, 'fixture.txt'), 'utf8'), ${JSON.stringify(asset)})
const support = environment.supportPath
assert.ok(path.isAbsolute(support) && support.endsWith(path.sep + ${JSON.stringify(supportRelative)}))
assert.equal(fs.realpathSync(support), support)
const info = fs.lstatSync(support)
assert.ok(info.isDirectory() && info.uid === process.getuid() && (info.mode & 0o077) === 0)
const receipt = path.join(support, ${JSON.stringify(complete)})
const payload = ${JSON.stringify(backgroundProps)}
const launchData = props => ({ launchType: props.launchType, arguments: props.arguments,
  launchContext: props.launchContext, fallbackText: props.fallbackText })
`
  if (command === background) return prefix + `
const { setTimeout } = require('node:timers/promises')
const staged = path.join(support, ${JSON.stringify(pending)}), marker = path.join(support, ${JSON.stringify(release)})
assert.equal(initial.appearance, 'light')
assert.deepEqual(environment.launchContext, payload.launchContext)
assert.ok(Object.isFrozen(environment.launchContext) && Object.isFrozen(environment.launchContext.nested)
  && Object.isFrozen(environment.launchContext.nested.values))
assert.equal(Reflect.set(environment.launchContext.nested.values, '0', true), false)
exports.default = async props => {
  const launch = launchData(props)
  assert.deepEqual(launch, payload)
  assert.deepEqual(props.launchContext, environment.launchContext)
  assert.ok(Object.isFrozen(props.arguments) && Object.isFrozen(props.launchContext)
    && Object.isFrozen(props.launchContext.nested.values))
  assert.deepEqual(snapshot(), initial)
  assert.ok(!fs.existsSync(receipt) && !fs.existsSync(marker))
  fs.writeFileSync(staged, JSON.stringify({ environment: initial, launch }) + '\\n', { mode: 0o600, flag: 'wx' })
  const deadline = Date.now() + 20000
  while (!fs.existsSync(marker)) {
    assert.ok(Date.now() < deadline, 'Timed out waiting for the owned background receipt')
    await setTimeout(40)
  }
  assert.equal(fs.realpathSync(marker), marker)
  assert.equal(fs.readFileSync(marker, 'utf8'), ${JSON.stringify(releaseBytes)})
  fs.renameSync(staged, receipt)
}
`
  return prefix + `
const React = require('react')
const h = React.createElement
assert.equal(environment.launchContext, undefined)
exports.default = function InspectEnvironment(props) {
  assert.deepEqual(launchData(props), { launchType: 'userInitiated', arguments: {}, launchContext: undefined, fallbackText: undefined })
  const [heading, setHeading] = React.useState(${JSON.stringify(readyHeading)})
  const capture = async () => {
    assert.deepEqual(snapshot(), initial)
    assert.equal(initial.appearance, 'dark')
    assert.equal(environment.assetsPath, assets)
    assert.equal(environment.supportPath, support)
    await launchCommand({ name: ${JSON.stringify(background.name)}, type: LaunchType.Background, arguments: payload.arguments,
      context: payload.launchContext, fallbackText: payload.fallbackText })
    assert.deepEqual(snapshot(), initial)
    setHeading(${JSON.stringify(verifiedHeading)})
  }
  const actions = initial.appearance === 'dark' && heading === ${JSON.stringify(readyHeading)}
    ? h(ActionPanel, null, h(Action, { title: ${JSON.stringify(action)}, onAction: capture })) : undefined
  const name = value => value === 'dark' ? 'Dark' : 'Light'
  const fields = [['Extension Identity', initial.extensionName], ['Owner', initial.ownerOrAuthorName],
    ['Command Mode', 'View'], ['Launch Type', 'User Initiated'], ['Captured Appearance', name(initial.appearance)],
    ['Theme Alias', name(initial.theme)], ['Text Size', 'Medium'], ['Development Mode', 'False'],
    ['Raycast Version', 'Unavailable'], ['Approved Asset', 'Read'], ['Private Support Directory', 'Verified'],
    ['Background Receipt', fs.existsSync(receipt) ? 'Present' : 'Pending']]
  const metadata = h(Detail.Metadata, null, ...fields.map(([title, text]) => h(Detail.Metadata.Label, { key: title, title, text })))
  return h(Detail, { markdown: '# ' + heading, metadata, actions })
}
`
}

function assertPrivateDirectory(path) {
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && stat.uid === process.getuid() && (stat.mode & 0o077) === 0, path)
  assert.equal(realpathSync(path), path)
}

export async function prepareSdkEnvironmentProof(fixture, userData) {
  assert.equal(userData, join(dirname(fixture), 'user-data'))
  for (const path of [dirname(fixture), fixture, userData]) assertPrivateDirectory(path)
  assert.deepEqual(readdirSync(fixture), [])
  assert.ok(readdirSync(userData).every(name => name === 'skins.json'), 'Environment proof requires a fresh private profile')
  const launcher = join(userData, 'launcher')
  const assets = join(fixture, 'assets')
  mkdirSync(launcher, { mode: 0o700 })
  mkdirSync(assets, { mode: 0o700 })
  const write = (path, bytes) => writeFileSync(path, bytes, { mode: 0o600, flag: 'wx' })
  write(join(assets, 'fixture.txt'), asset)
  write(join(fixture, 'package.json'), JSON.stringify({ name: extension, title: inspect.title, owner,
    author: 'Different Fixture Author', commands: [inspect, background] }))
  for (const command of [inspect, background]) {
    const source = commandSource(command)
    new Script(source, { filename: command.name + '.js' })
    write(join(fixture, command.name + '.js'), source)
  }
  const catalog = new UserRaycastInstallCatalog({ root: join(launcher, 'user-raycast-catalog'), legacyRoot: join(launcher, 'user-raycast-install') })
  const candidate = await catalog.prepare(fixture, inspect.name)
  assert.equal(candidate.extensionId, extension)
  const { id, install } = await catalog.approve(candidate.digest)
  assert.equal(id, installationId)
  install.enable()
  const support = join(dirname(install.statePath(extension)), extension + '.support')
  assert.equal(support, join(dirname(fixture), supportRelative))
  assert.equal(existsSync(support), false)
  return { install, fixture, support, identity: { id, extensionId: extension, digest: candidate.digest, owner,
    commands: [inspect.name, background.name], sourceSeal: fingerprintMacBundle(fixture) } }
}

function readWitness(path) {
  const size = lstatSync(path).size
  if (size !== Buffer.byteLength(JSON.stringify(expectedBackground) + '\n')) return undefined
  assert.equal(realpathSync(path), path)
  const seal = fingerprintMacBundleFile(path)
  const contents = readFileSync(path, 'utf8')
  assert.deepEqual({ bytes: Buffer.byteLength(contents), sha256: hash('sha256', contents) }, seal)
  const witness = JSON.parse(contents)
  assert.deepEqual(witness, expectedBackground)
  return { ...seal, witness }
}

export async function runSdkEnvironmentProof(page, { fixtures, phase, shot, activeChildren, applyLightAppearance }) {
  const search = page.locator('#launcher-search')
  const detail = page.getByRole('region', { name: 'Extension Detail', exact: true })
  const heading = name => detail.getByRole('heading', { name, exact: true })
  const findMetadata = (label, value) => detail.locator('dl').filter({ has: page.getByText(label, { exact: true }) })
    .getByText(value, { exact: true })
  const waitAppearance = mode => page.waitForFunction(expected =>
    document.documentElement.style.colorScheme === expected && document.documentElement.dataset.tockteamSkin === undefined, mode)
  const open = async appearance => {
    assert.deepEqual(activeChildren(), [])
    await search.fill(inspect.title)
    await page.locator(`[data-result-id="user-raycast:${fixtures.identity.id}:${inspect.name}"][aria-selected="true"]`).waitFor()
    await search.press('Enter')
    await heading(readyHeading).waitFor()
    await findMetadata('Captured Appearance', appearance).waitFor()
    await findMetadata('Theme Alias', appearance).waitFor()
    const [child] = await waitFor(activeChildren, rows => rows.length === 1, 15000)
    return child
  }
  const close = async () => {
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    await search.waitFor()
    await waitFor(activeChildren, rows => rows.length === 0, 15000)
  }
  phase('sdk-environment-dark')
  await waitAppearance('dark')
  const original = await open('Dark')
  await shot('packaged-sdk-environment-dark.png')
  assertPrivateDirectory(fixtures.support)

  phase('sdk-environment-change-appearance')
  await applyLightAppearance()
  await waitAppearance('light')
  assert.deepEqual(activeChildren(), [original])
  const button = detail.getByRole('button', { name: action, exact: true })
  await button.click()
  const simultaneous = await waitFor(activeChildren, rows => rows.length === 2 && rows.includes(original), 15000)
  const other = simultaneous.find(child => child !== original)
  const staged = join(fixtures.support, pending), finished = join(fixtures.support, complete)
  const witness = await waitFor(() => existsSync(staged) ? readWitness(staged) : undefined, Boolean, 15000)
  assertPrivateDirectory(fixtures.support)
  assert.equal(existsSync(finished), false)
  writeFileSync(join(fixtures.support, release), releaseBytes, { mode: 0o600, flag: 'wx' })
  await heading(verifiedHeading).waitFor()
  await findMetadata('Captured Appearance', 'Dark').waitFor()
  await findMetadata('Theme Alias', 'Dark').waitFor()
  await waitFor(activeChildren, rows => rows.length === 1 && rows[0] === original, 15000)
  assert.equal(existsSync(staged), false)
  assert.deepEqual(readWitness(finished), witness)
  await shot('packaged-sdk-environment-retained.png', 'light')
  await close()

  phase('sdk-environment-light')
  const fresh = await open('Light')
  await findMetadata('Background Receipt', 'Present').waitFor()
  await shot('packaged-sdk-environment-light.png', 'light')
  await close()
  assert.deepEqual(fingerprintMacBundle(fixtures.fixture), fixtures.identity.sourceSeal)
  assert.equal(new Set([original, other, fresh]).size, 3)
  return { children: [original, other, fresh], originalAppearance: 'dark', switchedAppearance: 'light', retainedAppearance: 'dark',
    freshAppearance: 'light', background: witness, sameSupportDirectory: true, originalChildRetainedAcrossChange: true }
}
