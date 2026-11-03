import {posix} from 'node:path';

// Only caller-authenticated, normalized plain JSON saved metadata belongs here.
// This module plans proposed links; it never inspects or changes a filesystem.
export function createPrivateAppSelectorPlan(input) {
 const copy=value=>JSON.parse(JSON.stringify(value));
 const selectors=input.dependencies.map(([dependency,specifier])=>{
  const seed=input.seeds.find(row=>row[1]===dependency);
  const mapping=input.seedRootMappings.find(row=>row[0]===seed[0]);
  const root=input.selectedRoots.find(row=>row[0]===mapping[2]);
  const destination='node_modules/'+dependency,targetDestination='node_modules/.pnpm/'+root[1];
  return {dependency,specifier,destination,literalTarget:posix.relative(posix.dirname(destination),targetDestination),targetDestination,seed:copy(seed),seedRootMapping:copy(mapping),root:copy(root),observed:false};
 }).sort((a,b)=>a.destination<b.destination?-1:a.destination>b.destination?1:0);
 const unresolvedDeclarations=copy(input.unresolvedDeclarations);
 return {schema:'private-app-selector-plan/v1',proposalOnly:true,snapshotSegmentOpaque:true,selectors,unresolvedDeclarations,
  counts:{selectors:selectors.length,unresolvedDeclarations:unresolvedDeclarations.length},
  missingPrerequisites:['outer-source-root-identity','structural-directory-identities','complete-selected-payload-seals','reviewed-source-selection-policy','current-selector-evidence','reviewed-app-manifest-policy','complete-destination-inventory',...(unresolvedDeclarations.length?['unresolved-declaration-aliases']:[])],
  flags:Object.fromEntries(['actualSelectorsAdmitted','authenticatedInventory','sourceIdentitiesAssigned','sourceSelectionPolicyApproved','actualDependencyResolution','dependencyGraphAdmitted','toolExecutionAdmitted','sourceProjectionAdmitted','sourcePayloadProvenanceAttested','productionClosureAdmitted','copyOrMaterializationAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'].map(key=>[key,false]))};
}
