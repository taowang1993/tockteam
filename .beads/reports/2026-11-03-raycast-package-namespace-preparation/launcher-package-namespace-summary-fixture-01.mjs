const ROOT='package';
const ID_FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'];
function statRow(kind,ino,size,mode,mtimeNs) {
  const row={dev:'1',ino:String(ino),uid:'501',mode:String(mode),size:String(size),mtimeNs:String(mtimeNs),ctimeNs:String(mtimeNs)};
  return row;
}
export function createNamespaceSummaryFixture() {
  const nodes=new Map();
  const add=(path,kind,ino,size,mode,mtimeNs,target)=>nodes.set(path,{path,kind,identity:statRow(kind,ino,size,mode,mtimeNs),names:[],complete:true,target});
  add(ROOT,'directory',1,64,0o40755,1000);
  add(ROOT+'/empty','file',2,0,0o100644,1001);
  add(ROOT+'/link','symlink',3,14,0o120777,1002,'./sub/blob.bin');
  add(ROOT+'/sub','directory',4,32,0o40755,1003);
  add(ROOT+'/μ.txt','file',5,6,0o100644,1004);
  add(ROOT+'/sub/blob.bin','file',6,4096,0o100644,1005);
  nodes.get(ROOT).names=['empty','link','sub','μ.txt'];
  nodes.get(ROOT+'/sub').names=['blob.bin'];
  const events=[],statCalls=new Map(),namesCalls=new Map();
  const hooks={stat:null,names:null,readLink:null};
  const plainPorts={
    stat(path){events.push(['stat',path]);const n=nodes.get(path);if(!n)throw Object.assign(new Error('ENOENT '+path),{code:'ENOENT'});const count=(statCalls.get(path)||0)+1;statCalls.set(path,count);const value={...n.identity};return hooks.stat?hooks.stat(path,count,value,n):value;},
    names(path,maxCount,maxUtf8Bytes){events.push(['names',path,maxCount,maxUtf8Bytes]);const n=nodes.get(path);if(!n||n.kind!=='directory')throw new Error('Not a fixture directory');const count=(namesCalls.get(path)||0)+1;namesCalls.set(path,count);const names=n.names.slice();if(hooks.names)return hooks.names(path,count,names,n);const utf8=names.reduce((sum,x)=>sum+Buffer.byteLength(x,'utf8'),0);if(names.length>maxCount||utf8>maxUtf8Bytes)throw new Error('Fixture names exceed caller bound');return{names,complete:n.complete};},
    readLink(path){events.push(['readLink',path]);const n=nodes.get(path);if(!n||n.kind!=='symlink')throw new Error('Not a fixture symlink');return hooks.readLink?hooks.readLink(path,n.target,n):n.target;},
  };
  const ports=new Proxy(plainPorts,{get(target,key,receiver){if(key==='hashFile')throw new Error('Payload access is forbidden');return Reflect.get(target,key,receiver);}});
  return {
    root:ROOT,uid:501,identity:Object.fromEntries(ID_FIELDS.map(k=>[k,nodes.get(ROOT).identity[k]])),ports,nodes,events,statCalls,namesCalls,hooks,
    setIdentity(path,patch){const n=nodes.get(path);if(!n)throw new Error('Unknown fixture path');Object.assign(n.identity,patch);},
    setNames(path,names,complete=true){const n=nodes.get(path);if(!n)throw new Error('Unknown fixture path');n.names=names;n.complete=complete;},
    setLink(path,target){const n=nodes.get(path);if(!n||n.kind!=='symlink')throw new Error('Unknown fixture symlink');n.target=target;n.identity.size=String(Buffer.byteLength(target));},
    addDirectory(path,ino){nodes.set(path,{path,kind:'directory',identity:statRow('directory',ino,32,0o40755,2000+ino),names:[],complete:true});},
    expectedOptions(overrides={}){return{root:ROOT,uid:501,expectedRootIdentity:{...this.identity},...overrides};},
  };
}
