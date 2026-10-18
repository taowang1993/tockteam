import { type ReactNode, type RefObject } from 'react';
import type { AttachmentPreviewResult } from './types.ts';
/** Only Host-resolved, bounded bytes become passive media URLs. */
export declare function attachmentPreviewDataUrl(preview: AttachmentPreviewResult): string | null;
/** Retain the inspector's compact preview; Files can use the larger surface. */
export declare function AttachmentPreviewContent(props: {
    preview: AttachmentPreviewResult;
    compact?: boolean;
}): ReactNode;
export declare function AttachmentPreviewDialog(props: {
    path: string | null;
    status: 'idle' | 'loading' | 'ready' | 'error';
    error: string | null;
    preview: AttachmentPreviewResult | null;
    onClose(): void;
    returnFocusRef: RefObject<HTMLElement | null>;
}): ReactNode;
//# sourceMappingURL=attachment-preview.d.ts.map