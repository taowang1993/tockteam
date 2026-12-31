import { realpathSync } from 'node:fs'
import { dirname, resolve, sep } from 'node:path'
import { readLinearBuildOutput } from '../src/user-raycast-build-output.ts'
import { digestFiles } from '../src/user-raycast-bundle-files.ts'
import { writeUserRaycastFiles } from '../src/user-raycast-file-modes.ts'
import { adaptLinearView } from './prepare-linear-views.mjs'
import { renderLinearAction } from './linear-commands.mjs'
import { LINEAR_SEARCH, LINEAR_VIEWS, LINEAR_COMMANDS, checkLinearDigest } from '../src/user-raycast-linear-package.ts'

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

function readOnlySignIn(source) {
  const marker = '  scope: "read write",'
  if (!source.includes(marker) || source.indexOf(marker) !== source.lastIndexOf(marker)) throw Error('Unexpected Linear sign-in options')
  const options = `  scope: "read",
  clientId: process.env.TOCKTEAM_LINEAR_SEARCH_CLIENT_ID || "",
  authorizeUrl: "https://linear.app/oauth/authorize",
  tokenUrl: "https://api.linear.app/oauth/token",
  refreshTokenUrl: "https://api.linear.app/oauth/token",
  bodyEncoding: "url-encoded",`
  return source.replace(marker, options)
}

// Only the reviewed SDK build is eligible. Keep the original package and its approval intact.
// The host supplies the matching public client ID at launch. Never fall back to a proxy client.
function searchFiles(input, destination) {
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
  files.set(command, Buffer.from(prepareSearchView(readOnlySignIn(source))), files.isExecutable(command))
  checkLinearDigest(digestFiles(files), LINEAR_SEARCH.digest)
  return files
}

export function prepareLinearSearch(input, destination) {
  writeUserRaycastFiles(destination, searchFiles(input, destination))
  return LINEAR_SEARCH.digest
}

function viewFiles(input, destination, all = false) {
  const files = searchFiles(input, destination)
  const manifest = JSON.parse(files.get('package.json').toString('utf8'))
  manifest.title = 'Linear (Read-Only Views)'
  manifest.description = 'Search issues, projects, custom views and documents. Browse your issues, active cycle and favorites. Browse your inbox without marking notifications as read.'
  if (all) {
    manifest.title = 'Linear (Views and Actions)'
    manifest.description = 'Nine read-only views and five commands that can create issues, projects and comments or mark notifications as read. Each change requires confirmation.'
  }
  manifest.commands = manifest.commands.filter(command => {
    const { name, mode } = command
    const path = name + '.js'
    if (!LINEAR_VIEWS.commands.includes(name)) {
      if (all) {
        if (name === 'unread-notifications') {
          // Refresh in the signed-in menu process only. A scheduled relaunch
          // would lose the in-memory grant and must never reopen the browser.
          delete command.interval
          delete command.preferences
          command.description = 'Review up to 250 recent notifications from the menu bar. Mark individual or loaded notifications as read. Refresh to check for changes after an error.'
        }
        for (const preference of command.preferences ?? []) {
          if (preference.name === 'shouldCloseMainWindow') {
            preference.label = 'Close After Success'
            preference.description = 'Close the launcher after the change succeeds.'
          }
          if (preference.name === 'copyToastAction') {
            preference.title = 'Copy Issue Action'
            preference.description = 'Choose what to copy after creating an issue.'
          }
        }
        files.set(path, Buffer.from(renderLinearAction(name)), files.isExecutable(path))
        return true
      }
      files.delete(path)
      return false
    }
    if (mode !== 'view') throw Error('Expected a Linear view')
    if (name !== 'search-issues') {
      const source = readOnlySignIn(files.get(path).toString('utf8'))
      files.set(path, Buffer.from(adaptLinearView(name, source, actions)), files.isExecutable(path))
    }
    return true
  })
  // These exact SDK icons duplicate their fill attributes in inline styles or
  // declare unused CSS variables. Retain the SVG geometry and fallback fills
  // without triggering the launcher's style-src policy in image documents.
  for (const [path, bytes] of files) {
    if (!path.endsWith('.svg') || !bytes.includes(' style="')) continue
    const icon = bytes.toString('utf8').replace(/ style="[^"]*"/g, '')
    files.set(path, Buffer.from(icon), files.isExecutable(path))
  }
  files.set('package.json', Buffer.from(JSON.stringify(manifest)))
  return files
}

export function prepareLinearViews(input, destination) {
  const files = viewFiles(input, destination)
  checkLinearDigest(digestFiles(files), LINEAR_VIEWS.digest)
  writeUserRaycastFiles(destination, files)
  return LINEAR_VIEWS.digest
}

export function prepareLinearCommands(input, destination) {
  const files = viewFiles(input, destination, true)
  checkLinearDigest(digestFiles(files), LINEAR_COMMANDS.digest)
  writeUserRaycastFiles(destination, files)
  return LINEAR_COMMANDS.digest
}

if (import.meta.main) {
  const views = process.argv[2] === '--views'
  const all = process.argv[2] === '--all'
  const args = process.argv.slice(views || all ? 3 : 2)
  if (args.length !== 2) throw Error('Usage: node scripts/prepare-linear-search.mjs [--views|--all] <sdk-output> <new-folder>')
  const prepare = all ? prepareLinearCommands : views ? prepareLinearViews : prepareLinearSearch
  const digest = prepare(resolve(args[0]), resolve(args[1]))
  console.log(all ? 'Prepared nine read-only Linear views and five Linear actions for separate review.'
    : views ? 'Prepared nine read-only Linear views for separate review.'
    : 'Prepared Linear for separate review. Only Search Issues uses direct read-only sign-in.')
  console.log(digest)
}
