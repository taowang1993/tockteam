import { inspectPinnedSmallAsarHeader } from './launcher-package-small-asar-header-01.mjs'
import { planPackedAsarIntegrity } from './launcher-package-asar-packed-integrity-plan-01.mjs'
import { verifyPinnedAsarMember } from './launcher-package-asar-member-verifier-01.mjs'

const ID_KEYS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const RANGE_KEYS=['start','endExclusive','bytes']
const MEMBER_KEYS=['memberRange','sha256','verifiedBlocks','consumedBytes','sourceSpanReads','readCalls','sourceReadsClosed','sourceIdentityMatched','memberDigestMatchesDeclaration','sourcePinDigestVerifiedByThisInspection']
const COUNT_KEYS=['directories','files','links','packedFiles','unpackedFiles']
const own=(value,key)=>Object.hasOwn(value,key)
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)
  &&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)
const integer=value=>Number.isSafeInteger(value)&&value>=0&&!Object.is(value,-0)
const hex=value=>typeof value==='string'&&value.length===64&&/^[a-f0-9]{64}$/.test(value)
function invalid(reason){throw new TypeError('Invalid small ASAR member inspection: '+reason)}
function exact(value,keys){return record(value)&&Reflect.ownKeys(value).length===keys.length&&keys.every(key=>own(value,key))}
function memberReport(path,result){
  return Object.freeze({path,memberRange:result.memberRange,sha256:result.sha256,verifiedBlocks:result.verifiedBlocks,
    consumedBytes:result.consumedBytes,sourceSpanReads:result.sourceSpanReads,readCalls:result.readCalls,
    sourceReadsClosed:true,sourceIdentityMatched:true,memberDigestMatchesDeclaration:true,
    sourcePinDigestVerifiedByThisInspection:false})
}

// Individually guarded reads bind plans to inspected header metadata, not an atomic archive witness.
export function inspectPinnedSmallAsarMembers(input){
  if(!exact(input,['sourcePin','byteBudget','guardSource']))invalid('request fields')
  const proposed=input.sourcePin,budget=input.byteBudget,guard=input.guardSource
  if(!integer(budget)||budget<28||budget>8388608||typeof guard!=='function')invalid('aggregate byte budget or trusted guard')
  if(!record(proposed)||!['path','bytes','identity'].every(key=>own(proposed,key))||!integer(proposed.bytes)||proposed.bytes<28
    ||!record(proposed.identity)||!ID_KEYS.every(key=>own(proposed.identity,key)))invalid('source pin')
  const source=Object.freeze({path:proposed.path,bytes:proposed.bytes,
    ...(own(proposed,'sha256')?{sha256:proposed.sha256}:{}),
    identity:Object.freeze(Object.fromEntries(ID_KEYS.map(key=>[key,proposed.identity[key]])))})
  const headerInspection=inspectPinnedSmallAsarHeader({sourcePin:source,byteBudget:Math.min(budget,65536),guardSource:guard})
  if(!record(headerInspection)||!record(headerInspection.frame)||!record(headerInspection.headerRange)
    ||headerInspection.sourceReadsClosed!==true||headerInspection.sourceIdentityMatched!==true
    ||headerInspection.sourcePinDigestVerifiedByThisInspection!==false
    ||!integer(headerInspection.consumedBytes)||headerInspection.consumedBytes<28
    ||headerInspection.consumedBytes>Math.min(budget,65536)
    ||headerInspection.headerRange.start!==0||headerInspection.headerRange.endExclusive!==headerInspection.consumedBytes
    ||headerInspection.frame.dataStart!==headerInspection.consumedBytes
    ||!hex(headerInspection.headerSha256)||!hex(headerInspection.headerJsonSha256)
    ||!integer(headerInspection.sourceSpanReads)||headerInspection.sourceSpanReads<3||headerInspection.sourceSpanReads>4
    ||!integer(headerInspection.readCalls)||headerInspection.readCalls<headerInspection.sourceSpanReads
    ||headerInspection.readCalls>headerInspection.consumedBytes
    ||![headerInspection,headerInspection.header,headerInspection.frame,headerInspection.entries,headerInspection.counts,headerInspection.headerRange].every(value=>value!==null&&typeof value==='object'&&Object.isFrozen(value)))invalid('header receipt')
  const plan=planPackedAsarIntegrity({header:headerInspection.header,archiveBytes:source.bytes,headerSize:headerInspection.frame.headerSize})
  if(plan.memberContentsVerified!==false||plan.sourceProvenanceVerified!==false||plan.completeInspectorAdmitted!==false
    ||!COUNT_KEYS.every(key=>plan.counts[key]===headerInspection.counts[key]))invalid('header and plan accounting')
  if(plan.plans.length>128)invalid('member count limit')
  const headerBytes=headerInspection.consumedBytes
  let remaining=budget-headerBytes
  const plannedBytes=plan.plans.reduce((sum,item)=>sum+BigInt(item.range.bytes),0n)
  if(plannedBytes>BigInt(remaining))invalid('aggregate planned member budget')
  let reportUpperBound=2
  for(const item of plan.plans){
    const skeleton=memberReport(item.path,{memberRange:item.range,sha256:item.integrity.hash,
      verifiedBlocks:item.integrity.blocks.length,consumedBytes:item.range.bytes,sourceSpanReads:128,readCalls:item.range.bytes})
    reportUpperBound+=Buffer.byteLength(JSON.stringify(skeleton))+(reportUpperBound===2?0:1)
    if(reportUpperBound>65536)invalid('member report array limit')
  }
  const members=[]
  let memberSerializedBytes=2,memberBytes=0,sourceSpanReads=headerInspection.sourceSpanReads,readCalls=headerInspection.readCalls
  for(const item of plan.plans){
    const result=verifyPinnedAsarMember({sourcePin:source,range:item.range,integrity:item.integrity,byteBudget:remaining,guardSource:guard})
    if(!exact(result,MEMBER_KEYS)||!exact(result.memberRange,RANGE_KEYS)
      ||!RANGE_KEYS.every(key=>result.memberRange[key]===item.range[key])
      ||!Object.isFrozen(result)||!Object.isFrozen(result.memberRange)
      ||!hex(result.sha256)||result.sha256!==item.integrity.hash||result.verifiedBlocks!==item.integrity.blocks.length
      ||result.consumedBytes!==item.range.bytes||result.consumedBytes>remaining
      ||result.sourceSpanReads!==Math.max(1,Math.ceil(item.range.bytes/65536))
      ||!integer(result.readCalls)||result.readCalls>item.range.bytes
      ||(item.range.bytes===0?result.readCalls!==0:result.readCalls<result.sourceSpanReads)
      ||result.sourceReadsClosed!==true||result.sourceIdentityMatched!==true
      ||result.memberDigestMatchesDeclaration!==true||result.sourcePinDigestVerifiedByThisInspection!==false)invalid('member receipt')
    const report=memberReport(item.path,result)
    const next=memberSerializedBytes+Buffer.byteLength(JSON.stringify(report))+(members.length?1:0)
    if(next>reportUpperBound||next>65536)invalid('actual member report array limit')
    members.push(report);memberSerializedBytes=next;remaining-=result.consumedBytes;memberBytes+=result.consumedBytes
    sourceSpanReads+=result.sourceSpanReads;readCalls+=result.readCalls
  }
  if(BigInt(memberBytes)!==plannedBytes||members.length!==plan.plans.length||headerBytes+memberBytes>budget)invalid('final byte accounting')
  return Object.freeze({headerInspection,members:Object.freeze(members),memberSerializedBytes,unverifiedCounts:plan.unverifiedCounts,
    consumedBytes:headerBytes+memberBytes,headerBytes,memberBytes,sourceSpanReads,readCalls,
    plansBuiltFromInspectedHeader:true,plannedMemberContentsVerified:true,sourceReadsClosed:true,
    sourceIdentityMatched:true,sourcePinDigestVerifiedByThisInspection:false,completeInspectorAdmitted:false})
}
