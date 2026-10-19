import { createRequire } from 'node:module'

// Fixed first-party entry point. It prepares bytes only; it never creates an application or accesses a pasteboard.
let bridge, receipt
try {
  bridge = createRequire(import.meta.url)('./clipboard-native.node')
  if (bridge.abiVersion !== 3) throw Error('Unavailable Clipboard image bridge')
  bridge.limitPreparationProcess()
  const chunks = []; let size = 0
  for await (const chunk of process.stdin) {
    size += chunk.length
    if (size > 131072) throw Error('Invalid Clipboard image input')
    chunks.push(chunk)
  }
  const wire = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks))
  const request = JSON.parse(wire)
  if (request?.kind !== 'copy' || typeof request.content?.file !== 'string') throw Error('Invalid Clipboard image input')
  receipt = await bridge.prepareImage(wire)
  const image = bridge.takePreparedImage(receipt)
  const header = Buffer.from([84, 84, 67, 66, 1, image ? 1 : 0, 0, 0, 0, 0, 0, 0])
  if (image && (!Buffer.isBuffer(image) || image.length < 8 || image.length > 33554432)) throw Error('Invalid Clipboard image output')
  header.writeUInt32BE(image?.length ?? 0, 8)
  const write = bytes => new Promise((resolve, reject) => process.stdout.write(bytes, error => error ? reject(error) : resolve()))
  await write(header)
  if (image) await write(image)
} catch { process.exitCode = 1 }
finally { if (bridge && receipt) bridge.discard(receipt) }
