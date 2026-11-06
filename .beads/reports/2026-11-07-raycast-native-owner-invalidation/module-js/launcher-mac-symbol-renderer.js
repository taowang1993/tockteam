import { lstatSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, isAbsolute } from 'node:path';
import { LAUNCHER_EXTENSION_TINTS, snapshotLauncherExtensionAppearance } from "./launcher-extension-appearances.js";
import { snapshotUserRaycastLauncherPNG } from "./user-raycast-launcher-artwork.js";
const UNAVAILABLE = 'The packaged extension symbol renderer is unavailable.';
const DRAW_FAILED = 'The extension symbol could not be drawn.';
const ARTWORK_UNAVAILABLE = 'The packaged extension artwork renderer is unavailable.';
const ARTWORK_FAILED = 'The extension icon could not be drawn.';
function own(value, key) {
    if (!value || typeof value !== 'object')
        return;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    return descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined;
}
function currentOwner(isCurrent, message) {
    return () => {
        try {
            if (isCurrent())
                return;
        }
        catch { /* Owner failures carry no paths into presentation. */ }
        throw Error(message);
    };
}
function renderedPNG(result, failure) {
    const bytes = snapshotUserRaycastLauncherPNG(result);
    if (!bytes || bytes.readUInt32BE(16) !== 80 || bytes.readUInt32BE(20) !== 80)
        throw Error(failure);
    return `data:image/png;base64,${bytes.toString('base64')}`;
}
/** Desktop-only first-party symbol rasterization; implemented through the packaged native bridge. */
export function createLauncherMacSymbolRenderer(path) {
    if (process.platform !== 'darwin' || process.type !== 'browser')
        throw Error('Extension symbols require Mac Desktop Main.');
    let render;
    let renderArtwork;
    try {
        if (!isAbsolute(path) || basename(path) !== 'menu-native.node')
            throw Error();
        const file = lstatSync(path);
        if (!file.isFile() || file.isSymbolicLink() || file.size <= 0 || file.size > 8 * 1024 * 1024)
            throw Error();
        const module = createRequire(import.meta.url)(path);
        const entry = own(module, 'renderLauncherSymbol');
        if (own(module, 'abiVersion') !== 6 || own(module, 'launcherSymbolAbiVersion') !== 1 || typeof entry !== 'function')
            throw Error();
        render = entry;
        const artwork = own(module, 'renderLauncherArtwork');
        if (own(module, 'launcherArtworkAbiVersion') === 1 && typeof artwork === 'function')
            renderArtwork = artwork;
    }
    catch {
        throw Error(UNAVAILABLE);
    }
    return Object.freeze({
        render: async (value, isCurrent, ...extra) => {
            const appearance = snapshotLauncherExtensionAppearance(value);
            if (extra.length || !appearance || typeof isCurrent !== 'function')
                throw Error('Invalid extension symbol request.');
            const current = currentOwner(isCurrent, 'The extension symbol is no longer current.');
            current();
            let result;
            try {
                result = await render(appearance.symbol, LAUNCHER_EXTENSION_TINTS.find(tint => tint.id === appearance.tint).color);
            }
            catch {
                throw Error(DRAW_FAILED);
            }
            current();
            return renderedPNG(result, DRAW_FAILED);
        },
        renderArtwork: async (value, isCurrent, ...extra) => {
            const bytes = snapshotUserRaycastLauncherPNG(value);
            if (extra.length || !bytes || typeof isCurrent !== 'function')
                throw Error('Invalid extension artwork request.');
            const current = currentOwner(isCurrent, 'The extension icon is no longer current.');
            current();
            if (!renderArtwork)
                throw Error(ARTWORK_UNAVAILABLE);
            let result;
            try {
                result = await renderArtwork(bytes);
            }
            catch {
                throw Error(ARTWORK_FAILED);
            }
            current();
            return renderedPNG(result, ARTWORK_FAILED);
        },
    });
}
