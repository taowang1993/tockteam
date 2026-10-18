import type { VaultReference } from './types.ts';
export declare const REMOTE_ATTACHMENT_LIMITS: Readonly<{
    count: 8;
    fileBytes: number;
    totalBytes: number;
    timeoutMs: 60000;
    responseBytes: 7100000;
}>;
export interface AttachmentUrlSpan {
    from: number;
    to: number;
    raw: string;
    fragment: string;
}
export interface ReviewedRemoteAttachment {
    url: string;
    spans: readonly AttachmentUrlSpan[];
}
export interface RemoteAttachmentReview {
    source: string;
    targets: readonly ReviewedRemoteAttachment[];
    skipped: number;
}
export interface DownloadedRemoteAttachment {
    dataBase64: string;
    byteLength: number;
    extension: string;
    mimeType: string;
    url: string;
}
export interface AttachmentDownloadResult {
    status: 'downloaded' | 'failed';
    message: string;
    storedPaths: readonly string[];
    uncertainPaths: readonly string[];
}
/** Parse, don't match Markdown-looking text. Mask inherited comments/properties without changing offsets. */
export declare function reviewRemoteAttachments(source: string): RemoteAttachmentReview;
export declare function replaceReviewedAttachmentUrls(review: RemoteAttachmentReview, paths: ReadonlyMap<string, string>, notePath: string): string;
/** Existing Host transport owns DNS pinning, redirects, signatures and remote limits; no direct remote fetch. */
export declare function fetchReviewedAttachment(target: ReviewedRemoteAttachment, vault: VaultReference, signal: AbortSignal, fetcher?: typeof fetch): Promise<DownloadedRemoteAttachment>;
export declare function downloadedAttachmentName(target: ReviewedRemoteAttachment, extension: string): string;
//# sourceMappingURL=remote-attachments.d.ts.map