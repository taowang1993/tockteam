import type { Context } from '@deepseek-ai/cordis';
import { TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import type { NoteVaultRuntime } from 'tockbot-note-runtime';
import type { ActiveVaultResult, PrepareMergeRequest, PreparedMergeResult, ApplyMergeRequest, MergeRequest, MergeResult, MergeListResult, MergeListRequest, AttachmentMetadataResult, AttachmentPreviewResult, CreateDocumentRequest, CreateFolderRequest, CreateFolderResult, CreateManagedVaultRequest, CaptureSnapshotRequest, DraftMutationResult, DraftRequest, DraftResult, ListSnapshotsRequest, ListTrashRequest, ListTreeRequest, MergeLinkPreviewRequest, MergeLinkPreviewResult, OpenDocumentResult, ObsidianPropertyTypes, ObsidianPropertyRegistry, SetObsidianPropertyTypeRequest, DuplicateDocumentResult, RenameDocumentRequest, RenameDocumentResult, ReadSnapshotRequest, RestoreSnapshotOverwriteRequest, RestoreSnapshotRequest, RestoreTrashRequest, RestoreTrashResult, SaveDocumentRequest, SaveDraftRequest, SnapshotContentResult, SnapshotListResult, SnapshotMutationResult, StoreAttachmentRequest, StoreAttachmentResult, TrashEntryRequest, TrashListResult, TrashMutationResult, VaultFacetsRequest, VaultFacetsResult, VaultGenerationRequest, VaultGraphRequest, VaultGraphResult, VaultLinksRequest, VaultLinksResult, VaultOutlineRequest, VaultOutlineResult, VaultReference, VaultSearchRequest, VaultSearchResult, VaultTreePage, WriteDocumentResult } from './types.ts';
export type * from './types.ts';
export declare const MAX_DOCUMENT_CONTENT_BYTES = 2000000;
export declare const MAX_TREE_CURSOR_LENGTH = 512;
export declare const MAX_TREE_PAGE_SIZE = 200;
export type NoteVaultCapability = Pick<NoteVaultRuntime, 'activeVaultDisplayPath' | 'activeVaultName' | 'captureSnapshot' | 'clearDraft' | 'clearSnapshots' | 'createDocument' | 'createFolder' | 'createManagedVault' | 'facets' | 'graph' | 'inspectAttachment' | 'listSnapshots' | 'listTrash' | 'links' | 'listTree' | 'getObsidianPropertyRegistry' | 'setObsidianPropertyType' | 'listPassiveBackupEntries' | 'readPassiveBackupEntry' | 'openDocument' | 'moveFileWithLinkRewrite' | 'duplicateFile' | 'outline' | 'openSandboxVault' | 'previewAttachment' | 'previewMergeLinks' | 'prepareMerge' | 'applyMerge' | 'listMerges' | 'recoverMerge' | 'readDraft' | 'readSnapshot' | 'restoreSnapshot' | 'restoreSnapshotAsNew' | 'restoreTrash' | 'saveDocument' | 'saveDraft' | 'search' | 'state' | 'storeAttachment' | 'trashEntry'>;
declare module '@deepseek-ai/cordis' {
    interface Context {
        tocktutorWorkbench: TockTutorWorkbenchGateway;
    }
}
/** Host-only projection of accepted note-vault workbench capabilities. */
export declare class TockTutorWorkbenchGateway extends TypertRemoteService {
    static inject: string[];
    constructor(ctx: Context);
    currentVault(signal: AbortSignal): Promise<ActiveVaultResult>;
    getObsidianPropertyTypes(expectedVault: VaultReference, signal: AbortSignal): Promise<ObsidianPropertyTypes>;
    getObsidianPropertyRegistry(expectedVault: VaultReference, signal: AbortSignal): Promise<ObsidianPropertyRegistry>;
    setObsidianPropertyType(request: SetObsidianPropertyTypeRequest, signal: AbortSignal): Promise<ObsidianPropertyRegistry>;
    createManagedVault(request: CreateManagedVaultRequest, signal: AbortSignal): Promise<VaultReference>;
    openSandboxVault(request: VaultGenerationRequest, signal: AbortSignal): Promise<VaultReference>;
    inspectAttachment(path: string, expectedVault: VaultReference, signal: AbortSignal): Promise<AttachmentMetadataResult>;
    previewAttachment(path: string, expectedVault: VaultReference, signal: AbortSignal): Promise<AttachmentPreviewResult>;
    storeAttachment(request: StoreAttachmentRequest, signal: AbortSignal): Promise<StoreAttachmentResult>;
    openDocument(path: string, expectedVault: VaultReference, signal: AbortSignal): Promise<OpenDocumentResult>;
    listTree(request: ListTreeRequest, signal: AbortSignal): Promise<VaultTreePage>;
    createFolder(request: CreateFolderRequest, signal: AbortSignal): Promise<CreateFolderResult>;
    createDocument(request: CreateDocumentRequest, signal: AbortSignal): Promise<WriteDocumentResult>;
    saveDocument(request: SaveDocumentRequest, signal: AbortSignal): Promise<WriteDocumentResult>;
    renameDocument(request: RenameDocumentRequest, signal: AbortSignal): Promise<RenameDocumentResult>;
    duplicateDocument(request: RenameDocumentRequest, signal: AbortSignal): Promise<DuplicateDocumentResult>;
    previewMergeLinks(request: MergeLinkPreviewRequest, signal: AbortSignal): Promise<MergeLinkPreviewResult>;
    prepareMerge(request: PrepareMergeRequest, signal: AbortSignal): Promise<PreparedMergeResult>;
    applyMerge(request: ApplyMergeRequest, signal: AbortSignal): Promise<MergeResult>;
    listMerges(request: MergeListRequest, signal: AbortSignal): Promise<MergeListResult>;
    recoverMerge(request: MergeRequest, signal: AbortSignal): Promise<MergeResult>;
    graph(request: VaultGraphRequest, signal: AbortSignal): Promise<VaultGraphResult>;
    facets(request: VaultFacetsRequest, signal: AbortSignal): Promise<VaultFacetsResult>;
    outline(request: VaultOutlineRequest, signal: AbortSignal): Promise<VaultOutlineResult>;
    links(request: VaultLinksRequest, signal: AbortSignal): Promise<VaultLinksResult>;
    search(request: VaultSearchRequest, signal: AbortSignal): Promise<VaultSearchResult>;
    readDraft(request: DraftRequest, signal: AbortSignal): Promise<DraftResult>;
    saveDraft(request: SaveDraftRequest, signal: AbortSignal): Promise<DraftMutationResult>;
    clearDraft(request: DraftRequest, signal: AbortSignal): Promise<DraftMutationResult>;
    captureSnapshot(request: CaptureSnapshotRequest, signal: AbortSignal): Promise<SnapshotMutationResult>;
    clearSnapshots(request: ListSnapshotsRequest, signal: AbortSignal): Promise<SnapshotMutationResult>;
    listSnapshots(request: ListSnapshotsRequest, signal: AbortSignal): Promise<SnapshotListResult>;
    readSnapshot(request: ReadSnapshotRequest, signal: AbortSignal): Promise<SnapshotContentResult>;
    restoreSnapshot(request: RestoreSnapshotOverwriteRequest, signal: AbortSignal): Promise<WriteDocumentResult>;
    restoreSnapshotAsNew(request: RestoreSnapshotRequest, signal: AbortSignal): Promise<WriteDocumentResult>;
    trashEntry(request: TrashEntryRequest, signal: AbortSignal): Promise<TrashMutationResult>;
    listTrash(request: ListTrashRequest, signal: AbortSignal): Promise<TrashListResult>;
    restoreTrash(request: RestoreTrashRequest, signal: AbortSignal): Promise<RestoreTrashResult>;
}
//# sourceMappingURL=host-read.d.ts.map