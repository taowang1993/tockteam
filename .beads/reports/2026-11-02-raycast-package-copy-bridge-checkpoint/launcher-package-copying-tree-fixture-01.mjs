import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
export function copyingTreeFixture() {
 const sha=value=>createHash('sha256').update(value).digest('hex'),uid=String(process.getuid()),root='tree'
 const rows=[
  {path:root,directory:true,mode:0o40755},
  {path:root+'/data',bytes:1,sha256:sha('x'),mode:0o100644},
  {path:root+'/empty',directory:true,mode:0o40755},
  {path:root+'/link',symlink:'data',mode:0o120755}
 ]
 const ids=new Map(rows.map((row,i)=>[row.path,{dev:'1',ino:String(i+1),uid,mode:String(row.mode),size:String(row.bytes??0),mtimeNs:'1',ctimeNs:'1'}]))
 const names=new Map([[root,['data','empty','link']],[root+'/empty',[]]]),readPaths=[],writes=[],finishes=[]
 const source={
  stat(path){readPaths.push(path);assert.ok(ids.has(path),'No unknown path stat');return{...ids.get(path)}},
  names(path){assert.ok(names.has(path));return{names:[...names.get(path)],complete:true}},
  readLink(path){assert.equal(path,root+'/link');return'data'},
  hashFile(path){assert.equal(path,root+'/data');return{sha256:sha('x'),identity:{...ids.get(path)}}}
 }
 const copy={
  directory(row){writes.push({kind:'directory',row:{...row}})},
  file(row,id){writes.push({kind:'file',row:{...row},identity:{...id}});return{provisional:true,source:{sha256:sha('x'),identity:{...id}}}},
  symlink(row){writes.push({kind:'symlink',row:{...row}})},
  finish(){finishes.push('finish')}
 }
 const options={root,uid:Number(uid),expectedEntries:4,expectedFiles:1,expectedDirectories:2,expectedSymlinks:1,expectedFileBytes:1}
 return{source,copy,options,rows,ids,names,readPaths,writes,finishes}
}
