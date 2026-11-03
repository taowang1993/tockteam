import assert from 'node:assert/strict'
import { basename, dirname, join } from 'node:path'
const PREFIX='/Users/taowang/projects/tockteam/node_modules/.pnpm'
const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
function fromFields(values,kind) {
  assert.ok(Array.isArray(values)&&values.length===7)
  const identity={}
  for(let i=0;i<7;i++) {
    assert.ok(typeof values[i]==='string'&&values[i].length<=64&&(i>=5?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(values[i]),'Invalid original identity')
    identity[FIELDS[i]]=values[i]
  }
  assert.equal(identity.uid,'501')
  const mode=Number(identity.mode)
  assert.ok(Number.isSafeInteger(mode)&&mode>=0&&mode<=0xffffffff)
  assert.equal(mode&0o170000,kind==='directory'?0o040000:0o100000)
  assert.equal(mode&0o022,0)
  assert.ok(Number.isSafeInteger(Number(identity.size))&&Number(identity.size)>=0)
  return Object.freeze(identity)
}
function relative(value) {
  assert.ok(typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=4096&&!value.includes('\0')&&Buffer.from(value).toString()===value&&value.split('/').every(part=>part&&part!=='.'&&part!=='..'),'Invalid original relative path')
  return value
}

// Pure joining only: runtime callers must first authenticate these saved files.
// Requests are derived from the original row at the same index, never supplied
// by the caller as independent index/path/identity/manifest/namespace tuples.
export function preparePayloadPlan({selection,namespace,sourceRoots,namespaceInputs}) {
  assert.equal(selection.schema,'launcher-package-production-payload-inputs-candidate/v1')
  assert.equal(namespace.schema,'launcher-package-production-namespace-candidate/v1')
  assert.equal(sourceRoots.schema,'launcher-package-production-source-roots-candidate/v1')
  assert.equal(namespaceInputs.schema,'launcher-package-production-namespace-inputs-candidate/v1')
  assert.equal(sourceRoots.sourcePrefix,PREFIX);assert.equal(namespaceInputs.sourcePrefix,PREFIX)
  assert.deepEqual(sourceRoots.identityFields,FIELDS);assert.deepEqual(namespaceInputs.identityFields,FIELDS)
  assert.equal(sourceRoots.rows.length,85);assert.equal(namespace.rows.length,85)
  assert.equal(namespaceInputs.roots.length,85);assert.equal(namespaceInputs.directories.length,177)
  assert.equal(sourceRoots.rows[9][1],'js-yaml');assert.equal(sourceRoots.rows[9][2],'4.3.1')
  assert.equal(selection.yamlReuseReference.excludedSourceRootIndex,9)
  for(const key of ['launchEligible','payloadCaptured','sourceProjectionAdmitted','productionClosureAdmitted','sourcePayloadProvenanceAttested','packageExecutionAdmitted','wholeGoalComplete'])assert.equal(selection[key],false)
  const directories=namespaceInputs.directories.map(row=>{
    assert.ok(Array.isArray(row)&&row.length===3)
    const name=row[0]==='.'?'.':relative(row[0])
    return Object.freeze({path:name==='.'?PREFIX:join(PREFIX,name),identity:fromFields(row[1],'directory')})
  })
  const byDirectory=new Map(directories.map(item=>[item.path,item]))
  assert.equal(byDirectory.size,177);assert.ok(byDirectory.has(PREFIX))
  const all=sourceRoots.rows.map((source,index)=>{
    const mapping=namespaceInputs.roots[index]
    assert.ok(Array.isArray(source)&&source.length===10&&Array.isArray(mapping)&&mapping.length===4)
    assert.equal(mapping[0],index);assert.equal(namespace.rows[index][0],index)
    const root=relative(mapping[2]);assert.ok(!root.includes('/')&&Buffer.byteLength(root)<=1024)
    const base=join(PREFIX,relative(mapping[1])),path=join(base,root)
    assert.equal(source[5],mapping[1]+'/'+root);relative(source[5])
    assert.equal(path,join(PREFIX,source[5]));assert.equal(dirname(path),base);assert.equal(basename(path),root)
    assert.ok(Number.isSafeInteger(mapping[3])&&mapping[3]>=0&&mapping[3]<177)
    assert.equal(directories[mapping[3]].path,base)
    const chain=[]
    for(let current=base;;current=dirname(current)) {
      assert.ok(current===PREFIX||current.startsWith(PREFIX+'/'))
      const parent=byDirectory.get(current);assert.ok(parent,'Missing original parent directory');chain.push(parent)
      if(current===PREFIX)break
    }
    assert.ok(Number.isSafeInteger(source[7])&&source[7]>0);assert.match(source[8],/^[a-f0-9]{64}$/)
    const identity=fromFields(source[6],'directory'),manifestIdentity=fromFields(source[9],'file')
    assert.equal(Number(manifestIdentity.size),source[7])
    return {index,path,base,root,identity,manifestIdentity,manifestBytes:source[7],manifestSha256:source[8],chain:Object.freeze(chain)}
  })
  assert.equal(new Set(all.map(plan=>plan.path)).size,85)
  const indices=Array.from({length:85},(_,index)=>index).filter(index=>index!==9)
  assert.equal(selection.selectedNamespaceRows.length,84);assert.equal(selection.selectedNamespaceRowCount,84)
  assert.deepEqual(selection.selectedNamespaceRows.map(item=>item.sourceRootIndex),indices)
  const totals={roots:84,entries:0,files:0,directories:0,symlinks:0,logicalFileBytes:0,legacyCaptureRecordsJsonBytesSum:0,maxFileBytes:0}
  const plans=selection.selectedNamespaceRows.map(item=>{
    const index=item.sourceRootIndex,row=namespace.rows[index],plan=all[index]
    assert.equal(item.namespaceRowIndex,index);assert.deepEqual(item.row,row,'Selected namespace row differs from its original index')
    assert.equal(row.length,11);assert.match(row[1],/^[a-f0-9]{64}$/)
    for(let i=2;i<11;i++)assert.ok(Number.isSafeInteger(row[i])&&row[i]>=0)
    assert.equal(row[4],row[5]+row[6]+row[7]);assert.equal(row[7],0)
    assert.ok(row[4]>=1&&row[4]<=300000&&row[6]>=1&&row[3]>=2&&row[3]<=4194304&&row[9]<=row[8])
    const expected=Object.freeze({metadataSha256:row[1],metadataBytesPerPass:row[2],legacyCaptureRecordsJsonBytes:row[3],entries:row[4],files:row[5],directories:row[6],symlinks:row[7],logicalFileBytes:row[8],maxFileBytes:row[9]})
    totals.entries+=row[4];totals.files+=row[5];totals.directories+=row[6];totals.symlinks+=row[7];totals.logicalFileBytes+=row[8];totals.legacyCaptureRecordsJsonBytesSum+=row[3];totals.maxFileBytes=Math.max(totals.maxFileBytes,row[9])
    const request=Object.freeze({sourceRootIndex:index,root:plan.root,rootIdentity:plan.identity,manifestIdentity:plan.manifestIdentity,manifestBytes:plan.manifestBytes,manifestSha256:plan.manifestSha256,namespace:expected})
    return Object.freeze({...plan,request})
  })
  assert.deepEqual(totals,{roots:84,entries:4514,files:4126,directories:388,symlinks:0,logicalFileBytes:16092368,legacyCaptureRecordsJsonBytesSum:1431392,maxFileBytes:3099728})
  assert.deepEqual(selection.derivedTotals,totals)
  return Object.freeze({plans:Object.freeze(plans),directories:Object.freeze(directories),totals:Object.freeze(totals)})
}
