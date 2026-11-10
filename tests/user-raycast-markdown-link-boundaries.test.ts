import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { Script } from 'node:vm'
import { after, test } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party private build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

type Node = { type: string; props: Record<string, unknown>; children: Array<Node | string> }
const nodes = (node: Node): Node[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
after(() => stop())

type HostCase = 'legal' | 'extra-field' | 'missing-index' | 'invalid-index' | 'invalid-handle' | 'duplicate-handle' | 'duplicate-index' | 'wrong-ancestry' | 'children' | 'missing-link'
function hostSource(kind: HostCase): string {
  const one = 'See [guide](https://example.invalid/guide).'
  const two = 'Read [first](https://example.invalid/first) and [second](https://example.invalid/second).'
  const markdown = kind === 'duplicate-handle' || kind === 'duplicate-index' ? two : one
  const link = (index: number, actionEventId: string, extra: Record<string, unknown> = {}, children: Array<Node | string> = []): Node => ({ type: 'raycast-detail-markdown-link', props: { index, actionEventId, ...extra }, children })
  let links: Node[]
  switch (kind) {
    case 'legal': links = [link(0, 'action-0')]; break
    case 'extra-field': links = [link(0, 'action-0', { url: 'https://example.invalid/guide' })]; break
    case 'missing-index': links = [({ type: 'raycast-detail-markdown-link', props: { actionEventId: 'action-0' }, children: [] })]; break
    case 'invalid-index': links = [link(-1, 'action-0')]; break
    case 'invalid-handle': links = [link(0, 'forged')]; break
    case 'duplicate-handle': links = [link(0, 'action-0'), link(1, 'action-0')]; break
    case 'duplicate-index': links = [link(0, 'action-0'), link(0, 'action-1')]; break
    case 'wrong-ancestry': links = [link(0, 'action-0')]; break
    case 'children': links = [link(0, 'action-0', {}, ['unexpected'])]; break
    case 'missing-link': links = []; break
  }
  const detail: Node = { type: 'raycast-detail', props: { markdown }, children: links }
  const rootChildren: Array<Node | string> = kind === 'wrong-ancestry' ? [detail, link(0, 'action-99')] : [detail]
  const packet = { type: 'ready', revision: 0, root: { type: 'root', props: { searchable: false, querySequence: 0, navigationDepth: 0, preferenceSetup: false }, children: rootChildren } }
  return `const packet=${JSON.stringify(packet)};packet.extensionId=process.env.TOCKTEAM_USER_RAYCAST_ID;packet.sessionId=process.env.TOCKTEAM_USER_RAYCAST_SESSION;process.stdout.write(JSON.stringify(packet)+'\\n');process.stdout.write=()=>true;const React=require('react');const{Detail}=require('@raycast/api');exports.default=()=>React.createElement(Detail,{markdown:'Safe fallback'});`
}

function publicSource(kind: 'raw-link' | 'raw-link-with-url' | 'raw-link-with-children'): string {
  const props = kind === 'raw-link-with-url' ? "{index:0,actionEventId:'action-0',url:'https://example.invalid/guide'}" : "{index:0,actionEventId:'action-0'}"
  const children = kind === 'raw-link-with-children' ? ",'unexpected child'" : ''
  return `global.fetch=()=>{throw Error('Network prohibited')};const React=require('react');const{Detail}=require('@raycast/api');exports.default=()=>React.createElement(Detail,{markdown:'See [guide](https://example.invalid/guide).'},React.createElement('raycast-detail-markdown-link',${props}${children}));`
}

test('the child rejects caller-created private Markdown-link nodes', { timeout: 30000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-markdown-link-public-boundary-')), folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const children = observeSpawnedChildren(t)
  let childPending = false
  const commands = ['raw-link', 'raw-link-with-url', 'raw-link-with-children'] as const
  try {
    mkdirSync(folder)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'markdown-link-public-boundary', title: 'Markdown Link Public Boundary', commands: commands.map(name => ({ name, mode: 'view' })) }))
    for (const name of commands) { const source = publicSource(name); new Script(source, { filename: `${name}.js` }); writeFileSync(join(folder, `${name}.js`), source) }
    await buildUserRaycast(runtime)
    for (const [index, command] of commands.entries()) {
      const chosen = install.prepare(folder, command); install.approve(chosen.digest); install.enable()
      const messages: UserRaycastMessage[] = [], manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, onMessage: (_owner, message) => messages.push(message) })
      let receipt: CapturedChildRetirement | undefined
      childPending = true
      try {
        const startup = manager.start({ webContentsId: 61 + index }, undefined, undefined, command), pid = manager.childPid
        assert.ok(pid, `${command} child starts before rejecting the private intrinsic`)
        receipt = children.capture(pid)
        t.diagnostic(`Owned ${command} process group: ${pid}`)
        await assert.rejects(startup, /Invalid caller-supplied Markdown link|Invalid extension projection/)
        assert.equal(messages.some(message => message.type === 'ready' || message.type === 'patch'), false)
      } finally {
        await manager.close()
        assert.ok(receipt, 'The original child has a retirement receipt')
        receipt.assertRetired()
        childPending = false
        t.diagnostic(`Retired SDK fixture child: ${receipt.pid}`)
      }
    }
  } finally {
    if (!childPending) {
      rmSync(root, { recursive: true })
      assert.equal(existsSync(root), false)
      t.diagnostic(`Removed SDK fixture root: ${basename(root)}`)
    }
  }
})

test('the Host independently validates Markdown-link ancestry, exact fields, occurrence order and handles', { timeout: 45000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-markdown-link-host-boundary-')), folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const children = observeSpawnedChildren(t)
  let childPending = false
  const cases: HostCase[] = ['legal', 'extra-field', 'missing-index', 'invalid-index', 'invalid-handle', 'duplicate-handle', 'duplicate-index', 'wrong-ancestry', 'children', 'missing-link']
  const names = cases.map(kind => `host-${kind}`)
  try {
    mkdirSync(folder)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'markdown-link-host-boundary', title: 'Markdown Link Host Boundary', commands: names.map(name => ({ name, mode: 'view' })) }))
    for (const kind of cases) { const source = hostSource(kind); new Script(source, { filename: `host-${kind}.js` }); writeFileSync(join(folder, `host-${kind}.js`), source) }
    await buildUserRaycast(runtime)
    for (const [index, kind] of cases.entries()) {
      const command = `host-${kind}`, chosen = install.prepare(folder, command); install.approve(chosen.digest); install.enable()
      const messages: UserRaycastMessage[] = [], manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, onMessage: (_owner, message) => messages.push(message) })
      let receipt: CapturedChildRetirement | undefined
      childPending = true
      try {
        const startup = manager.start({ webContentsId: 71 + index }, undefined, undefined, command), pid = manager.childPid
        assert.ok(pid, `${command} child starts for Host boundary validation`)
        receipt = children.capture(pid)
        t.diagnostic(`Owned ${command} process group: ${pid}`)
        if (kind === 'legal') {
          await startup
          const ready = messages.find(message => message.type === 'ready'); assert.ok(ready, JSON.stringify(messages))
          const link = nodes(ready.root as Node).find(node => node.type === 'raycast-detail-markdown-link')
          assert.ok(link, 'The complete legal forged frame is forwarded to the owner')
          assert.deepEqual(link.props, { index: 0, actionEventId: 'action-0' }); assert.deepEqual(link.children, [])
        } else {
          await assert.rejects(startup)
          assert.ok(messages.some(message => message.type === 'error'), `${command} emits a Host rejection`)
          assert.equal(messages.some(message => message.type === 'ready' || message.type === 'patch'), false)
        }
      } finally {
        await manager.close()
        assert.ok(receipt, 'The original child has a retirement receipt')
        receipt.assertRetired()
        childPending = false
        t.diagnostic(`Retired SDK fixture child: ${receipt.pid}`)
      }
    }
  } finally {
    if (!childPending) {
      rmSync(root, { recursive: true })
      assert.equal(existsSync(root), false)
      t.diagnostic(`Removed SDK fixture root: ${basename(root)}`)
    }
  }
})
