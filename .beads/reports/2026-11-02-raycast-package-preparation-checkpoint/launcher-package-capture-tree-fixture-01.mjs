import { createHash } from 'node:crypto'
const keys=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const uid=String(process.getuid())
export function captureFixture(){
 const entries=new Map(),events=[]
 const id=(ino,mode,size)=>Object.fromEntries(keys.map(key=>[key,String({dev:1,ino,uid,mode,size,mtimeNs:1,ctimeNs:1}[key])]))
 entries.set('tool',{identity:id(1,0o40755,0),names:['item']})
 entries.set('tool/item',{identity:id(2,0o100644,3),content:Buffer.from('abc')})
 const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
 const ports={
  stat(path){events.push(['stat',path]);if(!entries.has(path))throw new Error('No entry '+path);return{...entries.get(path).identity}},
  names(path,maxCount,maxBytes){
   events.push(['names',path]);const names=[...entries.get(path).names]
   if(names.length>maxCount||names.reduce((n,s)=>n+Buffer.byteLength(s),0)>maxBytes)throw new Error('Directory budget exceeded')
   return{names,complete:true}
  },
  readLink(path){events.push(['link',path]);return entries.get(path).target},
  hashFile(path,bytes,identity){events.push(['hash',path]);const entry=entries.get(path);return{sha256:digest(entry.content),identity:{...entry.identity}}}
 }
 return{entries,events,ports,options:{root:'tool',uid:process.getuid()},digest}
}
