import assert from 'node:assert/strict'
import test from 'node:test'
import {createPrivateNodeModulesLayoutSkeleton as skeleton} from './launcher-package-private-layout-01.mjs'

const fixture=()=>({
 roots:[
  {index:0,relativeRoot:'a@1.0.0/node_modules/a',name:'a',version:'1.0.0',provenance:[['production',0]]},
  {index:1,relativeRoot:'b@1.0.0/node_modules/b',name:'b',version:'1.0.0',provenance:[['builder',8]]}
 ],
 aliases:[{id:0,parentIndex:0,dependency:'b',status:'present',relativeAliasPath:'a@1.0.0/node_modules/b',literalTarget:'../../b@1.0.0/node_modules/b',targetIndex:1,relativeTargetRoot:'b@1.0.0/node_modules/b',provenance:[['builder',3],['production',2]]}]
})

test('rejects unsafe paths, inconsistent references and namespace conflicts',()=>{
 const cases=[
  ['absolute package path',x=>{x.roots[0].relativeRoot='/outside/node_modules/a'}],
  ['escaping package path',x=>{x.roots[0].relativeRoot='../outside/node_modules/a'}],
  ['backslash package path',x=>{x.roots[0].relativeRoot='outside\\node_modules/a'}],
  ['non-normalized package path',x=>{x.roots[0].relativeRoot='a@1.0.0//node_modules/a'}],
  ['package name disagrees with leaf',x=>{x.roots[0].name='other'}],
  ['nested package root',x=>{x.roots[0].relativeRoot='a@1.0.0/node_modules/a/node_modules/nested'}],
  ['duplicate union index',x=>{x.roots[1].index=0}],
  ['non-finite union index',x=>{x.roots[0].index=NaN}],
  ['duplicate package path',x=>{x.roots[1]={...x.roots[0],index:1}}],
  ['portable case collision',x=>{x.roots[1]={...x.roots[1],relativeRoot:'A@1.0.0/node_modules/A',name:'A'}}],
  ['missing parent index',x=>{x.aliases[0].parentIndex=9}],
  ['missing present target index',x=>{x.aliases[0].targetIndex=9}],
  ['target root disagrees with index',x=>{x.aliases[0].relativeTargetRoot=x.roots[0].relativeRoot}],
  ['alias path outside parent snapshot',x=>{x.aliases[0].relativeAliasPath='outside/node_modules/b'}],
  ['alias dependency disagrees with path',x=>{x.aliases[0].dependency='other'}],
  ['absolute literal target',x=>{x.aliases[0].literalTarget='/outside'}],
  ['escaping literal target',x=>{x.aliases[0].literalTarget='../../../../../../outside'}],
  ['literal target disagrees with root',x=>{x.aliases[0].literalTarget='../../a@1.0.0/node_modules/a'}],
  ['unknown alias status',x=>{x.aliases[0].status='ignored'}],
  ['present alias has null target',x=>{x.aliases[0].literalTarget=null}],
  ['missing alias fabricates a target',x=>{x.aliases[0].status='missing'}],
  ['duplicate alias path',x=>{x.aliases.push({...x.aliases[0],id:1})}],
  ['duplicate alias id',x=>{x.aliases.push({...x.aliases[0],dependency:'other',relativeAliasPath:'a@1.0.0/node_modules/other'})}],
  ['alias collides with package root',x=>{x.aliases[0].dependency='a';x.aliases[0].relativeAliasPath=x.roots[0].relativeRoot}],
  ['empty provenance',x=>{x.roots[0].provenance=[]}],
  ['unknown provenance kind',x=>{x.aliases[0].provenance=[['unreviewed',0]]}],
  ['repeated provenance kind',x=>{x.roots[0].provenance=[['production',0],['production',1]]}],
  ['excess roots',x=>{x.roots=Array.from({length:513},(_,index)=>({...x.roots[0],index}))}],
  ['excess aliases',x=>{x.aliases=Array.from({length:1025},(_,id)=>({...x.aliases[0],id}))}],
  ['excess path bytes',x=>{x.roots[0].relativeRoot='x'.repeat(4097)+'/node_modules/a'}]
 ]
 for(const [label,change]of cases){const value=fixture();change(value);assert.throws(()=>skeleton(value),Error,label)}
})

test('keeps scoped relative link geometry and evidence blockers explicit',()=>{
 const roots=[
  {index:0,relativeRoot:'@scope+parent@1.0.0/node_modules/@scope/parent',name:'@scope/parent',version:'1.0.0',provenance:[['builder',0]]},
  {index:1,relativeRoot:'@dep+target@2.0.0/node_modules/@dep/target',name:'@dep/target',version:'2.0.0',provenance:[['production',1]]}
 ]
 const aliases=[{id:0,parentIndex:0,dependency:'@dep/target',status:'present',relativeAliasPath:'@scope+parent@1.0.0/node_modules/@dep/target',literalTarget:'../../../@dep+target@2.0.0/node_modules/@dep/target',targetIndex:1,relativeTargetRoot:roots[1].relativeRoot,provenance:[['builder',1]]}]
 const result=skeleton({roots,aliases})
 assert.equal(result.links[0].literalTarget,aliases[0].literalTarget)
 assert.equal(result.links[0].targetDestination,'node_modules/.pnpm/'+roots[1].relativeRoot)
 for(const prerequisite of ['outer-source-root-identity','structural-directory-identities','complete-selected-payload-seals','reviewed-source-selection-policy','direct-selector-evidence','complete-destination-inventory'])assert.ok(result.missingPrerequisites.includes(prerequisite),prerequisite)
 assert.equal(result.flags.copyEligible,false)
 assert.equal(result.flags.authenticatedInventory,false)
})
