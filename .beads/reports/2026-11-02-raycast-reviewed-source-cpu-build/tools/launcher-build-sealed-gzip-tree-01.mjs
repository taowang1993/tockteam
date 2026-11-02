import assert from 'node:assert/strict'
import nodeFs from 'node:fs'
import { createHash } from 'node:crypto'
import { isAbsolute, resolve } from 'node:path'
import { types } from 'node:util'
import { parseGzipFrame, inflateSingleGzip } from './launcher-build-gzip-01.mjs'
import { createInventoryArrayProjector } from './launcher-build-inventory-projector-01.mjs'

const FIELDS = ['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full = stat => Object.fromEntries(FIELDS.map(key => [key,String(stat[key])]))
const hash = () => createHash('sha256')
function integer(value, low, high, label) {
  assert.ok(Number.isSafeInteger(value) && value >= low && value <= high, label + ' is outside its bound')
}
function sync(value) {
  if (value && typeof value.then === 'function') {
    Promise.resolve(value).catch(() => {})
    throw new Error('Tree factory and methods must be synchronous')
  }
  return value
}
function sourceSnapshot(value) {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value))
  const { path, bytes, sha256, identity, headerHex, decodedBytes, crc32 } = value
  assert.ok(typeof path === 'string' && isAbsolute(path) && resolve(path) === path
    && Buffer.byteLength(path) <= 4096 && !path.includes('\0') && Buffer.from(path).toString() === path)
  integer(bytes,20,16*1024*1024,'Compressed bytes')
  integer(decodedBytes,0,128*1024*1024,'Expanded bytes')
  integer(crc32,0,0xffffffff,'CRC-32')
  assert.match(sha256,/^[a-f0-9]{64}$/)
  assert.match(headerHex,/^[a-f0-9]{20}$/)
  assert.ok(identity && typeof identity === 'object' && !Array.isArray(identity))
  const id = {}
  for (const key of FIELDS) {
    const item = identity[key], signed = key === 'mtimeNs' || key === 'ctimeNs'
    assert.ok(typeof item === 'string' && item.length <= 64 && (signed ? /^-?(?:0|[1-9][0-9]*)$/ : /^(?:0|[1-9][0-9]*)$/).test(item), 'Invalid source identity')
    id[key] = item
  }
  assert.equal(id.size,String(bytes))
  return Object.freeze({ path,bytes,sha256,identity:Object.freeze(id),headerHex,decodedBytes,crc32 })
}

// This function accepts only trusted synchronous parser/tree/fs ports.
// Current-tree reads may be provisional. Acceptance happens only after source
// preflight, same-FD decode/hash/identity checks, parser EOF, and source close.
// The caller still pins code/inputs around the complete operation; this does
// not provide an atomic snapshot or hostile-rename filesystem confinement.
export async function comparePinnedGzipTree(options, io = nodeFs) {
  assert.ok(options && typeof options === 'object' && !Array.isArray(options))
  const source = sourceSnapshot(options.source)
  const { Parser, arrayKey, expectedCount, maxExpandedBytes, createTree, timeoutMs = 300000 } = options
  assert.equal(typeof Parser,'function')
  assert.equal(typeof createTree,'function')
  assert.ok(!types.isAsyncFunction(createTree),'Async tree factories are unavailable')
  integer(expectedCount,0,300000,'Expected rows')
  integer(maxExpandedBytes,0,128*1024*1024,'Expanded byte cap')
  integer(timeoutMs,1,300000,'Decode timeout')
  assert.ok(source.decodedBytes <= maxExpandedBytes)
  const path = source.path
  assert.equal(io.realpathSync(path),path,'Source is not canonical')
  const before = io.lstatSync(path,{bigint:true}), uid = BigInt(process.getuid())
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === uid && (Number(before.mode)&0o022) === 0,'Source must be an owned non-writable regular file')
  const fd = io.openSync(path,nodeFs.constants.O_RDONLY|nodeFs.constants.O_NOFOLLOW|nodeFs.constants.O_NONBLOCK)
  const errors = []; let tree, rows = 0, result
  function guard() {
    assert.deepEqual(full(io.fstatSync(fd,{bigint:true})),source.identity,'Source FD identity changed')
    assert.deepEqual(full(io.lstatSync(path,{bigint:true})),source.identity,'Source path identity changed')
    assert.equal(io.realpathSync(path),path,'Source path became noncanonical')
  }
  function readExact(start,length) {
    integer(length,1,65536,'Source chunk size')
    assert.ok(start >= 0 && start + length <= source.bytes)
    const buffer = Buffer.alloc(length); let used = 0
    while (used < length) {
      guard()
      const n = io.readSync(fd,buffer,used,length-used,start+used)
      integer(n,1,length-used,'Source read bytes'); used += n
      guard()
    }
    return buffer
  }
  function eof() {
    guard()
    const buffer=Buffer.alloc(1),n=io.readSync(fd,buffer,0,1,source.bytes)
    assert.equal(n,0,'Source has bytes beyond its bound'); guard()
  }
  try {
    guard()
    const preflight=hash()
    for(let at=0;at<source.bytes;at+=65536)preflight.update(readExact(at,Math.min(65536,source.bytes-at)))
    eof()
    assert.equal(preflight.digest('hex'),source.sha256,'Source preflight SHA-256 differs')
    const header=readExact(0,10),footer=readExact(source.bytes-8,8)
    assert.equal(header.toString('hex'),source.headerHex)
    const frame=parseGzipFrame(header,footer,source.bytes)
    assert.equal(frame.decodedBytes,source.decodedBytes,'Expanded byte pin differs from gzip footer')
    assert.equal(frame.crc32,source.crc32,'CRC pin differs from gzip footer')
    const projector=createInventoryArrayProjector(Parser,{arrayKey,expectedCount,maxExpandedBytes,maxRowBytes:65536,maxDepth:64})
    // No current-root factory is invoked until the exact source has passed SHA.
    const created=sync(createTree())
    assert.ok(created && typeof created === 'object' && !Array.isArray(created))
    tree={}
    for(const name of ['consume','finish','verifyPostRead']){
      const method=created[name]
      assert.equal(typeof method,'function');assert.ok(!types.isAsyncFunction(method),'Async tree methods are unavailable')
      tree[name]=method.bind(created)
    }
    guard()
    const compressed=hash(),expanded=hash()
    function* chunks(){
      for(let at=0;at<source.bytes;at+=16384){
        const chunk=readExact(at,Math.min(16384,source.bytes-at))
        compressed.update(chunk);yield chunk
      }
      eof()
    }
    const decoded=await inflateSingleGzip(chunks(),{...frame,timeoutMs,onChunk(chunk){
      expanded.update(chunk)
      for(const row of projector.write(chunk)){sync(tree.consume(row));rows++}
    }})
    const projected=projector.finish()
    assert.equal(projected.rowCount,expectedCount);assert.equal(rows,expectedCount)
    assert.equal(compressed.digest('hex'),source.sha256,'Second source SHA-256 differs')
    guard()
    result=Object.freeze({compressedBytes:decoded.compressedBytes,decodedBytes:decoded.decodedBytes,
      compressedSha256:source.sha256,expandedSha256:expanded.digest('hex'),complete:true})
  } catch(error) { errors.push(error) }
  try { io.closeSync(fd) } catch(error) { errors.push(error) }
  if(errors.length === 1)throw errors[0]
  if(errors.length > 1)throw new AggregateError(errors,'Source verification and close failed',{cause:errors[0]})
  assert.deepEqual(full(io.lstatSync(path,{bigint:true})),source.identity,'Source changed after close')
  assert.equal(io.realpathSync(path),path)
  // Source and parser seals, including successful close, precede acceptance.
  sync(tree.finish())
  const verified=sync(tree.verifyPostRead())
  return Object.freeze({source:result,rows,tree:verified})
}
