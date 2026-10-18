import { type ReactNode } from 'react';
import { type TockTutorSettings } from './settings.ts';
/** Unapplied edits belong to this panel, not the shared persisted filter. */
export declare function GraphQueryField({ settings, onChange }: {
    settings: TockTutorSettings | undefined;
    onChange: (change: Partial<TockTutorSettings>) => boolean;
}): ReactNode;
export declare function GraphColorGroups({ settings, onChange }: {
    settings: TockTutorSettings | undefined;
    onChange: (change: Partial<TockTutorSettings>) => boolean;
}): ReactNode;
//# sourceMappingURL=graph-settings.d.ts.map