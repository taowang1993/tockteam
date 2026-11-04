const EMPTY_SHA256='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
const own=(value,key)=>Object.hasOwn(value,key)
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)
  &&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)
const integer=value=>Number.isSafeInteger(value)&&value>=0&&!Object.is(value,-0)
const hex=value=>typeof value==='string'&&value.length===64&&/^[a-f0-9]{64}$/.test(value)
function invalid(reason){throw new TypeError('Invalid ASAR integrity declaration: '+reason)}
function fields(value,keys){
  if(!record(value)||Reflect.ownKeys(value).some(key=>!keys.includes(key))||!keys.every(key=>own(value,key)))invalid('record fields')
}

// Normalize declarations only; no member content is read or cryptographically verified.
export function normalizeAsarIntegrity(input){
  fields(input,['memberBytes','integrity'])
  const memberBytes=input.memberBytes,declared=input.integrity
  if(!integer(memberBytes))invalid('member byte count')
  fields(declared,['algorithm','hash','blockSize','blocks'])
  const {algorithm,hash,blockSize,blocks}=declared
  if(algorithm!=='SHA256'||!hex(hash)||!integer(blockSize)||blockSize===0)invalid('algorithm, hash or block size')
  const required=memberBytes===0?1n:(BigInt(memberBytes)+BigInt(blockSize)-1n)/BigInt(blockSize)
  if(required>1024n)invalid('block count limit')
  const count=Number(required)
  if(!Array.isArray(blocks)||Object.getPrototypeOf(blocks)!==Array.prototype||blocks.length!==count)invalid('block list shape or count')
  const encodedBytes=JSON.stringify({algorithm:'SHA256',hash,blockSize,blocks:[]}).length+67*count-1
  if(encodedBytes>65536)invalid('serialized declaration limit')
  for(let index=0;index<count;index++)if(!own(blocks,index)||!hex(blocks[index]))invalid('block digest')
  if(memberBytes===0&&(hash!==EMPTY_SHA256||blocks[0]!==EMPTY_SHA256))invalid('empty member consistency')
  if(count===1&&hash!==blocks[0])invalid('single-block consistency')
  const copied=[]
  for(let index=0;index<count;index++)copied.push(blocks[index])
  return Object.freeze({algorithm:'SHA256',hash,blockSize,blocks:Object.freeze(copied)})
}
