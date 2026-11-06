import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readdirSync, realpathSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const full=s=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(k=>[k,String(s[k])]))
export function runArchiveFinalGuardProbe({checkedFile,directoryPin,saveNew,runLabel,expectedSha256}){
 const driverPath=join(work,'launcher-refresh-grid-cpu-driver-03.mjs'),file=checkedFile(driverPath,65536);assert.equal(file.sha256,expectedSha256)
 const source=file.content.toString(),guardStart=source.indexOf(' function guardArchive(){'),guardEnd=source.indexOf('\n guardArchive();result.failedPredecessorPreserved',guardStart);assert.ok(guardStart>0&&guardEnd>guardStart)
 const guardSource=source.slice(guardStart,guardEnd)
 const tailStart=source.indexOf(' guardStatic(true);for(const row of sourceRows)if(row.path'),tailEnd=source.indexOf(' result.complete=true;',tailStart)+' result.complete=true;'.length;assert.ok(tailStart>0&&tailEnd>tailStart)
 const tailSource=source.slice(tailStart,tailEnd);assert.ok(!tailSource.includes('import('));assert.ok(!tailSource.includes('await '))
 const guardFactory=new Function('assert','check','partial','directoryPin','archived','lstatSync','full','readdirSync','realpathSync',guardSource+';return guardArchive')
 const finalPhase=new Function('guardStatic','sourceRows','checkInput','capturedIds','io','assert','full','lstatSync','join','repo','currentHost','guardArchive','result',tailSource)
 const root=join(work,'launcher-archive-final-guard-fixture.noindex-'+randomUUID());mkdirSync(root,{mode:0o700});const cases=[]
 function pin(path){const f=checkedFile(path,65536);return {path,bytes:f.bytes,sha256:f.sha256,identity:f.identity}}
 function write(path,body){const fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600);try{writeFileSync(fd,body);fsyncSync(fd)}finally{closeSync(fd)}return pin(path)}
 function check(p){const f=checkedFile(p.path,Math.max(1,p.bytes));assert.equal(f.sha256,p.sha256);assert.equal(f.bytes,p.bytes);assert.deepEqual(f.identity,p.identity);return f}
 for(const kind of ['unchanged','edited-file','missing-file','added-entry']){
  const base=join(root,kind),arc=join(base,'archive');mkdirSync(base,{mode:0o700});mkdirSync(arc,{mode:0o700});const leaf=join(arc,'leaf'),fp=write(leaf,'A'),host=write(join(base,'host.d.ts'),'H'),receipt=write(join(base,'archive.json'),'{}\n')
  const archived={archiveRoot:arc,archiveRootIdentity:directoryPin(arc),files:[fp],directories:[{path:arc,identity:full(lstatSync(arc,{bigint:true})),children:['leaf']}]}
  const guard=guardFactory(assert,check,{archiveReceipt:receipt},directoryPin,archived,lstatSync,full,readdirSync,realpathSync);guard()
  if(kind==='edited-file'){const fd=openSync(leaf,constants.O_WRONLY|constants.O_NOFOLLOW);try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),fp.identity);writeFileSync(fd,'B');fsyncSync(fd)}finally{closeSync(fd)}}
  if(kind==='missing-file'){check(fp);unlinkSync(leaf)}
  if(kind==='added-entry')write(join(arc,'unexpected'),'X')
  const result={complete:false};let error
  try{finalPhase(()=>{},[],()=>{throw Error('Unexpected input read')},new Map(),{},assert,full,lstatSync,join,base,host,guard,result)}catch(e){error=e?.stack??String(e)}
  const passed=kind==='unchanged'?result.complete===true&&!error:result.complete===false&&!!error;cases.push({kind,passed,complete:result.complete,error})
 }
 const after=checkedFile(driverPath,65536);assert.equal(after.sha256,file.sha256);assert.deepEqual(after.identity,file.identity)
 const summary={schema:'source-bound-final-archive-guard-probe/v1',driver:{path:driverPath,bytes:file.bytes,sha256:file.sha256,identity:file.identity},exactGuardAndFinalPhaseExtracted:true,privateFixtureRoot:root,producerImported:false,fixtureOnlyMutations:true,sourceStable:true,cases,passed:cases.every(c=>c.passed),wholeGoalComplete:false}
 const saved=saveNew('refresh-grid-archive-final-guard-'+runLabel+'-01.json',JSON.stringify(summary,null,2)+'\n');return {saved,summary}
}
