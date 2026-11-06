import { userRaycastRasterMime } from "./user-raycast-grid-content.js";
import { crc32 } from 'node:zlib';
import { USER_RAYCAST_FILE_ICON_PIXELS, USER_RAYCAST_FILE_ICON_BYTES } from "./user-raycast-file-icon-contract.js";
export { USER_RAYCAST_FILE_ICON_PIXELS, USER_RAYCAST_FILE_ICON_BYTES, isUserRaycastFileIconPath } from "./user-raycast-file-icon-contract.js";
const PNG_DEPTHS = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
// Check the whole bounded container. Pixel decompression remains the image decoder's job.
export function hasFileIconPNGChunks(bytes) {
    let dataBytes = 0, sawData = false, endedData = false, palette = false;
    for (let offset = 8; offset + 12 <= bytes.length;) {
        const size = bytes.readUInt32BE(offset), end = offset + 12 + size, kind = bytes.toString('latin1', offset + 4, offset + 8);
        if (end > bytes.length || !/^[A-Za-z]{2}[A-Z][A-Za-z]$/.test(kind)
            || crc32(bytes.subarray(offset + 4, end - 4)) !== bytes.readUInt32BE(end - 4))
            return false;
        if (kind === 'IHDR') {
            if (offset !== 8 || size !== 13 || !PNG_DEPTHS[bytes[25]]?.includes(bytes[24])
                || bytes[26] !== 0 || bytes[27] !== 0 || bytes[28] > 1)
                return false;
        }
        else if (kind === 'PLTE') {
            if (palette || sawData || !size || size % 3 || size > 768 || bytes[25] === 0 || bytes[25] === 4
                || bytes[25] === 3 && size / 3 > 2 ** bytes[24])
                return false;
            palette = true;
        }
        else if (kind === 'IDAT') {
            if (endedData || bytes[25] === 3 && !palette)
                return false;
            sawData = true;
            dataBytes += size;
        }
        else if (kind === 'IEND')
            return size === 0 && dataBytes > 0 && end === bytes.length;
        else {
            if (/^[A-Z]/.test(kind))
                return false;
            if (sawData)
                endedData = true;
        }
        offset = end;
    }
    return false;
}
/** Admit only the fixed helper's bounded bitmap, never a path or another resource source. */
export function snapshotUserRaycastFileIcon(value) {
    if (!value || typeof value !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(value)) || Reflect.ownKeys(value).length !== 1)
        return;
    const property = Object.getOwnPropertyDescriptor(value, 'source');
    if (!property?.enumerable || !Object.hasOwn(property, 'value') || typeof property.value !== 'string')
        return;
    const source = property.value;
    if (source.length > 4 * Math.ceil(USER_RAYCAST_FILE_ICON_BYTES / 3) + 32)
        return;
    const match = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(source);
    if (!match || match[1].length % 4)
        return;
    const bytes = Buffer.from(match[1], 'base64');
    if (bytes.length > USER_RAYCAST_FILE_ICON_BYTES || bytes.toString('base64') !== match[1] || userRaycastRasterMime(bytes) !== 'image/png'
        || bytes.readUInt32BE(16) !== USER_RAYCAST_FILE_ICON_PIXELS || bytes.readUInt32BE(20) !== USER_RAYCAST_FILE_ICON_PIXELS || !hasFileIconPNGChunks(bytes))
        return;
    return source;
}
