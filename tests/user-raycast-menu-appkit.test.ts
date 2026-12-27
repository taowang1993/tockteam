import assert from 'node:assert/strict'
import { existsSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { createUserRaycastDesktopMenu } from '../src/user-raycast-desktop-menu.ts'
import { spawnOwnedChild, stopOwnedChild, hasOwnedChildRetired } from '../src/user-raycast-process.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'

const { userRaycastMacToolchain } = await import(new URL('../scripts/user-raycast-applications-build.mjs', import.meta.url).href)
const { createUserRaycastOwnedTemporary } = await import(new URL('../scripts/user-raycast-owned-temporary.mjs', import.meta.url).href)

async function runMenuFixture(wires?: string[]) {
  const [clang, sdk] = userRaycastMacToolchain()
  const repo = fileURLToPath(new URL('../', import.meta.url))
  const headers = [dirname(dirname(process.execPath)), join(repo, '.stage/node-runtime')]
    .map(path => join(path, 'include/node')).find(path => existsSync(join(path, 'node_api.h')))
  assert.ok(headers, 'Node development headers are required')
  const root = mkdtempSync(join(tmpdir(), 'tockteam-menu-appkit.noindex-'))
  const temp = createUserRaycastOwnedTemporary(root)
  temp.pin()
  const children: ReturnType<typeof spawnOwnedChild>[] = []
  async function run(file: string, args: string[], input = '') {
    const child = spawnOwnedChild(file, args, { detached: true, stdio: 'pipe',
      env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: join(root, 'modules') } })
    children.push(child)
    let timer: NodeJS.Timeout | undefined
    try {
      return await new Promise<string>((resolve, reject) => {
        timer = setTimeout(() => reject(Error('AppKit fixture timed out')), 60_000)
        let stdout = '', stderr = ''
        child.on('error', reject)
        child.stdin.on('error', reject)
        for (const pipe of [child.stdout, child.stderr]) pipe.setEncoding('utf8').on('data', text => {
          if (stdout.length + stderr.length > 1024 * 1024) return reject(Error('AppKit fixture output too large'))
          if (pipe === child.stdout) stdout += text
          else stderr += text
        })
        child.on('close', code => code === 0 ? resolve(stdout) : reject(Error(`AppKit fixture exited ${code} ${stderr}`)))
        child.stdin.end(input)
      })
    } finally {
      clearTimeout(timer)
      await stopOwnedChild(child, 250, true)
    }
  }
  const binary = join(root, wires ? 'read-menu' : 'tracking.node')
  try {
    await run(clang + '++', ['-isysroot', sdk, '-std=c++17', '-mmacosx-version-min=12.0', '-fobjc-arc', '-Wall', '-Wextra', '-Werror',
      '-I', headers, '-I', join(repo, 'src'), '-Wl,-undefined,dynamic_lookup', '-framework', 'AppKit', '-framework', 'Foundation',
      '-framework', 'CoreGraphics', '-framework', 'CoreText', '-framework', 'Carbon',
      ...(wires ? [join(repo, 'tests/fixtures/user-raycast-menu-appkit.mm')] : ['-bundle', join(repo, 'tests/fixtures/user-raycast-menu-tracking.mm')]), '-o', binary])
    if (!wires) {
      const output = await run(process.execPath, ['--input-type=commonjs', '-e', `
        const simulate = require(process.argv[1])
        const samples = [[], [], []]
        simulate(open => samples[0].push(open), 1, false)
        simulate(open => samples[1].push(open), 1024, false)
        simulate(open => samples[2].push(open), 1, true)
        process.on('exit', () => require('node:fs').writeSync(1, JSON.stringify(samples)))
      `, binary])
      return JSON.parse(output)
    }
    const output = await run(binary, [], wires.join('\n') + '\n')
    return output.trim().split('\n').map(line => JSON.parse(line))
  } finally {
    for (const child of children) assert.ok(hasOwnedChildRetired(child, { group: true }), 'compiler and reader groups must exit')
    temp.remove()
    assert.ok(!existsSync(root))
  }
}

test('a synchronous Mac menu popup delivers both edges, bounds bursts and drops retired owners', { skip: process.platform !== 'darwin', timeout: 135_000 }, async () => {
  assert.deepEqual(await runMenuFixture(), [[true, false], [true, false], []])
})

test('Mac menu labels and shortcuts follow the current action across refreshes', { skip: process.platform !== 'darwin', timeout: 135_000 }, async () => {
  const wires: string[] = []
  const menu = createUserRaycastDesktopMenu({
    icon: () => Buffer.from(fileIconPNG.split(',')[1]!, 'base64'),
    createNative: () => ({ update: wire => wires.push(wire), close() {} }),
    send: () => assert.fail('Unexpected extension callback'), onError: error => assert.fail(error),
  })
  const item = (title: string, id: number, key: string, modifiers: string[], props = {}) => ({
    type: 'raycast-menu-item', children: [], props: { title, actionEventId: 'action-' + id, shortcut: JSON.stringify({ key, modifiers }), ...props },
  })
  function show(revision: number, title: string, tooltip: string, children: unknown[]) {
    menu.accept({ webContentsId: 1 }, { type: revision ? 'patch' : 'ready', extensionId: 'fixture', sessionId: 'menu', revision,
      root: { type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title, tooltip, icon: 'Circle' }, children }] } })
  }
  try {
    show(0, '', 'Mac Menu Actions', [
      item('Standard Action', 0, 'k', ['cmd'], { subtitle: 'Today', tooltip: 'Run the daily task.' }),
      item('', 1, 'k', ['cmd'], { icon: 'Circle', isAlternate: true, tooltip: 'Option Action' }),
      item('Another Action', 2, 'j', ['ctrl', 'shift']),
      { type: 'raycast-menu-submenu', props: { title: 'More Actions' }, children: [item('Nested Action', 3, 'm', ['cmd', 'ctrl'])] },
    ])
    show(1, 'Projects', 'Show projects.', [
      item('Current Project', 1, 'k', ['cmd']),
      item('  ', 0, 'j', ['ctrl', 'shift'], { tooltip: 'New Project' }),
      { type: 'raycast-menu-separator', props: {}, children: [] },
      { type: 'raycast-menu-submenu', props: { title: 'Recent Projects' }, children: [] },
    ])
    show(2, '', 'Saved Projects', [item('Open Project', 0, 'm', ['cmd', 'ctrl'])])
    show(3, '', '', [item('', 0, 'k', ['cmd'], { icon: 'Circle' })])
    show(4, 'Help', '', [{ type: 'raycast-menu-item', props: { title: 'Unavailable', shortcut: JSON.stringify({ key: 'k', modifiers: ['cmd'] }) }, children: [] }])
  } finally { menu.close() }
  const [first, next, last, unnamed, disabled] = await runMenuFixture(wires)
  assert.deepEqual(first.presses, [['action-0'], ['action-1'], ['action-2'], ['action-3']])
  assert.deepEqual(next.presses, [['action-1'], [], ['action-0'], []])
  assert.deepEqual(last.presses, [[], [], [], ['action-0']])
  assert.equal(first.title, '')
  assert.equal(first.label, 'Mac Menu Actions')
  assert.equal(first.rows[0].label, 'Standard Action  Today')
  assert.equal(first.rows[0].help, 'Run the daily task.')
  assert.equal(first.rows[1].title, '')
  assert.equal(first.rows[1].label, 'Option Action')
  assert.equal(first.rows[1].help, '')
  assert.equal(first.rows[3].children[0].label, 'Nested Action')
  assert.equal(next.label, 'Projects')
  assert.equal(next.rows[0].label, 'Current Project')
  assert.equal(next.rows[1].label, 'New Project')
  assert.equal(last.label, 'Saved Projects')
  assert.equal(last.rows[0].label, 'Open Project')
  assert.equal(last.rows[0].help, '')
  assert.equal(unnamed.label, 'Extension Menu')
  assert.equal(unnamed.rows[0].label, 'Menu Item')
  assert.equal(first.menu, 'Mac Menu Actions')
  assert.equal(first.rows[3].submenu, 'More Actions')
  assert.equal(next.menu, 'Projects')
  assert.equal(next.rows[3].submenu, 'Recent Projects')
  assert.equal(next.rows[3].enabled, false)
  assert.equal(last.menu, 'Saved Projects')
  assert.equal(unnamed.menu, 'Extension Menu')
  assert.equal(disabled.rows[0].enabled, false)
  assert.deepEqual(disabled.presses, [[], [], [], []])
})
