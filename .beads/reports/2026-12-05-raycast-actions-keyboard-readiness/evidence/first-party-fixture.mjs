import assert from 'node:assert/strict'
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { Script } from 'node:vm'
import { UserRaycastInstall } from "/Users/taowang/projects/tockteam/src/user-raycast-install.ts"
import { fingerprintMacBundle } from "/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs"

const command = { name: 'composition', title: 'Installed Actions Search Check', mode: 'view' }
const manifest = { name: 'installed-action-ime-proof', author: 'Fixture Author', title: command.title, commands: [command] }

function fixtureSource(gates) {
  return [
    "const React = require('react')",
    "const { existsSync } = require('node:fs')",
    "const { Action, ActionPanel, Detail } = require('@raycast/api')",
    "const h = React.createElement",
    "const gates = " + JSON.stringify(gates),
    "exports.default = function InstalledActionsSearch() {",
    "  const [refreshed, setRefreshed] = React.useState(false)",
    "  const [removed, setRemoved] = React.useState(false)",
    "  const [calls, setCalls] = React.useState({ previous: 0, current: 0, parent: 0 })",
    "  React.useEffect(() => {",
    "    if (removed) return",
    "    const poll = setInterval(() => {",
    "      if (!refreshed && existsSync(gates.refresh)) { clearInterval(poll); setRefreshed(true) }",
    "      if (refreshed && existsSync(gates.remove)) { clearInterval(poll); setRemoved(true) }",
    "    }, 30)",
    "    return () => clearInterval(poll)",
    "  }, [refreshed, removed])",
    "  const picked = key => () => setCalls(previous => ({ ...previous, [key]: previous[key] + 1 }))",
    "  const initial = h(Action, { key: refreshed ? 'home' : 'previous', title: refreshed ? 'Open Home' : 'Open Current', onAction: picked('previous') })",
    "  const current = refreshed ? h(Action, { key: 'current', title: '日本語を開く', onAction: picked('current') }) : null",
    "  const other = removed",
    "    ? h(Action, { key: 'parent', title: 'Continue Task', onAction: picked('parent') })",
    "    : h(ActionPanel.Submenu, { key: 'submenu', title: 'Continue Later', filtering: true }, h(Action, { title: 'Child Action', onAction: picked('previous') }))",
    "  const receipt = [Number(refreshed), Number(removed), calls.previous, calls.current, calls.parent].join(' ')",
    "  return h(Detail, { markdown: '# Actions Search\\n\\nResults ' + receipt, actions: h(ActionPanel, null, initial, current, other) })",
    "}",
    "",
  ].join('\n')
}

export function prepareExtensionActionsProof(fixture, userData) {
  const gates = { refresh: join(dirname(fixture), 'refresh-actions'), remove: join(dirname(fixture), 'remove-submenu') }
  for (const path of Object.values(gates)) assert.equal(existsSync(path), false)
  const source = fixtureSource(gates)
  new Script(source, { filename: 'composition.js' })
  writeFileSync(join(fixture, 'package.json'), JSON.stringify(manifest), { flag: 'wx', mode: 0o600 })
  writeFileSync(join(fixture, 'composition.js'), source, { flag: 'wx', mode: 0o600 })
  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, command.name)
  assert.deepEqual([candidate.extensionId, candidate.command], [manifest.name, command.name])
  install.approve(candidate.digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  const identity = {
    installationId: 'legacy', extensionId: candidate.extensionId, command: candidate.command,
    digest: candidate.digest, sourceSeal: fingerprintMacBundle(fixture),
  }
  return { fixture, gates, identity, startupArgs: [] }
}
