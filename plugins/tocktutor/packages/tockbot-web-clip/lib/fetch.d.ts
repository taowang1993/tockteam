import { type LookupFunction } from 'node:net';
export type WebFetchErrorCode = 'aborted' | 'address' | 'body' | 'content-type' | 'encoding' | 'headers' | 'network' | 'redirect' | 'status' | 'text' | 'timeout' | 'url';
export declare class WebFetchError extends Error {
    readonly code: WebFetchErrorCode;
    constructor(code: WebFetchErrorCode, message: string);
}
export interface PublicFetchLimits {
    connectTimeoutMs: number;
    maxAddresses: number;
    maxRedirects: number;
    maxResponseBytes: number;
    maxResponseHeadersBytes: number;
    maxTextChars: number;
    maxUrlBytes: number;
    timeoutMs: number;
}
export declare const defaultPublicFetchLimits: Readonly<PublicFetchLimits>;
export declare const maximumPublicFetchLimits: Readonly<PublicFetchLimits>;
export declare const defaultPublicImageMaxBytes: number;
export interface PublicAddress {
    address: string;
}
export interface PublicFetchRequest {
    address: string;
    connectTimeoutMs: number;
    headers: Readonly<Record<string, string>>;
    maxResponseHeadersBytes: number;
    signal: AbortSignal;
    url: string;
}
export interface PublicTextResult {
    contentType: 'application/xhtml+xml' | 'text/html' | 'text/plain';
    text: string;
    url: string;
}
export interface FetchPublicTextOptions {
    limits?: Partial<PublicFetchLimits>;
    lookup?: (hostname: string, signal: AbortSignal) => Promise<PublicAddress[]>;
    request?: (request: PublicFetchRequest) => Promise<Response>;
    signal?: AbortSignal;
}
export declare function normalizePublicHttpUrl(value: string, maxBytes?: number): string;
export declare function isPublicAddress(rawAddress: string): boolean;
export declare function createPinnedLookup(rawAddress: string): LookupFunction;
export declare function responseHeaderBytes(headers: Headers): number;
export declare function readBoundedText(response: Response, limits: PublicFetchLimits, signal: AbortSignal): Promise<string>;
export declare function fetchPublicText(value: string, options?: FetchPublicTextOptions): Promise<PublicTextResult>;
export interface PublicImageResult {
    dataBase64: string;
    mimeType: string;
    url: string;
}
export declare const defaultPublicAttachmentMaxBytes: number;
declare const attachmentExtensions: {
    readonly 'application/pdf': "pdf";
    readonly 'image/png': "png";
    readonly 'image/jpeg': "jpg";
    readonly 'image/gif': "gif";
    readonly 'image/webp': "webp";
    readonly 'image/avif': "avif";
    readonly 'audio/mpeg': "mp3";
    readonly 'audio/wav': "wav";
    readonly 'audio/ogg': "ogg";
    readonly 'audio/mp4': "m4a";
    readonly 'audio/webm': "weba";
    readonly 'video/mp4': "mp4";
    readonly 'video/quicktime': "mov";
    readonly 'video/ogg': "ogg";
    readonly 'video/webm': "webm";
};
export type PublicAttachmentMimeType = keyof typeof attachmentExtensions;
export interface PublicAttachmentResult extends PublicImageResult {
    byteLength: number;
    extension: (typeof attachmentExtensions)[PublicAttachmentMimeType];
    mimeType: PublicAttachmentMimeType;
}
/** Explicit downloads use the existing public transport, never renderer credentials or private addresses. */
export declare function fetchPublicAttachment(value: string, options?: FetchPublicTextOptions): Promise<PublicAttachmentResult>;
/** Public raster bytes only: no cookies, active SVG, renderer network access, or private redirects. */
export declare function fetchPublicImage(value: string, options?: FetchPublicTextOptions): Promise<PublicImageResult>;
export {};
