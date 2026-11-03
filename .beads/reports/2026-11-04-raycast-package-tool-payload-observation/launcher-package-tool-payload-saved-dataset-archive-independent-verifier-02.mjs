import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createGunzip } from 'node:zlib';

const WORK='/Users/taowang/Documents/Codex/2026-10-31/read/work';
const OUT=path.join(WORK,'launcher-package-tool-payload-saved-dataset-archive-independent-01.json');
const CAP=65536;
const GZIP_BYTES=485670;
const GZIP_SHA='788bb1c43a0e9d0dea06006e10ddbf34c8bdf31d4a8284de4b8916378f73eee3';
const RAW_BYTES=2493329;
const RAW_SHA='07732216ad6bf5aa031dc6cc7837c07ca761d54afb9ebc7aeaebeead2395b47d';
const INDEX={name:'launcher-package-tool-payload-candidate-02-gzip-index-01.json',bytes:5898,sha256:'4fb8b412ea88bd37875cf6faaf9cb407e34713e925e881876f7d64c44c9e6b7f',identity:{dev:'16777234',ino:'521940602',uid:'501',mode:'33152',size:'5898',mtimeNs:'1793732903433528601',ctimeNs:'1793732903433528601'}};
const ROUND={name:'launcher-package-tool-payload-candidate-02-gzip-roundtrip-01.json',bytes:5483,sha256:'fe6c74785a7f6cb4648364069ea2b5f213ea8131a6bce8a51e0547edc5283daf',identity:{dev:'16777234',ino:'521940603',uid:'501',mode:'33152',size:'5483',mtimeNs:'1793732903437406561',ctimeNs:'1793732903437406561'}};
const FAILURES=[
{name:'launcher-package-tool-payload-saved-dataset-archive-independent-startup-failure-01.json',bytes:1474,sha256:'1ac150cff1ca05af37e82dcff2572f25ad020fd81989cac304b18c682ec75734',identity:{dev:'16777234',ino:'521940715',uid:'501',mode:'33152',size:'1474',mtimeNs:'1793733107876647042',ctimeNs:'1793733107876647042'}},
{name:'launcher-package-tool-payload-saved-dataset-archive-independent-schema-failure-01.json',bytes:1261,sha256:'853af7f3068f3d73d4c12943b76f6e3ed85c225dd0ff898d4a793524b7053fbb',identity:{dev:'16777234',ino:'521940754',uid:'501',mode:'33152',size:'1261',mtimeNs:'1793733191999186342',ctimeNs:'1793733191999186342'}}
];
const ident=s=>({dev:String(s.dev),ino:String(s.ino),uid:String(s.uid),mode:String(s.mode),size:String(s.size),mtimeNs:String(s.mtimeNs),ctimeNs:String(s.ctimeNs)});
const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function closeChecked(fd,label){fs.closeSync(fd);try{fs.fstatSync(fd);throw Error('descriptor remained open: '+label)}catch(e){if(e.code!=='EBADF')throw e}}
function readSmall(p,pin){
 const parent=path.dirname(p),parent0=fs.lstatSync(parent,{bigint:true}),before=fs.lstatSync(p,{bigint:true});
 if(!before.isFile()||before.isSymbolicLink()||before.size===0n||before.size>BigInt(CAP)||before.size!==BigInt(pin.bytes)||!eq(ident(before),pin.identity))throw Error('bounded pin/stat rejected: '+p);
 const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|(fs.constants.O_NONBLOCK||0));let bytes;
 try{const opened=fs.fstatSync(fd,{bigint:true});if(!opened.isFile()||!eq(ident(opened),ident(before)))throw Error('pre-read F7 mismatch: '+p);
  const chunks=[];let total=0;for(;;){const b=Buffer.alloc(8192),n=fs.readSync(fd,b,0,Math.min(b.length,CAP+1-total),null);if(!n)break;chunks.push(b.subarray(0,n));total+=n;if(total>CAP)throw Error('bounded read exceeded: '+p)}
  bytes=Buffer.concat(chunks);if(bytes.length!==pin.bytes||!eq(ident(fs.fstatSync(fd,{bigint:true})),ident(opened)))throw Error('exact EOF/post-FD mismatch: '+p)
 }finally{closeChecked(fd,p)}
 if(!eq(ident(fs.lstatSync(p,{bigint:true})),ident(before))||!eq(ident(fs.lstatSync(parent,{bigint:true})),ident(parent0)))throw Error('post-path/parent F7 mismatch: '+p);
 const sha=crypto.createHash('sha256').update(bytes).digest('hex');if(sha!==pin.sha256)throw Error('pinned hash mismatch: '+p);
 return {bytes,sha256:sha,identity:ident(before),object:JSON.parse(bytes.toString('utf8'))}
}
function waitDrain(stream){return new Promise((resolve,reject)=>{const done=()=>{stream.off('error',fail);resolve()};const fail=e=>{stream.off('drain',done);reject(e)};stream.once('drain',done);stream.once('error',fail)})}
async function main(){
 if(process.argv.length!==1)throw Error('run from stdin with argv length one');
 const expected={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'},env={...process.env};
 for(const [k,v] of Object.entries(expected))if(env[k]!==v)throw Error('environment field mismatch: '+k);
 for(const k of Object.keys(env))if(!Object.hasOwn(expected,k)&&!(k==='__CF_USER_TEXT_ENCODING'&&env[k]==='0x1F5:0x0:0x52'))throw Error('unexpected environment key');
 if(fs.existsSync(OUT))throw Error('receipt already exists; stop');
 const workParent=path.dirname(WORK),workParent0=fs.lstatSync(workParent,{bigint:true}),work0=fs.lstatSync(WORK,{bigint:true});
 if(!work0.isDirectory()||work0.isSymbolicLink()||fs.realpathSync(WORK)!==WORK)throw Error('work root not canonical directory');
 const failures=FAILURES.map(f=>{const x=readSmall(path.join(WORK,f.name),f);return {name:f.name,bytes:String(f.bytes),sha256:f.sha256,identity:x.identity,phase:x.object.phase,errorBytes:x.object.errorBytes??x.object.capturedErrorBytes,errorSha256:x.object.errorSha256??x.object.capturedErrorSha256,partsOpened:x.object.partsOpened??false}});
 const indexRead=readSmall(path.join(WORK,INDEX.name),INDEX),roundRead=readSmall(path.join(WORK,ROUND.name),ROUND),index=indexRead.object,round=indexRead.object&&roundRead.object;
 if(index.schema!=='launcher-package-tool-payload-saved-dataset-gzip-parts/v1'||round.schema!=='launcher-package-tool-payload-saved-dataset-gzip-roundtrip/v1')throw Error('index/roundtrip schema');
 if(index.parts.length!==9||index.compressedBytes!==GZIP_BYTES||index.gzipSha256!==GZIP_SHA||index.rawBytesReconstructed!==RAW_BYTES||index.rawSha256Reconstructed!==RAW_SHA||index.gunzipCompletedWithoutError!==true||index.rawLengthAndShaVerified!==true||index.gzipTrailerCrcAndSizeCheckedByGunzip!==true)throw Error('index archive claims differ');
 if(index.partLimit!==60000||index.maxParts!==64||index.maxCompressedBytes!==2558865||index.normalRetainedFileCap!==CAP||index.decodedChunkCap!==CAP||index.sourceReadChunkCap!==CAP||index.readWholeDatasetIntoSingleBuffer!==false)throw Error('index bounds differ');
 for(const k of ['archiveOfExistingSealedObservationOnly','allDescriptorClosesVerified'])if(index[k]!==true)throw Error('index verification flag: '+k);
 for(const k of ['actualTargetOrPayloadQueryPerformed','producerOrTestReplayed','sourcePayloadProvenanceAttested','sourceProjectionAdmitted','actualDependencyResolution','productionClosureAdmitted','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])if(index[k]!==false)throw Error('index scope flag: '+k);
 if(!round.index||round.index.name!==INDEX.name||round.index.path!==path.join(WORK,INDEX.name)||round.index.bytes!==INDEX.bytes||round.index.sha256!==INDEX.sha256||!eq(round.index.identity,INDEX.identity)||!eq(round.parts,index.parts)||!eq(round.source,index.source)||round.compressedBytes!==GZIP_BYTES||round.gzipSha256!==GZIP_SHA||round.reconstructedBytes!==RAW_BYTES||round.reconstructedSha256!==RAW_SHA||round.replayedParts!==9||round.decodedChunks!==47||round.sourceDescriptorClosed!==true||round.gunzipCompletedWithoutError!==true||round.rawLengthAndShaVerified!==true||round.normal65KiBRetainedCapUnchanged!==true||round.knownSealedData4MiBMaximum!==true||round.noWholeDatasetBuffer!==true||round.noTargetOrPidQuery!==true||round.noCaptureOrTestsReplayed!==true||round.packageExecutionAdmitted!==false||round.actualPackageOwnerGo!==false||round.wholeGoalComplete!==false)throw Error('roundtrip fields differ');
 const compressedHash=crypto.createHash('sha256'),rawHash=crypto.createHash('sha256'),gunzip=createGunzip({chunkSize:CAP});
 const deadline=setTimeout(()=>gunzip.destroy(new Error('30-second archive verification deadline exceeded')),30000);
 let compressedTotal=0,rawTotal=0,decodedChunks=0,closedParts=0;
 const consume=(async()=>{for await(const chunk of gunzip){if(chunk.length>CAP)throw Error('decoded chunk cap');rawTotal+=chunk.length;if(rawTotal>RAW_BYTES)throw Error('decoded byte cap');rawHash.update(chunk);decodedChunks++}})();
 const pump=(async()=>{try{
  for(let i=0;i<index.parts.length;i++){
   const pin=index.parts[i],want='launcher-package-tool-payload-candidate-02.json.gz.part-'+String(i+1).padStart(2,'0');
   if(pin.name!==want||pin.path!==path.join(WORK,pin.name)||pin.bytes<1||pin.bytes>60000||pin.bytes>CAP)throw Error('part listing/bound mismatch');
   const p=pin.path,parent=path.dirname(p),parentBefore=fs.lstatSync(parent,{bigint:true});if(!eq(ident(parentBefore),ident(work0)))throw Error('part parent pre-F7 mismatch');
   const before=fs.lstatSync(p,{bigint:true});if(!before.isFile()||before.isSymbolicLink()||before.size>60000n||before.size!==BigInt(pin.bytes)||!eq(ident(before),pin.identity))throw Error('part path F7 mismatch: '+p);
   const fd=fs.openSync(p,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|(fs.constants.O_NONBLOCK||0));let partBytes=0,partHash=crypto.createHash('sha256');
   try{const opened=fs.fstatSync(fd,{bigint:true});if(!opened.isFile()||!eq(ident(opened),ident(before)))throw Error('part FD pre-F7 mismatch');
    while(partBytes<pin.bytes){const b=Buffer.alloc(32768),want=Math.min(b.length,pin.bytes-partBytes),n=fs.readSync(fd,b,0,want,null);if(!n)throw Error('premature part EOF');const chunk=b.subarray(0,n);partBytes+=n;compressedTotal+=n;if(compressedTotal>GZIP_BYTES)throw Error('compressed byte cap');partHash.update(chunk);compressedHash.update(chunk);if(!gunzip.write(chunk))await waitDrain(gunzip)}
    const eofProbe=Buffer.alloc(1),extra=fs.readSync(fd,eofProbe,0,1,null);if(extra!==0)throw Error('extra byte after pinned part length');if(partBytes!==pin.bytes||!eq(ident(fs.fstatSync(fd,{bigint:true})),ident(opened)))throw Error('part exact EOF/post-FD mismatch')
   }finally{closeChecked(fd,p);closedParts++}
   if(!eq(ident(fs.lstatSync(p,{bigint:true})),ident(before))||!eq(ident(fs.lstatSync(parent,{bigint:true})),ident(parentBefore)))throw Error('part post-path/parent F7 mismatch');
   if(partHash.digest('hex')!==pin.sha256)throw Error('part hash mismatch')
  }
  if(compressedTotal!==GZIP_BYTES||compressedHash.digest('hex')!==GZIP_SHA)throw Error('concatenated gzip length/hash mismatch');
  if(!eq(ident(fs.lstatSync(WORK,{bigint:true})),ident(work0))||!eq(ident(fs.lstatSync(workParent,{bigint:true})),ident(workParent0)))throw Error('work directory guard');
  gunzip.end()
 }catch(e){gunzip.destroy(e);throw e}})();
 try{await Promise.all([pump,consume])}finally{clearTimeout(deadline)}
 const compressedDigest=GZIP_SHA,rawDigest=rawHash.digest('hex');
 if(!gunzip.readableEnded||rawTotal!==RAW_BYTES||rawDigest!==RAW_SHA||closedParts!==9)throw Error('gunzip EOF/CRC/size/hash/descriptor verification');
 if(!eq(ident(fs.lstatSync(WORK,{bigint:true})),ident(work0))||!eq(ident(fs.lstatSync(workParent,{bigint:true})),ident(workParent0)))throw Error('final directory guard');
 const result={schema:'launcher-package-tool-payload-saved-dataset-archive-independent/v1',pass:true,archiveOnly:true,notReplayAuthorization:true,
 startupFailures:failures,
 index:{name:INDEX.name,bytes:String(INDEX.bytes),sha256:INDEX.sha256,identity:indexRead.identity},
 roundtrip:{name:ROUND.name,bytes:String(ROUND.bytes),sha256:ROUND.sha256,identity:roundRead.identity},
 parts:index.parts.map(p=>({name:p.name,bytes:String(p.bytes),sha256:p.sha256,identity:p.identity})),
 compressed:{bytes:String(compressedTotal),sha256:compressedDigest},
 reconstructed:{bytes:String(rawTotal),sha256:rawDigest,gzipTrailerCrcAndSizeValidated:true,decodedChunkCap:String(CAP),decodedChunkCount:String(decodedChunks),retainedCompleteCompressedBuffer:false,retainedCompleteRawBuffer:false,outputFileCreated:false},
 descriptorChecks:{parts:String(closedParts),allClosed:true,parentIdentityGuards:true,noFollow:true,exactEOF:true},
 startupFailureStatusNote:'Error text pins are preserved, but nested tool-return status objects were not retained; no terminal status is inferred.',scope:{existingSealedArchiveOnly:true,sourceDatasetNotOpened:true,actualTargetOrPayloadQueryPerformed:false,producerOrTestReplayed:false,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}};
 const body=Buffer.from(JSON.stringify(result));if(body.length>CAP)throw Error('receipt cap');
 const fd=fs.openSync(OUT,fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_NOFOLLOW,0o600);try{fs.writeFileSync(fd,body);fs.fsyncSync(fd)}finally{closeChecked(fd,OUT)}
 const stat=fs.lstatSync(OUT,{bigint:true}),receiptPin={bytes:body.length,sha256:crypto.createHash('sha256').update(body).digest('hex'),identity:ident(stat)};
 if(!stat.isFile()||stat.isSymbolicLink()||(Number(stat.mode)&0o777)!==0o600||stat.size!==BigInt(body.length))throw Error('receipt stat/mode');
 const readback=readSmall(OUT,receiptPin);if(!readback.bytes.equals(body))throw Error('receipt readback');
 process.stdout.write(JSON.stringify({path:OUT,bytes:String(body.length),sha256:receiptPin.sha256,identity:receiptPin.identity,gzipBytes:String(compressedTotal),gzipSha256:compressedDigest,rawBytes:String(rawTotal),rawSha256:rawDigest,parts:String(closedParts),allFDsClosed:true,decodedChunks:String(decodedChunks)})+'\n');
}
main().catch(e=>{process.stderr.write(String(e.stack||e)+'\n');process.exitCode=1});
