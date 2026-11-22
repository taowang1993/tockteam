import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { after, test } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error Existing first-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { freePort } from '../scripts/launcher-packaged-smoke.mjs'
// @ts-expect-error Private image proof fixture is JavaScript.
import { prepareImageProofFixture, startImageProofServer, widerActionIconSpecifications } from '../scripts/raycast-image-proof-scene.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

const repoRoot = resolve(process.cwd())
const artifact = join(repoRoot, 'plugins/trusted-raycast/vendor/google-translate.tar')
const nodePath = process.execPath
type Node = { type: string; props: Record<string, unknown>; children?: Array<Node | string> }
const flatten = (node: Node | undefined): Node[] => node ? [node, ...(node.children ?? []).flatMap(child => typeof child === 'string' ? [] : flatten(child))] : []
const waitFor = async (check: () => boolean, label: string, timeoutMs = 15000): Promise<void> => {
  const deadline = performance.now() + timeoutMs
  while (performance.now() < deadline) {
    if (check()) return
    await new Promise(resolveWait => setTimeout(resolveWait, 10))
  }
  assert.ok(check(), label)
}
after(() => stop())

test('the real first-party child projects sanitized Action Panel image icons without invoking clipboard actions', { timeout: 30000 }, async t => {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'tockteam-action-panel-image-manager-'))
  const rootIdentity = lstatSync(root)
  const source = join(root, 'source'), runtime = join(root, 'runtime')
  mkdirSync(source, { mode: 0o700 })
  let server: Awaited<ReturnType<typeof startImageProofServer>> | undefined
  let manager: UserRaycastManager | undefined
  let retirement: CapturedChildRetirement | undefined
  t.after(async () => {
    try {
      await manager?.close()
      if (retirement) retirement.assertRetired()
    } finally {
      await server?.close()
      const currentRoot = lstatSync(root)
      assert.ok(currentRoot.isDirectory() && !currentRoot.isSymbolicLink(), 'The original private fixture root remains a directory')
      assert.equal(currentRoot.dev, rootIdentity.dev, 'The original fixture root device is retained before cleanup')
      assert.equal(currentRoot.ino, rootIdentity.ino, 'The original fixture root inode is retained before cleanup')
      assert.equal(currentRoot.uid, rootIdentity.uid, 'The original fixture root owner is retained before cleanup')
      assert.equal(currentRoot.mode, rootIdentity.mode, 'The original fixture root mode is retained before cleanup')
      rmSync(root, { recursive: true, force: true })
      assert.equal(existsSync(root), false, 'The exact private Manager fixture root is removed')
      t.diagnostic(`Removed Action Panel projection fixture root: ${basename(root)}`)
    }
  })

  const remoteURL = `http://127.0.0.1:${await freePort()}/image.webp`
  const fixture = prepareImageProofFixture(source, remoteURL, { widerRasters: true })
  server = await startImageProofServer(remoteURL, fixture.remoteBytes, { widerRasters: true })
  const install = new UserRaycastInstall(join(root, 'installed'))
  const messages: UserRaycastMessage[] = [], errors: string[] = [], owner = { webContentsId: 83 }
  const clipboardCalls: string[] = []
  const observed = observeSpawnedChildren(t)

  await buildUserRaycast(runtime)
  const candidate = install.prepare(source, 'show')
  install.approve(candidate.digest)
  install.enable()
  manager = new UserRaycastManager({
    install, runtime, nodePath, artifact,
    clipboardForSession: () => ({
      copyText: () => { clipboardCalls.push('copy') },
      write: () => { clipboardCalls.push('write') },
    }),
    pasteClipboardForSession: () => () => { clipboardCalls.push('paste') },
    onSession: () => { if (manager?.childPid && !retirement) retirement = observed.capture(manager.childPid) },
    onMessage: (_owner, message) => messages.push(message),
    onError: (_owner, error) => errors.push(error.message),
  })
  await manager.start(owner)
  assert.ok(manager.childPid, 'The real first-party SDK child starts under the owned Manager')
  if (!retirement) retirement = observed.capture(manager.childPid)

  const latest = (): UserRaycastMessage | undefined => messages.findLast(message => message.type === 'ready' || message.type === 'patch')
  const currentTree = (): Node | undefined => latest()?.root as Node | undefined
  const specs: ReadonlyArray<{ title: string; source: string; expectedMime: string; mask?: string }> = widerActionIconSpecifications(remoteURL, 'light')
  await waitFor(() => {
    const grid = flatten(currentTree()).find(node => node.type === 'raycast-grid-item' && node.props.title === 'WebP')
    return server.requests.length === 1 && grid?.props.contentDark === specs.find(spec => spec.title === 'WebP Action')?.source
  }, 'Host did not fetch the WebP fixture and publish its canonical renderer data URI')

  const initial = latest()
  assert.ok(initial)
  assert.equal(messages.some(message => message.type === 'error'), false, JSON.stringify(messages.filter(message => message.type === 'error')))
  const openList = flatten(initial.root as Node).find(node => node.type === 'raycast-action' && node.props.title === 'Show List Images')
  assert.ok(openList && typeof openList.props.actionEventId === 'string')
  await manager.send(owner, { kind: 'action', revision: initial.revision, eventId: String(openList.props.actionEventId), sessionId: initial.sessionId })

  await waitFor(() => {
    const tree = currentTree()
    const row = flatten(tree).find(node => node.type === 'raycast-list-item' && node.props.title === 'Raster Actions')
    if (!row) return false
    const actions = new Map(flatten(row).filter(node => node.type === 'raycast-action').map(node => [node.props.title, node]))
    return specs.every(spec => actions.get(spec.title)?.props.iconDark === spec.source)
  }, 'First-party Manager projection did not resolve all Action Panel image sources')

  const frame = latest()!, tree = frame.root as Node
  const nodes = flatten(tree)
  const actions = new Map(nodes.filter(node => node.type === 'raycast-action').map(node => [node.props.title, node]))
  assert.deepEqual([...actions.keys()], [...specs.map(spec => spec.title), 'Back to Images'])
  for (const spec of specs) {
    const action = actions.get(spec.title)
    assert.ok(action, `${spec.title} is present in the projected Action Panel`)
    assert.equal(action.props.iconLight, spec.source, `${spec.title} light projection uses its canonical source`)
    assert.equal(action.props.iconDark, spec.source, `${spec.title} dark projection uses its canonical source`)
    const observedMime = /^data:(image\/[a-z0-9.+-]+);base64,/iu.exec(String(action.props.iconLight))?.[1]
    assert.equal(observedMime, spec.expectedMime, `${spec.title} MIME is read from the projected source`)
    if (spec.mask) assert.equal(action.props.iconMask, 'circle')
  }
  const copy = actions.get('Copy Image'), paste = actions.get('Paste Image')
  assert.ok(copy && paste)
  assert.equal(copy.props.title, 'Copy Image')
  assert.equal(paste.props.title, 'Paste Image')
  assert.equal(typeof copy.props.actionEventId, 'string')
  assert.equal(typeof paste.props.actionEventId, 'string')
  assert.ok(!JSON.stringify(tree).includes(remoteURL), 'The raw loopback URL is kept out of the child projection')
  type Request = { method: string; path: string; status: number }
  assert.deepEqual(server.requests.map(({ method, path, status }: Request) => [method, path, status]), [['GET', '/image.webp', 200]])
  assert.deepEqual(clipboardCalls, [], 'Displaying the icons never calls a clipboard provider')
  assert.equal(messages.some(message => message.type === 'outcome' && [copy.props.actionEventId, paste.props.actionEventId].includes(message.eventId)), false,
    'Copy and Paste actions are displayed but never invoked')
  assert.deepEqual(errors, [])
})
