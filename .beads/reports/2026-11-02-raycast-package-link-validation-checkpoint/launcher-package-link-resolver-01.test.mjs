import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveLiteralLink } from './launcher-package-link-resolver-01.mjs'

test('detects a repeated resolution state in a two-link cycle',()=>{
 const targets=new Map([['tree/a','b'],['tree/b','a']]),lookedUp=[]
 const result=resolveLiteralLink({root:'tree',path:'tree/source',target:'a',lookup(path){
  lookedUp.push(path)
  return targets.has(path)?{target:targets.get(path)}:null
 }})
 assert.equal(result.status,'cycle')
 assert.equal(result.path,'tree/a')
 assert.equal(result.expansions,2)
 assert.ok(Object.isFrozen(result))
 assert.ok(lookedUp.every(path=>path.startsWith('tree/')))
})
