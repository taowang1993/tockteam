import { fromMarkdown } from 'mdast-util-from-markdown'
import { gfmTableFromMarkdown } from 'mdast-util-gfm-table'
import { gfmTable } from 'micromark-extension-gfm-table'
import { isUserRaycastWebUrl } from './user-raycast-contract.ts'

export type UserRaycastMarkdownNode = {
  type: string; value?: string | undefined; alt?: string | null | undefined; depth?: number | undefined
  ordered?: boolean | null | undefined; start?: number | null | undefined; spread?: boolean | null | undefined
  url?: string | undefined; identifier?: string | undefined; title?: string | null | undefined
  align?: Array<'left' | 'center' | 'right' | null> | null | undefined
  children?: UserRaycastMarkdownNode[] | undefined
}
export const USER_RAYCAST_MARKDOWN_LINK_LIMIT = 256

/** One bounded CommonMark and table interpretation for the child, Host and document renderer. */
export function parseUserRaycastDetailContent(markdown: string) {
  if (typeof markdown !== 'string' || markdown.length > 16384 || new TextEncoder().encode(markdown).byteLength > 16384) throw new Error('Markdown exceeds the byte limit.')
  const tree: UserRaycastMarkdownNode = fromMarkdown(markdown, { extensions: [gfmTable()], mdastExtensions: [gfmTableFromMarkdown()] })
  const pending = [{ node: tree, depth: 0 }], nodes: UserRaycastMarkdownNode[] = []
  const definitions = new Map<string, UserRaycastMarkdownNode>()
  while (pending.length) {
    const current = pending.pop()!
    if (nodes.length >= 2048 || current.depth > 32) throw new Error('Markdown exceeds the structure limit.')
    nodes.push(current.node)
    if (current.node.type === 'definition' && current.node.identifier !== undefined && !definitions.has(current.node.identifier)) definitions.set(current.node.identifier, current.node)
    for (let index = (current.node.children?.length ?? 0) - 1; index >= 0; index--) pending.push({ node: current.node.children![index]!, depth: current.depth + 1 })
  }
  // GFM ignores surplus body cells. Bound the original tree before removing them,
  // and resolve actions only from the same displayed cells the document receives.
  let expandedNodes = nodes.length
  for (const node of nodes) if (node.type === 'table') {
    const columns = node.children?.[0]?.children?.length ?? 0
    for (const row of node.children ?? []) {
      expandedNodes += Math.max(0, columns - (row.children?.length ?? 0))
      if (expandedNodes > 2048) throw new Error('Markdown exceeds the structure limit.')
      if (row.children) row.children = row.children.slice(0, columns)
    }
  }
  const links: Array<{ node: UserRaycastMarkdownNode; url: string; title: string | null | undefined }> = []
  const linkIndexes = new Map<UserRaycastMarkdownNode, number>()
  const visible = [tree]
  while (visible.length) {
    const node = visible.pop()!
    for (let index = (node.children?.length ?? 0) - 1; index >= 0; index--) visible.push(node.children![index]!)
    if (node.type !== 'link' && node.type !== 'linkReference') continue
    const destination = node.type === 'link' ? node : definitions.get(node.identifier ?? '')
    if (!isUserRaycastWebUrl(destination?.url)) continue
    if (links.length >= USER_RAYCAST_MARKDOWN_LINK_LIMIT) throw new Error('Markdown exceeds the link limit.')
    linkIndexes.set(node, links.length)
    links.push({ node, url: destination.url, title: destination.title })
  }
  return { tree, links, linkIndexes }
}

const record = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && !Array.isArray(value)
  && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
  && Reflect.ownKeys(value).every(key => typeof key === 'string' && Object.getOwnPropertyDescriptor(value, key)?.enumerable === true && Object.hasOwn(Object.getOwnPropertyDescriptor(value, key)!, 'value'))

/** Private link rows contain indices and action handles, never an active browser target. */
export function readUserRaycastMarkdownLinkHandles(value: unknown, count: number): readonly string[] | undefined {
  if (!Array.isArray(value) || value.length !== count || count > USER_RAYCAST_MARKDOWN_LINK_LIMIT || Object.keys(value).length !== value.length) return undefined
  const handles: string[] = []
  for (let index = 0; index < value.length; index++) {
    const row: unknown = value[index]
    if (!record(row) || Object.keys(row).sort().join(',') !== 'children,props,type' || row.type !== 'raycast-detail-markdown-link'
      || !record(row.props) || Object.keys(row.props).sort().join(',') !== 'actionEventId,index'
      || row.props.index !== index || typeof row.props.actionEventId !== 'string' || !/^action-(?:0|[1-9]\d{0,15})$/.test(row.props.actionEventId)
      || handles.includes(row.props.actionEventId) || !Array.isArray(row.children) || row.children.length !== 0) return undefined
    handles.push(row.props.actionEventId)
  }
  return handles
}
