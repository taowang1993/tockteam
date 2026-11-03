import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-03.mjs'
import { reconcileDeclaredGraphReadSet } from './launcher-package-declared-graph-read-set-02.mjs'
import { createMultiRootReadSetFixture } from './launcher-package-multi-root-read-set-fixture-01.mjs'

test('collector reads the listed seed instead of consuming an over-limit custom iterator', () => {
 const rootPrefix='/fixture/.pnpm',a=rootPrefix+'/a@1/node_modules/a',roots=[a];let iteratorCalls=0
 roots[Symbol.iterator]=function*(){iteratorCalls++;for(let i=0;i<11;i++)yield rootPrefix+'/extra'+i+'@1/node_modules/extra'+i}
 const ports={readNode:path=>({path,declarations:{}}),readEdge(){assert.fail('No edges expected')},finish:()=>({complete:true})}
 const result=collectDeclaredSiblingGraph(ports,{rootPrefix,roots})
 assert.equal(iteratorCalls,0,'The input iterator must remain inert')
 assert.deepEqual(result.nodes.map(node=>node.path),[a])
})

test('reconciler cannot gain additional roots from a custom iterator', () => {
 const fixture=createMultiRootReadSetFixture(),seeds=[fixture.seeds[0]];let iteratorCalls=0
 seeds[Symbol.iterator]=function*(){iteratorCalls++;for(const node of fixture.nodes)yield node.path}
 assert.throws(()=>reconcileDeclaredGraphReadSet({...fixture,seeds}),/Graph contains unreachable nodes/)
 assert.equal(iteratorCalls,0,'The input iterator must remain inert')
})
