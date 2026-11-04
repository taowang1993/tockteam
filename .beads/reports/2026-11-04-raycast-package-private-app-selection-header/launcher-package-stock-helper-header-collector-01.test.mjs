import assert from 'node:assert/strict';
import test from 'node:test';
import {createPackagingHeaderCollector} from './launcher-package-stock-helper-header-collector-01.mjs';

test('bounds retained candidate rows and serialized metadata independently from text bytes',()=>{
 const collector=createPackagingHeaderCollector();
 collector.push(Array.from({length:256},(_,i)=>'const h'+i+'=0;\n').join(''));
 const result=collector.finish();
 assert.equal(result.headers.length,64);
 assert.equal(result.omittedHeaderCandidatesDueToRowLimit,192);
 assert.ok(result.retainedHeaderUtf8BytesIncludingNames<=4096);
 assert.ok(Buffer.byteLength(JSON.stringify(result,null,2))<=49152);
 assert.ok(result.headers.every(row=>!row.snippet.includes('=')),'initializers and function bodies are not retained');
 assert.equal(result.candidateInventoryNotAst,true);
 assert.equal(result.allImportsOrExportsFound,false);
 assert.equal(result.duplicateClaimCoversNamedDeclarationsOnly,true);
});
