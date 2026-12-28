// These edits target only the digest-checked SDK 1.104.19 output. Keep the SDK's
// presentation and limit queries and action panels to the read-only views.
// The manifest and complete output must also match their own pins before writing.
function replaceRange(text, start, end, value) {
  const from = text.indexOf(start)
  const to = text.indexOf(end, from + start.length)
  if (from < 0 || to < 0) throw Error('Unexpected Linear view boundary')
  return text.slice(0, from) + value + text.slice(to)
}

function rewrite(source, name, transform) {
  const marker = '\nfunction ' + name + '('
  const from = source.indexOf(marker) + 1
  const to = source.indexOf('\n}\n', from) + 2
  if (!from || to <= from || source.lastIndexOf(marker) + 1 !== from) throw Error('Unexpected Linear component: ' + name)
  return source.slice(0, from) + transform(source.slice(from, to)) + source.slice(to)
}

function withoutEditOptions(body) {
  return body.replace('  const { priorities, isLoadingPriorities } = usePriorities();\n', '')
    .replace('  const { me, isLoadingMe } = useMe();\n', '')
    .replace(' || isLoadingPriorities || isLoadingMe', '')
    .replaceAll(', priorities, me', '')
}

function issueList(body) {
  const start = body.includes('...cycleId &&') ? '\n            ...{' : '\n            actions:'
  return withoutEditOptions(replaceRange(body, start, '\n          }\n        ),', ''))
    .replaceAll('"No issues"', '"No Issues"')
    .replace('"No active cycles"', '"No Active Cycles"')
    .replace('"No team"', '"No Team"')
}

function activeCycle(body) {
  // The first render has only a placeholder team. Bind the displayed option
  // and the query to the same team once the asynchronous list arrives.
  return replaceRange(issueList(body), '  const cycleId =', '  const { issues, isLoadingIssues', `  const activeTeam = teams?.find(team => team.id === selectedTeam) ?? teams?.[0];
  const cycleId = activeTeam?.activeCycle?.id;
`).replace('onChange: setSelectedTeam,', 'value: activeTeam?.id ?? "-", onChange: setSelectedTeam,')
    .replace('{ issues, mutateList }', '{ issues: cycleId ? issues : [], mutateList }')
}

const documents = `function DocumentActions({ doc, mutateDoc, mutateDocs }) {
  const { createElement: h, Fragment } = require("react");
  const { Action, Icon } = require("@raycast/api");
  return h(Fragment, null,
    h(Action.OpenInBrowser, { title: "Open Document in Browser", url: doc.url }),
    h(Action.CopyToClipboard, { title: "Copy Document URL", content: doc.url }),
    h(Action.CopyToClipboard, { title: "Copy Document Title", content: doc.title }),
    h(Action, { title: "Refresh", icon: Icon.ArrowClockwise, onAction: () => (mutateDoc ?? mutateDocs)() })
  );
}`

function project(body) {
  const row = withoutEditOptions(replaceRange(body, '  const deleteProject =', '  const teams =', ''))
    .replace('  const { linearClient: linearClient2 } = getLinearClient();', `  const { createElement: h } = require("react");
  const { ActionPanel, Action, Icon } = require("@raycast/api");`)
    .replace(' : teams[0].key', ' : teams[0]?.key')
  return replaceRange(row, '      actions:', '\n    },\n    project.id', `      actions: h(ActionPanel, { title: project.name },
        h(Action.Push, { title: "Show Issues", icon: Icon.List, target: h(ProjectIssues, { projectId: project.id }) }),
        h(Action.Push, { title: "See Project Updates", target: h(ProjectUpdates, { project }) }),
        h(Action.Push, { title: "See Project Documents", target: h(DocumentList, { project }) }),
        h(Action.OpenInBrowser, { title: "Open Project in Browser", url: project.url }),
        h(Action.CopyToClipboard, { title: "Copy Project URL", content: project.url }),
        h(Action.CopyToClipboard, { title: "Copy Project Title", content: project.name }),
        h(Action, { title: "Refresh", icon: Icon.ArrowClockwise, onAction: () => mutateProjects() })
      )`)
}

// This function is included in the reviewed output. Keep it independent of the host.
export function notificationLabels(notification, actor) {
  const event = (notification.type || 'notification')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/^./, c => c.toUpperCase())
    .replace(/ (To|By|In|Of|On|For|At) /g, word => word.toLowerCase())
  const subject = notification.issue?.title || notification.project?.name
  const subtitle = [notification.issue?.identifier, subject && event, actor].filter(Boolean).join(' · ')
  return { title: subject || event, subtitle }
}

function notificationQuery(view) {
  // The public Notification interface has no title, subtitle or URL. Use the
  // linked resource for navigation and leave comment bodies on the server.
  return view
    .replace('            title\n            subtitle\n            url\n            actor {', '            actor {')
    .replace('              comment {\n                body\n                url', '              comment {\n                url')
    .replace('  if (notification.url) return notification.url;\n', '')
    .replace('notification.snoozedUntilAt < now', 'Date.parse(notification.snoozedUntilAt) <= now.getTime()')
}

function notifications(body) {
  const rows = replaceRange(withoutEditOptions(body), '        const notificationTitle =', '        return /* @__PURE__ */', `        const labels = notificationLabels(notification, displayName);
        const notificationTitle = truncate(labels.title, 60);
        const notificationSubtitle = truncate(labels.subtitle, 80);
`)
  // The full app logo exceeds the 64 KiB list icon limit. Keep bot names
  // in the subtitle and use a built-in bell when there is no user avatar.
  const icons = rows.replace('notification.botActor ? getBotIcon(notification.botActor) : "linear-app-icon.png"', 'Icon.Bell')
  const list = replaceRange(icons, '  async function markAsRead(', '  return /* @__PURE__ */', `  const { createElement: h } = require("react");
  const { ActionPanel, Action, Icon } = require("@raycast/api");
`)
  return replaceRange(list, '            actions:', '\n          },\n          notification.id', `            actions: h(ActionPanel, null,
              notification.issue && h(Action.Push, { title: "Show Issue", target: h(IssueDetail, { issue: notification.issue }) }),
              url && h(Action.OpenInBrowser, { title: "Open Notification in Browser", url }),
              urlKey && h(Action.OpenInBrowser, { title: "Open Inbox in Browser", url: inboxUrl }),
              url && h(Action.CopyToClipboard, { title: "Copy URL", content: url }),
              h(Action, { title: "Refresh", icon: Icon.ArrowClockwise, onAction: () => mutateNotifications() })
            )`)
}

export function adaptLinearView(command, source, actions) {
  let view = rewrite(source, 'View', () => 'function View({ children }) { return children; }')
  if (command !== 'search-documents') view = rewrite(view, 'IssueActions', () => actions.trimEnd())
  switch (command) {
    case 'assigned-issues': return rewrite(view, 'MyIssues', issueList)
    case 'created-issues': return rewrite(view, 'CreatedIssues', issueList)
    case 'active-cycle':
      // Team ordering needs only the viewer ID. Avoid the SDK's full profile query.
      view = replaceRange(view, 'async function getTeams(query = "") {', '  const { data } = await graphQLClient.rawRequest(', `async function getTeams(query = "") {
  const { graphQLClient } = getLinearClient();
  const { data: { viewer: me } } = await graphQLClient.rawRequest("query { viewer { id } }", {});
`)
      return rewrite(view, 'ActiveCycle', activeCycle)
    case 'search-custom-views': return rewrite(view, 'CustomViewIssues', withoutEditOptions)
    case 'favorites':
      return rewrite(view, 'CustomViewIssues', withoutEditOptions)
        .replace('title: "Open View in Linear"', 'title: "Open View"')
    case 'notifications':
      return rewrite(notificationQuery(view), 'Notifications', body =>
        notificationLabels.toString().replaceAll('\r\n', '\n') + '\n' + notifications(body))
    case 'search-documents': return rewrite(view, 'DocumentActions', () => documents)
    case 'search-projects':
      view = rewrite(view, 'ProjectList', withoutEditOptions)
      view = rewrite(view, 'Project2', project)
      view = rewrite(view, 'ProjectIssues', issueList)
      return rewrite(view, 'DocumentActions', () => documents)
    default: throw Error('Unexpected Linear command')
  }
}
