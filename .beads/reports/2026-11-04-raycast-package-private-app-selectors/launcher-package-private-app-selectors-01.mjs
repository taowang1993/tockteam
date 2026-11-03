import {posix} from 'node:path';

// Inputs must be caller-authenticated normalized plain JSON. Saved identities
// remain historical evidence. This is neither a filesystem reader nor a sandbox.
const MAX_SELECTORS=128,MAX_UNRESOLVED=1024,MAX_PATH_BYTES=4096,MAX_OUTPUT_BYTES=65536;
const fail=message=>{throw new Error('Invalid private app selectors: '+message);};
const copy=value=>JSON.parse(JSON.stringify(value));
function record(value,keys){
 if(!value||Array.isArray(value)||Object.getPrototypeOf(value)!==Object.prototype)fail('expected plain JSON record');
 const fields=Object.getOwnPropertyDescriptors(value),actual=Reflect.ownKeys(fields);
 if(actual.length!==keys.length||keys.some(key=>!Object.hasOwn(fields,key)||!Object.hasOwn(fields[key],'value')))fail('unexpected fields or accessors');
}
function array(value,max,min=0){
 if(!Array.isArray(value)||value.length<min||value.length>max||Object.keys(value).length!==value.length)fail('array size or sparse rows');
 for(let i=0;i<value.length;i++)if(!Object.hasOwn(Object.getOwnPropertyDescriptor(value,String(i))??{},'value'))fail('array accessor');
 return value;
}
function integer(value){if(!Number.isSafeInteger(value)||value<0)fail('nonnegative safe index required');return value;}
function text(value,max=MAX_PATH_BYTES){
 if(typeof value!=='string'||value.length===0||Buffer.byteLength(value)>max||!/^[\x21-\x7e]+$/.test(value)||value.includes('\\'))fail('invalid bounded text');
 return value;
}
function packageName(value){
 text(value,256);
 if(!/^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/.test(value))fail('unsupported package name');
 return value;
}
function safePath(value,absolute=false){
 text(value);
 if(posix.isAbsolute(value)!==absolute||posix.normalize(value)!==value||value.includes(':')||value.split('/').slice(absolute?1:0).some(part=>!part||part==='.'||part==='..'))fail('unsafe path');
 return value;
}
function identity(value,type,bytes){
 array(value,7,7);
 for(const part of value)if(typeof part!=='string'||part.length>64||!/^(?:0|[1-9][0-9]*)$/.test(part))fail('invalid full identity');
 if((BigInt(value[3])&0o170000n)!==type)fail('identity type disagrees');
 if(bytes!==undefined&&value[4]!==String(bytes))fail('manifest byte identity disagrees');
}
function unresolvedRows(rows){
 const edges=new Set(),paths=new Set();
 for(const row of array(rows,MAX_UNRESOLVED)){
  record(row,['edgeIndex','parentBuilderIndex','parentUnionIndex','parent','dependency','declarations','alias']);
  for(const key of ['edgeIndex','parentBuilderIndex','parentUnionIndex'])integer(row[key]);
  if(edges.has(row.edgeIndex))fail('duplicate unresolved edge');edges.add(row.edgeIndex);
  const parent=safePath(row.parent,true),name=packageName(row.dependency),kinds=new Set();
  for(const declaration of array(row.declarations,3,1)){
   record(declaration,['kind','specifier']);
   if(!['dependencies','optionalDependencies','peerDependencies'].includes(declaration.kind)||kinds.has(declaration.kind))fail('invalid unresolved declaration');
   kinds.add(declaration.kind);text(declaration.specifier,256);
  }
  record(row.alias,['path','absent']);
  const alias=safePath(row.alias.path,true);
  if(row.alias.absent!==true||alias!==posix.dirname(parent)+'/'+name||paths.has(alias.toLowerCase()))fail('unresolved alias changed or ambiguous');
  paths.add(alias.toLowerCase());
 }
 return copy(rows);
}

export function createPrivateAppSelectorPlan(input){
 record(input,['dependencies','seeds','selectedRoots','seedRootMappings','unresolvedDeclarations']);
 const deps=array(input.dependencies,MAX_SELECTORS,1),count=deps.length;
 const seeds=array(input.seeds,MAX_SELECTORS,1),roots=array(input.selectedRoots,MAX_SELECTORS,1),mappings=array(input.seedRootMappings,MAX_SELECTORS,1);
 if(seeds.length!==count||roots.length!==count||mappings.length!==count)fail('one-to-one row counts required');
 const byName=new Map(),seedByName=new Map(),rootByUnion=new Map(),mappingBySeed=new Map(),seedIds=new Set(),rootSources=new Set(),rootPaths=new Set(),mappedUnions=new Set();
 for(const pair of deps){
  array(pair,2,2);const name=packageName(pair[0]),specifier=text(pair[1],256);
  if(byName.has(name))fail('duplicate dependency');byName.set(name,specifier);
 }
 for(const seed of seeds){
  array(seed,5,5);integer(seed[0]);const name=packageName(seed[1]),specifier=text(seed[2],256);
  const base=text(seed[3]),expected=text(seed[4]);
  if(seed[0]>=count||seedIds.has(seed[0])||seedByName.has(name)||byName.get(name)!==specifier||base!==name+'@'+specifier)fail('seed disagrees with dependency');
  // The expected key is compared as opaque saved evidence, never path-encoded.
  if(expected!==base&&!(expected.startsWith(base+'(')&&expected.endsWith(')')))fail('unexpected snapshot base');
  seedIds.add(seed[0]);seedByName.set(name,seed);
 }
 for(const root of roots){
  array(root,12,12);for(const i of [0,4,6,7])integer(root[i]);if(root[5]!==null)integer(root[5]);
  const path=safePath(root[1]),name=packageName(root[2]),parts=path.split('/');text(root[3],256);
  if(parts[1]!=='node_modules'||parts.slice(2).join('/')!==name||parts.length!==(name.startsWith('@')?4:3))fail('root path and package name disagree');
  if(rootByUnion.has(root[0])||rootSources.has(root[4])||rootPaths.has(path.toLowerCase()))fail('ambiguous selected root');
  integer(root[9]);if(root[9]===0||root[9]>65536||typeof root[10]!=='string'||! /^[a-f0-9]{64}$/.test(root[10]))fail('invalid manifest seal');
  identity(root[8],0o040000n);identity(root[11],0o100000n,root[9]);
  rootByUnion.set(root[0],root);rootSources.add(root[4]);rootPaths.add(path.toLowerCase());
 }
 for(const mapping of mappings){
  array(mapping,4,4);for(const i of [0,2,3])integer(mapping[i]);text(mapping[1]);
  if(!seedIds.has(mapping[0])||mappingBySeed.has(mapping[0])||mappedUnions.has(mapping[2]))fail('duplicate or unknown mapping');
  const root=rootByUnion.get(mapping[2]);if(!root||root[4]!==mapping[3])fail('mapping root reference disagrees');
  mappingBySeed.set(mapping[0],mapping);mappedUnions.add(mapping[2]);
 }
 const selectors=deps.map(([dependency,specifier])=>{
  const seed=seedByName.get(dependency),mapping=mappingBySeed.get(seed[0]),root=rootByUnion.get(mapping[2]);
  if(mapping[1]!==seed[4]||root[2]!==dependency||root[3]!==specifier)fail('seed, peer context or root manifest disagrees');
  const destination='node_modules/'+dependency,targetDestination='node_modules/.pnpm/'+root[1];
  const literalTarget=posix.relative(posix.dirname(destination),targetDestination);
  if(Buffer.byteLength(destination)>MAX_PATH_BYTES||Buffer.byteLength(targetDestination)>MAX_PATH_BYTES||Buffer.byteLength(literalTarget)>MAX_PATH_BYTES||posix.resolve('/'+posix.dirname(destination),literalTarget)!=='/'+targetDestination||!targetDestination.startsWith('node_modules/.pnpm/'))fail('selector target escapes or exceeds path budget');
  return {dependency,specifier,destination,literalTarget,targetDestination,seed:copy(seed),seedRootMapping:copy(mapping),root:copy(root),observed:false};
 }).sort((a,b)=>a.destination<b.destination?-1:a.destination>b.destination?1:0);
 const unresolvedDeclarations=unresolvedRows(input.unresolvedDeclarations);
 const plan={schema:'private-app-selector-plan/v1',proposalOnly:true,snapshotSegmentOpaque:true,selectors,unresolvedDeclarations,
  counts:{selectors:selectors.length,unresolvedDeclarations:unresolvedDeclarations.length},
  missingPrerequisites:['outer-source-root-identity','structural-directory-identities','complete-selected-payload-seals','reviewed-source-selection-policy','current-selector-evidence','reviewed-app-manifest-policy','complete-destination-inventory',...(unresolvedDeclarations.length?['unresolved-declaration-aliases']:[])],
  flags:Object.fromEntries(['actualSelectorsAdmitted','authenticatedInventory','sourceIdentitiesAssigned','sourceSelectionPolicyApproved','actualDependencyResolution','dependencyGraphAdmitted','toolExecutionAdmitted','sourceProjectionAdmitted','sourcePayloadProvenanceAttested','productionClosureAdmitted','copyOrMaterializationAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'].map(key=>[key,false])),
  limits:{maxSelectors:MAX_SELECTORS,maxUnresolvedDeclarations:MAX_UNRESOLVED,maxInputPathBytes:MAX_PATH_BYTES,maxEncodedOutputBytes:MAX_OUTPUT_BYTES,noTotalHeapBoundClaim:true}};
 if(Buffer.byteLength(JSON.stringify(plan))>MAX_OUTPUT_BYTES)fail('encoded output budget exceeded');
 return plan;
}
