import { isSafeVaultRelativePath } from "./session.js";
/** Local links select an already registered Desktop vault; generations are not persisted. */
export function tockTutorNoteLink(vault, path) {
    if (!/^vault:[0-9a-f]{64}$/u.test(vault.id) || !Number.isSafeInteger(vault.generation) || vault.generation < 0
        || !isSafeVaultRelativePath(path) || /[\u0000-\u001f\u007f]/u.test(path) || !/\.(?:md|markdown|canvas|base)$/iu.test(path))
        return null;
    const url = new URL('tocktutor://open');
    url.searchParams.set('vault', vault.id);
    url.searchParams.set('file', path);
    return url.href.length <= 16_384 ? url.href : null;
}
//# sourceMappingURL=note-link.js.map