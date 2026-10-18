import { Alert } from '@tockteam/ui/alert'
import { Button } from '@tockteam/ui/button'
import { Checkbox } from '@tockteam/ui/checkbox'
import { Label } from '@tockteam/ui/label'
import { NativeSelect, NativeSelectOption } from '@tockteam/ui/native-select'
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import { compileGraphQuery, graphEdgeKey, projectGraph } from './graph.ts'
import { GraphColorGroups, GraphQueryField } from './graph-settings.tsx'
import { isValidGraphColorGroup, MAX_GRAPH_COLOR_GROUPS } from './settings.ts'
import type { TockTutorRouteViewProps } from './route.tsx'

function graphFolder(path: string): string {
  return path.includes('/') ? path.split('/', 1)[0]! : 'Vault Root'
}

function graphFolderColor(folder: string): string {
  let hash = 0
  for (const character of folder) hash = (Math.imul(hash, 31) + character.codePointAt(0)!) >>> 0
  return `hsl(${String(hash % 360)} 62% 48%)`
}

function graphCoordinate(value: number, minimum: number, maximum: number): number {
  if (minimum === maximum) return 50
  return 12 + ((value - minimum) / (maximum - minimum)) * 76
}

function graphDocumentPath(path: string): boolean {
  return /\.(?:canvas|markdown|md)$/iu.test(path)
}

export function NoteGraphPanel(props: Pick<TockTutorRouteViewProps, 'snapshot' | 'onLoadGraph' | 'onOpenGraphNode' | 'onCopyGraphPath' | 'onSettingsChange'> & { localOnly?: boolean; settingsOwnerKey?: string }): ReactNode {
  const { snapshot } = props
  const ownerKey = `${snapshot.vault?.id}:${snapshot.vault?.generation}:${props.settingsOwnerKey ?? 'main'}`
  const currentOwner = useRef(ownerKey)
  currentOwner.current = ownerKey
  const settingsDisclosure = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const outside = (event: PointerEvent): void => {
      const details = settingsDisclosure.current
      if (details?.open && event.target instanceof Node && !details.contains(event.target)) details.open = false
    }
    document.addEventListener('pointerdown', outside, true)
    return () => document.removeEventListener('pointerdown', outside, true)
  }, [])
  const neighborHelp = useId()
  const [graphZoom, setGraphZoom] = useState(1)
  const [graphPan, setGraphPan] = useState({ x: 0, y: 0 })
  // Standalone snapshot consumers use the same projection as the controller.
  const projection = snapshot.graphProjection ?? (Array.isArray(snapshot.graph?.nodes) ? projectGraph(snapshot.graph!, {
    includeOrphans: snapshot.settings?.graphIncludeOrphans ?? true,
    query: snapshot.settings?.graphQuery ?? '',
    ...(snapshot.graphMode === 'local' ? { local: { depth: snapshot.settings?.graphDepth ?? 2, direction: snapshot.settings?.graphLocalDirection ?? 'both', includeNeighborLinks: snapshot.settings?.graphIncludeNeighborLinks ?? true } } : {}),
  }) : null)
  const paths = projection && new Set(projection.nodes.map(node => node.path))
  const graphNodes = (snapshot.graphLayout ?? []).filter(node => !paths || paths.has(node.path))
  const graphBounds = {
    maxX: Math.max(...graphNodes.map(node => node.x)),
    maxY: Math.max(...graphNodes.map(node => node.y)),
    minX: Math.min(...graphNodes.map(node => node.x)),
    minY: Math.min(...graphNodes.map(node => node.y)),
  }
  const graphPoints = new Map(graphNodes.map(node => [node.path, {
    x: graphCoordinate(node.x, graphBounds.minX, graphBounds.maxX),
    y: graphCoordinate(node.y, graphBounds.minY, graphBounds.maxY),
  }]))
  const graphEdges = projection?.edges ?? []
  const colorGroups = useMemo(() => (snapshot.settings?.graphColorGroups ?? []).slice(0, MAX_GRAPH_COLOR_GROUPS)
    .filter(isValidGraphColorGroup).map(group => ({ ...group, matches: compileGraphQuery(group.query).matches })), [snapshot.settings?.graphColorGroups])
  const colorGroup = (path: string) => path === snapshot.graph?.path ? undefined : colorGroups.find(group => group.matches(path))
  const graphGroups = Object.entries(Object.groupBy(graphNodes, node => snapshot.settings?.graphGroupBy === 'folder' ? graphFolder(node.path) : 'All Notes'))
    .toSorted(([left], [right]) => left.localeCompare(right))
  return (
          <section aria-label="Graph View" aria-busy={snapshot.graphLoading === true} className="relative h-full min-h-64 min-w-0 overflow-hidden [container-type:size]">
            <div aria-label="Graph Toolbar" className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-md border-0 bg-[var(--tockteam-shell-chrome,var(--tt-panel))] p-1">
              <span hidden={props.localOnly} aria-label="Graph Scope" className="flex gap-1" role="group">
                <Button unstyled aria-pressed={snapshot.graphMode === 'global'} className="m-0 cursor-pointer rounded border-0 bg-transparent px-2 py-1 text-xs hover:text-[var(--tt-accent)] aria-pressed:font-semibold aria-pressed:text-[var(--tt-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tt-accent)]" onClick={() => { props.onLoadGraph?.('global') }} type="button">Global</Button>
                <Button unstyled aria-pressed={snapshot.graphMode === 'local'} className="m-0 cursor-pointer rounded border-0 bg-transparent px-2 py-1 text-xs hover:text-[var(--tt-accent)] aria-pressed:font-semibold aria-pressed:text-[var(--tt-accent)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--tt-accent)] disabled:cursor-default disabled:opacity-50" disabled={snapshot.path === null || !graphDocumentPath(snapshot.path)} onClick={() => { props.onLoadGraph?.('local') }} type="button">Local</Button>
              </span>
              <details ref={settingsDisclosure} className="relative" onKeyDown={event => {
                if (event.key !== 'Escape' || !settingsDisclosure.current?.open) return
                settingsDisclosure.current.open = false
                settingsDisclosure.current.querySelector<HTMLElement>('summary')?.focus()
                event.preventDefault(); event.stopPropagation()
              }}>
                <summary aria-label="Graph Settings" className="cursor-pointer list-none rounded border-0 bg-transparent px-2 py-1 text-xs hover:text-[var(--tt-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tt-accent)]">Settings</summary>
                <div aria-label="Graph Settings" className="absolute top-[calc(100%+6px)] right-0 z-20 box-border grid max-h-[calc(100cqh-5rem)] w-[min(22rem,calc(100cqw-1.5rem))] gap-3 overflow-y-auto rounded-lg border border-border bg-surface p-3 text-xs text-foreground shadow-xl">
                  {props.onSettingsChange && (
                  <div className="grid grid-cols-2 gap-2">
                    <Label unstyled className="flex items-center gap-1">Orphans<Checkbox checked={snapshot.settings?.graphIncludeOrphans ?? true} onCheckedChange={checked => { props.onSettingsChange?.({ graphIncludeOrphans: checked === true }) }} /></Label>
                    <Label unstyled className="flex items-center gap-1">Tags<Checkbox checked={snapshot.settings?.graphIncludeTags ?? false} disabled={snapshot.graphMode === 'local'} onCheckedChange={checked => { props.onSettingsChange?.({ graphIncludeTags: checked === true }) }} /></Label>
                    <Label unstyled className="flex items-center gap-1">Attachments<Checkbox checked={snapshot.settings?.graphIncludeAttachments ?? false} disabled={snapshot.graphMode === 'local'} onCheckedChange={checked => { props.onSettingsChange?.({ graphIncludeAttachments: checked === true }) }} /></Label>
                    {snapshot.graphMode === 'local' && <p className="col-span-2 m-0 text-xs text-[var(--tt-muted)]">Tags and attachments are available in Global Graph.</p>}
                    <Label unstyled className="flex items-center gap-1">Local Depth<NativeSelect unstyled value={String(snapshot.settings?.graphDepth ?? 2)} onChange={event => { const depth = Number(event.target.value); if (depth === 1 || depth === 2 || depth === 3) props.onSettingsChange?.({ graphDepth: depth }) }}><NativeSelectOption value="1">1</NativeSelectOption><NativeSelectOption value="2">2</NativeSelectOption><NativeSelectOption value="3">3</NativeSelectOption></NativeSelect></Label>
                    {snapshot.graphMode === 'local' && <Label unstyled className="col-span-2 grid min-w-0 gap-1">Local Links<NativeSelect unstyled aria-label="Local Links" className="box-border w-full min-w-0 rounded border border-border bg-transparent p-1 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" value={snapshot.settings?.graphLocalDirection ?? 'both'} onChange={event => { const direction = event.target.value; if (direction === 'both' || direction === 'backlinks' || direction === 'outgoing') props.onSettingsChange?.({ graphLocalDirection: direction }) }}><NativeSelectOption value="both">Both Directions</NativeSelectOption><NativeSelectOption value="backlinks">Incoming Links</NativeSelectOption><NativeSelectOption value="outgoing">Outgoing Links</NativeSelectOption></NativeSelect></Label>}
                    {snapshot.graphMode === 'local' && <><Label unstyled className="col-span-2 flex items-center gap-3">Neighbor Links<Checkbox aria-describedby={neighborHelp} checked={snapshot.settings?.graphIncludeNeighborLinks ?? true} onCheckedChange={checked => { props.onSettingsChange?.({ graphIncludeNeighborLinks: checked === true }) }} /></Label><p className="col-span-2 m-0 text-xs text-muted-foreground" id={neighborHelp}>Show connections between neighboring notes.</p></>}
                    <GraphQueryField key={`${ownerKey}:query`} settings={snapshot.settings} onChange={change => currentOwner.current === ownerKey && props.onSettingsChange?.(change) === true} />
                    <GraphColorGroups key={`${ownerKey}:colors`} settings={snapshot.settings} onChange={change => currentOwner.current === ownerKey && props.onSettingsChange?.(change) === true} />
                    <Label unstyled className="grid gap-1">Group Nodes<NativeSelect unstyled aria-label="Group Graph Nodes" className="rounded border border-[var(--tt-border)] bg-transparent p-1" onChange={event => { props.onSettingsChange?.({ graphGroupBy: event.target.value === 'folder' ? 'folder' : 'none' }) }} value={snapshot.settings?.graphGroupBy ?? 'none'}><NativeSelectOption value="none">None</NativeSelectOption><NativeSelectOption value="folder">Folder</NativeSelectOption></NativeSelect></Label>
                    <Label unstyled className="grid gap-1">Color Nodes<NativeSelect unstyled aria-label="Color Graph Nodes" className="rounded border border-[var(--tt-border)] bg-transparent p-1" onChange={event => { props.onSettingsChange?.({ graphColorBy: event.target.value === 'folder' ? 'folder' : 'none' }) }} value={snapshot.settings?.graphColorBy ?? 'none'}><NativeSelectOption value="none">Default</NativeSelectOption><NativeSelectOption value="folder">Folder</NativeSelectOption></NativeSelect></Label>
                  </div>)}
                  <div aria-label="Graph Viewport Controls" className="flex flex-wrap gap-1" role="group">
                    <Button unstyled aria-label="Zoom Graph Out" className="rounded border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs" disabled={graphZoom <= 0.5} onClick={() => { setGraphZoom(value => Math.max(0.5, value - 0.25)) }} type="button">−</Button>
                    <Button unstyled aria-label="Reset Graph Viewport" className="rounded border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs" onClick={() => { setGraphZoom(1); setGraphPan({ x: 0, y: 0 }) }} type="button">{String(Math.round(graphZoom * 100))}%</Button>
                    <Button unstyled aria-label="Zoom Graph In" className="rounded border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs" disabled={graphZoom >= 2} onClick={() => { setGraphZoom(value => Math.min(2, value + 0.25)) }} type="button">+</Button>
                    <Button unstyled aria-label="Pan Graph Left" className="rounded border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs" onClick={() => { setGraphPan(value => ({ ...value, x: Math.max(-200, value.x - 20) })) }} type="button">←</Button>
                    <Button unstyled aria-label="Pan Graph Up" className="rounded border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs" onClick={() => { setGraphPan(value => ({ ...value, y: Math.max(-200, value.y - 20) })) }} type="button">↑</Button>
                    <Button unstyled aria-label="Pan Graph Down" className="rounded border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs" onClick={() => { setGraphPan(value => ({ ...value, y: Math.min(200, value.y + 20) })) }} type="button">↓</Button>
                    <Button unstyled aria-label="Pan Graph Right" className="rounded border border-[var(--tt-border)] bg-transparent px-2 py-1 text-xs" onClick={() => { setGraphPan(value => ({ ...value, x: Math.min(200, value.x + 20) })) }} type="button">→</Button>
                  </div>
                </div>
              </details>
            </div>
            {snapshot.graphLoading ? <Alert unstyled className="absolute inset-0 grid place-items-center text-xs text-[var(--tt-muted)]" role="status">{props.localOnly ? 'Loading local graph…' : 'Loading Graph…'}</Alert>
              : snapshot.graphError ? <Alert unstyled className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-xs text-[var(--tt-muted)]" role="status"><span>{snapshot.graphError}</span><Button variant="ghost" size="sm" onClick={() => { props.onLoadGraph?.(snapshot.graphMode ?? 'global') }} type="button">Retry Graph</Button></Alert>
                : graphNodes.length > 0 ? (
              <div aria-label={`${snapshot.graphMode === 'local' ? 'Local' : 'Global'} Graph Canvas`} className="tocktutor-graph-canvas absolute inset-0 overflow-hidden bg-[color-mix(in_srgb,var(--tt-text)_2%,var(--tt-panel))]" role="group">
                <div data-graph-layer="true" className="absolute inset-0" style={{ transform: `translate(${String(graphPan.x)}px, ${String(graphPan.y)}px) scale(${String(graphZoom)})`, transformOrigin: 'center' }}>
                  <svg aria-hidden="true" className="pointer-events-none absolute inset-0 !h-full !w-full overflow-visible text-[var(--tt-muted)]" preserveAspectRatio="none" viewBox="0 0 100 100">
                    {graphEdges.map(edge => {
                      const source = graphPoints.get(edge.sourcePath)
                      const target = graphPoints.get(edge.targetPath)
                      if (source === undefined || target === undefined) return null
                      return <line data-graph-edge="true" key={graphEdgeKey(edge)} stroke="currentColor" strokeOpacity="0.4" strokeWidth="0.2" vectorEffect="non-scaling-stroke" x1={source.x} x2={target.x} y1={source.y} y2={target.y} />
                    })}
                  </svg>
                  {graphNodes.map(node => {
                    const point = graphPoints.get(node.path)
                    if (point === undefined) return null
                    const folder = graphFolder(node.path)
                    const active = node.path === snapshot.graph?.path
                    const group = colorGroup(node.path)
                    const color = active ? 'var(--tt-accent)' : group?.color ?? (snapshot.settings?.graphColorBy === 'folder' ? graphFolderColor(folder) : 'var(--tt-muted)')
                    return <Button unstyled aria-current={active ? 'true' : undefined} aria-label={`${node.path} Graph Node`} aria-description={group ? `Color group: ${group.query}.` : undefined} className="group absolute z-1 size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tt-accent)]" disabled={!graphDocumentPath(node.path)} data-active={active} data-graph-group={snapshot.settings?.graphGroupBy === 'folder' ? folder : undefined} key={node.path} onClick={() => { props.onOpenGraphNode?.(node.path, 'note') }} style={{ left: `${String(point.x)}%`, top: `${String(point.y)}%` }} title={graphDocumentPath(node.path) ? `Open ${node.path}` : node.path} type="button"><span aria-hidden="true" className="absolute inset-[5px] rounded-full ring-1 ring-foreground" style={{ backgroundColor: color }} /><span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-5 max-w-40 -translate-x-1/2 truncate whitespace-nowrap text-[10px] text-[var(--tt-muted)] opacity-80">{node.path}</span></Button>
                  })}
                  <span className="sr-only">{graphEdges.map(edge => `${edge.sourcePath} links to ${edge.targetPath}`).join('. ')}</span>
                </div>
              </div>
            ) : <span className="absolute inset-0 grid place-items-center text-xs text-[var(--tt-muted)]">{(snapshot.graph?.nodes?.length ?? 0) > 0 ? 'No graph nodes match these filters.' : snapshot.graph ? 'No graph nodes.' : 'Open Global or Local Graph.'}</span>}
            {snapshot.graph && (snapshot.graph.complete === false || snapshot.graph.truncated) && <Alert unstyled className="absolute bottom-3 right-3 z-10 max-w-64 rounded-md bg-[var(--tt-panel)] p-2 text-xs text-[var(--tt-muted)]" role="status"><span>{props.localOnly ? 'Graph results are incomplete because the vault scan reached its limit.' : 'Graph results are incomplete because the map or vault scan reached its limit.'}</span> {snapshot.settings?.graphIncludeOrphans === false && <span>Matching notes are kept because some connections may be missing.</span>}</Alert>}
            <details className="absolute bottom-3 left-3 z-10 max-w-[min(22rem,calc(100%-24px))] rounded-md border border-[var(--tt-border)] bg-[color-mix(in_srgb,var(--tt-panel)_92%,transparent)] shadow-lg backdrop-blur-sm">
              <summary className="cursor-pointer list-none px-2 py-1.5 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--tt-accent)]">Graph Nodes ({String(graphNodes.length)})</summary>
              <div className="max-h-48 min-w-56 overflow-auto border-t border-[var(--tt-border)] p-2">
                {graphGroups.map(([group, nodes]) => <section aria-label={`Graph Group ${group}`} key={group}><h3 className="m-0 text-xs">{group}</h3><div className="grid gap-1">{(nodes ?? []).map(node => <div className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] gap-1" key={node.path}><span className="truncate text-xs">{node.path}</span><Button unstyled aria-label={`Open Note ${node.path}`} disabled={!graphDocumentPath(node.path)} className="rounded border border-[var(--tt-border)] bg-transparent px-1 py-0.5 text-xs" onClick={() => { props.onOpenGraphNode?.(node.path, 'note') }} type="button">Open</Button>{!props.localOnly && <Button unstyled aria-label={`Open Local Graph ${node.path}`} disabled={!graphDocumentPath(node.path)} className="rounded border border-[var(--tt-border)] bg-transparent px-1 py-0.5 text-xs" onClick={() => { props.onOpenGraphNode?.(node.path, 'local') }} type="button">Local</Button>}{props.onCopyGraphPath && <Button unstyled aria-label={`Copy Graph Path ${node.path}`} className="rounded border border-[var(--tt-border)] bg-transparent px-1 py-0.5 text-xs" onClick={() => { props.onCopyGraphPath?.(node.path) }} type="button">Copy</Button>}</div>)}</div></section>)}
                {(graphNodes.length === 0) && <span className="text-xs text-[var(--tt-muted)]">No graph nodes.</span>}
              </div>
            </details>
          </section>
  )
}
