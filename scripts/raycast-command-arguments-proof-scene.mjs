import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Script } from 'node:vm'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle, fingerprintMacBundleFile } from './raycast-private-bundle.mjs'

const extension = 'command-arguments-proof'
const author = 'Fixture Author'
const id = hash('sha256', JSON.stringify([extension, author]))
const peerExtension = 'command-arguments-proof-peer'
const choice = { name: 'category', type: 'dropdown', placeholder: 'Proof Category',
  data: [{ title: 'First Option', value: 'first' }, { title: 'Second Option', value: 'second' }] }
const memo = { name: 'memo', type: 'text', placeholder: 'Proof Memo' }
const query = { name: 'query', type: 'text', placeholder: 'Proof Query', required: true }
const source = { name: 'source', mode: 'view', title: 'Argument Proof Source', subtitle: 'Original Source Subtitle',
  arguments: [query, { name: 'pass', type: 'password', placeholder: 'Proof Password' }, choice] }
const target = { name: 'target', mode: 'view', title: 'Argument Proof Target', subtitle: 'Original Target Subtitle',
  arguments: [query, memo] }
const peer = { name: 'peer', mode: 'no-view', title: 'Argument Proof Peer', subtitle: 'Independent Peer Subtitle' }
const draftPassword = 'Synthetic Draft Only 71'
const sourceArguments = { query: '  Typed Café 資料  ', pass: 'Synthetic Submitted Only 89', category: 'second' }
const sibling = { name: target.name, arguments: { query: '  Sibling Café 資料  ' },
  context: { source: source.title, nested: [false, 0, null, '', { name: '資料' }] }, fallbackText: '  Fixture Fallback Text  ' }
const launchType = 'userInitiated'
const expected = {
  source: { launchType, arguments: sourceArguments },
  target: { launchType, arguments: { ...sibling.arguments, memo: '' }, launchContext: sibling.context, fallbackText: sibling.fallbackText },
}
const captions = {
  source: { ready: 'Exact Command Inputs Received', done: 'Source Subtitle Updated', update: 'Update Source Subtitle', subtitle: 'Verified Source Subtitle' },
  target: { ready: 'Frozen Sibling Context Received', done: 'Target Subtitle Updated', update: 'Update Target Subtitle', subtitle: 'Verified Target Subtitle' },
}
const handoff = 'Open Sibling with Context'
const supportRelative = join('user-data', 'launcher', 'user-raycast-catalog', id, 'state', extension + '.support')
const importName = command => command.name + '-imported'
const receiptName = command => command.name + '-launch.json'
const serialize = value => JSON.stringify(value) + '\n'
const expectedReceipt = command => {
  const launch = expected[command.name]
  return { command: command.name, subtitle: captions[command.name].subtitle, launch: command === source
    ? { ...launch, arguments: { ...sourceArguments, pass: 'Verified' } } : launch }
}

function commandSource(command) {
  return `'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const React = require('react')
const { Action, ActionPanel, Detail, LaunchType, environment, launchCommand, updateCommandMetadata } = require('@raycast/api')
global.fetch = () => { throw Error('Network prohibited in the arguments fixture') }
const expected = ${JSON.stringify(expected[command.name])}
const captions = ${JSON.stringify(captions[command.name])}
const support = environment.supportPath
assert.deepEqual([environment.extensionName, environment.commandName, environment.commandMode, environment.launchType],
  [${JSON.stringify(extension)}, ${JSON.stringify(command.name)}, 'view', expected.launchType])
assert.ok(path.isAbsolute(support) && support.endsWith(path.sep + ${JSON.stringify(supportRelative)}))
assert.equal(fs.realpathSync(support), support)
const info = fs.lstatSync(support)
assert.ok(info.isDirectory() && info.uid === process.getuid() && (info.mode & 0o077) === 0)
const write = (name, bytes) => fs.writeFileSync(path.join(support, name), bytes, { flag: 'wx', mode: 0o600 })
write(${JSON.stringify(importName(command))}, ${JSON.stringify(command.name + '\n')})
const h = React.createElement
exports.default = function ArgumentProof(props) {
  assert.equal(props.launchType, expected.launchType)
  assert.deepEqual(props.arguments, expected.arguments)
  assert.ok(Object.isFrozen(props.arguments))
  assert.deepEqual(props.launchContext, expected.launchContext)
  assert.deepEqual(environment.launchContext, expected.launchContext)
  assert.equal(props.fallbackText, expected.fallbackText)
  if (expected.launchContext) {
    for (const context of [props.launchContext, environment.launchContext]) {
      assert.ok(Object.isFrozen(context) && Object.isFrozen(context.nested) && Object.isFrozen(context.nested[4]))
      assert.equal(Reflect.set(context.nested[4], 'name', 'forged'), false)
    }
  }
  const [updated, setUpdated] = React.useState(false)
  const update = async () => {
    await updateCommandMetadata({ subtitle: captions.subtitle })
    write(${JSON.stringify(receiptName(command))}, ${JSON.stringify(serialize(expectedReceipt(command)))})
    setUpdated(true)
  }
  const actions = updated ? ${command === source
    ? `h(Action, { title: ${JSON.stringify(handoff)}, onAction: () => launchCommand({ ...${JSON.stringify(sibling)}, type: LaunchType.UserInitiated }) })`
    : 'null'} : h(Action, { title: captions.update, onAction: update })
  return h(Detail, { markdown: '# ' + (updated ? captions.done : captions.ready),
    actions: actions ? h(ActionPanel, null, actions) : undefined })
}
`
}

function assertPrivateDirectory(path) {
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && stat.uid === process.getuid() && (stat.mode & 0o077) === 0, path)
  assert.equal(realpathSync(path), path)
}

export async function prepareCommandArgumentsProof(fixture, userData) {
  const root = dirname(fixture)
  assert.equal(userData, join(root, 'user-data'))
  for (const path of [root, fixture, userData]) assertPrivateDirectory(path)
  assert.deepEqual(readdirSync(fixture), [])
  assert.ok(readdirSync(userData).every(name => name === 'skins.json'), 'Command arguments proof requires a fresh private profile')
  const launcher = join(userData, 'launcher')
  const peerFolder = join(root, 'first-party-peer')
  for (const path of [launcher, peerFolder]) mkdirSync(path, { mode: 0o700 })
  const catalog = new UserRaycastInstallCatalog({ root: join(launcher, 'user-raycast-catalog'), legacyRoot: join(launcher, 'user-raycast-install') })
  const admit = async (folder, name, commands, sources) => {
    const write = (leaf, content) => writeFileSync(join(folder, leaf), content, { flag: 'wx', mode: 0o600 })
    write('package.json', JSON.stringify({ name, title: commands[0].title, author, commands }))
    for (const command of commands) {
      const leaf = command.name + '.js'
      new Script(sources[command.name], { filename: leaf })
      write(leaf, sources[command.name])
    }
    const candidate = await catalog.prepare(folder, commands[0].name)
    assert.equal(candidate.extensionId, name)
    const { id, install } = await catalog.approve(candidate.digest)
    install.enable()
    return { install, identity: { id, extensionId: name, digest: candidate.digest,
      commands: commands.map(command => command.name), sourceSeal: fingerprintMacBundle(folder) } }
  }
  const owned = await admit(fixture, extension, [source, target], { source: commandSource(source), target: commandSource(target) })
  const separate = await admit(peerFolder, peerExtension, [peer], { peer: "throw Error('The independent fixture must never import')\n" })
  assert.equal(owned.identity.id, id)
  assert.notEqual(separate.identity.id, id)
  assert.equal(catalog.selected().id, separate.identity.id)
  const support = join(dirname(owned.install.statePath(extension)), extension + '.support')
  assert.equal(support, join(root, supportRelative))
  assert.equal(existsSync(support), false)
  return { catalog, install: owned.install, peerInstall: separate.install, fixture, peerFolder, launcher, support,
    sourceArguments, identity: { target: owned.identity, peer: separate.identity } }
}

async function witness(support, name, value) {
  const path = join(support, name), bytes = Buffer.byteLength(value)
  await waitFor(() => existsSync(path) && lstatSync(path).size === bytes, Boolean, 12000)
  assertPrivateDirectory(support)
  assert.equal(realpathSync(path), path)
  const seal = fingerprintMacBundleFile(path)
  assert.deepEqual(seal, { bytes, sha256: hash('sha256', value) })
  assert.equal(readFileSync(path, 'utf8'), value)
  return seal
}

export async function runCommandArgumentsProof(page, { fixtures, phase, shot, activeChildren }) {
  const search = page.locator('#launcher-search')
  const panel = page.locator('[data-launcher-command-panel]')
  const field = definition => panel.getByLabel(definition.placeholder, { exact: true })
  const input = field(query), pass = panel.getByLabel('Proof Password', { exact: true })
  const select = field(choice)
  const detail = page.getByRole('region', { name: 'Extension Detail', exact: true })
  const heading = title => detail.getByRole('heading', { name: title, exact: true })
  const button = title => detail.getByRole('button', { name: title, exact: true })
  const row = (command, owned = fixtures.identity.target) => page.locator(`[data-result-id="user-raycast:${owned.id}:${command.name}"]`)
  const selectSearch = async (command, identity) => {
    await search.fill(command.title)
    await row(command, identity).and(page.locator('[aria-selected="true"]')).waitFor()
  }
  const assertFocused = async locator => assert.equal(await locator.evaluate(element => element === document.activeElement), true)
  const assertNoImport = () => {
    assert.deepEqual(activeChildren(), [])
    for (const command of [source, target]) assert.equal(existsSync(join(fixtures.support, importName(command))), false)
  }
  const selected = () => page.evaluate(() => window.tockteamLauncher.userRaycastState())
  const assertPeer = async () => {
    const { selectedId, digest, launch } = await selected()
    assert.deepEqual([selectedId, digest, launch.command], [fixtures.identity.peer.id, fixtures.identity.peer.digest, peer.name])
    assert.equal(fixtures.catalog.selected().id, fixtures.identity.peer.id)
    assert.equal(fixtures.peerInstall.launchInfo(peer.name)?.subtitle, peer.subtitle)
  }
  const subtitles = () => [source, target].map(command => fixtures.install.launchInfo(command.name)?.subtitle)
  const update = async command => {
    const display = captions[command.name]
    await button(display.update).click()
    await heading(display.done).waitFor()
    return witness(fixtures.support, receiptName(command), serialize(expectedReceipt(command)))
  }

  phase('command-arguments-required-input')
  await assertPeer()
  await selectSearch(source)
  await input.and(page.locator(':enabled')).waitFor()
  assert.equal(await input.getAttribute('required'), '')
  assert.equal(await pass.getAttribute('type'), 'password')
  assert.equal(await select.inputValue(), '')
  await search.press('End')
  await search.press('ArrowRight')
  await assertFocused(input)
  await input.press('Enter')
  await panel.getByRole('alert').filter({ hasText: 'Enter a value for this argument.' }).waitFor()
  assert.equal(await input.getAttribute('aria-invalid'), 'true')
  await assertFocused(input)
  assertNoImport()
  await shot('packaged-command-arguments-required.png')

  phase('command-arguments-private-draft')
  await input.fill(sourceArguments.query)
  await input.press('End')
  await input.press('ArrowRight')
  await assertFocused(pass)
  await pass.fill(draftPassword)
  await select.selectOption(sourceArguments.category)
  const previousPassword = await pass.elementHandle()
  await selectSearch(peer, fixtures.identity.peer)
  await input.waitFor({ state: 'hidden' })
  assert.equal(await previousPassword.evaluate(element => element.value), '')
  await selectSearch(source)
  await input.and(page.locator(':enabled')).waitFor()
  assert.deepEqual([await input.inputValue(), await pass.inputValue(), await select.inputValue()],
    [sourceArguments.query, '', sourceArguments.category])
  assertNoImport()
  await shot('packaged-command-arguments-restored.png')

  phase('command-arguments-launch-source')
  await pass.fill(sourceArguments.pass)
  await input.press('Enter')
  const [original] = await waitFor(activeChildren, children => children.length === 1, 15000)
  await heading(captions.source.ready).waitFor()
  const sourceImport = await witness(fixtures.support, importName(source), source.name + '\n')
  assert.equal(existsSync(join(fixtures.support, importName(target))), false)
  assert.deepEqual(subtitles(), [source.subtitle, target.subtitle])
  const sourceReceipt = await update(source)
  assert.deepEqual(subtitles(), [captions.source.subtitle, target.subtitle])
  await shot('packaged-command-arguments-source.png')

  phase('command-arguments-sibling-context')
  await button(handoff).click()
  await heading(captions.target.ready).waitFor()
  const [next] = await waitFor(activeChildren, children => children.length === 1 && children[0] !== original, 15000)
  const targetImport = await witness(fixtures.support, importName(target), target.name + '\n')
  assert.deepEqual(subtitles(), [captions.source.subtitle, target.subtitle])
  const targetReceipt = await update(target)
  assert.deepEqual(subtitles(), [captions.source.subtitle, captions.target.subtitle])
  await shot('packaged-command-arguments-target.png')
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await search.waitFor()
  await waitFor(activeChildren, children => children.length === 0, 15000)
  await assertPeer()

  phase('command-arguments-search-subtitles')
  await search.fill('Argument Proof')
  await row(source).getByText(captions.source.subtitle, { exact: true }).waitFor()
  await row(target).getByText(captions.target.subtitle, { exact: true }).waitFor()
  await row(peer, fixtures.identity.peer).getByText(peer.subtitle, { exact: true }).waitFor()
  await shot('packaged-command-arguments-subtitles.png')
  for (const leaf of ['settings.json', 'settings.json.bak', 'search-index.json', 'search-index.json.bak']) {
    const path = join(fixtures.launcher, leaf)
    if (existsSync(path)) {
      const bytes = readFileSync(path, 'utf8')
      assert.ok(![draftPassword, sourceArguments.pass, sourceArguments.query.trim()].some(value => bytes.includes(value)),
        'A private command argument entered Launcher persistence')
    }
  }
  assert.deepEqual(fingerprintMacBundle(fixtures.fixture), fixtures.identity.target.sourceSeal)
  assert.deepEqual(fingerprintMacBundle(fixtures.peerFolder), fixtures.identity.peer.sourceSeal)
  assert.deepEqual(activeChildren(), [])
  return { children: [original, next], sourceImport, targetImport, sourceReceipt, targetReceipt,
    requiredInputBlocked: true, privateDraftRestored: true, exactSiblingContext: true, subtitleIsolation: true, selectionPreserved: true }
}
