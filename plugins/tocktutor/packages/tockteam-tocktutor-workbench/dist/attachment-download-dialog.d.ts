import { type ReactNode } from 'react';
import type { AttachmentDownloadResult, RemoteAttachmentReview } from './remote-attachments.ts';
export interface AttachmentDownloadDialogProps {
    review: RemoteAttachmentReview;
    notePath: string;
    folder?: string;
    current: boolean;
    onClose(): void;
    onReturnFocus(): void;
    onDownload(signal: AbortSignal, progress: (done: number, total: number, stage: 'download' | 'store') => void): Promise<AttachmentDownloadResult>;
}
/** No preview or remote request is made while reviewing. Escape/outside close aborts the owned job. */
export declare function AttachmentDownloadDialog(props: AttachmentDownloadDialogProps): ReactNode;
//# sourceMappingURL=attachment-download-dialog.d.ts.map