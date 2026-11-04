import { readPinnedFileSpan } from './launcher-package-pinned-span-reader-01.mjs'

const ID_KEYS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const READER_KEYS=['bytes','sha256','content','sourceClosed','sourceIdentityMatched','expectedSpanDigestMatched','sourcePinDigestVerifiedByThisRead','range','readCalls','guardCalls']
const RANGE_KEYS=['start','endExclusive','bytes','mode','chunkBytes']
const own=(value,key)=>Object.hasOwn(value,key)
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)
  &&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)
const integer=value=>Number.isSafeInteger(value)&&value>=0&&!Object.is(value,-0)
const hex=value=>typeof value==='string'&&value.length===64&&/^[a-f0-9]{64}$/.test(value)
const exact=(value,keys)=>record(value)&&Reflect.ownKeys(value).length===keys.length&&keys.every(key=>own(value,key))
function invalid(reason){throw new TypeError('Invalid whole-file SHA256 check: '+reason)}

// A complete read matched the captured expected SHA; pin origin and atomic provenance are unverified.
export function verifyPinnedWholeFileSha256(input){
  if(!exact(input,['sourcePin','byteBudget','guardSource']))invalid('request fields')
  const proposed=input.sourcePin,budget=input.byteBudget,guard=input.guardSource
  if(!integer(budget)||budget>8388608||typeof guard!=='function')invalid('byte budget or trusted guard')
  if(!record(proposed)||!['path','bytes','sha256','identity'].every(key=>own(proposed,key))
    ||!integer(proposed.bytes)||!hex(proposed.sha256)||!record(proposed.identity)
    ||!ID_KEYS.every(key=>own(proposed.identity,key)))invalid('source pin')
  if(proposed.bytes>budget)invalid('complete file byte budget')
  const source=Object.freeze({path:proposed.path,bytes:proposed.bytes,sha256:proposed.sha256,
    identity:Object.freeze(Object.fromEntries(ID_KEYS.map(key=>[key,proposed.identity[key]])))})
  const range=Object.freeze({start:0,endExclusive:source.bytes,bytes:source.bytes,mode:'streamed-hash',chunkBytes:65536})
  const result=readPinnedFileSpan({sourcePin:source,range,byteBudget:budget,expectedSpanSha256:source.sha256,guardSource:guard})
  if(!exact(result,READER_KEYS)||!Object.isFrozen(result)||!exact(result.range,RANGE_KEYS)||!Object.isFrozen(result.range)
    ||!RANGE_KEYS.every(key=>result.range[key]===range[key])
    ||result.bytes!==source.bytes||result.sha256!==source.sha256||result.content!==null
    ||result.sourceClosed!==true||result.sourceIdentityMatched!==true||result.expectedSpanDigestMatched!==true
    ||result.sourcePinDigestVerifiedByThisRead!==false||!integer(result.readCalls)||result.readCalls>source.bytes
    ||(source.bytes===0?result.readCalls!==0:result.readCalls<Math.ceil(source.bytes/65536))
    ||result.guardCalls!==result.readCalls+4)invalid('whole-file reader receipt')
  return Object.freeze({range:Object.freeze({start:0,endExclusive:source.bytes,bytes:source.bytes}),
    bytes:result.bytes,sha256:result.sha256,content:null,readCalls:result.readCalls,
    sourceReadsClosed:true,sourceIdentityMatched:true,wholeFileSha256MatchedExpectedPin:true,
    sourceProvenanceVerified:false,atomicSnapshotAttested:false,completeInspectorAdmitted:false})
}
