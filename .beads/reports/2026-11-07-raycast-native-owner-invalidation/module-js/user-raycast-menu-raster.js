const side = (value, maxDimension) => value > 0 && value <= maxDimension;
const block = (bytes, start) => {
    for (let offset = start; offset < bytes.length;) {
        const size = bytes[offset++];
        if (!size)
            return offset;
        if (offset + size > bytes.length)
            return;
        offset += size;
    }
};
/** Read only the inline orientation tag in IFD0; never follow metadata graphs or thumbnails. */
function orientation(bytes) {
    const data = bytes.subarray(bytes.subarray(0, 6).toString('hex') === '457869660000' ? 6 : 0);
    const little = data.subarray(0, 2).toString('latin1') === 'II';
    if (data.length < 8 || !little && data.subarray(0, 2).toString('latin1') !== 'MM')
        return 1;
    const u16 = (offset) => little ? data.readUInt16LE(offset) : data.readUInt16BE(offset);
    const u32 = (offset) => little ? data.readUInt32LE(offset) : data.readUInt32BE(offset);
    if (u16(2) !== 42)
        return 1;
    const start = u32(4);
    if (start < 8 || start + 2 > data.length)
        return 1;
    const count = u16(start);
    if (count > 256 || start + 2 + count * 12 > data.length)
        return 1;
    let result = 1, seen = false;
    for (let index = 0; index < count; index++) {
        const offset = start + 2 + index * 12;
        if (u16(offset) !== 0x112)
            continue;
        if (seen || u16(offset + 2) !== 3 || u32(offset + 4) !== 1)
            return 1;
        seen = true;
        result = u16(offset + 8);
        if (result < 1 || result > 8)
            return 1;
    }
    return result;
}
function jpeg(bytes, maxDimension) {
    if (bytes.length < 4 || bytes.readUInt16BE(0) !== 0xffd8)
        return;
    const chunks = [bytes.subarray(0, 2)];
    let width = 0, height = 0, angle = 1, scan = false, sawScan = false;
    for (let offset = 2; offset < bytes.length;) {
        if (scan) {
            const start = offset;
            while (offset < bytes.length) {
                if (bytes[offset] !== 255) {
                    offset++;
                    continue;
                }
                const marker = offset++;
                while (offset < bytes.length && bytes[offset] === 255)
                    offset++;
                if (offset >= bytes.length)
                    return;
                const code = bytes[offset];
                if (code === 0 || code === 1 || code >= 0xd0 && code <= 0xd7) {
                    offset++;
                    continue;
                }
                offset = marker;
                break;
            }
            if (offset >= bytes.length)
                return;
            chunks.push(bytes.subarray(start, offset));
            scan = false;
        }
        if (bytes[offset++] !== 255)
            return;
        while (offset < bytes.length && bytes[offset] === 255)
            offset++;
        if (offset >= bytes.length)
            return;
        const code = bytes[offset++];
        if (code === 0xd9)
            return width && sawScan && offset === bytes.length
                ? { bytes: Buffer.concat([...chunks, Buffer.from([255, 0xd9])]), width, height, frames: 1, orientation: angle } : undefined;
        if (code === 0 || code === 0xd8 || code >= 0xd0 && code <= 0xd7 || offset + 2 > bytes.length)
            return;
        if (code === 1) {
            chunks.push(Buffer.from([255, 1]));
            continue;
        }
        const size = bytes.readUInt16BE(offset), end = offset + size;
        if (size < 2 || end > bytes.length)
            return;
        const data = bytes.subarray(offset + 2, end);
        const sof = code >= 0xc0 && code <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(code);
        if (sof) {
            if (width || data.length < 6 || data[0] < 1 || data[0] > 16 || data[5] < 1 || data[5] > 4 || size !== 8 + data[5] * 3)
                return;
            height = data.readUInt16BE(1);
            width = data.readUInt16BE(3);
            if (!side(width, maxDimension) || !side(height, maxDimension))
                return;
        }
        if (code === 0xda) {
            if (!width || data.length < 4 || !data[0] || data[0] > 4 || size !== 6 + data[0] * 2)
                return;
            scan = true;
            sawScan = true;
        }
        if (code === 0xdc && (data.length !== 2 || data.readUInt16BE(0) !== height) || code === 0xde || code === 0xdf)
            return;
        if (code === 0xe1 && data.subarray(0, 6).toString('hex') === '457869660000')
            angle = orientation(data);
        const adobe = code === 0xee && data.length === 12 && data.subarray(0, 5).toString('latin1') === 'Adobe' && data[11] <= 2;
        if (!(code >= 0xe0 && code <= 0xef || code === 0xfe) || adobe)
            chunks.push(Buffer.from([255, code]), bytes.subarray(offset, end));
        offset = end;
    }
}
function gif(bytes, maxDimension) {
    if (bytes.length < 14 || !['GIF87a', 'GIF89a'].includes(bytes.toString('latin1', 0, 6)))
        return;
    const width = bytes.readUInt16LE(6), height = bytes.readUInt16LE(8);
    if (!side(width, maxDimension) || !side(height, maxDimension))
        return;
    const colors = bytes[10] & 128 ? 1 << ((bytes[10] & 7) + 1) : 0;
    let offset = 13 + colors * 3, frames = 0, transparency;
    if (offset > bytes.length || colors && bytes[11] >= colors)
        return;
    const chunks = [bytes.subarray(0, offset)];
    while (offset < bytes.length) {
        const start = offset, kind = bytes[offset++];
        if (kind === 0x3b)
            return frames && offset === bytes.length ? { bytes: Buffer.concat([...chunks, Buffer.from([kind])]), width, height, frames, orientation: 1 } : undefined;
        if (kind === 0x21) {
            if (offset >= bytes.length)
                return;
            const label = bytes[offset++], end = block(bytes, offset);
            if (end === undefined)
                return;
            if (label === 0xf9) {
                if (bytes[offset] !== 4 || end !== offset + 6 || bytes[offset + 1] & 0xe0 || (bytes[offset + 1] >> 2 & 7) > 3 || transparency !== undefined)
                    return;
                transparency = bytes[offset + 1] & 1 ? bytes[offset + 4] : -1;
            }
            else if (label === 1) {
                if (bytes[offset] !== 12 || !colors || ++frames > 128)
                    return;
                const x = bytes.readUInt16LE(offset + 1), y = bytes.readUInt16LE(offset + 3), w = bytes.readUInt16LE(offset + 5), h = bytes.readUInt16LE(offset + 7);
                if (!w || !h || x + w > width || y + h > height || !bytes[offset + 9] || !bytes[offset + 10] || bytes[offset + 11] >= colors || bytes[offset + 12] >= colors || transparency !== undefined && transparency >= colors)
                    return;
                transparency = undefined;
            }
            else if (label === 0xff && bytes[offset] !== 11)
                return;
            // Application/comment blocks include optional profiles and loop metadata. They do not paint pixels.
            if (label === 0xf9 || label === 1)
                chunks.push(bytes.subarray(start, end));
            offset = end;
            continue;
        }
        if (kind !== 0x2c || offset + 9 > bytes.length || ++frames > 128)
            return;
        const x = bytes.readUInt16LE(offset), y = bytes.readUInt16LE(offset + 2), w = bytes.readUInt16LE(offset + 4), h = bytes.readUInt16LE(offset + 6), packed = bytes[offset + 8];
        if (!w || !h || x + w > width || y + h > height || packed & 0x18)
            return;
        const localColors = packed & 128 ? 1 << ((packed & 7) + 1) : colors;
        if (!localColors || transparency !== undefined && transparency >= localColors)
            return;
        offset += 9 + (packed & 128 ? localColors * 3 : 0);
        if (offset >= bytes.length || bytes[offset] < 2 || bytes[offset] > 8)
            return;
        const dataStart = ++offset, end = block(bytes, offset);
        if (end === undefined || end === dataStart + 1)
            return;
        chunks.push(bytes.subarray(start, end));
        offset = end;
        transparency = undefined;
    }
}
function riffChunks(bytes) {
    const chunks = [];
    for (let offset = 0; offset < bytes.length;) {
        if (offset + 8 > bytes.length)
            return;
        const size = bytes.readUInt32LE(offset + 4), end = offset + 8 + size, next = end + (size & 1);
        if (next > bytes.length || size & 1 && bytes[end] !== 0)
            return;
        chunks.push({ kind: bytes.toString('latin1', offset, offset + 4), data: bytes.subarray(offset + 8, end) });
        offset = next;
    }
    return chunks;
}
const riffChunk = ({ kind, data }) => {
    const bytes = Buffer.alloc(8 + data.length + (data.length & 1));
    bytes.write(kind, 0, 'ascii');
    bytes.writeUInt32LE(data.length, 4);
    data.copy(bytes, 8);
    return bytes;
};
function webpFrame(chunks, maxDimension) {
    let alpha = false, image;
    for (const { kind, data } of chunks) {
        if (kind === 'ALPH') {
            if (alpha || image || data.length < 1 || data[0] & 0xc0 || (data[0] & 3) > 1 || (data[0] >> 4 & 3) > 1)
                return;
            alpha = true;
            continue;
        }
        if (image || kind !== 'VP8 ' && kind !== 'VP8L')
            return;
        if (kind === 'VP8 ') {
            if (data.length < 10 || data[0] & 1 || data.toString('hex', 3, 6) !== '9d012a')
                return;
            image = { width: data.readUInt16LE(6) & 0x3fff, height: data.readUInt16LE(8) & 0x3fff };
        }
        else {
            if (alpha || data.length < 5 || data[0] !== 0x2f || data[4] & 0xe0)
                return;
            const value = data.readUInt32LE(1);
            image = { width: (value & 0x3fff) + 1, height: (value >>> 14 & 0x3fff) + 1 };
        }
    }
    return image && side(image.width, maxDimension) && side(image.height, maxDimension) ? image : undefined;
}
function webp(bytes, maxDimension) {
    if (bytes.length < 20 || bytes.toString('latin1', 0, 4) !== 'RIFF' || bytes.readUInt32LE(4) !== bytes.length - 8 || bytes.toString('latin1', 8, 12) !== 'WEBP')
        return;
    const chunks = riffChunks(bytes.subarray(12));
    if (!chunks?.length)
        return;
    let width = 0, height = 0, frames = 0, angle = 1, animation = false, control = false;
    const output = [], still = [];
    for (let index = 0; index < chunks.length; index++) {
        const entry = chunks[index], { kind, data } = entry;
        if (kind === 'VP8X') {
            if (index || data.length !== 10 || data[0] & 0xc1 || data[1] || data[2] || data[3])
                return;
            width = data.readUIntLE(4, 3) + 1;
            height = data.readUIntLE(7, 3) + 1;
            animation = Boolean(data[0] & 2);
            if (!side(width, maxDimension) || !side(height, maxDimension))
                return;
            const header = Buffer.from(data);
            header[0] = header[0] & ~0x2c;
            output.push({ kind, data: header });
            continue;
        }
        if (kind === 'ANIM') {
            if (!animation || control || frames || data.length !== 6)
                return;
            control = true;
            output.push(entry);
            continue;
        }
        if (kind === 'ANMF') {
            if (!animation || !control || data.length < 24 || ++frames > 128 || data[15] & 0xfc)
                return;
            const x = data.readUIntLE(0, 3) * 2, y = data.readUIntLE(3, 3) * 2, w = data.readUIntLE(6, 3) + 1, h = data.readUIntLE(9, 3) + 1;
            const nested = riffChunks(data.subarray(16))?.filter(value => ['ALPH', 'VP8 ', 'VP8L'].includes(value.kind)), image = nested && webpFrame(nested, maxDimension);
            if (!image || image.width !== w || image.height !== h || x + w > width || y + h > height)
                return;
            output.push({ kind, data: Buffer.concat([data.subarray(0, 16), ...nested.map(riffChunk)]) });
            continue;
        }
        if (['ALPH', 'VP8 ', 'VP8L'].includes(kind)) {
            if (animation)
                return;
            still.push(entry);
            output.push(entry);
            continue;
        }
        if (kind === 'EXIF')
            angle = orientation(data);
        // Profiles, metadata and unknown chunks cannot add decode or resource authority.
    }
    if (!animation) {
        const image = webpFrame(still, maxDimension);
        if (!image || width && (image.width !== width || image.height !== height))
            return;
        width = image.width;
        height = image.height;
        frames = 1;
    }
    else if (!frames || still.length)
        return;
    const body = Buffer.concat([Buffer.from('WEBP'), ...output.map(riffChunk)]), header = Buffer.alloc(8);
    header.write('RIFF');
    header.writeUInt32LE(body.length, 4);
    return { bytes: Buffer.concat([header, body]), width, height, frames, orientation: angle };
}
/** Complete bounded container walks; compressed pixels are checked by the direct AppKit decoder. */
export function userRaycastMenuRaster(bytes, mime, maxDimension = 256) {
    if (maxDimension !== 256 && maxDimension !== 4096)
        return;
    if (bytes.length > 65536)
        return;
    return mime === 'image/jpeg' ? jpeg(bytes, maxDimension) : mime === 'image/gif' ? gif(bytes, maxDimension) : mime === 'image/webp' ? webp(bytes, maxDimension) : undefined;
}
