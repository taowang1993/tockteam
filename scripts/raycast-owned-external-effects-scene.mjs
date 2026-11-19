import { digestFiles } from '../src/user-raycast-bundle-files.ts'
import { UserRaycastFiles } from '../src/user-raycast-file-modes.ts'
import { snapshotUserRaycastClipboardWrite } from '../src/user-raycast-clipboard-write.ts'

const extensionId = 'owned-external-effects-proof'
const command = 'show'
const selectedText = 'Owned External Selected Text 李'
const pasteText = 'TockLauncher External Paste Check Complete 李'

export const OWNED_EXTERNAL_EFFECTS_SELECTED_TEXT = selectedText
export const OWNED_EXTERNAL_EFFECTS_PASTE_TEXT = pasteText

export const OWNED_EXTERNAL_EFFECTS_SELECTION_CASE = Object.freeze({
  id: 'read-external-selected-text',
  title: 'Read External Selected Text',
  actionTitle: 'Read Selected Text',
  readyStatus: 'External Selection Ready',
  successStatus: 'External Selected Text Matched',
  api: 'getSelectedText()',
  text: selectedText,
  kind: 'selection',
})

export const OWNED_EXTERNAL_EFFECTS_PASTE_CASE = Object.freeze({
  id: 'external-paste',
  title: 'External Clipboard Paste',
  actionTitle: 'Paste External Text',
  readyStatus: 'External Paste Ready',
  successStatus: 'External Paste Succeeded',
  api: 'Action.Paste',
  input: pasteText,
  text: pasteText,
  kind: 'paste',
})

const commandSource = `const React = require('react')
const { List, ActionPanel, Action, getSelectedText } = require('@raycast/api')
const selectionCase = ${JSON.stringify(OWNED_EXTERNAL_EFFECTS_SELECTION_CASE)}
const pasteCase = ${JSON.stringify(OWNED_EXTERNAL_EFFECTS_PASTE_CASE)}
const cases = [selectionCase, pasteCase]
const readyStatuses = Object.fromEntries(cases.map(item => [item.id, item.readyStatus]))

function OwnedExternalEffectsProof() {
  const [rowStatuses, setRowStatuses] = React.useState(readyStatuses)
  const complete = item => setRowStatuses(previous => ({ ...previous, [item.id]: item.successStatus }))
  const readSelectedText = async () => {
    const actual = await getSelectedText()
    if (actual !== selectionCase.text) throw Error('Selected text did not match the owned fixture')
    complete(selectionCase)
  }
  const onPaste = async original => {
    if (original !== pasteCase.text) throw Error('Paste callback did not receive the original text')
    complete(pasteCase)
  }
  const actionFor = item => item.kind === 'selection'
    ? React.createElement(Action, { title: item.actionTitle, onAction: readSelectedText })
    : React.createElement(Action.Paste, { title: item.actionTitle, content: item.input, onPaste })

  return React.createElement(List, null,
    ...cases.map(item => React.createElement(List.Item, {
      id: item.id,
      title: item.title,
      subtitle: rowStatuses[item.id],
      actions: React.createElement(ActionPanel, null, actionFor(item)),
    })),
  )
}

exports.default = OwnedExternalEffectsProof
`

export function ownedExternalEffectsCommandSource() {
  return commandSource
}

export function ownedExternalEffectsFixtureFiles() {
  return new UserRaycastFiles()
    .set('package.json', Buffer.from(JSON.stringify({
      name: extensionId,
      title: 'Owned External Effects Proof',
      author: 'Fixture Author',
      commands: [{ name: command, title: 'Show External Effects Proof', mode: 'view' }],
    })))
    .set(`${command}.js`, Buffer.from(commandSource))
}

export function ownedExternalEffectsFixtureDigest() {
  return digestFiles(ownedExternalEffectsFixtureFiles())
}

const fixtureDigest = ownedExternalEffectsFixtureDigest()
export const LAUNCHER_OWNED_EXTERNAL_EFFECTS_FIXTURE = Object.freeze({
  extensionId,
  command,
  mode: 'view',
  digest: fixtureDigest,
})

function matchesCandidate(candidate) {
  return Boolean(candidate && typeof candidate === 'object' && candidate.mode === undefined
    && candidate.extensionId === extensionId && candidate.command === command && candidate.digest === fixtureDigest)
}

/** Permit only the one fixed, plain-text paste request for this exact omitted-mode candidate. */
export function isOwnedExternalEffectsPasteRequest(candidate, request) {
  if (!matchesCandidate(candidate)) return false
  const write = snapshotUserRaycastClipboardWrite(request)
  if (!write || write.kind !== 'copy' || write.concealed !== false) return false
  const content = write.content
  return Object.keys(content).length === 1 && Object.hasOwn(content, 'text')
    && content.text === pasteText
}

/** Accept selection only from this exact fixture candidate and its fixed expected phrase. */
export function isOwnedExternalEffectsSelection(candidate, value) {
  return matchesCandidate(candidate) && value === selectedText
}
