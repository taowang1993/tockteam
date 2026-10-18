import { expect, it, vi } from 'vitest'
import { REMOTE_ATTACHMENT_LIMITS, downloadedAttachmentName, fetchReviewedAttachment, replaceReviewedAttachmentUrls, reviewRemoteAttachments } from '../src/remote-attachments.ts'
const vault = { id: `vault:${'a'.repeat(64)}`, generation: 2 }
const payload = { dataBase64: btoa('%PDF-1.7\nbody'), byteLength: 13, mimeType: 'application/pdf', extension: 'pdf', url: 'https://example.com/file.pdf' }
const json = (body: unknown) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })
const target = { url: payload.url, spans: [] }

it('collects only actual Markdown attachment destinations and preserves exact authored offsets, angles, fragments and reference uses', () => {
  const source = '\ufeff---\r\nimage: "![property](https://example.com/no.png)"\r\n---\r\n' +
    '# Lesson\r\n\r\n![α *alt*](<https://example.com/pic.png#left> "Keep title") and [PDF][File].\r\n' +
    '![again](https://example.com/pic.png#right)\r\n\r\n[File]: <https://example.com/file.pdf#page=2> "Reference title"\r\n' +
    '`![code](https://example.com/no.png)`\r\n```md\r\n![fence](https://example.com/no.png)\r\n```\r\n' +
    '%% ![comment](https://example.com/no.png) %%\r\n![local](../Attachments/existing.png)\r\n' +
    '[Website](https://example.com/page)\r\n<img src="https://example.com/no.png">\r\n'
  const review = reviewRemoteAttachments(source)
  expect(review.targets.map(t => t.url)).toEqual(['https://example.com/pic.png', 'https://example.com/file.pdf'])
  expect(review.targets[0]!.spans).toHaveLength(2)
  expect(review.targets.flatMap(t => t.spans).every(s => source.slice(s.from, s.to) === s.raw)).toBe(true)
  const rewritten = replaceReviewedAttachmentUrls(review, new Map([['https://example.com/pic.png', 'Attachments/Photo.png'], ['https://example.com/file.pdf', 'Attachments/File.pdf']]), 'Notes/Lesson.md')
  expect(rewritten).toBe(source.replace('https://example.com/pic.png#left', '../Attachments/Photo.png#left').replace('https://example.com/pic.png#right', '../Attachments/Photo.png#right').replace('https://example.com/file.pdf#page=2', '../Attachments/File.pdf#page=2'))
})
it('does not let fences or comment markers inside properties change the body comment boundary, and counts original UTF-8 bytes', () => {
  const source = '\ufeff---\nexample: |\n  ```\n  %%\n---\n%% ![hidden](https://example.com/hidden.png) %%\n![visible](https://example.com/visible.png)\n'
  expect(reviewRemoteAttachments(source).targets.map(t => t.url)).toEqual(['https://example.com/visible.png'])
  expect(() => reviewRemoteAttachments('\ufeff' + (`${'x'.repeat(99_999)}\n`).repeat(20).slice(0, -1))).toThrow(/limit/iu)
})
it('recognizes full, collapsed and shortcut references but refuses ambiguous definitions', () => {
  const review = reviewRemoteAttachments('![A][]\n![B]\n![C][D]\n\n[A]: https://example.com/a.png\n[B]: https://example.com/b.png\n[D]: https://example.com/c.png\n[d]: https://example.com/d.png\n')
  expect(review.targets.map(t => t.url)).toEqual(['https://example.com/a.png', 'https://example.com/b.png'])
  expect(review.skipped).toBeGreaterThan(0)
})
it('refuses nonpublic, credentialed or unsupported escaped destinations without contacting anything', () => {
  const review = reviewRemoteAttachments('![x](http://localhost/a.png)\n![x](http://127.1/a.png)\n![x](https://user:pass@example.com/a.png)\n![x](https://example.com/a.png?x=1&amp;y=2)\n![x](https://example.com/a\\(1\\).png)\n![x](data:image/png;base64,AAAA)')
  expect(review.targets).toEqual([])
  expect(review.skipped).toBeGreaterThan(0)
})
it('bounds review batches, document size and occurrence counts', () => {
  const review = reviewRemoteAttachments(Array.from({ length: 9 }, (_, n) => `![${n}](https://example.com/${n}.png)`).join('\n'))
  expect(review.targets).toHaveLength(REMOTE_ATTACHMENT_LIMITS.count)
  expect(review.skipped).toBe(1)
  expect(() => reviewRemoteAttachments('x'.repeat(2_000_001))).toThrow(/limit/iu)
  expect(() => reviewRemoteAttachments(Array.from({ length: 257 }, () => '![x](https://example.com/a.png)').join('\n'))).toThrow(/limit/iu)
})
it('rewrites only an entire valid plan, encodes path punctuation, and rejects forged or overlapping spans', () => {
  const review = reviewRemoteAttachments('![x](https://example.com/a.png "title")')
  const paths = new Map([['https://example.com/a.png', 'Attachments (1)/Photo #1.png']])
  expect(replaceReviewedAttachmentUrls(review, paths, 'Notes/Test.md')).toBe('![x](../Attachments%20%281%29/Photo%20%231.png "title")')
  expect(() => replaceReviewedAttachmentUrls(review, new Map(), 'Notes/Test.md')).toThrow()
  expect(() => replaceReviewedAttachmentUrls({ ...review, source: review.source + 'changed', targets: [{ ...review.targets[0]!, spans: [{ from: 0, to: 2, raw: 'no', fragment: '' }] }] }, paths, 'Notes/Test.md')).toThrow()
})
it('uses only the existing same-origin attachment endpoint after approval, omits credentials, and carries the owned vault and cancellation signal', async () => {
  const fetcher = vi.fn(async () => json(payload)), abort = new AbortController()
  expect(await fetchReviewedAttachment(target, vault, abort.signal, fetcher)).toEqual(payload)
  expect(fetcher).toHaveBeenCalledOnce()
  const [url, options] = fetcher.mock.calls[0] as unknown as [string, RequestInit]
  expect(url).toBe('/web-clip/api/attachment')
  expect(options).toMatchObject({ method: 'POST', credentials: 'omit', redirect: 'error', signal: abort.signal })
  expect(JSON.parse(options.body as string)).toEqual({ url: target.url, expectedVault: vault })
})
it.each([
  { ...payload, byteLength: 14 }, { ...payload, byteLength: REMOTE_ATTACHMENT_LIMITS.fileBytes + 1 },
  { ...payload, extension: 'html' }, { ...payload, mimeType: 'text/html' }, { ...payload, dataBase64: 'bad' },
  { ...payload, url: 'http://localhost/file.pdf' }, { ...payload, extra: true },
])('rejects malformed, oversize, unsupported and nonpublic responses before storage %#', async value => {
  await expect(fetchReviewedAttachment(target, vault, new AbortController().signal, vi.fn(async () => json(value)))).rejects.toThrow()
})
it('rejects redirects, partial and non-JSON responses, oversized streams, and cancellation', async () => {
  for (const response of [new Response('x', { status: 206 }), new Response('{}', { headers: { 'content-type': 'text/html' } }), new Response('{}', { headers: { 'content-type': 'application/json', 'content-length': String(REMOTE_ATTACHMENT_LIMITS.responseBytes + 1) } })]) {
    await expect(fetchReviewedAttachment(target, vault, new AbortController().signal, vi.fn(async () => response))).rejects.toThrow()
  }
  const abort = new AbortController(); abort.abort()
  const fetcher = vi.fn(async () => json(payload))
  await expect(fetchReviewedAttachment(target, vault, abort.signal, fetcher)).rejects.toThrow()
  expect(fetcher).not.toHaveBeenCalled()
})
it('cancels oversized streamed bodies and pending reads without retaining abort listeners or a response stream', async () => {
  const cancel = vi.fn(), oversized = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(new Uint8Array(REMOTE_ATTACHMENT_LIMITS.responseBytes + 1)) }, cancel })
  await expect(fetchReviewedAttachment(target, vault, new AbortController().signal, vi.fn(async () => new Response(oversized, { headers: { 'content-type': 'application/json' } })))).rejects.toThrow(/limit/iu)
  expect(cancel).toHaveBeenCalledOnce()
  const abort = new AbortController(), pendingCancel = vi.fn(), pending = new ReadableStream<Uint8Array>({ cancel: pendingCancel })
  const request = fetchReviewedAttachment(target, vault, abort.signal, vi.fn(async () => new Response(pending, { headers: { 'content-type': 'application/json' } })))
  await Promise.resolve(); abort.abort()
  await expect(request).rejects.toThrow(); expect(pendingCancel).toHaveBeenCalledOnce()
})
it('uses the verified extension rather than any remote filename or path instructions', () => {
  expect(downloadedAttachmentName({ ...target, url: 'https://example.com/folder/run.exe?name=evil.js' }, 'pdf')).toBe('run.pdf')
  expect(downloadedAttachmentName({ ...target, url: 'https://example.com/%2e%2e%2f' }, 'png')).toMatch(/^[A-Za-z0-9_-]+\.png$/u)
  expect(downloadedAttachmentName({ ...target, url: 'https://example.com/CON.exe' }, 'pdf')).toBe('attachment-CON.pdf')
})
