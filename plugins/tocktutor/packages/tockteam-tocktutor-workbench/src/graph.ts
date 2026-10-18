import type { VaultGraphRequest, VaultGraphResult } from './types.ts'

export const MAX_GRAPH_NODES = 180
export const MAX_GRAPH_EDGES = 512
export const MAX_GRAPH_PAGES = 32

export function graphEdgeKey(edge: VaultGraphResult['edges'][number]): string {
  return JSON.stringify([edge.sourcePath, edge.targetPath, edge.line, edge.kind, edge.fragment])
}

/** Collect the combined node/link stream without widening drawing or work limits. */
export async function loadGraphPages(
  request: VaultGraphRequest,
  signal: AbortSignal,
  fetchPage: (request: VaultGraphRequest, signal: AbortSignal) => Promise<VaultGraphResult>,
): Promise<VaultGraphResult> {
  const nodes = new Map<string, VaultGraphResult['nodes'][number]>()
  const edges = new Map<string, VaultGraphResult['edges'][number]>()
  const missing: VaultGraphResult['missing'] = []
  const orphans = new Set<string>()
  const warnings = new Set<string>()
  const cursors = new Set<string>()
  let cursor: string | null = null
  let bounded = false
  let scanReason: VaultGraphResult['truncationReason'] = null
  for (let index = 0; index < MAX_GRAPH_PAGES; index += 1) {
    signal.throwIfAborted()
    const page = await fetchPage({ ...request, limit: MAX_GRAPH_NODES, ...(cursor ? { cursor } : {}) }, signal)
    signal.throwIfAborted()
    if (page.generation !== request.expectedVault.generation || page.path !== (request.path ?? null)
      || !Array.isArray(page.nodes) || page.nodes.length > MAX_GRAPH_NODES
      || !Array.isArray(page.edges) || page.edges.length > MAX_GRAPH_EDGES
      || !Array.isArray(page.missing) || page.missing.length > MAX_GRAPH_NODES
      || !Array.isArray(page.orphans) || page.orphans.length > MAX_GRAPH_NODES
      || !Array.isArray(page.warnings)) throw new Error('Graph returned an invalid result.')
    const next = request.scope === 'global' ? page.cursor ?? null : null
    if (next !== null && (typeof next !== 'string' || next.length === 0 || next.length > 4_096 || cursors.has(next))) {
      throw new Error('Graph returned an invalid cursor.')
    }
    for (const node of page.nodes) {
      if (typeof node.path !== 'string' || !safePath(node.path)) throw new Error('Graph returned an invalid node.')
      if (nodes.has(node.path)) continue
      if (nodes.size < MAX_GRAPH_NODES) nodes.set(node.path, node)
      else bounded = true
    }
    for (const edge of page.edges) {
      if (!nodes.has(edge.sourcePath) || !nodes.has(edge.targetPath)) continue
      const key = graphEdgeKey(edge)
      if (edges.has(key)) continue
      if (edges.size < MAX_GRAPH_EDGES) edges.set(key, edge)
      else bounded = true
    }
    for (const record of page.missing) {
      if (missing.length < MAX_GRAPH_NODES) missing.push(record)
      else bounded = true
    }
    for (const path of page.orphans) if (nodes.has(path)) orphans.add(path)
    for (const warning of page.warnings.slice(0, 20)) if (warnings.size < 20) warnings.add(warning.slice(0, 240))
    if (page.truncationReason && page.truncationReason !== 'result-limit') scanReason ??= page.truncationReason
    if (next === null || index + 1 === MAX_GRAPH_PAGES) {
      const complete = next === null && page.complete === true && !page.truncated && !bounded && scanReason === null
      return { ...page, nodes: [...nodes.values()], edges: [...edges.values()], missing, orphans: [...orphans], warnings: [...warnings],
        complete, truncated: !complete, truncationReason: scanReason ?? (complete ? null : 'result-limit') }
    }
    cursors.add(next)
    cursor = next
  }
  throw new Error('Graph page limit exceeded.')
}

export const MAX_GRAPH_QUERY_LENGTH = 1_000

/** The same bounded path matcher serves filtering and color groups. Invalid restored filters are neutral. */
export function compileGraphQuery(query: string): { error: string | null; matches: (path: string) => boolean } {
  const invalid = (error: string) => ({ error, matches: (_path: string) => true })
  if (typeof query !== 'string' || query.length > MAX_GRAPH_QUERY_LENGTH) return invalid('Use a query of at most 1,000 characters.')
  let value = query.trim()
  if (/^path:/iu.test(value)) {
    value = value.slice(5)
    if (value.startsWith('"')) {
      try { value = JSON.parse(value) as string } catch { return invalid('Finish the quoted path, for example path:"Research Notes".') }
    } else if (/[\s"]/u.test(value)) return invalid('Use one path term. Put paths containing spaces in double quotes.')
    if (!value.trim()) return invalid('Enter a path after path:.')
  }
  const term = value.toLocaleLowerCase()
  return { error: null, matches: path => path.toLocaleLowerCase().includes(term) }
}

export interface GraphProjection {
  activePath: string | null
  edges: VaultGraphResult['edges']
  nodes: VaultGraphResult['nodes']
}

export interface GraphProjectionOptions {
  includeOrphans: boolean
  query: string
  local?: { depth: number; direction: NonNullable<VaultGraphRequest['direction']>; includeNeighborLinks: boolean }
}

export interface GraphLayoutOptions {
  centerForce: number
  iterations: number
  linkDistance: number
  linkForce: number
  repelForce: number
}

export interface GraphPosition {
  depth: number | null
  path: string
  x: number
  y: number
}

function safePath(path: string): boolean {
  return path.length > 0 && path.length <= 4_096 && !path.startsWith('/') && !path.includes('\\') && !path.split('/').some(segment => segment === '' || segment === '.' || segment === '..')
}

export function projectGraph(result: VaultGraphResult, options: GraphProjectionOptions): GraphProjection {
  if (!Array.isArray(result.nodes) || result.nodes.length > MAX_GRAPH_NODES) throw new Error('Graph node limit exceeded.')
  if (!Array.isArray(result.edges) || result.edges.length > MAX_GRAPH_EDGES) throw new Error('Graph edge limit exceeded.')
  const query = compileGraphQuery(options.query)
  const local = options.local
  if (local && (!Number.isInteger(local.depth) || local.depth < 1 || local.depth > 3
    || result.nodes.some(node => !Number.isInteger(node.depth) || node.depth! < 0 || node.depth! > local.depth
      || (node.path === result.path ? node.depth !== 0 : node.depth === 0)))) throw new Error('Graph returned an invalid local depth.')
  const depths = new Map(result.nodes.map(node => [node.path, node.depth!]))
  let nodes = result.nodes
    .filter(node => safePath(node.path)
      && query.matches(node.path))
    .toSorted((left, right) => left.path.localeCompare(right.path))
  const paths = new Set(nodes.map(node => node.path))
  const edges = result.edges
    .filter(edge => paths.has(edge.sourcePath) && paths.has(edge.targetPath) && safePath(edge.sourcePath) && safePath(edge.targetPath)
      && (!local || (local.direction !== 'backlinks' && depths.get(edge.sourcePath)! < local.depth)
        || (local.direction !== 'outgoing' && depths.get(edge.targetPath)! < local.depth)
        || (local.includeNeighborLinks && edge.sourcePath !== result.path && edge.targetPath !== result.path)))
    .toSorted((left, right) => left.sourcePath.localeCompare(right.sourcePath)
      || left.targetPath.localeCompare(right.targetPath)
      || left.line - right.line)
  // Capped scans cannot establish isolation: absent links may simply be omitted.
  if (!options.includeOrphans && result.complete === true && !result.truncated && !result.truncationReason && !result.cursor) {
    const connected = new Set(edges.flatMap(edge => [edge.sourcePath, edge.targetPath]))
    nodes = nodes.filter(node => connected.has(node.path))
  }
  return { activePath: result.path, edges, nodes }
}

function hash(value: string): number {
  let result = 2166136261
  for (const character of value) result = Math.imul(result ^ character.codePointAt(0)!, 16777619) >>> 0
  return result
}

function bounded(value: number, min: number, max: number, fallback: number): number {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
}

export function layoutGraph(graph: GraphProjection, options: GraphLayoutOptions): GraphPosition[] {
  if (graph.nodes.length > MAX_GRAPH_NODES || graph.edges.length > MAX_GRAPH_EDGES) throw new Error('Graph layout limit exceeded.')
  const iterations = Math.round(bounded(options.iterations, 1, 64, 32))
  const repel = bounded(options.repelForce, 0, 10_000, 1_800)
  const linkForce = bounded(options.linkForce, 0, 1, 0.08)
  const linkDistance = bounded(options.linkDistance, 20, 500, 120)
  const centerForce = bounded(options.centerForce, 0, 1, 0.1)
  const positions = graph.nodes.map((node, index) => {
    if (node.path === graph.activePath) return { ...node, x: 0, y: 0 }
    const angle = ((hash(node.path) % 3600) / 3600) * Math.PI * 2
    const radius = 80 + (index % 12) * 18
    return { ...node, x: Math.cos(angle) * radius, y: Math.sin(angle) * radius }
  })
  const indexByPath = new Map(positions.map((node, index) => [node.path, index]))
  for (let iteration = 0; iteration < iterations; iteration += 1) {
    const delta = positions.map(() => ({ x: 0, y: 0 }))
    for (let left = 0; left < positions.length; left += 1) {
      for (let right = left + 1; right < positions.length; right += 1) {
        const a = positions[left]!
        const b = positions[right]!
        let dx = a.x - b.x
        let dy = a.y - b.y
        let distanceSquared = dx * dx + dy * dy
        if (distanceSquared < 1) {
          dx = ((hash(`${a.path}:${b.path}`) % 200) - 100) / 100
          dy = ((hash(`${b.path}:${a.path}`) % 200) - 100) / 100
          distanceSquared = Math.max(1, dx * dx + dy * dy)
        }
        const force = repel / distanceSquared
        delta[left]!.x += dx * force
        delta[left]!.y += dy * force
        delta[right]!.x -= dx * force
        delta[right]!.y -= dy * force
      }
    }
    for (const edge of graph.edges) {
      const source = indexByPath.get(edge.sourcePath)
      const target = indexByPath.get(edge.targetPath)
      if (source === undefined || target === undefined) continue
      const a = positions[source]!
      const b = positions[target]!
      const dx = b.x - a.x
      const dy = b.y - a.y
      const distance = Math.max(1, Math.hypot(dx, dy))
      const force = (distance - linkDistance) * linkForce
      const x = dx / distance * force
      const y = dy / distance * force
      delta[source]!.x += x
      delta[source]!.y += y
      delta[target]!.x -= x
      delta[target]!.y -= y
    }
    for (let index = 0; index < positions.length; index += 1) {
      const node = positions[index]!
      if (node.path === graph.activePath) {
        node.x = 0
        node.y = 0
        continue
      }
      node.x = bounded(node.x + delta[index]!.x - node.x * centerForce, -2_000, 2_000, 0)
      node.y = bounded(node.y + delta[index]!.y - node.y * centerForce, -2_000, 2_000, 0)
    }
  }
  return positions.map(node => ({ ...node, x: Math.round(node.x * 100) / 100, y: Math.round(node.y * 100) / 100 }))
}
