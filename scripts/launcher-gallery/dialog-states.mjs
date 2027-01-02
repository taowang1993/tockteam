// Static documents from the host. No preload, system dialog, or native action.
import { userRaycastHudDocument, HUD_DOCUMENT_WIDTH, HUD_DOCUMENT_HEIGHT } from '../../src/user-raycast-hud-document.ts'
import { userRaycastAlertDocument, USER_RAYCAST_ALERT_DOCUMENT_WIDTH, USER_RAYCAST_ALERT_DOCUMENT_HEIGHT } from '../../src/user-raycast-alert-document.ts'

import { linearMessages, previews } from './messages.mjs'

export async function dialogStates(kind) {
  if (kind === 'permissions') return previews()
  if (kind === 'hud') {
    const messages = {
      'hud-done': ['Brief Confirmation', 'Link Copied'],
      'hud-wrap': ['Multiline Confirmation', 'Project notes exported\nThe shared folder now contains the latest milestone updates.'],
    }
    return {
      size: { width: HUD_DOCUMENT_WIDTH, height: HUD_DOCUMENT_HEIGHT },
      states: Object.entries(messages).map(([id, [title]]) => ({ id, title, group: 'Notifications' })),
      render: (id, theme) => userRaycastHudDocument(messages[id][1], theme),
    }
  }
  if (kind === 'alert') {
    const alerts = {
      ...await linearMessages(),
      'alert-basic': ['Confirmation', 'Open Project?', 'Atlas Launch will open in your project workspace.', 'Open Project', 'default'],
      'alert-danger': ['Destructive Action', 'Delete Draft?', 'This removes the saved draft from this Mac. This action cannot be undone.', 'Delete Draft', 'destructive'],
      'alert-remember': ['Remember a Choice', 'Open Project Links?', 'Future project links can open in this workspace.', 'Open Links', 'default', true],
      'alert-long': ['Long Confirmation', 'Replace Saved Milestones?',
        'Existing milestones with the same name will be replaced. Review the affected projects before continuing.\n\n'
        + Array.from({ length: 16 }, (_, i) => 'Project ' + (i + 1) + ' · Design Review').join('\n'), 'Replace Milestones', 'destructive'],
    }
    return {
      size: { width: USER_RAYCAST_ALERT_DOCUMENT_WIDTH, height: USER_RAYCAST_ALERT_DOCUMENT_HEIGHT },
      states: Object.entries(alerts).map(([id, [title]]) => ({
        id, title, group: id.startsWith('alert-linear-') ? 'Linear' : 'Confirmation Dialogs',
        ...(id.startsWith('alert-linear-') ? { command: id.startsWith('alert-linear-mark-')
          ? 'unread-notifications' : id.slice('alert-linear-'.length) } : {}),
      })),
      render(id, theme) {
        const [, title, message, action, style, rememberUserChoice = false] = alerts[id]
        return userRaycastAlertDocument({
          title, message, primaryAction: { title: action, style },
          dismissAction: { title: 'Cancel', style: 'cancel' }, rememberUserChoice,
        }, theme)
      },
    }
  }
  if (kind) throw Error('Unknown document type')
}
