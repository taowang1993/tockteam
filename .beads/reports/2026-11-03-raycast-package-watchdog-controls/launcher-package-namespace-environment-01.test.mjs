import test from 'node:test';
import assert from 'node:assert/strict';
import { assertNamespaceEnvironment } from './launcher-package-namespace-environment-01.mjs';
const fixed={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'};
const native='0x1F5:0x0:0x52';

test('accepts the supplied environment and only the exact optional observed native variable',()=>{
 const base={...fixed},withNative={...fixed,__CF_USER_TEXT_ENCODING:native};
 assert.equal(assertNamespaceEnvironment(base).nativeTextEncodingObserved,false);
 assert.equal(assertNamespaceEnvironment(withNative).nativeTextEncodingObserved,true);
 assert.deepEqual(base,fixed);assert.deepEqual(withNative,{...fixed,__CF_USER_TEXT_ENCODING:native});
 for(const key of Object.keys(fixed)){const missing={...fixed};delete missing[key];assert.throws(()=>assertNamespaceEnvironment(missing))}
 for(const bad of [
  {...fixed,NODE_OPTIONS:'--synthetic-forbidden-data-only'},
  {...fixed,NODE_PATH:'/synthetic/forbidden-data-only'},
  {...fixed,UNEXPECTED:'1'},
  {...fixed,HOME:'/different'},
  {...fixed,__CF_USER_TEXT_ENCODING:'different'},
  {...fixed,__CF_USER_TEXT_ENCODING:1},
  Object.defineProperty({...fixed},Symbol('extra'),{value:'1'}),
  Object.defineProperty({...fixed},'hidden',{value:'1'}),
 ])assert.throws(()=>assertNamespaceEnvironment(bad));
 let reads=0;const accessor={...fixed};Object.defineProperty(accessor,'HOME',{get(){reads++;return fixed.HOME}});
 assert.throws(()=>assertNamespaceEnvironment(accessor));assert.equal(reads,0);
});
