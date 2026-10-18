import { markdownLanguage } from '@codemirror/lang-markdown';
import { isSupportedAttachment } from "./attachments.js";
import { isBase64 } from "./base64.js";
import { classifyExternalEmbed } from "./external-embeds.js";
import { MAX_LIVE_PREVIEW_SOURCE_BYTES, projectLivePreview } from "./live-preview.js";
import { isSafeVaultRelativePath } from "./session.js";
export const REMOTE_ATTACHMENT_LIMITS = Object.freeze({ count: 8, fileBytes: 5 * 1024 * 1024, totalBytes: 20 * 1024 * 1024, timeoutMs: 60_000, responseBytes: 7_100_000 });
const extensions = { 'application/pdf': 'pdf', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif', 'audio/mpeg': 'mp3', 'audio/wav': 'wav', 'audio/ogg': 'ogg', 'audio/mp4': 'm4a', 'audio/webm': 'weba', 'video/mp4': 'mp4', 'video/quicktime': 'mov', 'video/ogg': 'ogg', 'video/webm': 'webm' };
/** Parse, don't match Markdown-looking text. Mask inherited comments/properties without changing offsets. */
export function reviewRemoteAttachments(source) {
    if (new TextEncoder().encode(source).byteLength > MAX_LIVE_PREVIEW_SOURCE_BYTES)
        throw new Error('The note exceeds the attachment review source limit.');
    const prefix = source.match(/^\ufeff?---(?:\r\n|\r|\n)[\s\S]*?(?:\r\n|\r|\n)(?:---|\.\.\.)(?:(?:\r\n|\r|\n)|$)/u)?.[0].length ?? 0;
    if (/^\ufeff?---(?:\r\n|\r|\n)/u.test(source) && !prefix)
        throw new Error('Incomplete note properties must be edited in Source Mode.');
    const projection = projectLivePreview(source.slice(0, prefix).replace(/[^\r\n]/gu, ' ') + source.slice(prefix));
    if (projection.status !== 'ready')
        throw new Error(projection.reason);
    let offset = 0, inComment = false;
    const masked = source.split(/(\r\n|\r|\n)/u).map((part, index) => {
        const start = offset;
        offset += part.length;
        if (index % 2)
            return part;
        if (start < prefix)
            return ' '.repeat(part.length);
        if (projection.lines[index / 2]?.kind !== 'comment')
            return part;
        return part.split('%%').map((piece, i) => {
            if (i === 0)
                return inComment ? ' '.repeat(piece.length) : piece;
            inComment = !inComment;
            return `  ${inComment ? ' '.repeat(piece.length) : piece}`;
        }).join('');
    }).join('');
    const tree = markdownLanguage.parser.parse(masked), definitions = new Map();
    const label = (value) => value.slice(1, -1).trim().replace(/\s+/gu, ' ').toLowerCase();
    tree.iterate({ enter(ref) {
            if (ref.name !== 'LinkReference')
                return;
            const key = ref.node.getChild('LinkLabel');
            if (key) {
                const name = label(masked.slice(key.from, key.to));
                definitions.set(name, [...definitions.get(name) ?? [], ref.node]);
            }
        } });
    const targets = new Map(), seen = new Set();
    let skipped = 0, occurrences = 0;
    tree.iterate({ enter(ref) {
            if (ref.name !== 'Image' && ref.name !== 'Link')
                return;
            if (++occurrences > 256)
                throw new Error('The note exceeds the attachment occurrence limit.');
            let token = ref.node.getChild('URL');
            if (!token) {
                const explicit = ref.node.getChild('LinkLabel'), marks = ref.node.getChildren('LinkMark');
                const key = explicit && label(masked.slice(explicit.from, explicit.to)) || masked.slice(marks[0]?.to ?? ref.from, marks[1]?.from ?? ref.to).trim().replace(/\s+/gu, ' ').toLowerCase();
                const candidates = definitions.get(key);
                if (candidates?.length !== 1) {
                    if (candidates)
                        skipped += 1;
                    return;
                }
                token = candidates[0].getChild('URL');
            }
            if (!token || seen.has(token.from))
                return;
            seen.add(token.from);
            let from = token.from, to = token.to;
            if (source[from] === '<' && source[to - 1] === '>') {
                from += 1;
                to -= 1;
            }
            const raw = source.slice(from, to);
            if (!/^https?:/iu.test(raw)) {
                if (ref.name === 'Image' && /^[a-z][a-z\d+.-]*:/iu.test(raw))
                    skipped += 1;
                return;
            }
            if (/\\|&(?:#\d+|#x[\da-f]+|[a-z]+);/iu.test(raw)) {
                skipped += 1;
                return;
            }
            const parsed = classifyExternalEmbed(raw);
            if (!parsed) {
                skipped += 1;
                return;
            }
            const url = new URL(parsed.sourceUrl), fragment = url.hash;
            url.hash = '';
            if (ref.name === 'Link' && !isSupportedAttachment(url.pathname))
                return;
            const key = url.href;
            if (!targets.has(key) && targets.size >= REMOTE_ATTACHMENT_LIMITS.count) {
                skipped += 1;
                return;
            }
            const target = targets.get(key) ?? { url: key, spans: [] };
            target.spans.push(Object.freeze({ from, to, raw, fragment }));
            targets.set(key, target);
        } });
    return Object.freeze({ source, skipped, targets: Object.freeze([...targets.values()].map(t => Object.freeze({ ...t, spans: Object.freeze(t.spans) }))) });
}
export function replaceReviewedAttachmentUrls(review, paths, notePath) {
    if (!isSafeVaultRelativePath(notePath) || paths.size !== review.targets.length)
        throw new Error('The reviewed attachment plan changed.');
    const changes = review.targets.flatMap(target => {
        const path = paths.get(target.url);
        if (!path || !isSafeVaultRelativePath(path) || /^[A-Za-z]:/u.test(path))
            throw new Error('The attachment destination is invalid.');
        const folder = notePath.split('/').slice(0, -1), parts = path.split('/');
        while (folder.length && parts.length && folder[0] === parts[0]) {
            folder.shift();
            parts.shift();
        }
        const relative = [...folder.map(() => '..'), ...parts].map(p => encodeURIComponent(p).replace(/[!'()*]/gu, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)).join('/');
        return target.spans.map(span => ({ ...span, next: relative + span.fragment }));
    }).sort((a, b) => b.from - a.from);
    let source = review.source, boundary = source.length;
    for (const span of changes) {
        if (!Number.isSafeInteger(span.from) || !Number.isSafeInteger(span.to) || span.from < 0 || span.to <= span.from || span.to > boundary || source.slice(span.from, span.to) !== span.raw)
            throw new Error('The reviewed URL spans changed.');
        source = source.slice(0, span.from) + span.next + source.slice(span.to);
        boundary = span.from;
    }
    return source;
}
async function boundedResponse(response, signal) {
    const length = response.headers.get('content-length');
    if (response.status !== 200 || response.redirected || response.headers.has('content-range') || response.headers.get('content-type')?.split(';')[0]?.trim() !== 'application/json'
        || length !== null && (!/^\d+$/u.test(length) || Number(length) > REMOTE_ATTACHMENT_LIMITS.responseBytes) || !response.body)
        throw new Error('The attachment response is invalid.');
    const reader = response.body.getReader(), chunks = [];
    const cancel = () => { void reader.cancel().catch(() => { }); };
    signal.addEventListener('abort', cancel, { once: true });
    let size = 0;
    try {
        signal.throwIfAborted();
        while (true) {
            const chunk = await reader.read();
            signal.throwIfAborted();
            if (chunk.done)
                break;
            size += chunk.value.byteLength;
            if (size > REMOTE_ATTACHMENT_LIMITS.responseBytes)
                throw new Error('The attachment response exceeds the size limit.');
            chunks.push(chunk.value);
        }
        const bytes = new Uint8Array(size);
        let offset = 0;
        for (const chunk of chunks) {
            bytes.set(chunk, offset);
            offset += chunk.byteLength;
        }
        return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    }
    finally {
        signal.removeEventListener('abort', cancel);
        await reader.cancel().catch(() => { });
        reader.releaseLock();
    }
}
/** Existing Host transport owns DNS pinning, redirects, signatures and remote limits; no direct remote fetch. */
export async function fetchReviewedAttachment(target, vault, signal, fetcher = fetch) {
    signal.throwIfAborted();
    const value = await boundedResponse(await fetcher('/web-clip/api/attachment', { method: 'POST', credentials: 'omit', redirect: 'error', cache: 'no-store', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: target.url, expectedVault: vault }), signal }), signal);
    if (typeof value !== 'object' || value === null || Array.isArray(value))
        throw new Error('The downloaded attachment is invalid.');
    const data = value;
    if (Object.keys(data).length !== 5 || !isBase64(data.dataBase64) || typeof data.mimeType !== 'string' || typeof data.extension !== 'string' || extensions[data.mimeType] !== data.extension
        || !Number.isSafeInteger(data.byteLength) || data.byteLength < 1 || data.byteLength > REMOTE_ATTACHMENT_LIMITS.fileBytes
        || typeof data.url !== 'string' || !classifyExternalEmbed(data.url) || data.dataBase64.length !== 4 * Math.ceil(data.byteLength / 3))
        throw new Error('The downloaded attachment is invalid.');
    const binary = atob(data.dataBase64);
    if (binary.length !== data.byteLength || btoa(binary) !== data.dataBase64)
        throw new Error('The downloaded attachment byte count is invalid.');
    signal.throwIfAborted();
    return data;
}
export function downloadedAttachmentName(target, extension) {
    if (!Object.values(extensions).includes(extension))
        throw new Error('Unsupported attachment type.');
    let name = new URL(target.url).pathname.split('/').at(-1) ?? '';
    try {
        name = decodeURIComponent(name);
    }
    catch {
        name = '';
    }
    const stem = name.replace(/\.[^.]*$/u, '').replace(/[^A-Za-z0-9 _-]/gu, '-').replace(/^[ -]+|[ -]+$/gu, '').slice(0, 120) || 'attachment';
    const prefix = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])$/iu.test(stem) ? 'attachment-' : '';
    return `${prefix}${stem}.${extension}`;
}
//# sourceMappingURL=remote-attachments.js.map