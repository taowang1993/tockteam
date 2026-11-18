import { digestFiles } from '../src/user-raycast-bundle-files.ts'
import { UserRaycastFiles } from '../src/user-raycast-file-modes.ts'
import { snapshotUserRaycastClipboardWrite } from '../src/user-raycast-clipboard-write.ts'

const extensionId = 'owned-workbench-effects-proof'
const command = 'show'
const title = 'Show Workbench Effects Proof'
const receiverBasename = 'owned-target.html'
const selectedText = 'Owned Selected Text 李'
const receiverInitialValue = `Before [${selectedText}] After`
const finalText = 'TockLauncher Paste Check Complete'

export const OWNED_WORKBENCH_EFFECTS_FINAL_TEXT = finalText
export const OWNED_WORKBENCH_EFFECTS_STARTUP_ARGUMENT = '--tockteam-launcher-owned-workbench-effects-proof'
export const OWNED_WORKBENCH_EFFECTS_SELECTED_TEXT = selectedText
export const OWNED_WORKBENCH_EFFECTS_RECEIVER_BASENAME = receiverBasename
export const OWNED_WORKBENCH_EFFECTS_RECEIVER_INITIAL_VALUE = receiverInitialValue
export const OWNED_WORKBENCH_EFFECTS_RECEIVER_SELECTION = Object.freeze({
  start: receiverInitialValue.indexOf(selectedText),
  end: receiverInitialValue.indexOf(selectedText) + selectedText.length,
})
export const OWNED_WORKBENCH_EFFECTS_RECEIVER_HTML = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; connect-src 'none'; object-src 'none'; img-src 'none'; style-src 'none'; base-uri 'none'; form-action 'none'">
<title>Owned Test Document</title>
</head>
<body><textarea id="owned-target" aria-label="Owned Test Document">${receiverInitialValue}</textarea></body>
</html>
`

export const OWNED_WORKBENCH_EFFECTS_CASES = Object.freeze([
  Object.freeze({ id: 'current-paste', title: 'Current Paste', actionTitle: 'Paste Current Text', readyStatus: 'Current Paste Ready', successStatus: 'Current Paste Succeeded', api: 'Action.Paste', input: 'Owned Current Paste 李', text: 'Owned Current Paste 李', kind: 'current-action' }),
  Object.freeze({ id: 'legacy-paste', title: 'Legacy Paste', actionTitle: 'Paste Legacy Text', readyStatus: 'Legacy Paste Ready', successStatus: 'Legacy Paste Succeeded', api: 'PasteAction', input: 'Owned Legacy Paste 李', text: 'Owned Legacy Paste 李', kind: 'legacy-action' }),
  Object.freeze({ id: 'direct-paste', title: 'Direct Clipboard Paste', actionTitle: 'Paste Direct Text', readyStatus: 'Direct Paste Ready', successStatus: 'Direct Paste Succeeded', api: 'Clipboard.paste(text)', input: 'Owned Direct Paste 李', text: 'Owned Direct Paste 李', kind: 'direct-text' }),
  Object.freeze({ id: 'number-paste', title: 'Number Clipboard Paste', actionTitle: 'Paste Number', readyStatus: 'Number Paste Ready', successStatus: 'Number Paste Succeeded', api: 'Clipboard.paste(number)', input: 42, text: '42', kind: 'number' }),
  Object.freeze({ id: 'paste-text-alias', title: 'Paste Text Alias', actionTitle: 'Paste Completion Text', readyStatus: 'Paste Text Ready', successStatus: 'Paste Text Succeeded', api: 'pasteText(text)', input: finalText, text: finalText, kind: 'paste-text' }),
])

export const OWNED_WORKBENCH_EFFECTS_SELECTION_CASE = Object.freeze({
  id: 'read-selected-text',
  title: 'Read Selected Text',
  actionTitle: 'Read Selected Text',
  readyStatus: 'Selected Text Ready',
  successStatus: 'Selected Text Matched',
  api: 'getSelectedText()',
  text: selectedText,
  kind: 'selection',
})

const commandSource = `const React = require('react')
const { List, ActionPanel, Action, PasteAction, Clipboard, pasteText, getSelectedText } = require('@raycast/api')
const pasteCases = ${JSON.stringify(OWNED_WORKBENCH_EFFECTS_CASES)}
const selectionCase = ${JSON.stringify(OWNED_WORKBENCH_EFFECTS_SELECTION_CASE)}
const selectedText = ${JSON.stringify(selectedText)}
const allCases = [...pasteCases, selectionCase]
const readyStatuses = Object.fromEntries(allCases.map(item => [item.id, item.readyStatus]))

function OwnedWorkbenchEffectsProof() {
  const [rowStatuses, setRowStatuses] = React.useState(readyStatuses)
  const complete = id => setRowStatuses(previous => ({ ...previous, [id]: allCases.find(item => item.id === id).successStatus }))
  const onPaste = item => async original => {
    if (original !== item.text) throw Error('Paste callback did not receive the original text')
    complete(item.id)
  }
  const runDirectPaste = item => async () => {
    if (item.kind === 'number') await Clipboard.paste(item.input)
    else if (item.kind === 'paste-text') await pasteText(item.input)
    else await Clipboard.paste(item.input)
    complete(item.id)
  }
  const readSelectedText = async () => {
    const actual = await getSelectedText()
    if (actual !== selectedText) throw Error('Selected text did not match the owned fixture')
    complete(selectionCase.id)
  }
  const actionFor = item => {
    switch (item.kind) {
      case 'current-action': return React.createElement(Action.Paste, { title: item.actionTitle, content: item.input, onPaste: onPaste(item) })
      case 'legacy-action': return React.createElement(PasteAction, { title: item.actionTitle, content: item.input, onPaste: onPaste(item) })
      case 'direct-text':
      case 'number':
      case 'paste-text': return React.createElement(Action, { title: item.actionTitle, onAction: runDirectPaste(item) })
      case 'selection': return React.createElement(Action, { title: item.actionTitle, onAction: readSelectedText })
      default: throw Error('Unknown owned workbench effects proof case')
    }
  }
  return React.createElement(List, null,
    React.createElement(List.Item, { id: 'workbench-effects-proof-status', title: 'Workbench Effects Proof Status', subtitle: 'Workbench Effects Ready' }),
    ...allCases.map(item => React.createElement(List.Item, {
      id: item.id,
      title: item.title,
      subtitle: rowStatuses[item.id],
      actions: React.createElement(ActionPanel, null, actionFor(item)),
    })),
  )
}

exports.default = OwnedWorkbenchEffectsProof
`

export const OWNED_WORKBENCH_EFFECTS_COMMAND_SOURCE = commandSource
export const OWNED_WORKBENCH_EFFECTS_MANIFEST = Object.freeze({
  name: extensionId,
  title: 'Owned Workbench Effects Proof',
  author: 'Fixture Author',
  commands: Object.freeze([
    Object.freeze({ name: command, title, mode: 'view' }),
  ]),
})

function fixtureFiles() {
  return new UserRaycastFiles()
    .set('package.json', Buffer.from(JSON.stringify(OWNED_WORKBENCH_EFFECTS_MANIFEST)))
    .set(`${command}.js`, Buffer.from(commandSource))
    .set(`assets/${receiverBasename}`, Buffer.from(OWNED_WORKBENCH_EFFECTS_RECEIVER_HTML))
}

export function ownedWorkbenchEffectsCommandSource() {
  return commandSource
}

export function ownedWorkbenchEffectsReceiverHtml() {
  return OWNED_WORKBENCH_EFFECTS_RECEIVER_HTML
}

export function ownedWorkbenchEffectsFixtureFiles() {
  return fixtureFiles()
}

export function ownedWorkbenchEffectsFixtureDigest() {
  return digestFiles(fixtureFiles())
}

const fixtureDigest = ownedWorkbenchEffectsFixtureDigest()
export const LAUNCHER_OWNED_WORKBENCH_EFFECTS_FIXTURE = Object.freeze({
  extensionId,
  command,
  mode: 'view',
  digest: fixtureDigest,
})

const pasteTexts = new Set(OWNED_WORKBENCH_EFFECTS_CASES.map(item => item.text))
function matchesCandidate(candidate) {
  return Boolean(candidate && typeof candidate === 'object' && candidate.mode === undefined
    && candidate.extensionId === extensionId && candidate.command === command && candidate.digest === fixtureDigest)
}

/** Match only the fixed candidate's five canonical plain-text paste requests. */
export function isOwnedWorkbenchEffectsPasteRequest(candidate, request) {
  if (!matchesCandidate(candidate)) return false
  const write = snapshotUserRaycastClipboardWrite(request)
  if (!write || write.kind !== 'copy' || write.concealed !== false) return false
  const content = write.content
  return Object.keys(content).length === 1 && Object.hasOwn(content, 'text')
    && typeof content.text === 'string' && pasteTexts.has(content.text)
}

/** Selection succeeds only for the exact fixed command and the selected text expected by this scene. */
export function isOwnedWorkbenchEffectsSelection(candidate, value) {
  return matchesCandidate(candidate) && value === selectedText
}
