import assert from 'node:assert/strict'
import { createRequire, registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const react = pathToFileURL(require.resolve('react')).href
const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister()) as unknown as Record<string, Record<string, unknown>>

for (const [name, members] of [
  ['AI', ['ask']],
  ['BrowserExtension', ['getContent', 'getTabs']],
  ['WindowManagement', ['getDesktops', 'getActiveWindow', 'getWindowsOnActiveDesktop', 'setWindowBounds']],
] as const) test(`${name} imports and interops without executing or pretending to provide its excluded service`, () => {
  const service = api[name]
  assert.ok(service, `The ${name} namespace must load even when it is unused`)
  assert.equal(Object.isFrozen(service), true)
  const copied = Object.assign({}, service)
  for (const member of members) {
    assert.equal(typeof copied[member], 'function', `${member} must be an own enumerable member for compiled namespace imports`)
    assert.throws(() => (copied[member] as (...args: unknown[]) => never)('inert', {}), new RegExp(`${name}.*unavailable.*TockTeam`))
  }
})

test('excluded namespace constants are inert exact public values rather than undefined module-time dependencies', () => {
  assert.ok(api.AI)
  assert.equal((api.AI.Model as Record<string, string>)['OpenAI_GPT-4o'], 'openai-gpt-4o')
  assert.equal(Object.isFrozen(api.AI.Model), true)
  assert.deepEqual(api.WindowManagement!.DesktopType, { User: 'User', FullScreen: 'FullScreen' })
  assert.equal(Object.isFrozen(api.WindowManagement!.DesktopType), true)
})

for (const mode of ['view', 'no-view', 'menu-bar'] as const) test(`a selected ${mode} child imports excluded services and reports all seven calls as unavailable`, { timeout: 20000 }, async t => {
  const deny = `
    let denied=0;
    for(const service of [api.AI,api.BrowserExtension,api.WindowManagement]){
      if(!Object.isFrozen(service))throw Error('Excluded namespace is mutable');
      for(const call of Object.values(Object.assign({},service)).filter(value=>typeof value==='function')){
        try{call('inert',{});throw Error('Excluded service fabricated success')}
        catch(error){if(!/unavailable in TockTeam/.test(String(error)))throw error;denied++}
      }
    }
    if(denied!==7||api.AI.Model['OpenAI_GPT-4o']!=='openai-gpt-4o'||api.WindowManagement.DesktopType.User!=='User')throw Error('Excluded import contract changed');
  `
  const body = mode === 'no-view'
    ? `exports.default=async()=>{${deny}await api.updateCommandMetadata({subtitle:'Excluded Calls:7'})}`
    : `exports.default=()=>{${deny}void api.updateCommandMetadata({subtitle:'Excluded Calls:7'});return React.createElement(api.${mode === 'view' ? 'List' : 'MenuBarExtra'},{title:'Excluded Services'})}`
  const f = await commandOwnerFixture(t, body, mode)
  await f.open()
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Excluded Calls:7')
  if (mode === 'no-view') assert.equal((await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')).succeeded, true)
  else await f.ready()
  await f.owner.close()
  assert.equal(f.owner.liveCommandCount, 0)
  assert.equal(f.nativeCalls(), 0)
  assert.deepEqual(f.errors, [])
})
