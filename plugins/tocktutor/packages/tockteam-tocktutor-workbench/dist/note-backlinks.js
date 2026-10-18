import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
import { Alert } from '@tockteam/ui/alert';
import { Button } from '@tockteam/ui/button';
import { Input } from '@tockteam/ui/input';
import { ArrowUpDown, ArrowUpNarrowWide, ChevronRight, ListCollapse, Search } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { isSafeVaultRelativePath } from "./session.js";
function mentionTitle(path) {
    return path.split('/').pop().replace(/\.(?:md|markdown)$/iu, '');
}
function HighlightedMention({ text, match }) {
    const start = match === '' ? -1 : text.indexOf(match);
    if (start < 0)
        return text;
    return _jsxs(_Fragment, { children: [text.slice(0, start), _jsx("mark", { className: "bg-[var(--dsw-specific-markdown-highlight)] text-inherit", children: text.slice(start, start + match.length) }), text.slice(start + match.length)] });
}
function MentionDisclosure({ title, label, count, open, onToggle, children }) {
    const id = useId();
    return _jsxs("details", { className: "tockteam-details-disclosure min-w-0", open: open, children: [_jsxs("summary", { "aria-controls": id, "aria-expanded": open, "aria-label": `${label ?? title} (${String(count)})`, className: "flex min-h-7 cursor-pointer list-none items-center gap-1 rounded px-1 text-sm focus-visible:outline-2 focus-visible:outline-[var(--tt-accent)] [&::-webkit-details-marker]:hidden [&_svg]:size-3 [&_svg]:shrink-0", onClick: event => { event.preventDefault(); onToggle(); }, role: "button", children: [_jsx(ChevronRight, { "aria-hidden": "true", className: "tockteam-disclosure-chevron text-[var(--tt-muted)]" }), _jsx("span", { className: "min-w-0 flex-1 truncate", children: title }), _jsx("span", { className: "shrink-0 text-xs tabular-nums text-[var(--tt-muted)]", children: String(count) })] }), _jsx("div", { "aria-hidden": !open, id: id, ref: node => { if (node)
                    node.inert = !open; }, className: "min-w-0", children: children })] });
}
function BacklinksList({ links, onSelect }) {
    const [query, setQuery] = useState('');
    const [searchOpen, setSearchOpen] = useState(false);
    const [moreContext, setMoreContext] = useState(true);
    const [descending, setDescending] = useState(false);
    const [sections, setSections] = useState({ linked: true, unlinked: false });
    const [closedGroups, setClosedGroups] = useState(new Set());
    const searchButton = useRef(null);
    const linked = links.backlinkDetails.map(link => ({ path: link.sourcePath, line: link.line, text: link.displayText || link.authoredTarget, match: link.displayText || link.authoredTarget }));
    const unlinked = (links.unlinkedMentions ?? []).map(mention => ({ path: mention.sourcePath, line: mention.line, text: mention.snippet || mention.matchedText, match: mention.matchedText }));
    const filter = query.trim().toLocaleLowerCase();
    const groups = (mentions) => {
        const result = new Map();
        for (const mention of mentions) {
            if (!isSafeVaultRelativePath(mention.path) || (filter && !`${mention.path}\n${mention.text}`.toLocaleLowerCase().includes(filter)))
                continue;
            const entries = result.get(mention.path) ?? [];
            entries.push(mention);
            result.set(mention.path, entries);
        }
        return [...result].sort(([a], [b]) => (mentionTitle(a).localeCompare(mentionTitle(b)) || a.localeCompare(b)) * (descending ? -1 : 1));
    };
    const linkedGroups = groups(linked), unlinkedGroups = groups(unlinked);
    const keys = [...linkedGroups.map(([path]) => `linked:${path}`), ...unlinkedGroups.map(([path]) => `unlinked:${path}`)];
    const allCollapsed = keys.length > 0 && keys.every(key => closedGroups.has(key));
    const section = (kind, entries) => {
        const name = kind === 'linked' ? 'Linked' : 'Unlinked';
        const count = entries.reduce((sum, [, mentions]) => sum + mentions.length, 0);
        return _jsx(MentionDisclosure, { title: `${name} Mentions`, count: count, open: sections[kind], onToggle: () => { setSections(previous => ({ ...previous, [kind]: !previous[kind] })); }, children: _jsxs("div", { className: "grid min-w-0 gap-1", children: [entries.map(([path, mentions]) => {
                        const key = `${kind}:${path}`;
                        return _jsx(MentionDisclosure, { title: mentionTitle(path), label: `Mentions from ${path}`, count: mentions.length, open: !closedGroups.has(key), onToggle: () => { setClosedGroups(previous => { const next = new Set(previous); if (next.has(key))
                                next.delete(key);
                            else
                                next.add(key); return next; }); }, children: _jsx("div", { className: "grid min-w-0 gap-1 py-0.5", children: mentions.map((mention, index) => _jsx(Button, { unstyled: true, "aria-label": `Open ${name} Mention ${path}`, className: "block w-full min-w-0 cursor-pointer rounded border border-[var(--tt-border)] bg-[var(--tt-bg)] px-3 py-2 text-left font-[inherit] text-xs leading-4 text-[var(--tt-text)] hover:bg-[var(--tt-selected)] focus-visible:outline-2 focus-visible:outline-[var(--tt-accent)]", onClick: () => { onSelect(path); }, title: `${path} · line ${String(mention.line)}`, type: "button", children: _jsx("span", { className: "line-clamp-1 [overflow-wrap:anywhere] data-[context=true]:line-clamp-none", "data-context": moreContext, children: _jsx(HighlightedMention, { text: mention.text, match: mention.match }) }) }, `${String(mention.line)}:${String(index)}`)) }) }, path);
                    }), entries.length === 0 && _jsx("span", { className: "px-4 py-1 text-xs text-[var(--tt-muted)]", children: filter ? `No matching ${kind} mentions.` : `No ${kind} mentions.` })] }) });
    };
    const toolbarClass = 'flex size-7 cursor-pointer items-center justify-center rounded border-0 bg-transparent p-0 text-[var(--tt-muted)] hover:bg-[var(--tt-selected)] focus-visible:outline-2 focus-visible:outline-[var(--tt-accent)] aria-pressed:bg-[var(--tt-selected)] [&_svg]:size-[18px]';
    return _jsxs("div", { className: "tocktutor-backlinks grid min-w-0 gap-4", children: [_jsxs("div", { className: "flex min-h-8 items-center justify-center gap-1", role: "toolbar", "aria-label": "Backlinks Controls", children: [_jsx(Button, { unstyled: true, "aria-label": allCollapsed ? 'Expand All' : 'Collapse All', className: toolbarClass, disabled: keys.length === 0, onClick: () => { setClosedGroups(allCollapsed ? new Set() : new Set(keys)); }, type: "button", children: _jsx(ListCollapse, { "aria-hidden": "true", "data-icon": "inline-start" }) }), _jsx(Button, { unstyled: true, "aria-label": "Show More Context", "aria-pressed": moreContext, className: toolbarClass, onClick: () => { setMoreContext(value => !value); }, type: "button", children: _jsx(ArrowUpDown, { "aria-hidden": "true", "data-icon": "inline-start" }) }), _jsx(Button, { unstyled: true, "aria-label": "Reverse File Name Sort", "aria-pressed": descending, className: toolbarClass, onClick: () => { setDescending(value => !value); }, title: descending ? 'File Name (Z to A)' : 'File Name (A to Z)', type: "button", children: _jsx(ArrowUpNarrowWide, { "aria-hidden": "true", "data-icon": "inline-start" }) }), _jsx(Button, { unstyled: true, "aria-label": "Search Backlinks", "aria-pressed": searchOpen, className: toolbarClass, onClick: () => { setSearchOpen(value => !value); setQuery(''); }, ref: searchButton, type: "button", children: _jsx(Search, { "aria-hidden": "true", "data-icon": "inline-start" }) })] }), searchOpen && _jsx(Input, { "aria-label": "Filter Backlinks", autoFocus: true, onChange: event => { setQuery(event.target.value); if (event.target.value.trim())
                    setSections({ linked: true, unlinked: true }); }, onKeyDown: event => { if (event.key === 'Escape') {
                    event.preventDefault();
                    event.stopPropagation();
                    setSearchOpen(false);
                    setQuery('');
                    searchButton.current?.focus();
                } }, placeholder: "Filter backlinks\u2026", type: "search", value: query }), section('linked', linkedGroups), section('unlinked', unlinkedGroups), (links.complete === false || links.truncated) && _jsx(Alert, { unstyled: true, className: "text-xs text-[var(--tt-muted)]", role: "status", children: "Results are incomplete because the vault scan reached its limit." })] });
}
/** Shared mention list for the relationship panel and document footer. */
export function NoteBacklinks(props) {
    if (props.loading)
        return _jsx(Alert, { unstyled: true, role: "status", children: "Loading backlinks\u2026" });
    if (props.links == null)
        return _jsxs(Alert, { unstyled: true, role: "status", children: ["Backlinks are unavailable. ", _jsx(Button, { unstyled: true, className: "underline", disabled: props.onRetry === undefined, onClick: props.onRetry, type: "button", children: "Retry" })] });
    return _jsx(BacklinksList, { links: props.links, onSelect: props.onSelect }, `${String(props.links.generation)}:${props.links.path}`);
}
export function NoteOutgoingLinks(props) {
    if (props.loading)
        return _jsx(Alert, { unstyled: true, role: "status", children: "Loading outgoing links\u2026" });
    if (!props.links)
        return _jsxs(Alert, { unstyled: true, role: "status", children: ["Outgoing links are unavailable. ", _jsx(Button, { onClick: props.onRetry, disabled: !props.onRetry, variant: "ghost", children: "Retry" })] });
    return _jsxs("div", { className: "grid gap-2", children: [props.links.outgoingDetails.map((link, index) => _jsx("div", { className: "min-w-0 text-xs", children: link.status === 'resolved' && link.resolvedPath && isSafeVaultRelativePath(link.resolvedPath) && /\.(?:md|markdown|canvas|base)$/iu.test(link.resolvedPath)
                    ? _jsxs(Button, { unstyled: true, className: "w-full truncate rounded p-1 text-left hover:bg-[var(--tt-selected)]", onClick: () => { props.onSelect(link.resolvedPath); }, type: "button", children: [link.displayText || link.authoredTarget, " \u00B7 ", link.resolvedPath] })
                    : _jsxs("span", { children: [link.displayText || link.authoredTarget, " \u00B7 ", link.status === 'resolved' ? 'Unsupported Target' : link.status === 'ambiguous' ? 'Ambiguous Target' : 'Unresolved Target'] }) }, `${link.line}:${index}`)), props.links.outgoingDetails.length === 0 && _jsx("p", { children: "No outgoing links." }), (props.links.complete === false || props.links.truncated) && _jsx(Alert, { unstyled: true, role: "status", children: "Results are incomplete because the vault scan reached its limit." })] });
}
//# sourceMappingURL=note-backlinks.js.map