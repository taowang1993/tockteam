export interface MarkdownPaletteHeading {
    level: number;
    line: number;
    text: string;
}
export interface MarkdownPaletteBlock {
    from: number;
    to: number;
    id: string | null;
    title: string;
    standalone: boolean;
}
export interface MarkdownPaletteActions {
    captureInsertion(block?: boolean): ((markdown: string) => boolean) | null;
    /** Capture an exact, stale-guarded authored change in the native editor's undo history. */
    captureReplacement(): ((source: string) => boolean) | null;
    headingAtCursor(): MarkdownPaletteHeading | null;
    blockAtCursor(): MarkdownPaletteBlock | null;
}
/** Only emit tokens the existing resolver reads as the exact selected vault file. */
export declare function vaultEmbedMarkdown(path: string): string | null;
export declare function markdownHeadings(source: string): MarkdownPaletteHeading[];
/** Match native block ordinals, but never turn a heading-shaped comment into a bookmark. */
export declare function headingAtNativeOrdinal(source: string, ordinal: number, levels: readonly number[]): MarkdownPaletteHeading | null;
export declare function headingAtMarkdownCursor(source: string, cursor: number): MarkdownPaletteHeading | null;
export declare function blockAtMarkdownCursor(source: string, cursor: number): MarkdownPaletteBlock | null;
/** Require the native and authored top-level structures to agree before mapping an ordinal. */
export declare function blockAtNativeOrdinal(source: string, ordinal: number, nativeKinds: readonly string[]): MarkdownPaletteBlock | null;
export declare function findMarkdownBlock(source: string, id: string): MarkdownPaletteBlock | null;
export declare function withMarkdownBlockId(source: string, block: MarkdownPaletteBlock, id: string): string | null;
//# sourceMappingURL=markdown-palette.d.ts.map