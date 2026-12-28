// These edits target only the digest-checked SDK 1.104.19 output. Keep the SDK's
// queries and presentation. Replace action panels with explicit read-only lists.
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

function notifications(body) {
  const list = replaceRange(withoutEditOptions(body), '  async function markAsRead(', '  return /* @__PURE__ */', `  const { createElement: h } = require("react");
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
    case 'active-cycle': return rewrite(view, 'ActiveCycle', activeCycle)
    case 'search-custom-views': return rewrite(view, 'CustomViewIssues', withoutEditOptions)
    case 'favorites':
      return rewrite(view, 'CustomViewIssues', withoutEditOptions)
        .replace('title: "Open View in Linear"', 'title: "Open View"')
    case 'notifications': return rewrite(view, 'Notifications', notifications)
    case 'search-documents': return rewrite(view, 'DocumentActions', () => documents)
    case 'search-projects':
      view = rewrite(view, 'ProjectList', withoutEditOptions)
      view = rewrite(view, 'Project2', project)
      view = rewrite(view, 'ProjectIssues', issueList)
      return rewrite(view, 'DocumentActions', () => documents)
    default: throw Error('Unexpected Linear command')
  }
}
