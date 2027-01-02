// Use actual launcher text in a labeled preview. No calls to macOS or the app's native bindings.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createFinderAccessMenuItem } from '../../src/user-raycast-finder-access.ts'
import { linearOperations, documents } from '../linear-operations.mjs'

export async function permissionMessages() {
  const captions = {}
  for (const state of ['granted', 'denied', 'unavailable']) {
    const item = createFinderAccessMenuItem({
      locale: 'en-US', isCurrent: () => true, request: async () => state,
      show: async ({ message, detail }) => { captions['permission-finder-' + state] = [message, detail] },
    })
    await item.click()
    assert.ok(captions['permission-finder-' + state])
  }
  // Inspect only the wording. The native module must never be imported into this harness.
  const source = await readFile(new URL('../../src/trusted-raycast-native.ts', import.meta.url), 'utf8')
  const selected = source.match(/unavailable: '(macOS Accessibility permission is required for selected text[^']+)'/u)
  const paste = source.match(/Error\('(Paste denied: macOS Accessibility permission is required)'\)/u)
  assert.ok(selected && paste, 'Review the current permission wording')
  captions['permission-selected-text'] = ['Selected Text', selected[1]]
  captions['permission-paste'] = ['Paste', paste[1]]
  return captions
}

// Derive the confirmation copy from production decisions with a closed sample provider.
// Decline every confirmation. A change request is a test failure.
export async function linearMessages() {
  const result = {}
  const fake = async document => {
    if (document === documents.issue) return { issue: { id: 'sample', identifier: 'PR-42', title: 'Sample Issue' } }
    if (document === documents.teams) return { viewer: { id: 'me' }, teams: { nodes: [{ id: 'team', name: 'Product' }] } }
    throw Error('Unexpected provider operation')
  }
  for (const [command, title, values] of [
    ['create-issue-for-myself', 'Create Issue for Myself', { title: 'Review the launch checklist' }],
    ['quick-add-comment-to-issue', 'Quick Add Comment to Issue', { issueId: 'PR-42', comment: 'Ready for review.' }],
    ['create-project', 'Create Project', { name: 'Atlas Launch', teamNames: 'Product', teamIds: ['team'] }],
    ['create-issue', 'Create Issue', { title: 'Prepare the next release', teamId: 'team', teamName: 'Product' }],
  ]) {
    const ops = linearOperations(command, fake, async (action, detail) => {
      result['alert-linear-' + command] = [title + ' — Confirmation', action, detail, action, 'default']
      return false
    })
    await ops.submit(values)
    assert.ok(result['alert-linear-' + command])
  }
  for (const [suffix, count, partial] of [['single', 1, false], ['all', 9, false], ['loaded', 9, true]]) {
    const id = 'alert-linear-mark-' + suffix
    const provider = async document => {
      assert.equal(document, documents.inbox)
      return {
        organization: { urlKey: 'example' },
        notifications: {
          nodes: Array.from({ length: count }, (_, i) => ({ id: 'example-' + i })),
          pageInfo: { hasNextPage: partial, endCursor: partial ? 'more' : null },
        },
      }
    }
    const inbox = linearOperations('unread-notifications', provider, async (action, detail) => {
      result[id] = [action + ' — Confirmation', action, detail, action, 'default']
      return false
    })
    await inbox.mark((await inbox.inbox()).items.map(item => item.id))
    assert.ok(result[id])
  }
  return result
}

// Show wording, never impersonate a macOS prompt or offer permission controls.
export async function previews() {
  const messages = await permissionMessages()
  const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  return {
    size: { width: 520, height: 228 },
    states: Object.entries(messages).map(([id, [title]]) => ({ id, title, group: 'Mac Permissions', preview: true })),
    render(id, { mode }) {
      const [title, detail] = messages[id]
      return `<!doctype html><html lang="en" style="color-scheme:${mode}"><meta charset="utf-8">
        <style>
          body{margin:0;background:light-dark(#fff,#1c1c1e);color:light-dark(#202026,#f5f5f7);font:15px/1.5 system-ui}
          main{padding:28px 32px}small{font-size:13px;color:light-dark(#5644a4,#c3bdff);font-weight:550}
          h1{font-size:20px;letter-spacing:-.4px;margin:14px 0 5px}p{margin:0}
        </style><main><small>TockLauncher · Permission Message Preview</small>
          <h1>${escape(title)}</h1><p>${escape(detail)}</p></main></html>`
    },
  }
}
