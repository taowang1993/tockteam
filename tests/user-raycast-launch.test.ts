import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Script } from 'node:vm'
import { after, test } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { inertUserRaycastHudPresenter } from './fixtures/user-raycast-hud.ts'

const owner = { webContentsId: 17 }, artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const ownedRoot = process.env.TOCKTEAM_OWNED_CHECK_ROOT
const controlled = { skip: process.platform === 'darwin' && ownedRoot?.includes('.noindex-') ? false : 'Requires a separately authorized owned verification run', timeout: 30000 }
after(() => stop())

for (const mode of ['view', 'no-view', 'menu-bar'] as const) test(`selected ${mode} manual commands receive matching truthful SDK and top-level launch information`, controlled, async t => {
  const root = mkdtempSync(join(ownedRoot!, 'tockteam-launch-props-')), runtime = join(root, 'host'), folder = join(root, 'source')
  const install = new UserRaycastInstall(join(root, 'installed')), messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>()
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact,
    onMessage: (_owner, message) => { if (manager.childPid) groups.add(manager.childPid); messages.push(message) }, onError: (_owner, error) => errors.push(error.message),
    copyText: async () => { throw Error('Native effects prohibited') },
    presentHud: inertUserRaycastHudPresenter,
  })
  t.after(async () => {
    await manager.close()
    t.diagnostic(`Manager closed groups ${[...groups].join(', ')}; supported owner supplies whole-tree cleanup.`)
    rmSync(root, { recursive: true, force: true })
  })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'launch-info', title: 'Offline Launch Fixture', commands: [{ name: 'run', mode }] }))
  if (mode === 'menu-bar') writeFileSync(join(folder, 'icon.png'), readFileSync(resolve('assets/icon.png')))
  writeFileSync(join(folder, 'run.js'), `
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1500);
    const React = require('react'), { List, MenuBarExtra, LaunchType, environment, showHUD } = require('@raycast/api'); global.fetch = () => { throw Error('Network prohibited'); };
    const importedType = environment.launchType;
    process.env.TOCKTEAM_USER_RAYCAST_MODE = 'no-view'; process.env.TOCKTEAM_USER_RAYCAST_LAUNCH_TYPE = 'background';
    exports.default = function Command(props) {
      if (!LaunchType || LaunchType.UserInitiated !== 'userInitiated' || LaunchType.Background !== 'background' || importedType !== LaunchType.UserInitiated) throw Error('Missing truthful SDK launch type');
      if (props.launchType !== importedType || environment.launchType !== importedType || props.arguments === undefined || Object.keys(props.arguments).length) throw Error('Missing matching launch props: ' + JSON.stringify(props));
      if (props.launchContext !== undefined || props.fallbackText !== undefined || props.draftValues !== undefined) throw Error('Invented launch context');
      const title = JSON.stringify({ launchType: environment.launchType, propType: props.launchType, arguments: props.arguments });
      if (${JSON.stringify(mode)} === 'no-view') return showHUD(title);
      const Container = ${JSON.stringify(mode)} === 'menu-bar' ? MenuBarExtra : List;
      return React.createElement(Container, null, React.createElement(Container.Item, { title }));
    };
  `)
  const candidate = install.prepare(folder, 'run'); install.approve(candidate.digest); install.enable()
  for (let attempt = 0; attempt < 2; attempt++) {
    messages.length = 0; errors.length = 0
    const opening = manager.start(owner); if (manager.childPid) groups.add(manager.childPid); await opening
    const title = JSON.stringify({ launchType: 'userInitiated', propType: 'userInitiated', arguments: {} })
    if (mode === 'no-view') {
      const deadline = Date.now() + 3000
      while (!messages.some(message => message.type === 'outcome') && !errors.length && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
      assert.equal(messages.find(message => message.type === 'outcome')?.succeeded, true, JSON.stringify({ errors, messages }))
      assert.equal(messages.find(message => message.type === 'toast')?.title, title)
    } else assert.ok(JSON.stringify(messages.find(message => message.type === 'ready')?.root).includes(JSON.stringify(title)), JSON.stringify({ errors, messages }))
    assert.deepEqual(errors, [])
    await manager.close()
  }
})

test('SDK launch metadata rejects unsupported and malformed providers without replacing active capability state', controlled, async t => {
  const root = mkdtempSync(join(ownedRoot!, 'tockteam-launch-provider-')), runtime = join(root, 'host'), folder = join(root, 'source')
  const install = new UserRaycastInstall(join(root, 'installed')), messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>()
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact,
    onMessage: (_owner, message) => { if (manager.childPid) groups.add(manager.childPid); messages.push(message) }, onError: (_owner, error) => errors.push(error.message),
  })
  t.after(async () => {
    await manager.close()
    t.diagnostic(`Manager closed groups ${[...groups].join(', ')}; supported owner supplies whole-tree cleanup.`)
    rmSync(root, { recursive: true, force: true })
  })
  await buildUserRaycast(runtime); mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'launch-provider', title: 'Offline Provider Fixture', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(folder, 'run.js'), `
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1500);
    const React = require('react'), { List, Cache, environment, LaunchType, configureCompatibility } = require('@raycast/api'); global.fetch = () => { throw Error('Network prohibited'); };
    exports.default = function Command() {
      const identity = { extensionName: 'configured', entryPointName: 'stable', entryPointMode: 'view' };
      const base = { native: async () => { throw Error('Native prohibited'); }, selection: async () => '', toast: () => {},
        cache: () => ({ get: () => 'kept', set: () => {}, remove: () => false, clear: () => {}, subscribe: () => () => {} }) };
      for (const provider of [base, { ...base, environment: identity }]) {
        configureCompatibility(provider);
        let rejected = false; try { environment.launchType; } catch (error) { rejected = /environment.launchType is not admitted/.test(String(error)); }
        if (!rejected) throw Error('Missing launch type reported compatibility');
      }
      for (const launchType of [LaunchType.UserInitiated, LaunchType.Background]) {
        const supplied = { ...identity, launchType }; configureCompatibility({ ...base, environment: supplied }); supplied.launchType = 'changed';
        if (environment.launchType !== launchType || environment.commandName !== 'stable') throw Error('Mutable launch snapshot');
        for (const invalid of [null, '', 1, 'manual', 'view', {}, []]) {
          let rejected = false; try { configureCompatibility({ ...base, cache: () => ({ get: () => 'replaced' }), environment: { ...identity, launchType: invalid } }); } catch (error) { rejected = /Invalid command environment/.test(String(error)); }
          if (!rejected || environment.launchType !== launchType || new Cache().get('key') !== 'kept') throw Error('Invalid launch metadata replaced active provider');
        }
      }
      return React.createElement(List, null, React.createElement(List.Item, { title: 'Launch Providers Validated' }));
    };
  `)
  const candidate = install.prepare(folder, 'run'); install.approve(candidate.digest); install.enable()
  const opening = manager.start(owner); if (manager.childPid) groups.add(manager.childPid); await opening
  assert.ok(JSON.stringify(messages.find(message => message.type === 'ready')?.root).includes('Launch Providers Validated'), JSON.stringify({ errors, messages }))
  assert.deepEqual(errors, [])
})

for (const mode of ['view', 'no-view', 'menu-bar'] as const) test(`${mode} launch inputs survive the approved snapshot and reach import-time context and immutable command props`, controlled, async t => {
  const root = mkdtempSync(join(ownedRoot!, 'launch-input-')), runtime = join(root, 'runtime'), source = join(root, 'source'), importedPath = join(root, 'imported.json'), propsPath = join(root, 'props.json')
  const install = new UserRaycastInstall(join(root, 'installed')), messages: UserRaycastMessage[] = [], errors: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact,
    onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => errors.push(error.message),
    copyText: () => { throw Error('Native effects prohibited') }, presentHud: inertUserRaycastHudPresenter,
  })
  t.after(async () => { await manager.close(); t.diagnostic(`Private fixture retained at ${root}; supported owner supplies whole-tree cleanup.`) })
  await buildUserRaycast(runtime); mkdirSync(source)
  const manifest = { name: 'launch-input', title: 'Offline Launch Inputs', commands: [{ name: 'show', mode, arguments: [
    { name: 'query', type: 'text', placeholder: 'Search', required: true }, { name: 'seconds', type: 'text', placeholder: 'Seconds', required: false },
    { name: 'category', type: 'dropdown', placeholder: 'Category', data: [{ title: 'Code', value: 'code' }, { title: 'Programming', value: 'code' }], required: false },
  ] }] }
  writeFileSync(join(source, 'package.json'), JSON.stringify(manifest))
  if (mode === 'menu-bar') writeFileSync(join(source, 'icon.png'), readFileSync(resolve('assets/icon.png')))
  const code = `
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1500);
    const React=require('react'),{List,MenuBarExtra,environment,showHUD}=require('@raycast/api'),fs=require('node:fs');global.fetch=()=>{throw Error('Network prohibited')};
    const atImport={launchType:environment.launchType,context:environment.launchContext};
    fs.writeFileSync(${JSON.stringify(importedPath)},JSON.stringify(atImport));process.env.TOCKTEAM_USER_RAYCAST_LAUNCH='changed';
    const frozen=value=>!value||typeof value!=='object'||Object.isFrozen(value)&&Object.values(value).every(frozen);
    exports.default=function Command(props){
      if(!frozen(props)||!frozen(environment.launchContext))throw Error('Mutable launch inputs');
      if(props.launchContext&&JSON.stringify(props.launchContext)!==JSON.stringify(environment.launchContext))throw Error('Context aliases differ');
      fs.writeFileSync(${JSON.stringify(propsPath)},JSON.stringify(props));
      if(${JSON.stringify(mode)}==='no-view')return showHUD('Launch Inputs Received');
      const Container=${JSON.stringify(mode)}==='menu-bar'?MenuBarExtra:List;return React.createElement(Container,null,React.createElement(Container.Item,{title:'Launch Inputs Received'}));
    };
  `
  new Script(code, { filename: 'launch-input/show.js' }); writeFileSync(join(source, 'show.js'), code)
  const candidate = install.prepare(source, 'show'); install.approve(candidate.digest); install.enable()
  // Live source changes are not the executing command's declarations.
  writeFileSync(join(source, 'package.json'), JSON.stringify({ ...manifest, commands: [{ name: 'show', mode }] }))
  const input = { arguments: { query: '  Étude 李 🙂  ', category: 'code' }, launchContext: { run: 1, nested: [false, 0, null, { value: 'Context Only' }] }, fallbackText: 'Fallback Query', launchType: 'userInitiated' as 'userInitiated' | 'background' }
  for (const run of [1, 2]) {
    messages.length = errors.length = 0; input.launchContext.run = run; input.launchType = run === 1 ? 'userInitiated' : 'background'
    const expectedContext = JSON.parse(JSON.stringify(input.launchContext)), expectedQuery = input.arguments.query, expectedType = mode === 'view' ? 'userInitiated' : input.launchType
    const opening = manager.start(run === 1 ? owner : { webContentsId: 23 }, input)
    input.arguments.query = `Changed After Start ${run}`; input.launchContext.nested[3] = { value: 'Changed After Start' }
    await opening
    const deadline = performance.now() + 5000
    while (!messages.some(message => message.type === (mode === 'no-view' ? 'outcome' : 'ready')) && !errors.length && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
    assert.deepEqual(errors, [])
    if (mode === 'no-view') assert.equal(messages.find(message => message.type === 'outcome')?.succeeded, true, JSON.stringify(messages))
    assert.deepEqual(JSON.parse(readFileSync(importedPath, 'utf8')), { launchType: expectedType, context: expectedContext })
    assert.deepEqual(JSON.parse(readFileSync(propsPath, 'utf8')), { launchType: expectedType, arguments: { query: expectedQuery, seconds: '', category: 'code' }, launchContext: expectedContext, fallbackText: 'Fallback Query' })
    assert.equal(JSON.stringify(messages).includes('Context Only'), false, 'Private launch context is not automatically projected into renderer messages')
    await manager.close()
  }
})

test('rejected launch inputs never import a command or create support data and do not prevent a valid next launch', controlled, async t => {
  const root = mkdtempSync(join(ownedRoot!, 'launch-rejection-')), runtime = join(root, 'runtime'), source = join(root, 'source'), imported = join(root, 'imported.txt'), installed = join(root, 'installed')
  const install = new UserRaycastInstall(installed), messages: UserRaycastMessage[] = [], errors: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => errors.push(error.message) })
  t.after(async () => { await manager.close(); t.diagnostic(`Private fixture retained at ${root}; supported owner supplies whole-tree cleanup.`) })
  await buildUserRaycast(runtime); mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'launch-rejection', title: 'Offline Rejection', commands: [{ name: 'show', mode: 'view', arguments: [{ name: 'query', type: 'text', placeholder: 'Query', required: true }] }] }))
  const code = `Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1500);const React=require('react'),{List}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};require('node:fs').writeFileSync(${JSON.stringify(imported)},'Imported');exports.default=()=>React.createElement(List,null,React.createElement(List.Item,{title:'Valid Launch'}));`
  new Script(code, { filename: 'launch-rejection/show.js' }); writeFileSync(join(source, 'show.js'), code)
  const candidate = install.prepare(source, 'show'); install.approve(candidate.digest); install.enable()
  let reads = 0
  const getter = Object.defineProperty({}, 'arguments', { enumerable: true, get() { reads++; return { query: 'Never' } } })
  const cycle: Record<string, unknown> = {}; cycle.self = cycle
  for (const input of [undefined, {}, { arguments: {} }, { arguments: { query: '   ' } }, { arguments: { query: 'Private', unknown: 'Never' } },
    { arguments: { query: 'Private' }, launchType: 'tool' }, { arguments: { query: 'Private' }, launchContext: cycle },
    { arguments: { query: 'Private' }, launchContext: { text: 'x'.repeat(32768) } }, getter]) {
    await assert.rejects(manager.start(owner, input as any), /Invalid command launch inputs|Missing required command argument/)
    assert.equal(manager.childPid, undefined); assert.equal(existsSync(imported), false)
    assert.equal(existsSync(join(installed, 'state/launch-rejection.support')), false)
    assert.equal(install.status().digest, candidate.digest); assert.deepEqual(messages, []); assert.deepEqual(errors, [])
  }
  assert.equal(reads, 0)
  for (const expected of ['b'.repeat(64), '', null, 17]) {
    await assert.rejects(manager.start(owner, { arguments: { query: 'Accepted' } }, expected as any), /installed command changed/)
    assert.equal(manager.childPid, undefined); assert.equal(existsSync(imported), false)
    assert.equal(existsSync(join(installed, 'state/launch-rejection.support')), false)
  }
  await manager.start(owner, { arguments: { query: 'Accepted' } }, candidate.digest)
  assert.equal(readFileSync(imported, 'utf8'), 'Imported')
  assert.ok(messages.some(message => message.type === 'ready'))
  assert.deepEqual(errors, [])
})
