import { type WorkbenchSession } from './session.ts';
export declare const MAX_TOCKTUTOR_SETTINGS_BYTES = 1048576;
export declare const MAX_TOCKTUTOR_WORKSPACES = 32;
export declare const MAX_TOCKTUTOR_CSS_BYTES = 524288;
export interface KeyValueStorage {
    getItem(key: string): string | null;
    setItem(key: string, value: string): void;
    removeItem(key: string): void;
}
export declare const MAX_GRAPH_COLOR_GROUPS = 16;
export interface GraphColorGroup {
    id: string;
    query: string;
    color: string;
}
export declare function isValidGraphColorGroup(value: unknown): value is GraphColorGroup;
export declare function isValidGraphColorGroups(value: unknown): value is GraphColorGroup[];
export interface TockTutorSettings {
    attachmentFolder: string;
    backlinksInDocument: boolean;
    defaultEditingMode: 'live-preview' | 'source';
    defaultViewMode: 'editing' | 'reading';
    graphDepth: 1 | 2 | 3;
    graphLocalDirection: 'both' | 'backlinks' | 'outgoing';
    graphIncludeNeighborLinks: boolean;
    graphIncludeAttachments: boolean;
    graphIncludeOrphans: boolean;
    graphIncludeTags: boolean;
    graphQuery: string;
    graphGroupBy: 'folder' | 'none';
    graphColorBy: 'folder' | 'none';
    graphColorGroups: readonly GraphColorGroup[];
    journalFolder: string;
    lineNumbers: boolean;
    newNoteLocation: 'vault' | 'current' | 'folder';
    newNoteFolder: string;
    pagePreview: boolean;
    recoveryIntervalMinutes: number;
    readableLineLength: boolean;
    snapshotRetentionDays: number;
    spellCheck: boolean;
    templateFolder: string;
    webClipFolder: string;
}
export interface NamedWorkspace {
    createdAt: number;
    focusMode: boolean;
    id: string;
    name: string;
    session: WorkbenchSession;
}
export interface PersistedWorkbenchState {
    focusMode: boolean;
    session: WorkbenchSession;
    workspaces: NamedWorkspace[];
}
export declare function loadTockTutorSettings(storage: KeyValueStorage, vaultId: string): TockTutorSettings;
export declare function saveTockTutorSettings(storage: KeyValueStorage, vaultId: string, change: Partial<TockTutorSettings>): TockTutorSettings;
export declare function createNamedWorkspace(current: readonly NamedWorkspace[], name: string, session: WorkbenchSession, createdAt?: number, focusMode?: boolean): NamedWorkspace[];
export declare function loadWorkbenchState(storage: KeyValueStorage, vaultId: string): PersistedWorkbenchState;
export declare function saveWorkbenchState(storage: KeyValueStorage, vaultId: string, state: PersistedWorkbenchState): boolean;
export declare function compileTockTutorCssSnippet(id: string, source: string): string | null;
//# sourceMappingURL=settings.d.ts.map