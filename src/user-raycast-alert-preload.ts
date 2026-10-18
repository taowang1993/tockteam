import { ipcRenderer } from 'electron'
import { bindUserRaycastAlert } from './user-raycast-alert-renderer.ts'
import { USER_RAYCAST_ALERT_CHOICE_CHANNEL } from './user-raycast-alert-choice.ts'

const bind = (): void => {
  const dispose = bindUserRaycastAlert(document, answer => { ipcRenderer.send(USER_RAYCAST_ALERT_CHOICE_CHANNEL, answer) })
  window.addEventListener('unload', dispose, { once: true })
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind, { once: true })
else bind()
