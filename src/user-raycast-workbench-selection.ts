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
    const value = active.value;
    return typeof value === 'string' && end <= value.length ? value.slice(start, end) : null;
  }
  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount !== 1) return null;
  const range = selection.getRangeAt(0), root = range.commonAncestorContainer;
  let node = root, visited = 0, units = 0;
  while (node) {
    if (++visited > 4096) return null;
    if (range.intersectsNode(node)) {
      if (node.nodeType === 3) {
        const start = node === range.startContainer ? range.startOffset : 0;
        const end = node === range.endContainer ? range.endOffset : node.length;
        if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || end > node.length) return null;
        units += end - start;
        if (units > limit) return null;
      }
      if (node.firstChild) { node = node.firstChild; continue; }
    }
    while (node !== root && !node.nextSibling) node = node.parentNode;
    if (node === root) break;
    node = node.nextSibling;
  }
  const text = selection.toString();
  return text.length <= limit ? text : null;
})()`

/** Read only the selected content of the already captured own browser document. */
export async function readUserRaycastWorkbenchSelectedText(contents: Partial<Pick<WebContents, 'executeJavaScriptInIsolatedWorld'>>, isCurrent: () => boolean, signal: AbortSignal): Promise<string> {
  const current = (): void => { if (signal.aborted || !isCurrent()) throw Error('The captured selection is no longer current') }
  current()
  if (typeof contents.executeJavaScriptInIsolatedWorld !== 'function') throw Error('Selected text is unavailable in the captured window')
  let value: unknown
  try {
    value = await contents.executeJavaScriptInIsolatedWorld(1004, [{ code: selectedText }], false)
  } catch {
    current()
    throw Error('Selected text is unavailable in the captured window')
  }
  current()
  const text = snapshotUserRaycastSelectedText(value)
  if (text === undefined) throw Error('No valid selected text is available in the captured window')
  return text
}
