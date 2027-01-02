import assert from 'node:assert/strict'
import { test } from 'node:test'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { Script } from 'node:vm'
import { execFileSync } from 'node:child_process'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { LINEAR_COMMANDS } from '../src/user-raycast-linear-package.ts'
import { fakeLinearProvider } from './fixtures/linear-action-provider.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'
// @ts-expect-error First-party runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
// @ts-expect-error JavaScript package generator.
import { renderLinearAction } from '../scripts/linear-commands.mjs'
// @ts-expect-error First-party package generator.
import { prepareLinearCommands } from '../scripts/prepare-linear-search.mjs'

const team = { id: 'team', name: 'Product', key: 'PR', states: { nodes: [{ id: 'triage', name: 'Triage' }] },
  members: { nodes: [{ id: 'me', name: 'Sam' }] }, labels: { nodes: [{ id: 'ui', name: 'Design' }] },
  cycles: { nodes: [] }, projects: { nodes: [] } }
const sample = { viewer: { id: 'me' }, teams: { nodes: [team] }, team, users: team.members, projectStatuses: team.states,
  issue: { id: 'issue', identifier: 'PR-42', title: 'Sample Issue', url: 'https://linear.app/example/issue/PR-42' },
  organization: { urlKey: 'example' }, notifications: { nodes: [{ id: 'one', type: 'issueAssigned' }], pageInfo: { hasNextPage: false } },
  notificationUpdate: { success: true }, issueCreate: { success: true, issue: { id: 'result', identifier: 'PR-43' } },
  projectCreate: { success: true, project: { id: 'result', name: 'Demo', url: 'https://linear.app/example/project/demo' } },
  commentCreate: { success: true, comment: { id: 'comment' } } }

const commands = [
  { name: 'create-issue', title: 'Create Issue', mode: 'view' },
  { name: 'create-project', title: 'Create Project', mode: 'view' },
  { name: 'create-issue-for-myself', title: 'Create Issue for Myself', mode: 'no-view', inputs: { title: 'Demo' } },
  { name: 'quick-add-comment-to-issue', title: 'Quick Add Comment to Issue', mode: 'no-view', inputs: { issueId: 'PR-42', comment: 'A comment' } },
  { name: 'unread-notifications', title: 'Unread Notifications', mode: 'menu-bar' },
]
type Node = { type: string; props: Record<string, string>; children: Node[] }
const nodes = (root: Node): Node[] => [root, ...(root.children || []).flatMap(nodes)]

// Keep the menu failures reproducible without an SDK build or a Linear account.
// The first mark succeeds, the second is rejected, and a later refresh fails.
const menuConnection = `
  const unread = new Set(['first', 'second'])
  let reads = 0, attempts = 0, updates = 0
  const connection = {
    async connect() { if (!attempts++) throw Error('private fixture') },
    async disconnect() { if (attempts > 1) throw Error('private fixture') },
    async graph(query, variables) {
      if (query === documents.mark) return { notificationUpdate: { success: ++updates !== 2 && unread.delete(variables.id) } }
      if (query !== documents.inbox || [2, 4].includes(++reads)) throw Error('private fixture')
      return { organization: { urlKey: 'example' }, notifications: {
        nodes: [...unread].map(id => ({ id, type: id })),
        pageInfo: { hasNextPage: reads > 5, endCursor: String(reads) },
      } }
    },
  }`

test('The five first-party Linear commands run in the public worker with fake sign-in and no external connections', { timeout: 150000 }, async t => {
  const frames: Record<string, unknown> = {}
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'linear-command-fixture-'))), source = join(root, 'source'), runtime = join(root, 'runtime')
  const children = observeSpawnedChildren(t), receipts: CapturedChildRetirement[] = []
  t.after(() => {
    for (const child of receipts) child.assertRetired({ group: true })
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false)
  })
  await buildUserRaycast(runtime)
  const sdk = process.env.TOCKTEAM_LINEAR_OUTPUT
  let provider: ReturnType<typeof fakeLinearProvider> | undefined
  if (sdk) {
    // Exercise the exact five first-party files in the reviewed package.
    // Leave the nine other entry points on disk without ever starting them.
    assert.equal(prepareLinearCommands(sdk, source), LINEAR_COMMANDS.digest)
    for (const { name } of commands) {
      assert.equal(readFileSync(join(source, name + '.js'), 'utf8'), renderLinearAction(name))
    }
    provider = fakeLinearProvider(runtime, sample, commands.map(command => command.name))
  } else {
    mkdirSync(source)
    copyFileSync(resolve('assets/icon.png'), join(source, 'icon.png'))
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'linear-fixtures', title: 'Linear Fixtures',
      commands: commands.map(({ inputs, ...command }) => ({ ...command,
        arguments: Object.keys(inputs ?? {}).map(name => ({ name, placeholder: name, type: 'text', required: true })) })) }))
    for (const { name } of commands) {
      const code = renderLinearAction(name)
      new Script(code)
      // A plain checkout can test the UI and operations without an SDK build.
      const offline = code.replace(/^const connection = linearConnection\(.*$/m, `global.fetch = () => { throw Error('Network disabled') }
        ${name === 'unread-notifications' ? menuConnection
          : `const connection = { connect: async () => {}, disconnect: async () => {}, graph: async () => (${JSON.stringify(sample)}) }`}`)
      assert.notEqual(offline, code)
      writeFileSync(join(source, name + '.js'), offline)
    }
  }
  const install = new UserRaycastInstall(join(root, 'install'))
  const candidate = install.prepare(source, 'create-issue')
  if (provider) assert.equal(candidate.digest, LINEAR_COMMANDS.digest)
  install.approve(candidate.digest)
  install.enable()
  for (const { name, mode, title, inputs } of commands) await t.test(title, async () => {
    const owner = { webContentsId: 9 }, messages: UserRaycastMessage[] = [], warnings: string[] = [], questions: string[] = []
    const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath,
      artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
      ...provider?.options,
      presentAlert: async (_owner, request) => {
        questions.push(request.title)
        return { result: Promise.resolve({ confirmed: true, remember: false }), closed: Promise.resolve(), close() {} }
      },
      onError: (_owner, error) => warnings.push(error.message),
      onMessage: (_owner, message) => { messages.push(message) },
    })
    const latest = () => messages.findLast(m => m.type === 'patch' || m.type === 'ready')
    const rows = () => latest()?.root ? nodes(latest()!.root as Node) : []
    const wait = async (ok: () => boolean) => {
      const end = Date.now() + (provider ? 10_000 : 3500)
      while (!ok() && !warnings.length && Date.now() < end) await new Promise(resolve => setTimeout(resolve, 10))
      assert.deepEqual(warnings, [])
      assert.ok(ok(), JSON.stringify([messages.map(m => [m.type, m.message, m.title]), rows().map(n => [n.type, n.props.title])]).slice(-1600))
    }
    try {
      const opening = manager.start(owner, inputs ? { arguments: inputs } : {}, candidate.digest, name)
      if (manager.childPid) receipts.push(children.capture(manager.childPid))
      await opening
      if (mode === 'view') {
        await wait(() => rows().some(n => n.props.title === title && n.type === 'raycast-action'))
        assert.ok(rows().some(n => n.props.title === (name === 'create-issue' ? 'Title' : 'Name')))
        const pickers = rows().filter(n => n.props.fieldKind === 'tagpicker')
        assert.deepEqual(pickers.map(n => n.props.info), name === 'create-issue'
          ? ['Choose labels for this issue.'] : ['Choose at least one team.', 'Choose project members.'])
        assert.equal(questions.length, 0)
        const frame = latest()!, field = rows().find(n => n.props.title === (name === 'create-issue' ? 'Title' : 'Name'))!
        frames[name] = frame.root
        await manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, eventId: field.props.fieldEventId!,
          requestId: 'sample-title', kind: 'fieldChanged', value: 'Demo' })
        await wait(() => latest()!.revision > frame.revision)
        const action = rows().find(n => n.type === 'raycast-action' && n.props.title === title)!
        await manager.send(owner, { sessionId: frame.sessionId, revision: latest()!.revision,
          eventId: action.props.actionEventId!, kind: 'action' })
        await wait(() => questions.length === 1 && rows().some(n => n.type === 'raycast-detail'))
        assert.deepEqual(questions, [title])
      } else if (mode === 'no-view') {
        await wait(() => questions.length > 0)
        assert.deepEqual(questions, [name === 'create-issue-for-myself' ? 'Create Issue' : 'Add Comment'])
        await wait(() => messages.some(m => m.type === 'toast' && m.style === 'success'))
      } else {
        const click = async (label: string) => {
          await wait(() => rows().some(n => n.props.title === label))
          const frame = latest()!, eventId = rows().find(n => n.props.title === label)!.props.actionEventId!
          const start = messages.length
          manager.send(owner, { sessionId: frame.sessionId, revision: frame.revision, kind: 'menuAction', clickType: 'left-click', eventId })
          await wait(() => messages.slice(start).some(m => m.type === 'outcome' && m.eventId === eventId && m.succeeded))
        }
        const has = (label: string) => rows().some(n => n.props.title === label)
        const expectWarning = async (label: string) => {
          await wait(() => has(label))
          assert.ok(!rows().find(n => n.props.title === label)!.props.actionEventId)
          assert.ok(has('Linear Warning'))
          assert.ok(!JSON.stringify(rows()).includes('private fixture'))
        }
        if (!provider) {
          await click('Sign In to Linear')
          await expectWarning('Sign-in failed. Try again.')
        }
        await click('Sign In to Linear')
        assert.deepEqual(questions, [])
        if (provider) {
          await click('Mark as Read')
          assert.deepEqual(questions, ['Mark as Read'])
        } else {
          await wait(() => has('Mark All as Read'))
          assert.ok(!has('Sign-in failed. Try again.'))
          await click('Mark All as Read')
          await expectWarning('Update incomplete. Refresh before retrying.')
          assert.deepEqual(questions, ['Mark All as Read'])
          await click('Refresh')
          await expectWarning('Refresh failed. Try again.')
          assert.ok(!has('Mark as Read') && !has('Mark All as Read'))
          assert.ok(has('Sign Out'))
          await click('Refresh')
          await wait(() => has('Mark as Read') && !has('Refresh failed. Try again.'))
          assert.ok(has('second') && !has('first') && !has('Update incomplete. Refresh before retrying.'))
          await click('Mark as Read')
          await expectWarning('Marked as read. Refresh to see the latest count.')
          assert.ok(!has('Mark as Read') && !has('Mark All as Read'))
          await click('Refresh')
          const expectEmpty = async (count: string, title: string) => {
            await wait(() => has(count))
            const row = rows().find(n => n.props.title === title)
            assert.equal(row?.type, 'raycast-menu-item', title)
            assert.ok(!row?.props.actionEventId)
            assert.ok(has('Open Inbox') && has('Refresh') && has('Sign Out'))
            assert.ok(!has('Mark as Read') && !has('Mark All as Read') && !has('Mark Loaded as Read'))
          }
          await expectEmpty('Linear 0', 'No Unread Notifications')
          await click('Refresh')
          await expectEmpty('Linear 0+', 'No Unread Notifications on Loaded Pages')
          assert.ok(!has('No Unread Notifications'))
          assert.deepEqual(questions, ['Mark All as Read', 'Mark as Read'])
        }
        await click('Sign Out')
        if (provider) await wait(() => has('Sign In to Linear'))
        else {
          await expectWarning('Check Linear to confirm sign-out.')
          assert.ok(!has('Sign In to Linear'))
          assert.ok(has('Restart the command after checking Linear.'))
        }
      }
    } finally { await manager.close() }
    assert.deepEqual(warnings, [])
    provider?.verify(name)
  })
  // Only the offline fixture can feed a gallery. No account or approval data is exported.
  const gallery = process.env.TOCKTEAM_LINEAR_GALLERY_FORMS
  if (gallery) {
    assert.equal(sdk, undefined)
    assert.deepEqual(Object.keys(frames), ['create-issue', 'create-project'])
    writeFileSync(gallery, JSON.stringify(frames), { flag: 'wx', mode: 0o600 })
  }
  const cli = process.env.TOCKTEAM_LINEAR_BROWSER_CLI
  if (cli) {
    assert.deepEqual(Object.keys(frames), ['create-issue', 'create-project'])
    execFileSync(process.execPath, ['scripts/user-raycast-submenu-browser-proof.mjs', cli, '--linear'], {
      input: JSON.stringify(frames), encoding: 'utf8', stdio: ['pipe', 'inherit', 'inherit'],
    })
  }
})
