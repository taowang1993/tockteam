import { markdownLanguage } from '@codemirror/lang-markdown';
import { collectEmbedTargets } from "./embeds.js";
import { projectLivePreview } from "./live-preview.js";
/** Only emit tokens the existing resolver reads as the exact selected vault file. */
export function vaultEmbedMarkdown(path) {
    const markdown = `![[${path}]]`;
    const targets = collectEmbedTargets(markdown);
    const target = targets[0];
    return targets.length === 1 && target?.source === markdown && target.path === path
        && target.fragment === null && target.display === null ? markdown : null;
}
function paletteSource(source, maskComments = true) {
    const normalized = source.replace(/\r\n?/gu, '\n');
    const projection = projectLivePreview(normalized);
    if (projection.status !== 'ready')
        return null;
    // Reuse the existing comment/fence classification. Masking retains every UTF-16 offset.
    let inComment = false;
    const masked = maskComments ? projection.lines.map(line => {
        if (line.kind !== 'comment')
            return line.content;
        return line.content.split('%%').map((part, index) => {
            const text = inComment ? ' '.repeat(part.length) : part;
            if (index === 0)
                return text;
            inComment = !inComment;
            return `  ${inComment ? ' '.repeat(part.length) : part}`;
        }).join('');
    }).join('\n') : normalized;
    const prefix = normalized.match(/^\uFEFF?---\n[\s\S]*?\n(?:---|\.\.\.)(?:\n|$)/u)?.[0].length ?? 0;
    return { normalized, masked, prefix };
}
function parsedHeadings(source, maskComments = true) {
    const projected = paletteSource(source, maskComments);
    if (!projected)
        return [];
    const { normalized, masked, prefix } = projected;
    const headings = [];
    markdownLanguage.parser.parse(masked.slice(prefix)).iterate({ enter(ref) {
            const match = ref.type.name.match(/^(ATX|Setext)Heading([1-6])$/u);
            if (!match)
                return;
            const marks = ref.node.getChildren('HeaderMark');
            const from = match[1] === 'ATX' ? marks[0]?.to ?? ref.from : ref.from;
            const to = match[1] === 'Setext' ? marks[0]?.from ?? ref.to : marks.length > 1 ? marks.at(-1).from : ref.to;
            const text = masked.slice(prefix + from, prefix + to).trim().replace(/\s*\n\s*(?:>\s*)?/gu, ' ');
            if (text || !maskComments)
                headings.push({ from: prefix + ref.from, to: prefix + ref.to, heading: {
                        level: Number(match[2]), line: normalized.slice(0, prefix + ref.from).split('\n').length, text,
                    } });
        } });
    return headings;
}
export function markdownHeadings(source) {
    return parsedHeadings(source).map(item => item.heading);
}
/** Match native block ordinals, but never turn a heading-shaped comment into a bookmark. */
export function headingAtNativeOrdinal(source, ordinal, levels) {
    const all = parsedHeadings(source, false);
    if (all.length !== levels.length || all.some((item, index) => item.heading.level !== levels[index]))
        return null;
    const selected = all[ordinal]?.heading;
    return selected ? parsedHeadings(source).find(item => item.heading.line === selected.line && item.heading.level === selected.level)?.heading ?? null : null;
}
export function headingAtMarkdownCursor(source, cursor) {
    if (!Number.isSafeInteger(cursor) || cursor < 0 || cursor > source.length)
        return null;
    const offset = source.slice(0, cursor).replace(/\r\n?/gu, '\n').length;
    return parsedHeadings(source).find(item => offset >= item.from && offset <= item.to)?.heading ?? null;
}
const blockKinds = { Paragraph: 'paragraph', BulletList: 'bullet_list', OrderedList: 'ordered_list', Blockquote: 'blockquote', FencedCode: 'code_block', CodeBlock: 'code_block', Table: 'table', HorizontalRule: 'hr' };
function parsedBlocks(source) {
    if (new TextEncoder().encode(source).byteLength > 2_000_000)
        return [];
    const projected = paletteSource(source);
    if (!projected)
        return [];
    const { masked, normalized, prefix } = projected, blocks = [];
    for (let node = markdownLanguage.parser.parse(masked.slice(prefix)).topNode.firstChild; node; node = node.nextSibling) {
        const from = prefix + node.from, to = prefix + node.to, text = masked.slice(from, to);
        const kind = /^(?:ATX|Setext)Heading[1-6]$/u.test(node.type.name) ? 'heading' : blockKinds[node.type.name] ?? 'unsupported';
        const marker = kind === 'paragraph' ? /^\^([A-Za-z0-9-]{1,200})$/u.exec(text.trim()) : null;
        const inline = kind === 'paragraph' || kind === 'heading' ? /(?<!\\)[\t ]+\^([A-Za-z0-9-]{1,200})[\t ]*$/u.exec(text) : null;
        const block = { from, to, kind, id: inline?.[1] ?? null, owner: null, invalid: kind === 'unsupported', standalone: kind !== 'paragraph' && kind !== 'heading',
            title: text.replace(/\s+\^[A-Za-z0-9-]+\s*$/u, '').replace(/^[\t ]*(?:#{1,6}|>|[-*+]|\d+[.)])[\t ]+/u, '').replace(/\s+/gu, ' ').trim().slice(0, 200) };
        if (marker) {
            const previous = blocks.at(-1);
            block.invalid = true;
            if (previous && !previous.invalid && !normalized.slice(previous.to, from).trim()) {
                if (previous.id !== null)
                    previous.invalid = true;
                else {
                    previous.id = marker[1];
                    block.owner = blocks.length - 1;
                }
            }
        }
        blocks.push(block);
    }
    return blocks;
}
function authoredOffset(source, offset) {
    let raw = 0, normalized = 0;
    while (normalized < offset && raw < source.length) {
        if (source[raw] === '\r' && source[raw + 1] === '\n')
            raw++;
        raw++;
        normalized++;
    }
    return raw;
}
function paletteBlock(source, blocks, index) {
    let block = blocks[index];
    if (block?.owner != null)
        block = blocks[block.owner];
    if (!block || block.invalid || !block.title || block.id && blocks.filter(candidate => candidate.owner === null && candidate.id === block.id).length !== 1)
        return null;
    return { from: authoredOffset(source, block.from), to: authoredOffset(source, block.to), id: block.id, title: block.title, standalone: block.standalone };
}
export function blockAtMarkdownCursor(source, cursor) {
    if (!Number.isSafeInteger(cursor) || cursor < 0 || cursor > source.length)
        return null;
    const offset = source.slice(0, cursor).replace(/\r\n?/gu, '\n').length, blocks = parsedBlocks(source);
    return paletteBlock(source, blocks, blocks.findIndex(block => offset >= block.from && offset <= block.to));
}
/** Require the native and authored top-level structures to agree before mapping an ordinal. */
export function blockAtNativeOrdinal(source, ordinal, nativeKinds) {
    const blocks = parsedBlocks(source), kinds = [...nativeKinds];
    while (kinds.at(-1) === 'empty-paragraph')
        kinds.pop();
    if (kinds.length !== blocks.length || blocks.some((block, index) => block.kind !== kinds[index]
        && !(block.kind === 'blockquote' && kinds[index] === 'callout') && !(block.kind === 'paragraph' && kinds[index] === 'image-block')))
        return null;
    return paletteBlock(source, blocks, ordinal);
}
export function findMarkdownBlock(source, id) {
    if (!/^[A-Za-z0-9-]{1,200}$/u.test(id))
        return null;
    const blocks = parsedBlocks(source);
    return paletteBlock(source, blocks, blocks.findIndex(block => block.owner === null && block.id === id));
}
export function withMarkdownBlockId(source, block, id) {
    if (!/^[A-Za-z0-9-]{1,200}$/u.test(id))
        return null;
    const current = blockAtMarkdownCursor(source, block.from);
    if (!current || current.to !== block.to || current.id !== block.id || current.standalone !== block.standalone)
        return null;
    if (current.id)
        return current.id === id ? source : null;
    if (findMarkdownBlock(source, id))
        return null;
    const eol = source.slice(block.to).match(/^(?:\r\n|\r|\n)/u)?.[0] ?? source.match(/\r\n|\r|\n/u)?.[0] ?? '\n';
    const next = source.slice(0, block.to) + (block.standalone ? `${eol}${eol}^${id}` : ` ^${id}`) + source.slice(block.to);
    return new TextEncoder().encode(next).byteLength <= 2_000_000 ? next : null;
}
//# sourceMappingURL=markdown-palette.js.map