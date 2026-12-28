import { realpathSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import { readLinearBuildOutput } from '../src/user-raycast-build-output.ts'
import { digestFiles } from '../src/user-raycast-bundle-files.ts'
import { writeUserRaycastFiles } from '../src/user-raycast-file-modes.ts'
import { LINEAR_SEARCH, checkLinearDigest } from '../src/user-raycast-linear-package.ts'

// The SDK uses the same action panel on list rows and issue details. Only expose
// read-only actions, and avoid loading people, priority choices or installed apps.
const actions = `function IssueActions({ issue, mutateDetail, mutateList }) {
  const { createElement: h, Fragment } = require("react");
  const { Action, Icon, Keyboard } = require("@raycast/api");
  return h(Fragment, null,
    h(Action.OpenInBrowser, { title: "Open Issue in Browser", url: issue.url }),
    h(Action.CopyToClipboard, { title: "Copy Issue URL", content: issue.url }),
    h(Action.CopyToClipboard, { title: "Copy Issue ID", content: issue.identifier }),
    h(Action.CopyToClipboard, { title: "Copy Issue Title", content: issue.title }),
    h(Action, { title: "Refresh", icon: Icon.ArrowClockwise, shortcut: Keyboard.Shortcut.Common.Refresh,
      onAction: () => (mutateDetail ?? mutateList)() })
  );
}

`

function prepareSearchView(source) {
  // readLinearBuildOutput has already verified every file in the normalized SDK build.
  const start = source.indexOf('function IssueActions(')
  const end = source.indexOf('// src/components/IssueListItem.tsx', start)
  const view = source.indexOf('function View({ children }) {', end)
  const boundary = source.indexOf('var AuthErrorBoundary =', view)
  const search = source.indexOf('function SearchIssues()', boundary)
  if (!(0 < start && start < end && end < view && view < boundary && boundary < search)) {
    throw Error('Unexpected Linear search view')
  }
  const list = source.slice(search)
    .replace('  const { priorities, isLoadingPriorities } = usePriorities();\n', '')
    .replace('  const { me, isLoadingMe } = useMe();\n', '')
    .replace('isLoading: isLoading || isLoadingPriorities || isLoadingMe,', 'isLoading,')
    .replace('mutateList: mutate, priorities, me', 'mutateList: mutate')
    .replace('navigationTitle: "Search issues"', 'navigationTitle: "Search Issues"')
    .replace('title: "Updated Recently"', 'title: query ? "Search Results" : "Updated Recently"')
  return source.slice(0, start) + actions + source.slice(end, view)
    + 'function View({ children }) { return children; }\n' + source.slice(boundary, search) + list
}

// Only the reviewed SDK build is eligible. Keep the original package and its approval intact.
// The host supplies the matching public client ID at launch. Never fall back to a proxy client.
export function prepareLinearSearch(input, destination) {
  const files = readLinearBuildOutput(input)
  if (!files) throw Error('Expected the reviewed Linear SDK output')
  if (realpathSync(input) !== input || resolve(destination) !== destination || realpathSync(dirname(destination)) !== dirname(destination)
    || destination.startsWith(input + sep)) throw Error('Choose a new directory outside the original build')
  const manifest = JSON.parse(files.get('package.json').toString('utf8'))
  manifest.title = 'Linear (Read-Only Issue Search)'
  manifest.description = 'Search Issues uses a separate read-only Linear sign-in. The other commands retain their original sign-in requirements.'
  const index = manifest.commands.findIndex(command => command.name === 'search-issues')
  if (index < 0) throw Error('Missing Linear search command')
  manifest.commands.unshift(manifest.commands.splice(index, 1)[0])
  files.set('package.json', Buffer.from(JSON.stringify(manifest)))

  const command = 'search-issues.js'
  const source = files.get(command).toString('utf8')
  const marker = '  scope: "read write",'
  if (!source.includes(marker) || source.indexOf(marker) !== source.lastIndexOf(marker)) throw Error('Unexpected Linear sign-in options')
  const options = `  scope: "read",
  clientId: process.env.TOCKTEAM_LINEAR_SEARCH_CLIENT_ID || "",
  authorizeUrl: "https://linear.app/oauth/authorize",
  tokenUrl: "https://api.linear.app/oauth/token",
  refreshTokenUrl: "https://api.linear.app/oauth/token",
  bodyEncoding: "url-encoded",`
  files.set(command, Buffer.from(prepareSearchView(source.replace(marker, options))))
  const digest = digestFiles(files)
  checkLinearDigest(digest, LINEAR_SEARCH.digest)
  writeUserRaycastFiles(destination, files)
  return digest
}

if (import.meta.main) {
  if (process.argv.length !== 4) throw Error('Usage: node scripts/prepare-linear-search.mjs <sdk-output> <new-folder>')
  const digest = prepareLinearSearch(resolve(process.argv[2]), resolve(process.argv[3]))
  console.log('Prepared Linear for separate review. Only Search Issues uses direct read-only sign-in.')
  console.log(digest)
}
