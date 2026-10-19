import type { WebContents } from 'electron'
import { MAX_USER_RAYCAST_SELECTION_BYTES, snapshotUserRaycastSelectedText } from './user-raycast-selection.ts'

// Fixed code in a dedicated world: the extension supplies neither script nor arguments.
const selectedText = `(() => {
  const limit = ${MAX_USER_RAYCAST_SELECTION_BYTES};
  let active = document.activeElement;
  for (let depth = 0; active?.shadowRoot?.activeElement; depth++) {
    if (depth === 16) return null;
    active = active.shadowRoot.activeElement;
  }
  if (active?.tagName === 'IFRAME') return null;
  if (active?.tagName === 'INPUT' || active?.tagName === 'TEXTAREA') {
    if (active.tagName === 'INPUT' && !['text', 'search', 'url', 'tel'].includes(active.type)) return null;
    const start = active.selectionStart, end = active.selectionEnd;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end <= start || end - start > limit) return null;
    return active.value.slice(start, end);
  }
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount !== 1) return null;
  const text = selection.toString();
  return text.length <= limit ? text : null;
})()`

/** Read only the selected content of the already captured own browser document. */
export async function readUserRaycastWorkbenchSelectedText(contents: Partial<Pick<WebContents, 'executeJavaScriptInIsolatedWorld'>>, isCurrent: () => boolean, signal: AbortSignal): Promise<string> {
  const current = (): void => { if (signal.aborted || !isCurrent()) throw Error('The captured selection is no longer current') }
  current()
  if (typeof contents.executeJavaScriptInIsolatedWorld !== 'function') throw Error('Selected text is unavailable in the captured window')
  const value: unknown = await contents.executeJavaScriptInIsolatedWorld(1004, [{ code: selectedText }], false)
  current()
  const text = snapshotUserRaycastSelectedText(value)
  if (text === undefined) throw Error('No valid selected text is available in the captured window')
  return text
}
