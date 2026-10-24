import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())

test('public image constants use the pinned SDK literals and preserve declared icon aliases', () => {
  assert.equal(api.Icon.Circle, 'circle-16')
  assert.equal(api.Icon.AddPerson, 'add-person-16')
  assert.equal(api.Icon.Window, 'app-window-16')
  assert.equal(api.Icon.Window, api.Icon.AppWindow)
  assert.equal(api.Icon.Document, api.Icon.TextDocument)
  assert.equal(api.Icon.TwoArrowsClockwise, api.Icon.ArrowClockwise)
  assert.equal(Object.keys(api.Icon).length, 477)
  assert.equal(api.Color.Red, 'raycast-red')
  assert.equal(api.Color.PrimaryText, 'raycast-primary-text')
  assert.equal(api.Color.SecondaryText, 'raycast-secondary-text')
  assert.equal(Object.values(api.Color).filter(value => typeof value === 'string').length, 9)
  assert.equal(Object.keys(api.Color).length, 10)
  assert.deepEqual(api.Color.Brown, { light: 'brown', dark: 'brown' })
  assert.equal(Object.isFrozen(api.Color.Brown), true)
})

test('public image constants cannot manufacture arbitrary icon or color names', () => {
  for (const constants of [api.Icon, api.Color]) {
    assert.ok(Object.isFrozen(constants))
    assert.equal(Reflect.get(constants, 'NotAnSDKValue'), undefined)
    assert.equal(Reflect.get(constants, Symbol.toPrimitive), undefined)
    assert.equal(Reflect.set(constants, 'Circle', 'Changed'), false)
  }
})

let importSequence = 0
async function importCommandApi(extensionId: string, selected: boolean) {
  const previous = [process.env.TRUSTED_RAYCAST_EXTENSION_ID, process.env.TOCKTEAM_USER_RAYCAST_ID]
  process.env.TRUSTED_RAYCAST_EXTENSION_ID = extensionId
  if (selected) process.env.TOCKTEAM_USER_RAYCAST_ID = extensionId
  else delete process.env.TOCKTEAM_USER_RAYCAST_ID
  const commandHooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
  try { return await import(`../src/trusted-raycast-compat-api.ts?image-contract=${importSequence++}`) }
  finally {
    commandHooks.deregister()
    for (const [index, key] of ['TRUSTED_RAYCAST_EXTENSION_ID', 'TOCKTEAM_USER_RAYCAST_ID'].entries()) {
      if (previous[index] === undefined) delete process.env[key]
      else process.env[key] = previous[index]
    }
  }
}

for (const extensionId of ['google-translate', 'kaomoji-search', 'can-i-use']) test(`bundled ${extensionId} keeps its original named icon and color values`, async () => {
  const command = await importCommandApi(extensionId, false)
  for (const name of ['Clipboard', 'Gear', 'Star', 'StarDisabled', 'Hourglass', 'Checkmark']) assert.equal(Reflect.get(command.Icon, name), name)
  for (const name of ['Blue', 'Green', 'Red', 'Brown', 'PrimaryText', 'SecondaryText']) assert.equal(Reflect.get(command.Color, name), name)
})

test('selected commands keep pinned image constants even when their ID matches a bundled extension', async () => {
  const command = await importCommandApi('kaomoji-search', true)
  assert.equal(command.Icon.Clipboard, 'copy-clipboard-16')
  assert.equal(command.Icon.Gear, 'cog-16')
  assert.equal(command.Icon.Document, command.Icon.TextDocument)
  assert.equal(command.Color.Green, 'raycast-green')
  assert.deepEqual(command.Color.Brown, { light: 'brown', dark: 'brown' })
  assert.ok(Object.isFrozen(command.Icon) && Object.isFrozen(command.Color) && Object.isFrozen(command.Color.Brown))
  assert.equal(Reflect.get(command.Icon, 'NotAnSDKValue'), undefined)
})
