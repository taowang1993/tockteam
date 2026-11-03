import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants, lstatSync, realpathSync, openSync, fstatSync, readSync, closeSync } from 'node:fs'
import vm from 'node:vm'
const base = '/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/'
const pins = [{"name":"package.json","bytes":551,"sha256":"fd84a394475582d3aca1da89b9d2dbb193ba7952da9f8c01a5a5474505185a29","identity":{"dev":"16777234","ino":"469489436","uid":"501","mode":"33188","size":"551","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369355473"}},{"name":"jsonparse.js","bytes":15570,"sha256":"8fee0da896c802ccc73d8f0db740625ad0dd6b403a7bc5c86f4afdd17ba8941e","identity":{"dev":"16777234","ino":"469489439","uid":"501","mode":"33188","size":"15570","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369711973"}}]
const full = stat => Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
function readPinned(pin) {
  const path=base+pin.name
  assert.equal(realpathSync(path),path)
  const before=lstatSync(path,{bigint:true})
  assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===BigInt(process.getuid())&&(Number(before.mode)&0o022)===0)
  assert.deepEqual(full(before),pin.identity); assert.ok(pin.bytes<=65536)
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),errors=[]
  let content
  try {
    assert.deepEqual(full(fstatSync(fd,{bigint:true})),pin.identity)
    const buffer=Buffer.alloc(pin.bytes+1);let used=0
    while(used<buffer.length){const n=readSync(fd,buffer,used,buffer.length-used,null);if(!n)break;used+=n}
    assert.equal(used,pin.bytes);content=buffer.subarray(0,used)
    assert.equal(createHash('sha256').update(content).digest('hex'),pin.sha256)
    assert.deepEqual(full(fstatSync(fd,{bigint:true})),pin.identity);assert.deepEqual(full(lstatSync(path,{bigint:true})),pin.identity)
  }catch(error){errors.push(error)}
  try{closeSync(fd)}catch(error){errors.push(error)}
  if(errors.length)throw new AggregateError(errors,'Pinned parser read failed')
  return content
}
export function loadPinnedJsonParser() {
  const manifest=JSON.parse(readPinned(pins.find(pin=>pin.name==='package.json')).toString('utf8'))
  assert.equal(manifest.name,'jsonparse');assert.equal(manifest.version,'1.3.1')
  const source=readPinned(pins.find(pin=>pin.name==='jsonparse.js')).toString('utf8')
  const module={exports:{}}
  new vm.Script(source,{filename:base+'jsonparse.js'}).runInNewContext({module,Buffer},{timeout:1000})
  assert.equal(typeof module.exports,'function')
  return module.exports
}
