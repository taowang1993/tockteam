import assert from 'node:assert/strict';
const PROVIDED=Object.freeze({HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'});
const NATIVE_KEY='__CF_USER_TEXT_ENCODING',NATIVE_VALUE='0x1F5:0x0:0x52';

// Validate an observed copy only. Never change process.env or add preload/path
// authority. The supplied env-i map stays exactly PROVIDED; this one additional
// runtime field is allowed only with the value captured in the preserved abort.
export function assertNamespaceEnvironment(value) {
 assert.ok(value&&typeof value==='object'&&!Array.isArray(value),'Missing runtime environment');
 const descriptors=Object.getOwnPropertyDescriptors(value),keys=Reflect.ownKeys(descriptors);
 assert.ok(keys.every(k=>typeof k==='string'&&(Object.hasOwn(PROVIDED,k)||k===NATIVE_KEY)),'Unexpected runtime environment key');
 for(const [key,expected] of Object.entries(PROVIDED)){
  const d=descriptors[key];assert.ok(d&&Object.hasOwn(d,'value'),'Runtime environment must contain own data fields');
  assert.equal(d.value,expected,'Changed supplied environment field '+key);
 }
 const native=descriptors[NATIVE_KEY];
 if(native){assert.ok(Object.hasOwn(native,'value'),'Native runtime field must be data');assert.equal(native.value,NATIVE_VALUE,'Changed native text-encoding field')}
 assert.equal(keys.length,native?6:5,'Unexpected runtime environment field count');
 return Object.freeze({providedEnvironmentValidated:true,nativeTextEncodingObserved:Boolean(native)});
}
