import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
const fields=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
export const identity=stat=>Object.fromEntries(fields.map(key=>[key,String(stat[key])]))
export function fileCopyFixture(content=Buffer.alloc(65539,0x61)) {
 const uid=BigInt(process.getuid()),nodes=new Map(),fds=new Map(),closed=new Set(),synced=new Set(),events=[]
 let nextFd=10,maxRead=0
 function stat(ino,mode,size=0n){return{dev:1n,ino:BigInt(ino),uid,mode:BigInt(mode),size:BigInt(size),mtimeNs:1n,ctimeNs:1n,nlink:1n,
 isFile(){return (Number(this.mode)&0o170000)===0o100000},isDirectory(){return (Number(this.mode)&0o170000)===0o040000},isSymbolicLink(){return (Number(this.mode)&0o170000)===0o120000}}}
 const source='/fixture/source/input',parent='/fixture/output',target=parent+'/copy'
 nodes.set('/fixture/source',{stat:stat(1,0o40755)})
 nodes.set(source,{stat:stat(2,0o100664,content.length),content:Buffer.from(content)})
 nodes.set(parent,{stat:stat(3,0o40700)})
 const initial=identity(nodes.get(source).stat)
 function node(path){const value=nodes.get(path);if(!value){const error=new Error('Missing '+path);error.code='ENOENT';throw error}return value}
 const io={
 realpathSync(path){events.push(['realpath',path]);node(path);return path},
 lstatSync(path){events.push(['lstat',path]);return{...node(path).stat}},
 openSync(path,flags,mode){
  events.push(['open',path,flags,mode])
  if(flags&constants.O_CREAT){assert.ok(flags&constants.O_EXCL);assert.ok(!nodes.has(path));assert.equal(path,target)
   nodes.set(path,{stat:stat(4,0o100000|((mode??0)&0o700)),content:Buffer.alloc(0)})
   const p=node(parent).stat;p.size+=32n;p.mtimeNs++;p.ctimeNs++
  }else node(path)
  const fd=nextFd++;fds.set(fd,{path,at:0,flags});return fd
 },
 fstatSync(fd){assert.ok(fds.has(fd),'Descriptor is closed');return{...node(fds.get(fd).path).stat}},
 fchmodSync(fd,mode){const s=node(fds.get(fd).path).stat;s.mode=BigInt(0o100000|mode);s.ctimeNs++},
 readSync(fd,buffer,offset,length){events.push(['read',fd,length]);assert.ok(fds.has(fd));maxRead=Math.max(maxRead,length)
  const d=fds.get(fd),data=node(d.path).content,count=Math.min(length,data.length-d.at)
  data.copy(buffer,offset,d.at,d.at+count);d.at+=count;return count
 },
 writeSync(fd,buffer,offset,length){events.push(['write',fd,length]);assert.ok(fds.has(fd));const d=fds.get(fd),file=node(d.path),count=Math.min(length,8191)
  file.content=Buffer.concat([file.content,buffer.subarray(offset,offset+count)]);d.at+=count;file.stat.size=BigInt(file.content.length);file.stat.mtimeNs++;file.stat.ctimeNs++;return count
 },
 fsyncSync(fd){assert.ok(fds.has(fd));synced.add(fd)},
 closeSync(fd){events.push(['close',fd]);assert.ok(fds.has(fd));fds.delete(fd);closed.add(fd)}
 }
 const options={source:{path:source,bytes:content.length,sha256:createHash('sha256').update(content).digest('hex'),identity:initial},
 destination:{path:target,mode:0o100664,parentIdentity:identity(node(parent).stat)},
 guardSource(){assert.deepEqual(identity(node(source).stat),initial)},
 guardDestination(){assert.equal(Number(node(parent).stat.uid),process.getuid())}}
 return {options,io,nodes,fds,closed,synced,events,source,parent,target,content:Buffer.from(content),get maxRead(){return maxRead}}
}
