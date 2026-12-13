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
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
const svg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>').toString('base64')}`
after(() => stop())

type ImageCase = 'legal-png' | 'legal-svg' | 'legal-loading' | 'legal-unavailable' | 'missing-row' | 'extra-row' | 'wrong-index' | 'duplicate-index'
  | 'extra-url' | 'extra-handle' | 'invalid-status' | 'ready-http' | 'ready-missing-source' | 'loading-source' | 'unavailable-source'
  | 'unsafe-svg-image-href' | 'unsafe-svg-tag' | 'wrong-ancestry' | 'nested-action'

function hostSource(kind: ImageCase): string {
  const markdown = kind === 'duplicate-index' ? '![First](https://image.test/first) ![Second](https://image.test/second)' : '![Preview](https://image.test/preview)'
  const row = (index: number, status: string, source?: string, extra: Record<string, unknown> = {}, children: Array<Node | string> = []): Node => ({
    type: 'raycast-detail-markdown-image', props: { index, status, ...(source === undefined ? {} : { source }), ...extra }, children,
  })
  let rows: Node[]
  switch (kind) {
    case 'legal-png': rows = [row(0, 'ready', png)]; break
    case 'legal-svg': rows = [row(0, 'ready', svg)]; break
    case 'legal-loading': rows = [row(0, 'loading')]; break
    case 'legal-unavailable': rows = [row(0, 'unavailable')]; break
    case 'missing-row': rows = []; break
    case 'extra-row': rows = [row(0, 'unavailable'), row(1, 'unavailable')]; break
    case 'wrong-index': rows = [row(1, 'unavailable')]; break
    case 'duplicate-index': rows = [row(0, 'unavailable'), row(0, 'loading')]; break
    case 'extra-url': rows = [row(0, 'unavailable', undefined, { url: 'https://image.test/preview' })]; break
    case 'extra-handle': rows = [row(0, 'unavailable', undefined, { actionEventId: 'action-0' })]; break
    case 'invalid-status': rows = [row(0, 'failed')]; break
    case 'ready-http': rows = [row(0, 'ready', 'https://image.test/preview')]; break
    case 'ready-missing-source': rows = [row(0, 'ready')]; break
    case 'loading-source': rows = [row(0, 'loading', png)]; break
    case 'unavailable-source': rows = [row(0, 'unavailable', png)]; break
    case 'unsafe-svg-image-href': rows = [row(0, 'ready', `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><image href="https://evil.test/x"/></svg>').toString('base64')}`)]; break
    case 'unsafe-svg-tag': rows = [row(0, 'ready', `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>').toString('base64')}`)]; break
    case 'wrong-ancestry': rows = [row(0, 'unavailable')]; break
    case 'nested-action': rows = [row(0, 'unavailable', undefined, {}, [{ type: 'raycast-action', props: { title: 'Forged' }, children: [] }])]; break
  }
  const detail: Node = { type: 'raycast-detail', props: { markdown }, children: kind === 'wrong-ancestry' ? [] : rows }
  const rootChildren: Array<Node | string> = kind === 'wrong-ancestry' ? [detail, rows[0]!] : [detail]
  const packet = { type: 'ready', revision: 0, root: { type: 'root', props: { searchable: false, querySequence: 0, navigationDepth: 0, preferenceSetup: false }, children: rootChildren } }
  return `const packet=${JSON.stringify(packet)};packet.extensionId=process.env.TOCKTEAM_USER_RAYCAST_ID;packet.sessionId=process.env.TOCKTEAM_USER_RAYCAST_SESSION;process.stdout.write(JSON.stringify(packet)+'\\n');process.stdout.write=()=>true;const React=require('react');const{Detail}=require('@raycast/api');exports.default=()=>React.createElement(Detail,{markdown:'Safe fallback'});`
}

test('the Host admits only exact, safe, source-ordered private Markdown-image rows', { timeout: 120_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-markdown-image-host-boundary-')), folder = join(root, 'source'), runtime = join(root, 'runtime')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const children = observeSpawnedChildren(t)
  let childPending = false
  const cases: ImageCase[] = ['legal-png', 'legal-svg', 'legal-loading', 'legal-unavailable', 'missing-row', 'extra-row', 'wrong-index', 'duplicate-index',
    'extra-url', 'extra-handle', 'invalid-status', 'ready-http', 'ready-missing-source', 'loading-source', 'unavailable-source', 'unsafe-svg-image-href', 'unsafe-svg-tag', 'wrong-ancestry', 'nested-action']
  const names = cases.map(kind => `host-${kind}`)
  try {
    mkdirSync(folder)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'markdown-image-host-boundary', title: 'Markdown Image Host Boundary', commands: names.map(name => ({ name, mode: 'view' })) }))
    for (const kind of cases) {
      const source = hostSource(kind)
      new Script(source, { filename: `host-${kind}.js` })
      writeFileSync(join(folder, `host-${kind}.js`), source)
    }
    await buildUserRaycast(runtime)
    for (const [index, kind] of cases.entries()) {
      const command = `host-${kind}`, chosen = install.prepare(folder, command)
      install.approve(chosen.digest); install.enable()
      const messages: UserRaycastMessage[] = [], manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact, onMessage: (_owner, message) => messages.push(message) })
      let receipt: CapturedChildRetirement | undefined
      childPending = true
      try {
        const startup = manager.start({ webContentsId: 101 + index }, undefined, undefined, command), pid = manager.childPid
        assert.ok(pid, `${command} child starts for Host boundary validation`)
        receipt = children.capture(pid)
        t.diagnostic(`Owned ${command} process group: ${pid}`)
        if (kind.startsWith('legal-')) {
          await startup
          const ready = messages.find(message => message.type === 'ready'); assert.ok(ready, JSON.stringify(messages))
          const image = nodes(ready.root as Node).find(node => node.type === 'raycast-detail-markdown-image')
          assert.ok(image, 'A complete legal image row is forwarded to the owner')
          assert.deepEqual(image.props, kind === 'legal-png' ? { index: 0, status: 'ready', source: png }
            : kind === 'legal-svg' ? { index: 0, status: 'ready', source: svg } : { index: 0, status: kind === 'legal-loading' ? 'loading' : 'unavailable' })
          assert.deepEqual(image.children, [])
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
