import { collectAsarEntryRows } from './launcher-package-asar-entry-rows-01.mjs'
import { normalizeAsarIntegrity } from './launcher-package-asar-integrity-declaration-01.mjs'

const own=(value,key)=>Object.hasOwn(value,key)
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)
  &&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)
function invalid(reason){throw new TypeError('Invalid ASAR packed integrity plan: '+reason)}

// Header association is to supplied metadata only; member bytes and provenance remain unverified.
export function planPackedAsarIntegrity(input){
  const keys=['header','archiveBytes','headerSize']
  if(!record(input)||Reflect.ownKeys(input).some(key=>!keys.includes(key))||!keys.every(key=>own(input,key)))invalid('request fields')
  const {header,archiveBytes,headerSize}=input
  const rows=collectAsarEntryRows({header,archiveBytes,headerSize}),plans=[]
  const unverifiedCounts={links:rows.counts.links,unpackedFiles:rows.counts.unpackedFiles,packedFilesUnderUnpackedDirectories:0}
  let serializedPlanBytes=2
  for(const row of rows.entries){
    if(row.kind!=='file'||row.unpacked)continue
    let node=header,unpackedAncestor=false
    for(const part of row.path.split('/')){
      if(!record(node)||!own(node,'files')||!record(node.files)||!own(node.files,part))invalid('own header path association')
      if(own(node,'unpacked')&&node.unpacked===true)unpackedAncestor=true
      node=node.files[part]
    }
    if(unpackedAncestor){unverifiedCounts.packedFilesUnderUnpackedDirectories++;continue}
    if(!record(node)||!own(node,'integrity'))invalid('required own integrity declaration')
    const integrity=normalizeAsarIntegrity({memberBytes:row.size,integrity:node.integrity})
    const range=Object.freeze({start:row.span.start,endExclusive:row.span.endExclusive,bytes:row.span.bytes})
    const baseBytes=Buffer.byteLength(JSON.stringify({path:row.path,range,integrity:null}))
    const candidateBytes=baseBytes+JSON.stringify(integrity).length-4
    const next=serializedPlanBytes+candidateBytes+(plans.length?1:0)
    if(next>65536)invalid('serialized plan array limit')
    plans.push(Object.freeze({path:row.path,range,integrity}));serializedPlanBytes=next
  }
  if(plans.length+unverifiedCounts.unpackedFiles+unverifiedCounts.packedFilesUnderUnpackedDirectories!==rows.counts.files)invalid('file accounting')
  return Object.freeze({plans:Object.freeze(plans),counts:rows.counts,serializedPlanBytes,
    unverifiedCounts:Object.freeze(unverifiedCounts),memberContentsVerified:false,
    sourceProvenanceVerified:false,completeInspectorAdmitted:false})
}
