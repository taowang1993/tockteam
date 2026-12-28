import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { beginReads, describeRead } from './read-check.mjs'

const sample = {
  issues: '048f67bb5f1808942096228a540ae378340416963a7bdad66af611fe5f590898',
  search: '345338caa260c3d63edfdc99a29ab137b1392b769ed40db7ed05e0c72cc7baec',
  assigned: '193e58f287dfb3430a23e86588560ea7467ff34295d6b5b1964b60a1e0a89ddb',
  created: '96f3a0a472ae5a5abae7bfba69614e7f496a08b006385437359a379091eae9f8',
  viewer: '2bc37c1266cb1ed845971009ea0e370dd1a7d12ae34940fcfa714229e7126d02',
  teams: '30415eaba984ac3f6651e6c5d597fdd6980a5d040d2f1a57a1015ea0b07fff84',
  cycle: 'fbacd10bfd1c027e76780fd78532ec68888262274ca2c07748d597a36094f402',
  projects: '97ee77a551bd4f0443acc0e729b41cda653f34f5171f4e3a8e12504fca3eada1',
  initiatives: 'e6b7afcfdd0d5360be2bead7e6023cedbdf4f7492a3717479b03ecde89ca2141',
  views: '158678671000d7d3f97abfb972bcbe6e295a0af05ca74e34d18f08bb3dc535ed',
  documents: '0d3d6a7bc0bf11d1f021f40061b0c19dc0d98d04dc2c5e3eb789d69fb2fe16b4',
  notifications: 'ddd1ea6a34bb141d1506c57d77c2ee39f2768de6773bd73be716f3f145903be2',
  favorites: '6690aa4a95f49b535a7410fc23d1c70ce8678ca7d1f14907c8802716c3d500f1',
}
const pending = (plan, key, variables) => plan.reserve({ sha256: sample[key], variables })
const page = { nodes: [] }
const reject = fn => assert.throws(fn, /^Error: Linear read refused$/u)
const userId = '00000000-0000-4000-8000-000000000003'
const cycleId = '00000000-0000-4000-8000-000000000004'

test('the relay hashes the actual query and refuses extra fields or noncanonical input', () => {
  const query = 'query Viewer {viewer {id}}'
  const hash = createHash('sha256').update(query).digest('hex')
  assert.deepEqual(describeRead(JSON.stringify({ query })), { sha256: hash, variables: undefined })
  const ticket = beginReads('active-cycle')
  reject(() => ticket.reserve(describeRead(JSON.stringify({ query }))))
  for (const text of ['{', '{}', 'null', '{"query":"a","query":"b"}', '{"query":4}',
    JSON.stringify({ query, sha256: sample.viewer }), JSON.stringify({ query, operationName: 'Wrong' }),
    JSON.stringify({ query, variables: [] }), JSON.stringify({ query, variables: null })]) {
    reject(() => describeRead(text))
  }
})

test('only the selected view can reserve its own query and no second request can race it', () => {
  reject(() => beginReads('create-issue'))
  reject(() => beginReads('constructor'))
  for (const [name, key, data] of [
    ['assigned-issues', 'assigned', { viewer: { assignedIssues: page } }],
    ['created-issues', 'created', { viewer: { createdIssues: page } }],
    ['notifications', 'notifications', { notifications: page }],
    ['favorites', 'favorites', { favorites: page }],
    ['search-custom-views', 'views', { customViews: page }],
  ]) {
    const plan = beginReads(name)
    assert.equal(plan.done, false)
    reject(() => pending(plan, 'issues', {}))
    const ticket = pending(plan, key, key === 'views' ? {} : undefined)
    reject(() => pending(plan, key, key === 'views' ? {} : undefined))
    assert.equal(plan.done, false)
    assert.equal(ticket.operation, key)
    ticket.accept(200, { data })
    assert.equal(plan.done, true)
    reject(() => ticket.accept(200, { data }))
  }
})

test('incomplete, failed and partial responses cannot report success or be reused', () => {
  for (const [status, payload] of [
    [200, null], [200, {}], [200, { data: { favorites: {} } }], [200, { data: { favorites: { nodes: [null] } } }],
    [200, { data: { favorites: page }, errors: [{ message: 'private' }] }],
    [200, { data: { favorites: page }, errors: 'private' }], [401, { data: { favorites: page } }],
  ]) {
    const plan = beginReads('favorites')
    const ticket = pending(plan, 'favorites')
    reject(() => ticket.accept(status, payload))
    reject(() => ticket.accept(200, { data: { favorites: page } }))
    assert.equal(plan.done, false)
  }
})

test('Search Issues accepts a single search for the term chosen from the initial list', () => {
  for (const [identifier, term] of [['DEMO-1', 'DEMO-1'], ['invalid term', 'TockTeam']]) {
    const plan = beginReads('search-issues')
    const args = { term, first: 25, includeArchived: false }
    reject(() => pending(plan, 'search', args))
    pending(plan, 'issues', {}).accept(200, { data: { issues: { nodes: [{ identifier }] } } })
    assert.equal(plan.searchTerm, term)
    reject(() => pending(plan, 'search', { ...args, term: 'unrelated' }))
    reject(() => pending(plan, 'search', { ...args, includeArchived: true }))
    pending(plan, 'search', args).accept(200, { data: { searchIssues: page } })
    assert.equal(plan.done, true)
  }
})

test('Active Cycle binds the next two requests to the returned user and an active team cycle', () => {
  const plan = beginReads('active-cycle')
  reject(() => pending(plan, 'teams', { userId, query: '' }))
  pending(plan, 'viewer', {}).accept(200, { data: { viewer: { id: userId } } })
  reject(() => pending(plan, 'teams', { userId: cycleId, query: '' }))
  pending(plan, 'teams', { userId, query: '' }).accept(200, {
    data: { teams: { nodes: [{ activeCycle: { id: cycleId } }, { activeCycle: null }] } },
  })
  reject(() => pending(plan, 'cycle', { cycleId: userId }))
  pending(plan, 'cycle', { cycleId }).accept(200, { data: { cycle: { issues: page } } })
  assert.equal(plan.done, true)
})

test('Active Cycle also works when there is no active cycle', () => {
  const plan = beginReads('active-cycle')
  pending(plan, 'viewer', {}).accept(200, { data: { viewer: { id: userId } } })
  pending(plan, 'teams', { userId, query: '' }).accept(200, {
    data: { teams: { nodes: [{ activeCycle: null }] } },
  })
  assert.equal(plan.done, true)
  reject(() => pending(plan, 'cycle', { cycleId }))
})

test('projects and documents allow concurrent list reads and refuse pagination or document content', () => {
  for (const command of ['search-projects', 'search-documents']) {
    const plan = beginReads(command)
    const docs = command === 'search-documents'
    const args = { first: docs ? null : 20, after: null, searchText: '' }
    reject(() => pending(plan, 'projects', { ...args, after: 'next' }))
    reject(() => pending(plan, 'projects', { ...args, first: docs ? 20 : null }))
    reject(() => pending(plan, 'documents', { documentId: 'private' }))
    const projects = pending(plan, 'projects', args)
    pending(plan, 'initiatives').accept(200, { data: { initiatives: page } })
    projects.accept(200, { data: { projects: page } })
    assert.equal(plan.done, !docs)
    if (docs) pending(plan, 'documents', { query: '' }).accept(200, { data: { documents: page } })
    assert.equal(plan.done, true)
  }
})

test('nested connections cannot be replaced by operation names', () => {
  for (const [command, key] of [
    ['assigned-issues', 'assigned'], ['created-issues', 'created'], ['search-custom-views', 'views'],
  ]) {
    const plan = beginReads(command)
    const ticket = pending(plan, key, key === 'views' ? {} : undefined)
    reject(() => ticket.accept(200, { data: { [key]: page } }))
    assert.equal(plan.done, false)
  }
})

test('Active Cycle accepts only the first team in membership order, even if that team has no cycle', () => {
  const other = { activeCycle: { id: userId }, membership: { sortOrder: 2 } }
  const first = { activeCycle: { id: cycleId }, membership: { sortOrder: 1 } }
  for (const [nodes, selected] of [
    [[other, first], cycleId],
    [[{ ...other, membership: null }, first], cycleId],
    [[first, { ...other, membership: first.membership }], cycleId],
    [[other, { ...first, activeCycle: null }], null],
    [[], null],
  ]) {
    const plan = beginReads('active-cycle')
    pending(plan, 'viewer', {}).accept(200, { data: { viewer: { id: userId } } })
    pending(plan, 'teams', { userId, query: '' }).accept(200, { data: { teams: { nodes } } })
    reject(() => pending(plan, 'cycle', { cycleId: userId }))
    if (selected) {
      pending(plan, 'cycle', { cycleId: selected }).accept(200, { data: { cycle: { issues: page } } })
    } else {
      reject(() => pending(plan, 'cycle', { cycleId }))
    }
    assert.equal(plan.done, true)
  }
})
