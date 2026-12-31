import assert from 'node:assert/strict'
import { test } from 'node:test'
// @ts-expect-error The package generator emits plain JavaScript.
import { linearOperations, documents } from '../scripts/linear-operations.mjs'

const team = { id: 'blue', key: 'BL', name: 'Blue', states: { nodes: [{ id: 'todo', name: 'Todo' }] } }
const issue = { id: 'uuid', identifier: 'BL-42', title: 'Fix the lights', url: 'https://linear.app/example/issue/BL-42' }
const defaults = {
  viewer: { id: 'me' }, teams: { nodes: [team] }, issue, team,
  issueCreate: { success: true, issue }, commentCreate: { success: true, comment: { id: 'comment' } },
  projectCreate: { success: true, project: { id: 'project', name: 'Plan' } }, notificationUpdate: { success: true },
}

function scenario(name: string, accepted = true, response: Record<string, unknown> = {}) {
  const writes: Record<string, unknown>[] = [], questions: string[] = [], queries: string[] = []
  const graph = async (query: string, variables: Record<string, unknown>) => {
    assert.ok(Object.values(documents).includes(query))
    queries.push(query)
    if (query.startsWith('mutation')) writes.push(variables)
    return { ...defaults, ...response }
  }
  const ops = linearOperations(name, graph, async (title: string, body: string) => {
    questions.push(title + ' ' + body)
    return accepted
  })
  return { ops, writes, questions, queries }
}

test('Create Issue selects the team, normalizes form fields and sends only supported values', async () => {
  const { ops, writes, questions } = scenario('create-issue')
  const item = await ops.submit({ teamId: 'blue', title: ' Repair ', description: 'Check', stateId: 'todo',
    priority: '2', labelIds: ['ui', 'ui'], dueDate: '2027-01-02', estimate: '0', parent: 'bl-42', subscriberIds: ['everyone'] })
  assert.deepEqual(writes, [{ input: { teamId: 'blue', title: 'Repair', description: 'Check', stateId: 'todo',
    priority: 2, labelIds: ['ui'], dueDate: '2027-01-02', estimate: 0, parentId: 'uuid' } }])
  assert.equal(item.id, 'uuid')
  assert.match(questions[0]!, /Repair/)
})

test('Create Project accepts several teams, members, dates and a lead', async () => {
  const { ops, writes } = scenario('create-project')
  const input = { name: 'Plan', teamIds: ['blue', 'green'], memberIds: ['me'], leadId: 'me',
    startDate: '2026-12-30', targetDate: '2027-02-01', statusId: 'planned' }
  assert.equal((await ops.submit(input)).id, 'project')
  assert.deepEqual(writes, [{ input }])
})

test('Create Issue for Myself resolves the viewer, team key and status without accepting a different assignee', async () => {
  const { ops, writes, questions } = scenario('create-issue-for-myself')
  await ops.submit({ title: 'Work', assigneeId: 'other' }, { preferredTeamKey: 'bl', preferredStatusName: 'todo' })
  assert.deepEqual(writes, [{ input: { title: 'Work', teamId: 'blue', stateId: 'todo', assigneeId: 'me' } }])
  assert.match(questions[0]!, /Blue/)
})

test('Quick Add Comment resolves and confirms the exact issue before writing', async () => {
  const { ops, writes, questions } = scenario('quick-add-comment-to-issue')
  await ops.submit({ issueId: 'bl-42', comment: ' Fixed. ' })
  assert.deepEqual(writes, [{ input: { issueId: 'uuid', body: 'Fixed.' } }])
  assert.match(questions[0]!, /BL-42.*Fix the lights/)
  assert.match(questions[0]!, /Fixed\./)
})

for (const [name, fields, preferences] of [
  ['create-project', { name: 'Plan', teamIds: [] }],
  ['create-project', { name: 'Plan', teamIds: ['blue'], startDate: '2026-02-02', targetDate: '2026-01-01' }],
  ['create-issue', { title: '   ', teamId: 'blue' }],
  ['create-issue', { title: 'Plan', teamId: 'blue', dueDate: '2026-02-31' }],
  ['create-issue', { title: 'Plan', teamId: 'blue', priority: '9' }],
  ['create-issue-for-myself', { title: 'Plan' }, { preferredTeamKey: 'Other' }],
  ['create-issue-for-myself', { title: 'Plan' }, { preferredStatusName: 'Other' }],
  ['quick-add-comment-to-issue', { issueId: 'other-2', comment: 'Hello' }],
  ['quick-add-comment-to-issue', { issueId: 'BL-42', comment: '  ' }],
  ['unread-notifications', { title: 'Plan' }],
] as const) test(name + ' rejects invalid input or an unmatched destination', async () => {
  const { ops, writes, questions } = scenario(name)
  await assert.rejects(ops.submit(fields, preferences))
  assert.deepEqual([writes, questions], [[], []])
})

test('Cancel and concurrent submissions never send an extra mutation', async () => {
  for (const accepted of [true, false]) {
    const { ops, writes, questions } = scenario('create-issue', accepted)
    const submit = () => ops.submit({ teamId: 'blue', title: 'One' })
    await Promise.all([submit(), submit()])
    assert.equal(questions.length, 1)
    assert.equal(writes.length, Number(accepted))
  }
})

test('An inconclusive response is reported without retrying a mutation', async () => {
  const { ops, writes } = scenario('create-issue', true, { issueCreate: { success: false } })
  await assert.rejects(ops.submit({ title: 'Work', teamId: 'blue' }), /check Linear/i)
  assert.equal(writes.length, 1)
})

test('Unread Notifications omits read, deferred and duplicate entries and updates only selected entries', async () => {
  const { ops, writes } = scenario('unread-notifications', true, {
    notifications: { nodes: [{ id: 'one', issue }, { id: 'two', readAt: 'today' }, { id: 'one' },
      { id: 'three', snoozedUntilAt: '2999-01-01' }, { id: 'four', type: 'projectUpdate' }], pageInfo: { hasNextPage: false } },
    organization: { urlKey: 'example' },
  })
  const inbox = await ops.inbox()
  assert.deepEqual(inbox.items.map((item: { id: string }) => item.id), ['one', 'four'])
  assert.equal(writes.length, 0)
  await ops.mark(['one'])
  assert.equal(writes.length, 1)
  assert.equal(writes[0]!.id, 'one')
  assert.ok(Date.parse((writes[0]!.input as { readAt: string }).readAt))
  await assert.rejects(ops.mark(['outside']))
})

test('Unread Notifications confirms the loaded scope and resets the title after a complete refresh', async () => {
  const pageInfo = { hasNextPage: true, endCursor: 'older' }
  const { ops, writes, questions } = scenario('unread-notifications', false, {
    notifications: { nodes: [{ id: 'one' }, { id: 'two' }], pageInfo }, organization: { urlKey: 'example' },
  })
  await ops.inbox()
  await ops.mark(['one'])
  await ops.mark(['one', 'two'])
  pageInfo.hasNextPage = false
  await ops.inbox()
  await ops.mark(['one', 'two'])
  assert.deepEqual(questions, [
    'Mark as Read Mark this notification as read?',
    'Mark Loaded as Read Mark 2 loaded notifications as read?',
    'Mark All as Read Mark 2 loaded notifications as read?',
  ])
  assert.deepEqual(writes, [])
})

test('Mark All as Read requires confirmation and cannot modify hidden or stale items', async () => {
  const { ops, writes } = scenario('unread-notifications', false, {
    notifications: { nodes: [{ id: 'one' }, { id: 'two' }], pageInfo: { hasNextPage: false } }, organization: { urlKey: 'example' },
  })
  await ops.inbox()
  await ops.mark(['one', 'two'])
  assert.deepEqual(writes, [])
})
