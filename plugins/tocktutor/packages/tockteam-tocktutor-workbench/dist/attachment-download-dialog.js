import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Alert } from '@tockteam/ui/alert';
import { Button } from '@tockteam/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@tockteam/ui/dialog';
import { useEffect, useRef, useState } from 'react';
/** No preview or remote request is made while reviewing. Escape/outside close aborts the owned job. */
export function AttachmentDownloadDialog(props) {
    const [pending, setPending] = useState(false), [result, setResult] = useState(null);
    const [progress, setProgress] = useState('Preparing the download.');
    const abort = useRef(null), mounted = useRef(true);
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; abort.current?.abort(); }; }, []);
    useEffect(() => { if (!props.current)
        abort.current?.abort(); }, [props.current]);
    const close = () => { abort.current?.abort(); props.onClose(); };
    const start = async () => {
        if (abort.current || !props.current || !props.review.targets.length || result)
            return;
        const owned = new AbortController();
        abort.current = owned;
        setPending(true);
        try {
            const returned = await props.onDownload(owned.signal, (done, total, stage) => {
                if (mounted.current && !owned.signal.aborted)
                    setProgress(`${stage === 'download' ? 'Downloading' : 'Storing'} attachment ${done + 1} of ${total}.`);
            });
            if (mounted.current)
                setResult(returned);
        }
        catch {
            if (mounted.current)
                setResult({ status: 'failed', message: 'The download result could not be verified. Check the note and attachment folder before retrying.', storedPaths: [], uncertainPaths: [] });
        }
        finally {
            if (abort.current === owned)
                abort.current = null;
            if (mounted.current)
                setPending(false);
        }
    };
    const count = props.review.targets.length;
    return _jsx(Dialog, { open: true, onOpenChange: open => { if (!open)
            close(); }, children: _jsxs(DialogContent, { className: "tocktutor-icons z-[2147483647] top-[calc(50%+var(--tockteam-titlebar-height,0px)/2)] max-h-[calc(100dvh-var(--tockteam-titlebar-height,0px)-2rem)] max-w-[min(600px,calc(100vw-2rem))] overflow-auto bg-popover text-popover-foreground focus-visible:outline-2 focus-visible:outline-ring [-webkit-app-region:no-drag]", overlayClassName: "z-[2147483646]", onCloseAutoFocus: event => { event.preventDefault(); props.onReturnFocus(); }, children: [_jsx(DialogTitle, { children: "Download Attachments" }), _jsxs(DialogDescription, { className: "break-all", children: ["Review downloads for ", props.notePath, ". This contacts the listed websites and their public redirects. No website sign-in or browser cookies are used."] }), !result && _jsxs(_Fragment, { children: [_jsxs("p", { className: "m-0 break-all text-xs text-muted-foreground", children: ["Files will be stored in ", props.folder ?? 'Attachments', ". Existing files will not be replaced."] }), _jsx("p", { className: "m-0 text-xs text-muted-foreground", children: "Limits: 8 unique attachments, 5 MiB each, 20 MiB total, and 60 seconds. Files are checked for supported signatures, not scanned for malware." }), count ? _jsx("ul", { "aria-label": "Reviewed Websites", className: "m-0 grid max-h-72 list-none gap-2 overflow-auto p-0", children: props.review.targets.map(target => _jsxs("li", { className: "min-w-0 border-b border-border py-2 text-sm", children: [_jsx("span", { className: "break-all", children: target.url }), _jsxs("span", { className: "mt-1 block text-xs text-muted-foreground", children: [target.spans.length, " destination", target.spans.length === 1 ? '' : 's', " in this note."] })] }, target.url)) }) : _jsx("p", { className: "m-0 text-sm", role: "status", children: "No downloadable attachments were found. Local files and ordinary web-page links are left alone." }), props.review.skipped > 0 && _jsx("p", { className: "m-0 text-xs text-muted-foreground", children: "Some destinations are unsafe, ambiguous, unsupported, or beyond this batch's limit. They will remain unchanged." }), !props.current && !pending && _jsx(Alert, { role: "status", children: "The note or vault changed. Close this review and run the command again." }), _jsx("p", { className: "m-0 text-xs text-muted-foreground", children: "Links update only after every reviewed file is stored. If a download stops, links stay unchanged and any stored files are kept." })] }), pending && _jsx("p", { className: "m-0 text-sm tabular-nums", role: "status", children: progress }), result && _jsxs(_Fragment, { children: [_jsx(Alert, { role: result.status === 'failed' ? 'alert' : 'status', children: result.message }), result.storedPaths.length > 0 && _jsxs("section", { "aria-label": "Stored Files", children: [_jsx("h3", { className: "m-0 text-sm font-semibold", children: "Stored Files" }), _jsx("ul", { className: "my-2 pl-5 text-sm", children: result.storedPaths.map(path => _jsx("li", { className: "break-all", children: path }, path)) })] }), result.uncertainPaths.length > 0 && _jsxs("section", { "aria-label": "Possibly Stored Files", children: [_jsx("h3", { className: "m-0 text-sm font-semibold", children: "Possibly Stored Files" }), _jsx("p", { className: "my-2 text-xs text-muted-foreground", children: "A request stopped before its result could be verified. Check these paths before removing or retrying anything." }), _jsx("ul", { className: "my-2 pl-5 text-sm", children: result.uncertainPaths.map(path => _jsx("li", { className: "break-all", children: path }, path)) })] })] }), _jsx("div", { className: "flex flex-wrap justify-end gap-2", children: result ? _jsx(Button, { variant: "outline", onClick: close, children: "Done" }) : _jsxs(_Fragment, { children: [_jsx(Button, { variant: "outline", onClick: pending ? () => { abort.current?.abort(); setProgress('Stopping the download.'); } : close, children: pending ? 'Stop Download' : 'Cancel' }), !pending && _jsxs(Button, { disabled: !props.current || !count, onClick: () => { void start(); }, children: ["Download ", count, " Attachment", count === 1 ? '' : 's'] })] }) })] }) });
}
//# sourceMappingURL=attachment-download-dialog.js.map