import assert from 'node:assert/strict'
import { test } from 'node:test'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-03.mjs'

test('counts every initial root against the later discovered-node bound', () => {
 const rootPrefix='/fixture/.pnpm',a=rootPrefix+'/a@1/node_modules/a',b=rootPrefix+'/b@1/node_modules/b',shared=rootPrefix+'/shared@1/node_modules/shared',calls=[]
 const declarations=[{kind:'dependencies',specifier:'1'}]
 const ports={
  readNode(path){calls.push(['node',path]);assert.equal(path,a);return{path,declarations:{dependencies:{shared:'1'}}}},
  readEdge(parent,name,actual){calls.push(['edge',parent.path,name]);assert.deepEqual(actual,declarations);return{parent:a,dependency:'shared',declarations,status:'present',alias:{path:rootPrefix+'/a@1/node_modules/shared'},target:{path:shared}}},
  finish(){assert.fail('An over-limit graph must not finish')}
 }
 assert.throws(()=>collectDeclaredSiblingGraph(ports,{rootPrefix,roots:[a,b],maxNodes:2}),/Node count exceeds its bound/)
 assert.deepEqual(calls,[['node',a],['edge',a,'shared']])
})
