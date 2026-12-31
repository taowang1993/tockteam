// These documents and functions are embedded in the five opt-in entry points.
// Keep all requests static. Only variables can contain values from forms or Linear.
export const documents = Object.freeze({
  teams: 'query Teams { viewer { id } teams(first:100) { nodes { id key name } } }',
  issueOptions: `query IssueOptions($id: String!, $limit: Int!) {
    team(id:$id) { id name states(first:50) { nodes { id name } }
      members(first:100) { nodes { id name } }
      labels(first:$limit) { nodes { id name } }
      cycles(first:25) { nodes { id name number } }
      projects(first:100) { nodes { id name } }
    }
  }`,
  milestones: 'query Milestones($id:String!) { project(id:$id) { projectMilestones(first:50) { nodes { id name } } } }',
  projectOptions: `query ProjectOptions {
    teams(first:100) { nodes { id key name } }
    users(first:100) { nodes { id name } }
    projectStatuses(first:50) { nodes { id name } }
  }`,
  issue: 'query Issue($id:String!) { issue(id:$id) { id identifier title url } }',
  issueCreate: 'mutation CreateIssue($input:IssueCreateInput!) { issueCreate(input:$input) { success issue { id title identifier url } } }',
  projectCreate: 'mutation CreateProject($input:ProjectCreateInput!) { projectCreate(input:$input) { success project { id name url } } }',
  commentCreate: 'mutation CreateComment($input:CommentCreateInput!) { commentCreate(input:$input) { success comment { id url } } }',
  inbox: `query Inbox($after:String) {
    organization { urlKey }
    notifications(first:50, after:$after) {
      nodes { id type readAt snoozedUntilAt
        ... on IssueNotification { issue { identifier title url } comment { url } }
        ... on ProjectNotification { project { name url } projectUpdate { url } }
      }
      pageInfo { hasNextPage endCursor }
    }
  }`,
  mark: 'mutation MarkRead($id:String!, $input:NotificationUpdateInput!) { notificationUpdate(id:$id, input:$input) { success } }',
})

export function linearOperations(name, graph, confirm) {
  const text = value => typeof value === 'string' ? value.trim() : ''
  const needed = (value, message) => {
    if (!text(value)) throw Error(message)
    return text(value)
  }
  const list = values => [...new Set(Array.isArray(values) ? values.map(text).filter(Boolean) : [])]
  function date(value) {
    if (!value) return
    const day = value instanceof Date ? [value.getFullYear(), String(value.getMonth() + 1).padStart(2, '0'),
      String(value.getDate()).padStart(2, '0')].join('-') : String(value).split('T')[0]
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day))
      || new Date(day).toISOString().slice(0, 10) !== day) throw Error('Choose a valid date.')
    return day
  }
  function optional(input, values, fields) {
    for (const key of fields) if (text(values[key])) input[key] = text(values[key])
  }
  async function resolveIssue(value) {
    const id = needed(value, 'Enter an issue ID.').toUpperCase()
    const { issue } = await graph(documents.issue, { id })
    if (!issue?.id || (issue.identifier?.toUpperCase() !== id && issue.id.toUpperCase() !== id)) {
      throw Error('Check the issue ID and try again.')
    }
    return issue
  }
  async function issueOptions(id, limit) {
    const { team } = await graph(documents.issueOptions, { id, limit: Math.max(1, Math.min(100, parseInt(limit, 10) || 100)) })
    if (team?.id !== id) throw Error('Choose an available team.')
    return team
  }
  const unknown = 'Could not confirm the change. Check Linear before trying again.'
  async function write(document, variables, field, item) {
    try {
      const result = (await graph(document, variables))[field]
      if (result?.success === true && (!item || result[item]?.id)) return item ? result[item] : true
    } catch { /* A transport failure can happen after the server commits the change. */ }
    throw Error(unknown)
  }
  let busy = false
  async function exclusive(action) {
    if (busy) return
    busy = true
    try { return await action() } finally { busy = false }
  }
  async function submit(values, preferences = {}) {
    return exclusive(async () => {
      if (name === 'quick-add-comment-to-issue') {
        const body = needed(values.comment, 'Enter a comment.')
        const issue = await resolveIssue(values.issueId)
        if (!await confirm('Add Comment', issue.identifier + ' · ' + issue.title + '\n\n' + body)) return
        return write(documents.commentCreate, { input: { issueId: issue.id, body } }, 'commentCreate', 'comment')
      }
      if (name === 'create-project') {
        const input = { name: needed(values.name, 'Enter a project name.'), teamIds: list(values.teamIds) }
        if (!input.teamIds.length) throw Error('Choose at least one team.')
        optional(input, values, ['leadId', 'statusId', 'description'])
        if (list(values.memberIds).length) input.memberIds = list(values.memberIds)
        if (values.startDate) input.startDate = date(values.startDate)
        if (values.targetDate) input.targetDate = date(values.targetDate)
        if (input.targetDate < input.startDate) throw Error('Choose a target date on or after the start date.')
        if (!await confirm('Create Project', input.name + '\n' + (values.teamNames || input.teamIds.join(', ')))) return
        return write(documents.projectCreate, { input }, 'projectCreate', 'project')
      }
      if (name !== 'create-issue' && name !== 'create-issue-for-myself') throw Error('Choose an issue command.')
      const input = { title: needed(values.title, 'Enter an issue title.') }
      optional(input, values, ['description'])
      let destination
      if (name === 'create-issue-for-myself') {
        const { viewer, teams } = await graph(documents.teams)
        const key = text(preferences.preferredTeamKey).toUpperCase()
        const team = key ? teams.nodes.find(item => item.key.toUpperCase() === key) : teams.nodes[0]
        input.teamId = needed(team?.id, 'Check your preferred team key.')
        input.assigneeId = needed(viewer?.id, 'Sign in to assign this issue to yourself.')
        destination = team.name + ' · Assigned to Me'
        const status = text(preferences.preferredStatusName).toLowerCase()
        if (status) {
          const options = await issueOptions(team.id)
          input.stateId = needed(options.states.nodes.find(item => item.name.toLowerCase() === status)?.id,
            'Check your preferred status for this team.')
        }
      } else {
        input.teamId = needed(values.teamId, 'Choose a team.')
        destination = values.teamName || input.teamId
        optional(input, values, ['stateId', 'assigneeId', 'projectId', 'cycleId'])
        if (input.projectId) optional(input, values, ['projectMilestoneId'])
        if (list(values.labelIds).length) input.labelIds = list(values.labelIds)
        if (values.dueDate) input.dueDate = date(values.dueDate)
        if (text(values.parent)) input.parentId = (await resolveIssue(values.parent)).id
        for (const key of ['priority', 'estimate']) {
          if (values[key] == null || values[key] === '') continue
          const number = Number(values[key])
          if (!Number.isSafeInteger(number) || number < 0 || number > (key === 'priority' ? 4 : 2147483647)) {
            throw Error('Enter a valid ' + key + '.')
          }
          input[key] = number
        }
      }
      if (!await confirm('Create Issue', destination + '\n' + input.title)) return
      return write(documents.issueCreate, { input }, 'issueCreate', 'issue')
    })
  }

  let visible = new Set(), bulkTitle
  async function inbox() {
    if (name !== 'unread-notifications') throw Error('Open Unread Notifications.')
    const items = new Map()
    let url, after = null, more = false
    for (let page = 0; page < 5; page++) {
      const { notifications, organization } = await graph(documents.inbox, { after })
      url = 'https://linear.app/' + encodeURIComponent(organization.urlKey) + '/inbox'
      for (const row of notifications.nodes) {
        if (!row.id || row.readAt || Date.parse(row.snoozedUntilAt) > Date.now()) continue
        const title = row.issue ? row.issue.identifier + ' · ' + row.issue.title
          : row.project?.name || row.type?.replace(/([a-z])([A-Z])/g, '$1 $2') || 'Notification'
        items.set(row.id, { id: row.id, title, url: row.comment?.url || row.issue?.url || row.projectUpdate?.url || row.project?.url || url })
      }
      more = notifications.pageInfo.hasNextPage
      after = notifications.pageInfo.endCursor
      if (!more || !after) break
    }
    visible = new Set(items.keys())
    bulkTitle = more ? 'Mark Loaded as Read' : 'Mark All as Read'
    return { items: [...items.values()], url, more, bulkTitle }
  }
  async function mark(ids) {
    return exclusive(async () => {
      const wanted = list(ids)
      if (!wanted.length || wanted.some(id => !visible.has(id))) throw Error('Refresh the inbox first.')
      const title = wanted.length === 1 ? 'Mark as Read' : bulkTitle
      if (!await confirm(title, wanted.length === 1 ? 'Mark this notification as read?'
        : 'Mark ' + wanted.length + ' loaded notifications as read?')) return
      const readAt = new Date().toISOString()
      for (const id of wanted) {
        if (!visible.has(id)) throw Error('Refresh the inbox first.')
        await write(documents.mark, { id, input: { readAt } }, 'notificationUpdate')
        visible.delete(id)
      }
      return true
    })
  }

  return { submit, inbox, mark, issueOptions,
    teams: async () => (await graph(documents.teams)).teams.nodes,
    projects: () => graph(documents.projectOptions),
    milestones: async id => (await graph(documents.milestones, { id })).project.projectMilestones.nodes }
}
