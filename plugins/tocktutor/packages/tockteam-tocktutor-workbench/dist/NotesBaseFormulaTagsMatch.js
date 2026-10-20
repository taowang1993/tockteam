export function noteHasTag(tags, tag) {
    const normalized = tag.replace(/^#+/u, '').trim().toLowerCase();
    return tags.some(candidate => {
        const value = candidate.replace(/^#+/u, '').trim().toLowerCase();
        return value === normalized || value.startsWith(`${normalized}/`);
    });
}
//# sourceMappingURL=NotesBaseFormulaTagsMatch.js.map