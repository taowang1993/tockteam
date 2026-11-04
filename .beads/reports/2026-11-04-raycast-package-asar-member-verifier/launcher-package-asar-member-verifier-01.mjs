import { createHash } from 'node:crypto'
import { readPinnedFileSpan } from './launcher-package-pinned-span-reader-01.mjs'
import { normalizeAsarIntegrity } from './launcher-package-asar-integrity-declaration-01.mjs'

const CHUNK=65536,MAX_MEMBER=8388608
const ID_KEYS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const RANGE_KEYS=['start','endExclusive','bytes']
const own=(value,key)=>Object.hasOwn(value,key)
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)
  &&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)
const integer=value=>Number.isSafeInteger(value)&&value>=0&&!Object.is(value,-0)
function invalid(reason){throw new TypeError('Invalid ASAR member verification: '+reason)}
function exact(value,keys){
  if(!record(value)||Reflect.ownKeys(value).some(key=>!keys.includes(key))||!keys.every(key=>own(value,key)))invalid('request or range fields')
}
function mismatch(code,message){const error=new Error(message);error.code=code;throw error}

// Compares caller-bound member bytes and declarations; does not verify whole archive provenance.
export function verifyPinnedAsarMember(input){
  exact(input,['sourcePin','range','integrity','byteBudget','guardSource'])
  const proposed=input.sourcePin,requested=input.range,budget=input.byteBudget,guard=input.guardSource
  if(!integer(budget)||budget>MAX_MEMBER||typeof guard!=='function')invalid('aggregate member byte budget or trusted guard')
  exact(requested,RANGE_KEYS)
  if(!RANGE_KEYS.every(key=>integer(requested[key])))invalid('range counters')
  if(!record(proposed)||!['path','bytes','identity'].every(key=>own(proposed,key))||!integer(proposed.bytes)
    ||!record(proposed.identity)||!ID_KEYS.every(key=>own(proposed.identity,key)))invalid('source pin')
  if(BigInt(requested.endExclusive)-BigInt(requested.start)!==BigInt(requested.bytes)
    ||BigInt(requested.endExclusive)>BigInt(proposed.bytes))invalid('range outside source')
  if(requested.bytes>budget)invalid('aggregate member byte budget')
  const source=Object.freeze({path:proposed.path,bytes:proposed.bytes,
    ...(own(proposed,'sha256')?{sha256:proposed.sha256}:{}),
    identity:Object.freeze(Object.fromEntries(ID_KEYS.map(key=>[key,proposed.identity[key]])))})
  const memberRange=Object.freeze(Object.fromEntries(RANGE_KEYS.map(key=>[key,requested[key]])))
  const integrity=normalizeAsarIntegrity({memberBytes:memberRange.bytes,integrity:input.integrity})
  const global=createHash('sha256')
  let block=createHash('sha256'),blockBytes=0,verifiedBlocks=0
  let remaining=budget,consumedBytes=0,sourceSpanReads=0,readCalls=0
  function read(bytes){
    if(bytes>CHUNK||bytes>remaining||sourceSpanReads>=128&&memberRange.bytes!==0)invalid('aggregate read limit')
    const start=Number(BigInt(memberRange.start)+BigInt(consumedBytes))
    const range=Object.freeze({start,endExclusive:Number(BigInt(start)+BigInt(bytes)),bytes,mode:'retained',chunkBytes:CHUNK})
    const result=readPinnedFileSpan({sourcePin:source,range,byteBudget:remaining,guardSource:guard})
    if(result.bytes!==bytes||!Buffer.isBuffer(result.content)||result.content.length!==bytes
      ||result.content.buffer instanceof SharedArrayBuffer||result.sourceClosed!==true
      ||result.sourceIdentityMatched!==true||result.sourcePinDigestVerifiedByThisRead!==false
      ||result.expectedSpanDigestMatched!==null||!record(result.range)
      ||!Object.keys(range).every(key=>result.range[key]===range[key])
      ||!integer(result.readCalls)||result.readCalls>(bytes||0)||(bytes===0?result.readCalls!==0:result.readCalls===0))invalid('reader receipt')
    if(createHash('sha256').update(result.content).digest('hex')!==result.sha256)invalid('retained span digest')
    remaining-=result.bytes;consumedBytes+=result.bytes;sourceSpanReads++;readCalls+=result.readCalls
    return result.content
  }
  function finishBlock(){
    if(block.digest('hex')!==integrity.blocks[verifiedBlocks])mismatch('ERR_ASAR_MEMBER_BLOCK_DIGEST','ASAR member block digest mismatch at index '+verifiedBlocks)
    verifiedBlocks++;blockBytes=0;block=createHash('sha256')
  }
  if(memberRange.bytes===0){read(0);finishBlock()}
  while(consumedBytes<memberRange.bytes){
    const content=read(Math.min(CHUNK,memberRange.bytes-consumedBytes))
    global.update(content)
    for(let offset=0;offset<content.length;){
      const count=Math.min(content.length-offset,integrity.blockSize-blockBytes)
      block.update(content.subarray(offset,offset+count));offset+=count;blockBytes+=count
      if(blockBytes===integrity.blockSize)finishBlock()
    }
  }
  if(blockBytes>0)finishBlock()
  const sha256=global.digest('hex')
  if(sha256!==integrity.hash)mismatch('ERR_ASAR_MEMBER_DIGEST','ASAR member whole-range digest mismatch')
  if(consumedBytes!==memberRange.bytes||verifiedBlocks!==integrity.blocks.length)invalid('member accounting')
  return Object.freeze({memberRange,sha256,verifiedBlocks,consumedBytes,sourceSpanReads,readCalls,
    sourceReadsClosed:true,sourceIdentityMatched:true,memberDigestMatchesDeclaration:true,
    sourcePinDigestVerifiedByThisInspection:false})
}
