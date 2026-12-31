import { documents, linearOperations } from './linear-operations.mjs'
import { linearConnection } from './linear-connection.mjs'

// The package contains self-contained CommonJS entry points. They use only the
// compatibility API and React supplied by the approved command worker.
export function renderLinearAction(name) {
  const source = fn => fn.toString().replaceAll('\r\n', '\n')
  return [
    '"use strict"',
    'const React = require("react"), api = require("@raycast/api")',
    'const documents = ' + JSON.stringify(documents),
    source(linearConnection), source(linearOperations), source(command),
    'const connection = linearConnection(api, process.env.TOCKTEAM_LINEAR_ACTION_CLIENT_ID, process.env.TOCKTEAM_LINEAR_ACTION_SCOPE)',
    'module.exports.default = command(' + JSON.stringify(name) + ', api, React, connection)',
    '',
  ].join('\n')
}

function command(name, api, React, connection) {
  const { Form, ActionPanel, Action, Detail, MenuBarExtra: Menu } = api
  const { createElement: h, useEffect, useRef, useState } = React
  const ops = linearOperations(name, connection.graph, (title, message) => api.confirmAlert({
    title, message: Array.from(message).slice(0, 1500).join('') + (message.length > 1500 ? '…' : ''),
    primaryAction: { title }, dismissAction: { title: 'Cancel' },
  }))
  const linearUrl = value => {
    try {
      const url = new URL(value)
      if (url.origin === 'https://linear.app' && !url.username && !url.password) return url.href
    } catch { /* Missing or untrusted destination. */ }
  }
  const failure = error => api.showToast({ style: api.Toast.Style.Failure, title: 'Linear Command Failed', message: error.message })
  const preferences = () => api.getPreferenceValues()
  const issue = name === 'create-issue'
  const project = name === 'create-project'
  const comment = name === 'quick-add-comment-to-issue'
  const label = project ? 'Create Project' : 'Create Issue'
  const resultTitle = project ? 'Project Created' : comment ? 'Comment Added' : 'Issue Created'
  async function quick(props) {
    try {
      const prefs = preferences()
      await connection.connect()
      const item = await ops.submit(props.arguments, prefs)
      if (!item) return
      const url = linearUrl(item.url)
      await api.showToast({ style: api.Toast.Style.Success, title: resultTitle,
        ...(url ? { primaryAction: { title: 'Open in Linear', onAction: () => api.open(url) } } : {}) })
      if (prefs.shouldCloseMainWindow) await api.closeMainWindow()
    } catch (error) { await failure(error) }
  }

  function picker(id, title, items, options = {}) {
    const { multiple, required, ...props } = options
    const Control = multiple ? Form.TagPicker : Form.Dropdown
    const choices = multiple || required ? items : [{ id: '-', name: id === 'stateId' || id === 'statusId' ? 'Default' : 'None' }, ...items]
    if (multiple) props.info = { teamIds: 'Choose at least one team.', memberIds: 'Choose project members.',
      labelIds: items.length ? 'Choose labels for this issue.' : 'No labels are available for this team.' }[id]
    return h(Control, { id, title, key: id, ...props }, choices.map(row =>
      h(Control.Item, { key: row.id, value: row.id, title: row.name || 'Cycle ' + row.number })))
  }
  const field = (type, id, title, options) => h(type, { key: id, id, title, ...options })
  const date = (id, title) => field(Form.DatePicker, id, title, { type: Form.DatePicker.Type.Date })
  const people = (id, title, rows, multiple = false) => picker(id, title, rows, { multiple })
  const description = () => field(Form.TextArea, 'description', 'Description', { placeholder: 'Add details' })
  function createForm() {
    const [data, setData] = useState(), [teamId, setTeamId] = useState(''), [team, setTeam] = useState()
    const [projectId, setProjectId] = useState('-'), [milestones, setMilestones] = useState([])
    const [error, setError] = useState(''), [result, setResult] = useState(), [attempt, retry] = useState(0)
    const [saving, setSaving] = useState(false), pending = useRef(false)
    const prefs = preferences()
    useEffect(() => {
      let live = true
      async function load() {
        await connection.connect()
        const options = issue ? { teams: { nodes: await ops.teams() } } : await ops.projects()
        if (!options.teams.nodes.length) throw Error('Join a Linear team to continue.')
        if (live) { setData(options); if (issue) setTeamId(options.teams.nodes[0].id) }
      }
      load().catch(e => { if (live) setError(e.message) })
      return () => { live = false }
    }, [attempt])
    useEffect(() => {
      if (!teamId) return
      let live = true
      ops.issueOptions(teamId, prefs.labelsLimit).then(value => { if (live) setTeam(value) })
        .catch(e => { if (live) setError(e.message) })
      return () => { live = false }
    }, [teamId, attempt])
    useEffect(() => {
      if (projectId === '-') return
      let live = true
      ops.milestones(projectId).then(values => { if (live) setMilestones(values) })
        .catch(e => { if (live) void failure(e) })
      return () => { live = false }
    }, [projectId])
    if (result) {
      const url = linearUrl(result.url)
      const actions = []
      if (url) actions.push(h(Action.OpenInBrowser, { key: 'open', title: 'Open in Linear', url }))
      if (issue && result.identifier) {
        const values = { id: result.identifier, title: result.title, url, 'id-as-link': '[' + result.identifier + '](' + url + ')',
          'title-as-link': '[' + result.title + '](' + url + ')' }
        actions.push(h(Action.CopyToClipboard, { key: 'copy', title: 'Copy Issue', content: values[prefs.copyToastAction] || result.identifier }))
      }
      return h(Detail, { markdown: '# ' + resultTitle, actions: h(ActionPanel, null, actions) })
    }
    if (error) return h(Detail, { markdown: error, actions: h(ActionPanel, null,
      h(Action, { title: 'Try Again', onAction: () => { setError(''); retry(attempt + 1) } })) })
    if (!data || (issue && !team)) return h(Detail, { isLoading: true, markdown: 'Connecting to Linear…' })
    const teams = data.teams.nodes
    async function submit(values) {
      if (pending.current) return
      pending.current = true
      setSaving(true)
      try {
        const fields = { ...values }
        for (const id of ['stateId', 'projectId', 'projectMilestoneId', 'cycleId', 'assigneeId', 'statusId', 'leadId']) {
          if (fields[id] === '-') delete fields[id]
        }
        if (issue && (team.id !== fields.teamId || (fields.projectId || '-') !== projectId)) throw Error('Wait for the team and project to finish loading.')
        if (issue) fields.teamName = team.name
        else fields.teamNames = teams.filter(row => fields.teamIds?.includes(row.id)).map(row => row.name).join(', ')
        const item = await ops.submit(fields)
        if (item) setResult(item)
      } catch (e) { await failure(e) }
      finally { pending.current = false; setSaving(false) }
    }
    const form = { isLoading: saving, navigationTitle: label, actions: h(ActionPanel, null, h(Action.SubmitForm, { title: label, onSubmit: submit })) }
    if (project) return h(Form, form,
      field(Form.TextField, 'name', 'Name', { autoFocus: true, placeholder: 'Project name' }),
      picker('teamIds', 'Teams', teams, { multiple: true, defaultValue: teams.length === 1 ? [teams[0].id] : [] }),
      description(), h(Form.Separator),
      picker('statusId', 'Status', data.projectStatuses.nodes),
      people('leadId', 'Lead', data.users.nodes), people('memberIds', 'Members', data.users.nodes, true),
      date('startDate', 'Start Date'), date('targetDate', 'Target Date'))
    const changeProject = value => { setMilestones([]); setProjectId(value) }
    const priorities = ['No Priority', 'Urgent', 'High', 'Medium', 'Low'].map((name, i) => ({ id: String(i), name }))
    return h(Form, form,
      picker('teamId', 'Team', teams, { required: true, value: teamId, autoFocus: prefs.autofocusField === 'teamId',
        onChange: id => { if (id !== teamId) { setTeamId(id); changeProject('-') } } }),
      field(Form.TextField, 'title', 'Title', { autoFocus: prefs.autofocusField !== 'teamId', placeholder: 'Issue title' }),
      description(), h(Form.Separator),
      h(React.Fragment, { key: team.id },
        picker('stateId', 'Status', team.states.nodes),
        people('assigneeId', 'Assignee', team.members.nodes),
        picker('labelIds', 'Labels', team.labels.nodes, { multiple: true }),
        picker('projectId', 'Project', team.projects.nodes, { value: projectId, onChange: changeProject }),
        milestones.length ? picker('projectMilestoneId', 'Milestone', milestones) : null,
        team.cycles.nodes.length ? picker('cycleId', 'Cycle', team.cycles.nodes) : null),
      picker('priority', 'Priority', priorities, { required: true, defaultValue: '0' }),
      field(Form.TextField, 'estimate', 'Estimate', { placeholder: 'Points' }),
      date('dueDate', 'Due Date'), field(Form.TextField, 'parent', 'Parent Issue', { placeholder: 'Team key and issue number' }))
  }

  function menu() {
    const [inbox, setInbox] = useState(), [loading, setLoading] = useState(false), [page, setPage] = useState(0)
    // Normal toasts are suppressed for menu commands. Keep failures in the menu
    // and withhold stale counts and actions until a fresh read succeeds.
    const [warning, setWarning] = useState('')
    const [signOutUnconfirmed, setSignOutUnconfirmed] = useState(false)
    const pending = useRef(false)
    const run = async (action, message = 'Refresh failed. Try again.') => {
      if (pending.current) return
      pending.current = true
      setLoading(true)
      try { await action() } catch { setWarning(message) }
      finally { pending.current = false; setLoading(false) }
    }
    const refresh = async () => {
      const next = await ops.inbox()
      setInbox(next)
      setWarning('')
      setPage(value => Math.min(value, Math.max(0, Math.ceil(next.items.length / 8) - 1)))
    }
    useEffect(() => {
      if (!inbox) return
      const timer = setInterval(() => { void run(refresh) }, 15 * 60 * 1000)
      return () => clearInterval(timer)
    }, [inbox])
    const item = (title, onAction) => h(Menu.Item, { title, onAction })
    const open = url => () => api.open(linearUrl(url) || inbox.url)
    const disconnect = async () => {
      setInbox(undefined)
      setPage(0)
      try { await connection.disconnect() }
      catch {
        setSignOutUnconfirmed(true)
        setWarning('Check Linear to confirm sign-out.')
      }
    }
    const notice = warning && item(warning)
    const status = { title: warning ? 'Linear Warning' : 'Linear', tooltip: warning, isLoading: loading }
    if (signOutUnconfirmed) return h(Menu, status, notice, item('Restart the command after checking Linear.'))
    if (!inbox) return h(Menu, status, notice,
      item('Sign In to Linear', () => run(async () => {
        let connected = false
        try {
          await connection.connect()
          connected = true
          await refresh()
        } catch {
          setWarning(connected ? 'Could not load the inbox. Sign in to try again.' : 'Sign-in failed. Try again.')
          await disconnect()
        }
      })))
    const mark = ids => () => run(async () => {
      try { if (!await ops.mark(ids)) return }
      catch {
        setWarning('Update incomplete. Refresh before retrying.')
        return
      }
      await refresh()
    }, 'Marked as read. Refresh to see the latest count.')
    const { items, url, more } = inbox
    const openInbox = item('Open Inbox', open(url))
    const reload = item('Refresh', () => run(refresh))
    const signOut = item('Sign Out', () => run(async () => { setWarning(''); await disconnect() }))
    if (warning) return h(Menu, status, notice, openInbox, reload, signOut)
    const count = items.length
    const offset = page * 8
    return h(Menu, { title: 'Linear ' + count + (more ? '+' : ''), isLoading: loading },
      count ? h(Menu.Section, { title: 'Unread Notifications' },
        items.slice(offset, offset + 8).map(row => h(Menu.Submenu, { key: row.id, title: Array.from(row.title).slice(0, 80).join('') },
          item('Open in Linear', open(row.url)), item('Mark as Read', mark([row.id])))))
        : item(more ? 'No Unread Notifications on Loaded Pages' : 'No Unread Notifications'),
      page > 0 && item('Previous Page', () => setPage(page - 1)),
      offset + 8 < count && item('Next Page', () => setPage(page + 1)),
      h(Menu.Separator),
      openInbox, reload,
      count > 1 && item(inbox.bulkTitle, mark(items.map(row => row.id))),
      signOut)
  }
  if (issue || project) return createForm
  return name === 'unread-notifications' ? menu : quick
}
