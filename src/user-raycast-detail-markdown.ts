import { parseUserRaycastDetailContent, readUserRaycastMarkdownLinkHandles, readUserRaycastMarkdownImages, type UserRaycastMarkdownNode as MarkdownNode } from './user-raycast-detail-content.ts'
import type { UserRaycastMarkdownImageSize } from './user-raycast-markdown-image.ts'

const tags: Readonly<Record<string, string>> = { paragraph: 'p', strong: 'strong', emphasis: 'em', break: 'br', inlineCode: 'code', blockquote: 'blockquote', listItem: 'li', thematicBreak: 'hr' }
const classes: Readonly<Record<string, string>> = { heading: 'my-2 font-semibold', paragraph: 'my-2', inlineCode: 'rounded bg-muted px-1 font-mono text-sm', blockquote: 'my-2 border-l-2 border-border pl-3', listItem: 'my-1', thematicBreak: 'my-3 border-0 border-t border-border' }
const headingSizes: Readonly<Record<number, string>> = { 1: 'text-xl', 2: 'text-lg', 3: 'text-base', 4: 'text-sm', 5: 'text-sm', 6: 'text-sm' }

/** CommonMark with literal HTML and links that activate only through owned private handles. */
export function renderUserRaycastDetailMarkdown(document: Document, markdown: string, actions?: { links: unknown; createLink: (id: string) => HTMLButtonElement; images?: unknown; createImage?: (source: string, size: UserRaycastMarkdownImageSize, alt: string, title: string | null | undefined) => HTMLElement }): HTMLElement {
  const { tree, links, linkIndexes, images, imageIndexes } = parseUserRaycastDetailContent(markdown)
  const handles = actions && readUserRaycastMarkdownLinkHandles(actions.links, links.length)
  const imageRows = actions && readUserRaycastMarkdownImages(actions.images, images.length)
  const content = document.createElement('div')
  content.className = 'min-w-0 break-words text-sm'
  const append = (parent: Node, node: MarkdownNode, tightItem = false): void => {
    if (node.type === 'text' || node.type === 'html') { parent.appendChild(document.createTextNode(node.value ?? '')); return }
    if (node.type === 'root' || node.type === 'paragraph' && tightItem) { for (const child of node.children ?? []) append(parent, child); return }
    if (node.type === 'definition') return
    if (node.type === 'image' || node.type === 'imageReference') {
      const index = imageIndexes.get(node), row = index === undefined ? undefined : imageRows?.[index]
      if (row?.status === 'ready' && actions?.createImage) {
        try { parent.appendChild(actions.createImage(row.source, images[index!]!.target.size, node.alt ?? '', images[index!]!.title)); return } catch { /* Keep malformed artwork local to its image. */ }
      }
      const label = document.createElement('span'), notice = document.createElement('span')
      label.append(document.createTextNode(node.alt ?? ''))
      notice.dataset.slot = row?.status === 'loading' ? 'detail-markdown-image-loading' : 'detail-image-unavailable'
      notice.className = 'ml-1 text-xs'; notice.textContent = row?.status === 'loading' ? 'Loading Image…' : 'Image Unavailable'
      if (row?.status === 'loading') notice.setAttribute('role', 'status')
      label.append(notice); parent.appendChild(label); return
    }
    if (node.type === 'table') {
      const wrapper = document.createElement('div'), table = document.createElement('table')
      wrapper.dataset.slot = 'detail-markdown-table-scroll'; wrapper.tabIndex = 0
      wrapper.setAttribute('role', 'region'); wrapper.setAttribute('aria-label', 'Markdown Table')
      wrapper.className = 'my-2 max-w-full overflow-x-auto rounded-sm focus-visible:outline-2 focus-visible:outline-foreground'
      table.dataset.slot = 'detail-markdown-table'; table.className = 'w-full border-collapse text-sm'
      const head = document.createElement('thead'), body = document.createElement('tbody')
      const columns = node.children?.[0]?.children?.length ?? 0
      for (const [rowIndex, row] of (node.children ?? []).entries()) {
        const tr = document.createElement('tr')
        for (let column = 0; column < columns; column++) {
          const cell = document.createElement(rowIndex === 0 ? 'th' : 'td')
          cell.className = 'border border-border px-3 py-2 text-left align-top'
          if (rowIndex === 0) { cell.setAttribute('scope', 'col'); cell.className += ' bg-muted font-semibold' }
          const align = node.align?.[column]
          if (align === 'left' || align === 'center' || align === 'right') cell.style.textAlign = align
          for (const child of row.children?.[column]?.children ?? []) append(cell, child)
          tr.append(cell)
        }
        if (rowIndex === 0) head.append(tr)
        else body.append(tr)
      }
      table.append(head, body); wrapper.append(table); parent.appendChild(wrapper); return
    }
    if (node.type === 'link' || node.type === 'linkReference' || node.type === 'image' || node.type === 'imageReference') {
      const index = linkIndexes.get(node)
      if (index !== undefined && handles && actions) {
        const control = actions.createLink(handles[index]!)
        control.type = 'button'; control.setAttribute('role', 'link'); control.dataset.slot = 'detail-markdown-link'
        control.className = 'inline max-w-full whitespace-normal break-words rounded-sm border-0 bg-transparent p-0 text-left text-inherit [font:inherit] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
        const title = links[index]!.title
        if (typeof title === 'string') control.title = title
        for (const child of node.children ?? []) append(control, child)
        if (!control.textContent?.trim() && ![...control.querySelectorAll('img')].some(image => image.alt.trim())) control.append(document.createTextNode('Open Link'))
        parent.appendChild(control); return
      }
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
    const children = node.children ?? []
    let tightChildren = node.type === 'listItem' && tightItem
    if (node.type === 'list') {
      // Blank lines between items or between blocks in a direct item make the entire list loose.
      tightChildren = !node.spread && !children.some(item => item.spread)
      element.className = node.ordered ? 'my-2 list-decimal pl-5' : 'my-2 list-disc pl-5'
      if (node.ordered) {
        if (!Number.isInteger(node.start) || node.start! < 0 || node.start! > 999999999) throw new Error('Invalid Markdown list start')
        element.setAttribute('start', String(node.start))
      }
    }
    if (node.type === 'inlineCode') element.textContent = (node.value ?? '').replace(/\r\n|[\r\n]/g, ' ')
    for (const child of children) append(element, child, tightChildren)
    parent.appendChild(element)
  }
  append(content, tree)
  return content
}
