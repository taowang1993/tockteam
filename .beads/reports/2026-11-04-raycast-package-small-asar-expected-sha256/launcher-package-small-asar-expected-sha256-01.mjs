import { inspectPinnedSmallAsarMembers } from './launcher-package-small-asar-members-01.mjs'
import { verifyPinnedWholeFileSha256 } from './launcher-package-whole-file-sha256-01.mjs'

const ID_KEYS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const MEMBERS_KEYS=['headerInspection','members','memberSerializedBytes','unverifiedCounts','consumedBytes','headerBytes','memberBytes','sourceSpanReads','readCalls','plansBuiltFromInspectedHeader','plannedMemberContentsVerified','sourceReadsClosed','sourceIdentityMatched','sourcePinDigestVerifiedByThisInspection','completeInspectorAdmitted']
const WHOLE_KEYS=['range','bytes','sha256','content','readCalls','sourceReadsClosed','sourceIdentityMatched','wholeFileSha256MatchedExpectedPin','sourceProvenanceVerified','atomicSnapshotAttested','completeInspectorAdmitted']
const RANGE_KEYS=['start','endExclusive','bytes']
const UNVERIFIED_KEYS=['links','unpackedFiles','packedFilesUnderUnpackedDirectories']
const own=(value,key)=>Object.hasOwn(value,key)
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)
  &&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)
const integer=value=>Number.isSafeInteger(value)&&value>=0&&!Object.is(value,-0)
const hex=value=>typeof value==='string'&&value.length===64&&/^[a-f0-9]{64}$/.test(value)
const exact=(value,keys)=>record(value)&&Reflect.ownKeys(value).length===keys.length&&keys.every(key=>own(value,key))
function invalid(reason){throw new TypeError('Invalid small ASAR expected-SHA inspection: '+reason)}

// Both guarded views must succeed; the expected SHA does not authenticate its source or an atomic snapshot.
export function inspectPinnedSmallAsarWithExpectedSha256(input){
  if(!exact(input,['sourcePin','byteBudget','guardSource']))invalid('request fields')
  const proposed=input.sourcePin,budget=input.byteBudget,guard=input.guardSource
  if(!integer(budget)||budget<56||budget>8388608||typeof guard!=='function')invalid('aggregate byte budget or trusted guard')
  if(!record(proposed)||!['path','bytes','sha256','identity'].every(key=>own(proposed,key))
    ||!integer(proposed.bytes)||proposed.bytes<28||!hex(proposed.sha256)||!record(proposed.identity)
    ||!ID_KEYS.every(key=>own(proposed.identity,key)))invalid('source pin')
  const source=Object.freeze({path:proposed.path,bytes:proposed.bytes,sha256:proposed.sha256,
    identity:Object.freeze(Object.fromEntries(ID_KEYS.map(key=>[key,proposed.identity[key]])))})
  if(BigInt(source.bytes)+28n>BigInt(budget))invalid('complete-file pass reservation')
  const memberBudget=budget-source.bytes
  const membersInspection=inspectPinnedSmallAsarMembers({sourcePin:source,byteBudget:memberBudget,guardSource:guard})
  const m=membersInspection
  if(!exact(m,MEMBERS_KEYS)||!Object.isFrozen(m)
    ||!Array.isArray(m.members)||!Object.isFrozen(m.members)||m.members.length>128
    ||!record(m.headerInspection)||!Object.isFrozen(m.headerInspection)
    ||!exact(m.unverifiedCounts,UNVERIFIED_KEYS)||!Object.isFrozen(m.unverifiedCounts)
    ||!UNVERIFIED_KEYS.every(key=>integer(m.unverifiedCounts[key]))
    ||!integer(m.consumedBytes)||m.consumedBytes<28||m.consumedBytes>memberBudget
    ||!integer(m.headerBytes)||m.headerBytes<28||m.headerBytes>Math.min(memberBudget,65536)
    ||m.headerBytes!==m.headerInspection.consumedBytes||!integer(m.memberBytes)
    ||m.headerBytes+m.memberBytes!==m.consumedBytes
    ||!integer(m.memberSerializedBytes)||m.memberSerializedBytes<2||m.memberSerializedBytes>65536
    ||!integer(m.sourceSpanReads)||m.sourceSpanReads<3
    ||!integer(m.readCalls)||m.readCalls<3||m.readCalls>m.consumedBytes
    ||m.plansBuiltFromInspectedHeader!==true||m.plannedMemberContentsVerified!==true
    ||m.sourceReadsClosed!==true||m.sourceIdentityMatched!==true
    ||m.sourcePinDigestVerifiedByThisInspection!==false||m.completeInspectorAdmitted!==false)invalid('member inspection receipt')
  const remaining=budget-m.consumedBytes
  if(!integer(remaining)||remaining<source.bytes)invalid('remaining complete-file budget')
  const wholeFileCheck=verifyPinnedWholeFileSha256({sourcePin:source,byteBudget:remaining,guardSource:guard})
  const w=wholeFileCheck
  if(!exact(w,WHOLE_KEYS)||!Object.isFrozen(w)||!exact(w.range,RANGE_KEYS)||!Object.isFrozen(w.range)
    ||w.range.start!==0||w.range.endExclusive!==source.bytes||w.range.bytes!==source.bytes
    ||w.bytes!==source.bytes||w.sha256!==source.sha256||w.content!==null
    ||!integer(w.readCalls)||w.readCalls<Math.ceil(source.bytes/65536)||w.readCalls>source.bytes
    ||w.sourceReadsClosed!==true||w.sourceIdentityMatched!==true||w.wholeFileSha256MatchedExpectedPin!==true
    ||w.sourceProvenanceVerified!==false||w.atomicSnapshotAttested!==false||w.completeInspectorAdmitted!==false)invalid('complete-file receipt')
  const consumedBytes=m.consumedBytes+w.bytes,readCalls=m.readCalls+w.readCalls,sourceSpanReads=m.sourceSpanReads+1
  if(!integer(consumedBytes)||consumedBytes>budget||!integer(readCalls)||!integer(sourceSpanReads))invalid('combined accounting')
  return Object.freeze({membersInspection,wholeFileCheck,consumedBytes,readCalls,sourceSpanReads,
    wholeFileSha256MatchedExpectedPin:true,plannedMemberContentsVerified:true,sourceReadsClosed:true,
    sourceIdentityMatched:true,sourceProvenanceVerified:false,atomicSnapshotAttested:false,completeInspectorAdmitted:false})
}
