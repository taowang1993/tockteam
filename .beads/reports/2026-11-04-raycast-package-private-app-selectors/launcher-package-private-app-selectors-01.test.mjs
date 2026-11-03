import assert from 'node:assert/strict';
import test from 'node:test';
import {createPrivateAppSelectorPlan} from './launcher-package-private-app-selectors-01.mjs';
import {selectorFixture} from './launcher-package-private-app-selectors-fixture-01.mjs';

function freeze(value) {
 if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}
 return value;
}
test('plans direct selectors from explicit historical mappings without granting copy authority',()=>{
 const input=freeze(selectorFixture()),before=JSON.stringify(input);
 const plan=createPrivateAppSelectorPlan(input);
 assert.deepEqual(plan.selectors.map(row=>[row.dependency,row.destination,row.literalTarget,row.targetDestination]),[
  ['@scope/pkg','node_modules/@scope/pkg','../.pnpm/opaque-peer-context/node_modules/@scope/pkg','node_modules/.pnpm/opaque-peer-context/node_modules/@scope/pkg'],
  ['leaf','node_modules/leaf','.pnpm/leaf@1.0.0/node_modules/leaf','node_modules/.pnpm/leaf@1.0.0/node_modules/leaf']
 ]);
 assert.equal(plan.schema,'private-app-selector-plan/v1');
 assert.equal(plan.proposalOnly,true);
 assert.equal(plan.snapshotSegmentOpaque,true);
 for(const row of plan.selectors){
  const seed=input.seeds.find(seed=>seed[1]===row.dependency);
  assert.deepEqual(row.seed,seed);
  assert.equal(row.specifier,seed[2]);
  assert.deepEqual(row.seedRootMapping,input.seedRootMappings.find(mapping=>mapping[0]===seed[0]));
  assert.deepEqual(row.root,input.selectedRoots.find(root=>root[0]===row.seedRootMapping[2]));
  assert.equal(row.observed,false);
 }
 assert.deepEqual(plan.unresolvedDeclarations,input.unresolvedDeclarations);
 assert.deepEqual(plan.counts,{selectors:2,unresolvedDeclarations:1});
 assert.ok(plan.missingPrerequisites.includes('unresolved-declaration-aliases'));
 assert.ok(plan.missingPrerequisites.includes('current-selector-evidence'));
 assert.ok(plan.missingPrerequisites.includes('reviewed-app-manifest-policy'));
 for(const name of ['actualSelectorsAdmitted','authenticatedInventory','sourceIdentitiesAssigned','sourceSelectionPolicyApproved','actualDependencyResolution','dependencyGraphAdmitted','toolExecutionAdmitted','sourceProjectionAdmitted','sourcePayloadProvenanceAttested','productionClosureAdmitted','copyOrMaterializationAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(plan.flags[name],false,name);
 assert.equal(Object.hasOwn(plan,'manifest'),false);
 assert.equal(plan.selectors.some(row=>row.destination.startsWith('node_modules/.bin/')),false);
 assert.equal(JSON.stringify(input),before);
 plan.selectors[0].root[8][1]='changed';
 plan.unresolvedDeclarations[0].alias.absent=false;
 assert.equal(JSON.stringify(input),before,'returned evidence is detached from caller inputs');
 const reverse=selectorFixture();for(const name of ['dependencies','seeds','selectedRoots','seedRootMappings'])reverse[name].reverse();
 assert.deepEqual(createPrivateAppSelectorPlan(reverse).selectors,createPrivateAppSelectorPlan(selectorFixture()).selectors);
});
