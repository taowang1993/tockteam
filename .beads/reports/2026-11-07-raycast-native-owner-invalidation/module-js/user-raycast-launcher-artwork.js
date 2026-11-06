import { userRaycastMenuImageData } from "./user-raycast-menu-image-data.js";
function assetPath(value) {
    if (typeof value !== 'string' || !value || value.length > 1024 || !/^[a-zA-Z0-9_.@/-]+$/.test(value))
        return;
    const parts = value.split('/');
    if (parts.length > 7 || parts.some(part => !part || part === '.' || part === '..' || part.length > 128))
        return;
    return `assets/${value}`;
}
export function snapshotUserRaycastLauncherPNG(value) {
    try {
        if (!Buffer.isBuffer(value) || !ArrayBuffer.isView(value) || value.length < 45 || value.length > 65536)
            return;
        const bytes = Buffer.from(value);
        const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
        if (!width || !height || width > 1024 || height > 1024)
            return;
        const image = userRaycastMenuImageData(`data:image/png;base64,${bytes.toString('base64')}`, 4096);
        return image?.encoded.startsWith('data:image/png;base64,') ? Buffer.from(image.encoded.slice(22), 'base64') : undefined;
    }
    catch {
        return;
    }
}
/** Inert display bytes from one already authenticated snapshot; never reads a path. */
export function createUserRaycastLauncherArtwork(files, extensionIcon) {
    const cached = new Map();
    const read = (icon) => {
        const path = assetPath(icon);
        if (path === undefined)
            return;
        if (!cached.has(path))
            cached.set(path, snapshotUserRaycastLauncherPNG(files.get(path)));
        return cached.get(path);
    };
    return (command) => {
        const inheritsExtensionIcon = !Object.hasOwn(command, 'icon');
        const bytes = read(inheritsExtensionIcon ? extensionIcon : command.icon);
        return Object.freeze({ inheritsExtensionIcon, ...(bytes === undefined ? {} : { png: Buffer.from(bytes) }) });
    };
}
