type PDFOptions = Readonly<{
  mediaBox?: readonly [number, number, number, number]
  cropBox?: readonly [number, number, number, number]
  rotation?: number
  pages?: number
  content?: string | readonly string[]
}>

/** Small inert PDF bytes for clipboard parser tests; it contains only page geometry and drawing operators. */
export function clipboardPDF(options: PDFOptions = {}): Buffer {
  const pages = options.pages ?? 1
  const mediaBox = options.mediaBox ?? [0, 0, 2, 1]
  const content = options.content ?? '1 0 0 rg 0 0 1 1 re f\n0 1 0 rg 1 0 1 1 re f'
  const pageIds = Array.from({ length: pages }, (_, index) => index * 2 + 3)
  const objects = new Map<number, Buffer>()
  const pageKids = pageIds.map(id => `${id} 0 R`).join(' ')
  objects.set(1, Buffer.from('<< /Type /Catalog /Pages 2 0 R >>'))
  objects.set(2, Buffer.from(`<< /Type /Pages /Kids [${pageKids}] /Count ${pages} >>`))
  for (const [index, id] of pageIds.entries()) {
    const stream = Buffer.from(typeof content === 'string' ? content : content[index] ?? '')
    objects.set(id + 1, Buffer.concat([Buffer.from(`<< /Length ${stream.byteLength} >>\nstream\n`), stream, Buffer.from('\nendstream')]))
    const cropBox = options.cropBox ? ` /CropBox [${options.cropBox.join(' ')}]` : ''
    const rotate = options.rotation === undefined ? '' : ` /Rotate ${options.rotation}`
    objects.set(id, Buffer.from(`<< /Type /Page /Parent 2 0 R /MediaBox [${mediaBox.join(' ')}]${cropBox}${rotate} /Resources << >> /Contents ${id + 1} 0 R >>`))
  }

  let output = Buffer.from('%PDF-1.7\n%\xE2\xE3\xCF\xD3\n')
  const offsets = [0]
  for (let id = 1; id <= pages * 2 + 2; id += 1) {
    const body = objects.get(id)!
    offsets[id] = output.byteLength
    output = Buffer.concat([output, Buffer.from(`${id} 0 obj\n`), body, Buffer.from('\nendobj\n')])
  }

  const xrefOffset = output.byteLength
  const entries = ['0000000000 65535 f \n', ...offsets.slice(1).map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`)].join('')
  output = Buffer.concat([
    output,
    Buffer.from(`xref\n0 ${pages * 2 + 3}\n${entries}trailer\n<< /Size ${pages * 2 + 3} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`),
  ])
  return output
}
