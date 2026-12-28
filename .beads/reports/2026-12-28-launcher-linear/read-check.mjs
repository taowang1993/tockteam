// An offline and attended test helper for the reviewed nine-view package.
// The parent must call plan.reserve(describeRead(rawBody)) before forwarding that exact string.
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'

// Each value identifies one query document observed with the simulated provider.
// Details, pagination, refresh and changes to data are outside these checks.
const approved = {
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
const views = new Map([
  ['search-issues', ['issues', 'search']],
  ['assigned-issues', ['assigned']],
  ['created-issues', ['created']],
  ['active-cycle', ['viewer', 'teams', 'cycle']],
  ['search-projects', ['projects', 'initiatives']],
  ['search-custom-views', ['views']],
  ['search-documents', ['projects', 'initiatives', 'documents']],
  ['notifications', ['notifications']],
  ['favorites', ['favorites']],
])

function requireRead(ok) {
  if (!ok) throw new Error('Linear read refused')
}

const object = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const id = value => typeof value === 'string' && /^[a-zA-Z0-9-]{1,128}$/u.test(value)

export function describeRead(body) {
  requireRead(typeof body === 'string' && Buffer.byteLength(body) <= 80 * 1024)
  let value
  try { value = JSON.parse(body) } catch { requireRead(false) }
  // The worker uses JSON.stringify. Reject duplicate keys and ambiguous encodings.
  requireRead(object(value) && JSON.stringify(value) === body)
  requireRead(Object.keys(value).every(k => k === 'query' || k === 'variables'))
  requireRead(typeof value.query === 'string' && (value.variables === undefined || object(value.variables)))
  return { sha256: createHash('sha256').update(value.query).digest('hex'), variables: value.variables }
}

export function beginReads(command) {
  const view = views.get(command)
  requireRead(view)
  const remaining = new Set(view)
  let searchTerm, userId, cycleId, received = 0
  function checkVariables(operation, variables) {
    switch (operation) {
      case 'issues': case 'viewer': case 'views':
        return isDeepStrictEqual(variables, {})
      case 'search':
        return searchTerm && isDeepStrictEqual(variables, { term: searchTerm, first: 25, includeArchived: false })
      case 'teams':
        return userId && isDeepStrictEqual(variables, { userId, query: '' })
      case 'cycle':
        return cycleId && isDeepStrictEqual(variables, { cycleId })
      case 'projects':
        return isDeepStrictEqual(variables, { first: command === 'search-projects' ? 20 : null, after: null, searchText: '' })
      case 'documents':
        return isDeepStrictEqual(variables, { query: '' })
      default:
        return variables === undefined
    }
  }
  function acceptData(operation, data) {
    if (operation === 'viewer') {
      requireRead(id(data.viewer?.id))
      userId = data.viewer.id
      return
    }
    const nested = {
      assigned: data.viewer?.assignedIssues, created: data.viewer?.createdIssues,
      search: data.searchIssues, cycle: data.cycle?.issues, views: data.customViews,
    }
    const connection = Object.hasOwn(nested, operation) ? nested[operation] : data[operation]
    const nodes = connection?.nodes
    requireRead(Array.isArray(nodes) && nodes.every(object))
    if (operation === 'issues' || operation === 'search') requireRead(nodes.length <= 25)
    if (operation === 'issues') {
      const first = nodes[0]?.identifier
      searchTerm = typeof first === 'string' && /^[A-Za-z0-9]{1,24}-[0-9]{1,10}$/u.test(first) ? first : 'TockTeam'
    }
    if (operation === 'teams') {
      // Match the view's stable team ordering with an empty selection.
      const rank = team => team.membership?.sortOrder ?? Infinity
      let first
      for (const team of nodes) {
        requireRead(Number.isFinite(rank(team)) || rank(team) === Infinity)
        if (!first || rank(team) < rank(first)) first = team
      }
      if (!first || first.activeCycle === null) remaining.delete('cycle')
      else {
        requireRead(id(first.activeCycle?.id))
        cycleId = first.activeCycle.id
      }
    }
  }
  return {
    get searchTerm() { return searchTerm },
    get done() { return remaining.size === 0 && received === 0 },
    reserve({ sha256, variables }) {
      const operation = view.find(key => approved[key] === sha256)
      requireRead(remaining.has(operation) && checkVariables(operation, variables))
      // Reserve before awaiting the response so an overlapping duplicate cannot pass.
      remaining.delete(operation)
      received++
      let pending = true
      return {
        operation,
        accept(status, payload) {
          requireRead(pending)
          pending = false
          requireRead(status === 200 && object(payload?.data))
          requireRead(payload.errors === undefined || (Array.isArray(payload.errors) && !payload.errors.length))
          acceptData(operation, payload.data)
          received--
        },
      }
    },
  }
}
