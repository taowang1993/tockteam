export declare const MAX_PANE_GROUPS = 8;
export declare const MAX_NOTE_TABS = 20;
export declare const MAX_ID_LENGTH = 128;
export declare const MAX_VAULT_PATH_LENGTH = 4096;
export declare const MAX_ROUTE_ID_LENGTH = 128;
export type EditorMode = 'reading' | 'wysiwyg' | 'source';
export type EditingMode = Exclude<EditorMode, 'reading'>;
export interface VaultIdentity {
    id: string;
    generation: number;
}
export interface NoteTab {
    id: string;
    /** Blank tabs have no filesystem target; the persisted marker distinguishes legacy invalid paths. */
    kind?: 'blank';
    path: string | null;
    pinned: boolean;
    mode: EditorMode;
    lastEditingMode: EditingMode;
    revision: number;
    savedRevision: number;
    readonly dirty: boolean;
}
export declare const LINKED_VIEW_KINDS: readonly ["backlinks", "outgoing-links", "properties", "outline", "graph"];
export type LinkedViewKind = typeof LINKED_VIEW_KINDS[number];
export interface LinkedView {
    kind: LinkedViewKind;
    sourceGroupId: string | null;
    sourceTabId: string | null;
    path: string | null;
    /** A detached view owns this flag; bound views derive it from their source tab. */
    pinned: boolean;
}
export interface PaneGroup {
    linkedView?: LinkedView;
    id: string;
    activeTabId: string | null;
    tabs: NoteTab[];
}
export type PaneLayout = {
    groupId: string;
} | {
    axis: 'horizontal' | 'vertical';
    ratio: number;
    children: [PaneLayout, PaneLayout];
};
export interface WorkbenchSession {
    propertiesGroupId?: string;
    layout: PaneLayout;
    routeId: string;
    vault: VaultIdentity | null;
    focusedGroupId: string;
    groups: PaneGroup[];
    editorRevision: number;
}
export interface OperationIdentity {
    routeId: string;
    vaultId: string | null;
    vaultGeneration: number | null;
    groupId: string;
    tabId: string;
    path: string;
    editorRevision: number;
    tabRevision: number;
}
export type SaveResult = 'saved' | 'clean' | 'conflict' | 'failed';
export type SaveGateDecision = {
    allowed: true;
} | {
    allowed: false;
    reason: 'conflict' | 'failed';
};
export declare function isSafeVaultRelativePath(value: unknown): value is string;
export declare function createWorkbenchSession(routeId: string, vault?: VaultIdentity | null, initialGroupId?: string): WorkbenchSession;
export declare function hydrateWorkbenchSession(value: unknown): WorkbenchSession;
export declare function addPaneGroup(source: WorkbenchSession, requestedId?: string): {
    session: WorkbenchSession;
    groupId: string;
};
export declare function splitPaneGroup(source: WorkbenchSession, owner: string, axis: 'horizontal' | 'vertical'): {
    session: WorkbenchSession;
    groupId: string;
};
export declare function resizePaneSplit(source: WorkbenchSession, path: readonly number[], ratio: number): WorkbenchSession;
export interface ClosePaneGroupResult {
    closed: PaneGroup | null;
    nextGroupId: string | null;
    session: WorkbenchSession;
}
export declare function closePaneGroup(source: WorkbenchSession, groupId: string): ClosePaneGroupResult;
export declare function openBlankTab(source: WorkbenchSession, groupId: string, options?: Partial<Pick<NoteTab, 'mode' | 'lastEditingMode'>>): WorkbenchSession;
export declare function openNoteTab(source: WorkbenchSession, groupId: string, path: string, options?: Partial<Pick<NoteTab, 'pinned' | 'mode' | 'lastEditingMode'>> & {
    replaceActive?: boolean | 'always';
}): WorkbenchSession;
export declare function renameNoteTabPath(source: WorkbenchSession, fromPath: string, toPath: string): WorkbenchSession;
/** Retire a merged source without duplicating an already-open destination tab. */
export declare function mergeNoteTabPath(source: WorkbenchSession, fromPath: string, toPath: string): WorkbenchSession;
export declare function markTabDirty(source: WorkbenchSession, groupId: string, path: string, dirty: boolean): WorkbenchSession;
export declare function captureOperation(session: WorkbenchSession, groupId: string, path: string): OperationIdentity | null;
export declare function isCurrentOperation(session: WorkbenchSession, identity: OperationIdentity | null): boolean;
export declare function setActiveNoteTab(source: WorkbenchSession, groupId: string, path: string | null, tabId?: string): WorkbenchSession;
export declare function focusPaneGroup(source: WorkbenchSession, groupId: string): WorkbenchSession;
export declare function setNoteTabMode(source: WorkbenchSession, groupId: string, path: string, mode: EditorMode): WorkbenchSession;
export declare function setTabPinned(source: WorkbenchSession, groupId: string, path: string, pinned?: boolean): WorkbenchSession;
export declare function moveNoteTab(source: WorkbenchSession, groupId: string, path: string, direction: -1 | 1, tabId?: string): WorkbenchSession;
export interface CloseNoteTabResult {
    closed: NoteTab | null;
    nextPath: string | null;
    session: WorkbenchSession;
}
export declare function closeNoteTab(source: WorkbenchSession, groupId: string, path: string, tabId?: string): CloseNoteTabResult;
export declare function createDirtySaveGate(currentTab: () => NoteTab | undefined, save: (tab: NoteTab) => Promise<SaveResult>): () => Promise<SaveGateDecision>;
/** Normalize bindings in an owned session copy; callers must not pass user-owned state. */
export declare function syncLinkedViews(session: WorkbenchSession): WorkbenchSession;
export declare function openLinkedPane(source: WorkbenchSession, owner: string, kind: LinkedViewKind): {
    session: WorkbenchSession;
    groupId: string;
};
export declare function unlinkPane(source: WorkbenchSession, id: string): WorkbenchSession;
export declare function toggleLinkedPanePin(source: WorkbenchSession, id: string): WorkbenchSession;
//# sourceMappingURL=session.d.ts.map