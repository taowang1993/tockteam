import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Alert } from '@tockteam/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@tockteam/ui/dialog';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ImageViewerDialog, safeRasterImageDataUrl } from "./image-viewer.js";
/** Only Host-resolved, bounded bytes become passive media URLs. */
export function attachmentPreviewDataUrl(preview) {
    const data = preview.dataBase64;
    if (typeof preview.mimeType !== 'string' || typeof data !== 'string' || data.length === 0 || data.length > 35_000_000
        || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/u.test(data))
        return null;
    const mime = preview.mimeType.toLowerCase();
    const family = preview.mediaKind === 'pdf' ? mime === 'application/pdf'
        : (preview.mediaKind === 'image' || preview.mediaKind === 'audio' || preview.mediaKind === 'video')
            && new RegExp(`^${preview.mediaKind}/[a-z0-9.+-]+$`, 'u').test(mime);
    return family ? `data:${mime};base64,${data}` : null;
}
/** Retain the inspector's compact preview; Files can use the larger surface. */
export function AttachmentPreviewContent(props) {
    const [failed, setFailed] = useState(false);
    const url = attachmentPreviewDataUrl(props.preview);
    if (failed || url === null)
        return _jsx(Alert, { role: "status", children: "This attachment has no available preview." });
    const compact = props.compact !== false;
    const mediaClass = compact ? 'mt-2 max-h-48 max-w-full' : 'mt-2 max-h-[65dvh] max-w-full';
    const fail = () => { setFailed(true); };
    if (props.preview.mediaKind === 'image')
        return _jsx("img", { alt: props.preview.path, className: mediaClass, onError: fail, src: url });
    if (props.preview.mediaKind === 'audio')
        return _jsx("audio", { "aria-label": props.preview.path, className: "mt-2 w-full", controls: true, onError: fail, src: url });
    if (props.preview.mediaKind === 'video')
        return _jsx("video", { "aria-label": props.preview.path, className: mediaClass, controls: true, onError: fail, src: url });
    return _jsx("iframe", { className: compact ? 'mt-2 h-48 w-full' : 'mt-2 h-[65dvh] w-full', onError: fail, sandbox: "", src: url, title: props.preview.path });
}
export function AttachmentPreviewDialog(props) {
    const pendingPath = useRef(props.path);
    const origin = useRef(null);
    const focus = useRef(null);
    useLayoutEffect(() => {
        pendingPath.current = props.path;
        // Keep a dialog-owned copy through the parent's close-state cleanup.
        if (props.path !== null)
            focus.current = props.returnFocusRef.current ?? origin.current
                ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);
    }, [props.path, props.status, props.returnFocusRef]);
    useEffect(() => { if (props.path === null)
        origin.current = null; }, [props.path]);
    const preview = props.status === 'ready' && props.preview?.path === props.path ? props.preview : null;
    const url = preview === null ? null : attachmentPreviewDataUrl(preview);
    const raster = preview?.mediaKind === 'image' ? safeRasterImageDataUrl(url) : null;
    if (preview !== null && raster !== null)
        return _jsx(ImageViewerDialog, { image: { alt: preview.path, src: raster }, onClose: props.onClose, returnFocusRef: focus });
    return _jsx(Dialog, { open: props.path !== null, onOpenChange: open => { if (!open)
            props.onClose(); }, children: _jsxs(DialogContent, { className: "tocktutor-icons z-[2147483647] top-[calc(50%+var(--tockteam-titlebar-height,0px)/2)] max-h-[calc(100dvh-var(--tockteam-titlebar-height,0px)-2rem)] max-w-[min(760px,calc(100vw-2rem))] overflow-auto bg-popover text-popover-foreground focus-visible:outline-2 focus-visible:outline-ring [-webkit-app-region:no-drag]", "data-tocktutor-attachment-preview": "", overlayClassName: "z-[2147483646]", onOpenAutoFocus: () => { origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; }, onCloseAutoFocus: event => {
                // Loading -> image hands focus to the existing image viewer, not back to Files.
                if (pendingPath.current !== null) {
                    event.preventDefault();
                    return;
                }
                const opener = focus.current ?? origin.current;
                if (opener?.isConnected) {
                    event.preventDefault();
                    opener.focus();
                }
            }, children: [_jsx(DialogTitle, { className: "min-w-0 truncate pr-8 text-sm", children: props.path ?? 'Attachment Preview' }), _jsx(DialogDescription, { children: "This read-only preview does not change your note." }), props.status === 'loading' ? _jsx("p", { className: "m-0 text-sm text-muted-foreground", role: "status", children: "Loading preview\u2026" })
                    : preview !== null ? _jsx(AttachmentPreviewContent, { compact: false, preview: preview }, `${preview.path}:${preview.digest}`)
                        : _jsx(Alert, { role: "status", children: props.error ?? 'The attachment preview is unavailable.' })] }) });
}
//# sourceMappingURL=attachment-preview.js.map