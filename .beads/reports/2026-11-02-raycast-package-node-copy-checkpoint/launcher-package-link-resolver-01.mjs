import assert from 'node:assert/strict'
import { posix } from 'node:path'
import { types } from 'node:util'

export const LITERAL_LINK_LIMITS=Object.freeze({pathBytes:4096,pathDepth:64,expansions:64})
const size=value=>Buffer.byteLength(value)
function text(value,label) {
 assert.ok(typeof value==='string'&&value.length>0&&size(value)<=LITERAL_LINK_LIMITS.pathBytes&&!value.includes('\0')
  &&Buffer.from(value).toString()===value,'Invalid '+label)
 return value
}
function relative(value,label) {
 text(value,label)
 assert.ok(!posix.isAbsolute(value)&&value.split('/').every(part=>part&&part!=='.'&&part!=='..'),'Invalid normalized '+label)
 assert.ok(value.split('/').length<=LITERAL_LINK_LIMITS.pathDepth,'Path depth exceeds its bound')
 return value
}
function synchronous(value) {
 if(value&&typeof value.then==='function'){Promise.resolve(value).catch(()=>{});throw new Error('Link lookup must return synchronously')}
 return value
}

// Pure metadata resolver; it never follows a filesystem link. The caller must
// supply the COMPLETE authenticated link namespace: null means not a symlink,
// {pending:true} means its target is not loaded, and {target:string} supplies
// the authenticated literal target. True-directory parents and leading-only
// '..' targets make normalization safe before expanding the next known link.
// Resolving a path here does not prove that a target exists or is usable.
export function resolveLiteralLink(options) {
 assert.ok(options&&typeof options==='object')
 const root=relative(options.root,'root'),sourcePath=relative(options.path,'source path'),initialTarget=options.target,lookup=options.lookup
 assert.ok(sourcePath.startsWith(root+'/'),'Source link is outside the fixed root')
 assert.equal(typeof lookup,'function');assert.ok(!types.isAsyncFunction(lookup),'Link lookup must be synchronous')
 const inside=path=>path===root||path.startsWith(root+'/')
 function targetPath(link,target) {
  text(target,'link target');assert.ok(!posix.isAbsolute(target),'Absolute link target is unavailable')
  let named=false
  for(const part of target.split('/')) {
   if(part==='..')assert.ok(!named,'A parent component follows an ordinary target name')
   else if(part!==''&&part!=='.')named=true
  }
  const path=posix.normalize(posix.dirname(link)+'/'+target)
  assert.ok(inside(path),'Link target escapes the fixed root')
  return path
 }
 let path=targetPath(sourcePath,initialTarget),expansions=0
 const visited=new Set(),result=(status,extra={})=>Object.freeze({status,...extra,expansions})
 while(true) {
  if(size(path)>LITERAL_LINK_LIMITS.pathBytes)return result('limit',{reason:'path-bytes'})
  const parts=path.split('/')
  if(parts.length>LITERAL_LINK_LIMITS.pathDepth)return result('limit',{reason:'path-depth'})
  if(visited.has(path))return result('cycle',{path})
  visited.add(path)
  let expanded=false
  for(let count=root.split('/').length+1;count<=parts.length;count++) {
   const prefix=parts.slice(0,count).join('/'),entry=synchronous(lookup(prefix))
   if(entry===null)continue
   assert.ok(entry&&typeof entry==='object'&&!Array.isArray(entry),'Invalid link lookup result')
   if(expansions===LITERAL_LINK_LIMITS.expansions)return result('limit',{reason:'expansions'})
   if(Object.hasOwn(entry,'pending')) {
    assert.deepEqual(Object.keys(entry),['pending']);assert.equal(entry.pending,true)
    return result('needs-target',{path,linkPath:prefix})
   }
   assert.deepEqual(Object.keys(entry),['target'])
   const target=targetPath(prefix,entry.target),suffix=parts.slice(count).join('/')
   path=suffix?target+'/'+suffix:target
   assert.ok(inside(path),'Expanded link path escapes the fixed root')
   expansions++;expanded=true;break
  }
  if(!expanded)return result('resolved',{path})
 }
}
