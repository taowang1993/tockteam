import assert from 'node:assert/strict';
import test from 'node:test';
import {createPrivateAppSelectorPlan} from './launcher-package-private-app-selectors-01.mjs';
import {selectorFixture} from './launcher-package-private-app-selectors-fixture-01.mjs';

const invalid=(input,pattern=/Invalid private app selectors:/)=>assert.throws(()=>createPrivateAppSelectorPlan(input),pattern);

test('rejects each collection beyond its independent row limit',()=>{
 for(const key of ['dependencies','seeds','selectedRoots','seedRootMappings']){
  const input=selectorFixture(),row=input[key][0];
  input[key]=Array.from({length:129},()=>JSON.parse(JSON.stringify(row)));
  invalid(input,/array size/);
 }
 const input=selectorFixture();
 input.unresolvedDeclarations=Array.from({length:1025},()=>JSON.parse(JSON.stringify(input.unresolvedDeclarations[0])));
 invalid(input,/array size/);
});

test('rejects malformed records, sparse or accessor-backed rows, and invalid identity atoms',()=>{
 const cases=[
  x=>{x.unexpected=true;},x=>{x.dependencies[0]=new Array(2);x.dependencies[0][1]='1.0.0';},
  x=>{Object.defineProperty(x.dependencies[0],'0',{get(){throw new Error('must not evaluate accessor');},enumerable:true});},
  x=>{Object.defineProperty(x,'dependencies',{get(){throw new Error('must not evaluate accessor');},enumerable:true});},
  x=>{x.seeds[0].push('extra');},x=>{x.selectedRoots[0][8][1]=20;},
  x=>{x.selectedRoots[0][8][1]='0'.repeat(65);},x=>{x.selectedRoots[0][8][1]='-1';},
  x=>{x.selectedRoots[0][4]=Number.MAX_SAFE_INTEGER+1;},x=>{x.selectedRoots[0][5]=-1;},
  x=>{x.selectedRoots[0][9]=65537;},x=>{x.selectedRoots[0][9]=0;},
  x=>{x.seeds[1][4]='unrelated-snapshot';},x=>{x.unresolvedDeclarations[0].declarations=[];},
  x=>{x.unresolvedDeclarations[0].declarations.push({...x.unresolvedDeclarations[0].declarations[0]});},
 ];
 for(const mutate of cases){const input=selectorFixture();mutate(input);invalid(input);}
});

test('bounds the complete composed destination and the original input path separately',()=>{
 const prefix='node_modules/.pnpm/',suffix='/node_modules/leaf',input=selectorFixture();
 const segment='p'.repeat(4096-Buffer.byteLength(prefix)-Buffer.byteLength(suffix));
 input.selectedRoots[1][1]=segment+suffix;
 const accepted=createPrivateAppSelectorPlan(input);
 assert.equal(Buffer.byteLength(accepted.selectors.find(row=>row.dependency==='leaf').targetDestination),4096);
 input.selectedRoots[1][1]='p'+segment+suffix;
 invalid(input,/exceeds path budget/);
 input.selectedRoots[1][1]='p'.repeat(4097-Buffer.byteLength(suffix))+suffix;
 invalid(input,/invalid bounded text/);
});

test('rejects distinct valid unresolved evidence when its encoded output exceeds 65536 bytes',()=>{
 const input=selectorFixture(),template=input.unresolvedDeclarations[0];
 input.unresolvedDeclarations=Array.from({length:24},(_,i)=>{
  const row=JSON.parse(JSON.stringify(template));
  const base='/saved/node_modules/.pnpm/'+String(i)+'-'+'p'.repeat(1800)+'/node_modules/';
  row.edgeIndex=1000+i;row.parentBuilderIndex=2000+i;row.parentUnionIndex=3000+i;
  row.parent=base+'tool';row.alias.path=base+row.dependency;
  assert.ok(Buffer.byteLength(row.parent)<4096&&Buffer.byteLength(row.alias.path)<4096);
  return row;
 });
 invalid(input,/encoded output budget/);
});
