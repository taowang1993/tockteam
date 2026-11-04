import { createHash } from 'node:crypto'
import { readPinnedFileSpan } from './launcher-package-pinned-span-reader-01.mjs'
import { decodeAsarHeaderFrame } from './launcher-package-asar-header-frame-01.mjs'
import { decodeAsarHeaderJson } from './launcher-package-asar-header-json-01.mjs'
import { collectAsarEntryRows } from './launcher-package-asar-entry-rows-01.mjs'

const KEYS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const own=(value,key)=>Object.hasOwn(value,key)
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)
  &&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)
const integer=value=>Number.isSafeInteger(value)&&value>=0&&!Object.is(value,-0)
function invalid(reason){throw new TypeError('Invalid small ASAR header inspection: '+reason)}

// Header-range evidence only. Full archive SHA and atomic provenance remain unverified.
export function inspectPinnedSmallAsarHeader(input){
  if(!record(input)||Reflect.ownKeys(input).some(key=>!['sourcePin','byteBudget','guardSource'].includes(key))
    ||!['sourcePin','byteBudget','guardSource'].every(key=>own(input,key)))invalid('request fields')
  const proposed=input.sourcePin,budget=input.byteBudget,guard=input.guardSource
  if(!integer(budget)||budget<28||budget>65536||typeof guard!=='function')invalid('aggregate byte budget or trusted guard')
  if(!record(proposed)||!['path','bytes','identity'].every(key=>own(proposed,key))||!integer(proposed.bytes)||proposed.bytes<28
    ||!record(proposed.identity)||!KEYS.every(key=>own(proposed.identity,key)))invalid('source pin')
  const source=Object.freeze({path:proposed.path,bytes:proposed.bytes,
    ...(own(proposed,'sha256')?{sha256:proposed.sha256}:{}),
    identity:Object.freeze(Object.fromEntries(KEYS.map(key=>[key,proposed.identity[key]])))})
  let remaining=budget,consumedBytes=0,sourceSpanReads=0,readCalls=0
  const digest=createHash('sha256')
  function read(start,bytes){
    if(!integer(start)||!integer(bytes)||bytes>remaining||bytes>65536)invalid('aggregate read limit')
    const range=Object.freeze({start,endExclusive:start+bytes,bytes,mode:'retained',chunkBytes:65536})
    const result=readPinnedFileSpan({sourcePin:source,range,byteBudget:remaining,guardSource:guard})
    if(result.bytes!==bytes||!Buffer.isBuffer(result.content)||result.content.length!==bytes
      ||result.sourceClosed!==true||result.sourceIdentityMatched!==true||result.sourcePinDigestVerifiedByThisRead!==false)invalid('reader receipt')
    remaining-=result.bytes;consumedBytes+=result.bytes;sourceSpanReads++;readCalls+=result.readCalls
    digest.update(result.content)
    return result
  }
  const prefix=read(0,8),prologue=read(8,8)
  const frame=decodeAsarHeaderFrame({prefix:prefix.content,headerPrefix:prologue.content,archiveBytes:source.bytes})
  if(frame.dataStart>65536)invalid('total framed header retention limit')
  if(frame.dataStart>budget)invalid('aggregate framed header budget')
  const json=read(frame.jsonStart,frame.jsonBytes)
  const decoded=decodeAsarHeaderJson({content:json.content})
  if(frame.paddingBytes){
    const padding=read(frame.jsonEndExclusive,frame.paddingBytes)
    for(const byte of padding.content)if(byte!==0)invalid('nonzero string padding')
  }
  if(consumedBytes!==frame.dataStart)invalid('header byte accounting')
  const rows=collectAsarEntryRows({header:decoded.header,archiveBytes:source.bytes,headerSize:frame.headerSize})
  return Object.freeze({header:decoded.header,frame,entries:rows.entries,counts:rows.counts,rowSerializedBytes:rows.serializedBytes,
    headerRange:Object.freeze({start:0,endExclusive:frame.dataStart}),headerSha256:digest.digest('hex'),headerJsonSha256:json.sha256,
    consumedBytes,sourceSpanReads,readCalls,sourceReadsClosed:true,sourceIdentityMatched:true,sourcePinDigestVerifiedByThisInspection:false})
}
