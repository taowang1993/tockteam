import assert from 'node:assert/strict';
import test from 'node:test';
import { preparePayloadPlan } from './launcher-package-production-payload-session-01.mjs';
import { readPayloadPlanFixture } from './launcher-package-production-payload-plan-fixtures-01.mjs';

function refused(change) {
 const data=readPayloadPlanFixture();change(data);assert.throws(()=>preparePayloadPlan(data));
}

test('rejects a YAML root namespace row relabeled as index eight',()=>{
 refused(data=>{
  const item=data.selection.selectedNamespaceRows[8];
  data.selection.selectedNamespaceRows[8]={...item,row:[8,...data.namespace.rows[9].slice(1)]};
 });
});

test('rejects a namespace row index detached from its source root index',()=>{
 refused(data=>{data.selection.selectedNamespaceRows[0].namespaceRowIndex=1;});
});

test('rejects index eight mapped to index nine base and root while its saved source tuple remains unchanged',()=>{
 refused(data=>{
  const yamlMapping=data.namespaceInputs.roots[9];
  data.namespaceInputs.roots[8]=[8,yamlMapping[1],yamlMapping[2],yamlMapping[3]];
 });
});

test('rejects an escaping relative root component',()=>{
 refused(data=>{data.namespaceInputs.roots[0][2]='../outside';});
});

test('rejects a root base-directory index that points to a different parent',()=>{
 refused(data=>{
  const mapping=data.namespaceInputs.roots[0],base=mapping[1];
  const foreign=data.namespaceInputs.directories.findIndex(row=>row[0]!==base&&row[0]!=='.');
  assert.ok(foreign>=0);mapping[3]=foreign;
 });
});

test('rejects a missing saved parent directory',()=>{
 refused(data=>{data.namespaceInputs.directories.pop();});
});

test('rejects a duplicate saved parent directory row',()=>{
 refused(data=>{data.namespaceInputs.directories[1]=[...data.namespaceInputs.directories[0]];});
});

test('rejects duplicate, reordered, or YAML-index selections',()=>{
 for(const change of [
  data=>{data.selection.selectedNamespaceRows[1]={...data.selection.selectedNamespaceRows[0],row:[...data.selection.selectedNamespaceRows[0].row]};},
  data=>{[data.selection.selectedNamespaceRows[0],data.selection.selectedNamespaceRows[1]]=[data.selection.selectedNamespaceRows[1],data.selection.selectedNamespaceRows[0]];},
  data=>{const row=data.namespace.rows[9];data.selection.selectedNamespaceRows[0]={namespaceRowIndex:9,sourceRootIndex:9,row:[...row]};},
 ])refused(change);
});

test('rejects an invalid saved directory owner, type, or seven-field shape',()=>{
 for(const change of [
  data=>{data.sourceRoots.rows[0][6][2]='502';},
  data=>{data.sourceRoots.rows[0][6][3]=String(0o100644);},
  data=>{data.sourceRoots.rows[0][6].pop();},
 ])refused(change);
});

test('rejects manifest bytes that disagree with the saved manifest identity size',()=>{
 refused(data=>{data.sourceRoots.rows[0][7]++;});
});

test('rejects a reordered identity field declaration',()=>{
 refused(data=>{data.sourceRoots.identityFields.reverse();});
});

test('rejects forged derived payload totals',()=>{
 refused(data=>{data.selection.derivedTotals.logicalFileBytes++;});
});

test('keeps returned requests detached and frozen after saved metadata objects change',()=>{
 const data=readPayloadPlanFixture(),plan=preparePayloadPlan(data),request=plan.plans[0].request;
 const savedIno=request.rootIdentity.ino,savedNamespaceSha=request.namespace.metadataSha256;
 data.sourceRoots.rows[0][6][1]='999';data.namespace.rows[0][1]='0'.repeat(64);data.selection.selectedNamespaceRows[0].row[1]='f'.repeat(64);
 assert.equal(request.rootIdentity.ino,savedIno);assert.equal(request.namespace.metadataSha256,savedNamespaceSha);
 assert.equal(Object.isFrozen(request),true);assert.equal(Object.isFrozen(request.rootIdentity),true);assert.equal(Object.isFrozen(request.namespace),true);
});
