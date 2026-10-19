import { describe, expect, it } from 'vitest'

import { parseCanvasDocument } from '../src/canvas.ts'

const nodes = [
  { id: 'a', type: 'text', x: 0, y: 0, width: 120, height: 80, text: 'A' },
  { id: 'b', type: 'text', x: 200, y: 0, width: 120, height: 80, text: 'B' },
]

const edge = (id: string, fromNode: string, toNode: string) => ({
  id,
  fromNode,
  fromSide: 'right',
  toNode,
  toSide: 'left',
})

describe('Canvas edge endpoints', () => {
  it('rejects an edge that uses a previous edge as its source or target node', () => {
    for (const invalidEndpoint of ['fromNode', 'toNode'] as const) {
      const first = edge('edge-1', 'a', 'b')
      const second = invalidEndpoint === 'fromNode'
        ? edge('edge-2', 'edge-1', 'b')
        : edge('edge-2', 'a', 'edge-1')

      expect(parseCanvasDocument(JSON.stringify({ nodes, edges: [first, second] })).status).toBe('unsupported')
    }
  })

  it('accepts distinct edges whose endpoints are nodes and rejects duplicate cross-kind IDs', () => {
    expect(parseCanvasDocument(JSON.stringify({
      nodes,
      edges: [edge('edge-1', 'a', 'b'), edge('edge-2', 'b', 'a')],
    })).status).toBe('ready')

    expect(parseCanvasDocument(JSON.stringify({ nodes, edges: [edge('a', 'a', 'b')] })).status).toBe('unsupported')
  })

  it('rejects endpoints that do not identify any node', () => {
    expect(parseCanvasDocument(JSON.stringify({ nodes, edges: [edge('edge-1', 'missing', 'b')] })).status).toBe('unsupported')
    expect(parseCanvasDocument(JSON.stringify({ nodes, edges: [edge('edge-1', 'a', 'missing')] })).status).toBe('unsupported')
  })
})
