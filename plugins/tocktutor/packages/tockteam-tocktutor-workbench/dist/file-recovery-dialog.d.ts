import { type DialogContentProps } from '@tockteam/ui/dialog';
import { type ReactNode } from 'react';
import type { TockTutorRouteViewProps } from './route.tsx';
type FileRecoveryDialogProps = Pick<TockTutorRouteViewProps, 'snapshot' | 'onCaptureSnapshot' | 'onClearSnapshots' | 'onReadSnapshot' | 'onRestoreSnapshot' | 'onRestoreSnapshotOverwrite' | 'onRestoreTrash' | 'onTrashCurrent'> & {
    onClose(): void;
    onCloseAutoFocus?: DialogContentProps['onCloseAutoFocus'];
    onRefresh(): void;
};
/** Recovery is a modal task; the workspace's existing pane choice stays untouched. */
export declare function FileRecoveryDialog(props: FileRecoveryDialogProps): ReactNode;
export {};
//# sourceMappingURL=file-recovery-dialog.d.ts.map