import { fromMarkdown } from 'mdast-util-from-markdown'

type MarkdownNode = { type: string; value?: string | undefined; alt?: string | null | undefined; depth?: number | undefined; ordered?: boolean | null | undefined; start?: number | null | undefined; spread?: boolean | null | undefined; children?: MarkdownNode[] | undefined }
const tags: Readonly<Record<string, string>> = { paragraph: 'p', strong: 'strong', emphasis: 'em', break: 'br', inlineCode: 'code', blockquote: 'blockquote', listItem: 'li', thematicBreak: 'hr' }
const classes: Readonly<Record<string, string>> = { heading: 'my-2 font-semibold', paragraph: 'my-2', inlineCode: 'rounded bg-muted px-1 font-mono text-sm', blockquote: 'my-2 border-l-2 border-border pl-3', listItem: 'my-1', thematicBreak: 'my-3 border-0 border-t border-border' }
const headingSizes: Readonly<Record<number, string>> = { 1: 'text-xl', 2: 'text-lg', 3: 'text-base', 4: 'text-sm', 5: 'text-sm', 6: 'text-sm' }

/** Text-only CommonMark: raw HTML stays literal; links and images stay visibly unavailable. */
export function renderUserRaycastDetailMarkdown(document: Document, markdown: string): HTMLElement {
  if (typeof markdown !== 'string' || markdown.length > 16384 || new TextEncoder().encode(markdown).byteLength > 16384) throw new Error('Markdown exceeds the byte limit.')
  const tree = fromMarkdown(markdown), pending: Array<{ node: MarkdownNode; depth: number }> = [{ node: tree, depth: 0 }]
  let nodes = 0
  while (pending.length) {
    const current = pending.pop()!
    if (++nodes > 2048 || current.depth > 32) throw new Error('Markdown exceeds the structure limit.')
    for (const child of current.node.children ?? []) pending.push({ node: child, depth: current.depth + 1 })
  }
  const content = document.createElement('div')
  content.className = 'min-w-0 break-words text-sm'
  const append = (parent: Node, node: MarkdownNode, tightItem = false): void => {
    if (node.type === 'text' || node.type === 'html') { parent.appendChild(document.createTextNode(node.value ?? '')); return }
    if (node.type === 'root' || node.type === 'paragraph' && tightItem) { for (const child of node.children ?? []) append(parent, child); return }
    if (node.type === 'definition') return
    if (node.type === 'link' || node.type === 'linkReference' || node.type === 'image' || node.type === 'imageReference') {
      const label = document.createElement('span'), notice = document.createElement('span'), image = node.type === 'image' || node.type === 'imageReference'
      if (image) label.appendChild(document.createTextNode(node.alt ?? ''))
      else for (const child of node.children ?? []) append(label, child)
      notice.dataset.slot = image ? 'detail-image-unavailable' : 'detail-link-unavailable'; notice.className = 'ml-1 text-xs'
      notice.textContent = image ? 'Image Unavailable' : 'Link Unavailable'; label.append(notice); parent.appendChild(label); return
    }
    if (node.type === 'code') {
      const pre = document.createElement('pre'), code = document.createElement('code')
      pre.className = 'my-2 max-w-full overflow-x-auto rounded-md bg-muted p-3 font-mono text-sm'
      code.textContent = (node.value ?? '') + (node.value ? '\n' : ''); pre.append(code); parent.appendChild(pre); return
    }
    const tag = node.type === 'list' ? node.ordered ? 'ol' : 'ul' : node.type === 'heading' && Number.isInteger(node.depth) && node.depth! >= 1 && node.depth! <= 6 ? `h${node.depth}` : tags[node.type]
    if (!tag) throw new Error('Unsupported Markdown content')
    const element = document.createElement(tag)
    element.className = classes[node.type] ?? ''
    if (node.type === 'heading') element.className += ' ' + (headingSizes[node.depth!] ?? 'text-sm')
    if (node.type === 'list') {
      element.className = node.ordered ? 'my-2 list-decimal pl-5' : 'my-2 list-disc pl-5'
      if (node.ordered) {
        if (!Number.isInteger(node.start) || node.start! < 0 || node.start! > 999999999) throw new Error('Invalid Markdown list start')
        element.setAttribute('start', String(node.start))
      }
    }
    if (node.type === 'inlineCode') element.textContent = node.value ?? ''
    for (const child of node.children ?? []) append(element, child, node.type === 'list' ? node.spread !== true : node.type === 'listItem' && tightItem)
    parent.appendChild(element)
  }
  append(content, tree)
  return content
}
