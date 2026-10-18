import type { VaultGraphRequest, VaultGraphResult } from './types.ts';
export declare const MAX_GRAPH_NODES = 180;
export declare const MAX_GRAPH_EDGES = 512;
export declare const MAX_GRAPH_PAGES = 32;
export declare function graphEdgeKey(edge: VaultGraphResult['edges'][number]): string;
/** Collect the combined node/link stream without widening drawing or work limits. */
export declare function loadGraphPages(request: VaultGraphRequest, signal: AbortSignal, fetchPage: (request: VaultGraphRequest, signal: AbortSignal) => Promise<VaultGraphResult>): Promise<VaultGraphResult>;
export declare const MAX_GRAPH_QUERY_LENGTH = 1000;
/** The same bounded path matcher serves filtering and color groups. Invalid restored filters are neutral. */
export declare function compileGraphQuery(query: string): {
    error: string | null;
    matches: (path: string) => boolean;
};
export interface GraphProjection {
    activePath: string | null;
    edges: VaultGraphResult['edges'];
    nodes: VaultGraphResult['nodes'];
}
export interface GraphProjectionOptions {
    includeOrphans: boolean;
    query: string;
    local?: {
        depth: number;
        direction: NonNullable<VaultGraphRequest['direction']>;
        includeNeighborLinks: boolean;
    };
}
export interface GraphLayoutOptions {
    centerForce: number;
    iterations: number;
    linkDistance: number;
    linkForce: number;
    repelForce: number;
}
export interface GraphPosition {
    depth: number | null;
    path: string;
    x: number;
    y: number;
}
export declare function projectGraph(result: VaultGraphResult, options: GraphProjectionOptions): GraphProjection;
export declare function layoutGraph(graph: GraphProjection, options: GraphLayoutOptions): GraphPosition[];
//# sourceMappingURL=graph.d.ts.map