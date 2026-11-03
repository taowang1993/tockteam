import assert from 'node:assert/strict';
import test from 'node:test';
import {createPrivateAppSelectorPlan} from './launcher-package-private-app-selectors-01.mjs';
import {selectorFixture} from './launcher-package-private-app-selectors-fixture-01.mjs';

test('rejects incomplete, ambiguous, unsafe, or changed selector evidence',()=>{
 const cases=[
  ['duplicate dependency',x=>x.dependencies.push([...x.dependencies[0]])],
  ['extra unapproved selector',x=>x.dependencies.push(['supports-color','9.0.0'])],
  ['duplicate seed',x=>x.seeds[1]=[...x.seeds[0]]],
  ['missing seed',x=>x.seeds.pop()],
  ['seed name mismatch',x=>x.seeds[0][1]='other'],
  ['seed specifier mismatch',x=>x.seeds[0][2]='^1.0.0'],
  ['seed base snapshot mismatch',x=>x.seeds[0][3]='leaf@9.0.0'],
  ['out of range seed index',x=>x.seeds[0][0]=2],
  ['missing mapping',x=>x.seedRootMappings.pop()],
  ['extra mapping',x=>x.seedRootMappings.push([0,'leaf@1.0.0',7,3])],
  ['duplicate mapping',x=>x.seedRootMappings[0]=[...x.seedRootMappings[1]]],
  ['peer context mismatch',x=>x.seedRootMappings[0][1]='@scope/pkg@2.0.0(peer@8.0.0)'],
  ['wrong union reference',x=>x.seedRootMappings[0][2]=8],
  ['wrong production reference',x=>x.seedRootMappings[0][3]=8],
  ['missing selected root',x=>x.selectedRoots.pop()],
  ['extra ambiguous selected root',x=>x.selectedRoots.push([...x.selectedRoots[0]])],
  ['duplicate union index',x=>x.selectedRoots[0][0]=7],
  ['duplicate source index',x=>x.selectedRoots[0][4]=3],
  ['root manifest version mismatch',x=>x.selectedRoots[1][3]='9.0.0'],
  ['root manifest name mismatch',x=>x.selectedRoots[1][2]='other'],
  ['hash mismatch shape',x=>x.selectedRoots[1][10]='bad'],
  ['manifest length mismatch',x=>x.selectedRoots[1][11][4]='101'],
  ['non-directory root evidence',x=>x.selectedRoots[1][8][3]='33188'],
  ['non-file manifest evidence',x=>x.selectedRoots[1][11][3]='16877'],
  ['case ambiguous package',x=>x.dependencies[0][0]='Leaf'],
  ['reserved internal package',x=>x.dependencies[0][0]='.pnpm'],
  ['unsafe scoped package',x=>x.dependencies[0][0]='@scope/../leaf'],
  ['invented exemption',x=>x.unresolvedDeclarations[0].platformExemption=true],
  ['invented alias presence',x=>x.unresolvedDeclarations[0].alias.absent=false],
  ['alias path disagrees with declaration',x=>x.unresolvedDeclarations[0].alias.path+='/extra'],
  ['unknown declaration kind',x=>x.unresolvedDeclarations[0].declarations[0].kind='platformDependencies'],
  ['duplicate unresolved evidence',x=>x.unresolvedDeclarations.push(JSON.parse(JSON.stringify(x.unresolvedDeclarations[0])))],
 ];
 for(const [label,mutate]of cases){const input=selectorFixture();mutate(input);assert.throws(()=>createPrivateAppSelectorPlan(input),/Invalid private app selectors:/,label);}
 for(const relative of ['../leaf/node_modules/leaf','/outside/node_modules/leaf','x/../leaf/node_modules/leaf','x//node_modules/leaf','x\\node_modules/leaf','x/node_modules/other','x/node_modules/leaf/extra','C:/node_modules/leaf','x\0/node_modules/leaf']){
  const input=selectorFixture();input.selectedRoots[1][1]=relative;
  assert.throws(()=>createPrivateAppSelectorPlan(input),/Invalid private app selectors:/,relative);
 }
 const noMissing=selectorFixture();noMissing.unresolvedDeclarations=[];
 const plan=createPrivateAppSelectorPlan(noMissing);
 assert.equal(plan.counts.unresolvedDeclarations,0);
 assert.equal(plan.flags.copyEligible,false);
 assert.equal(plan.missingPrerequisites.includes('unresolved-declaration-aliases'),false);
 assert.ok(plan.missingPrerequisites.includes('current-selector-evidence'));
});
