import assert from 'node:assert/strict';
import test from 'node:test';
import {createPackagingHeaderCollector} from './launcher-package-stock-helper-header-collector-01.mjs';

test('keeps the longest complete UTF-8 prefix at the line-prefix boundary',()=>{
 const collector=createPackagingHeaderCollector(),first='import '+'a'.repeat(4088);
 assert.equal(Buffer.byteLength(first),4095);
 collector.push(first+'🙂Z\n');
 const result=collector.finish();
 assert.equal(result.headers[0].snippet,first);
 assert.equal(result.headers[0].sourceLineTruncated,true);
 assert.equal(result.headers[0].prefixMayContinue,true);
 assert.equal(result.headers[0].headerEndByteExclusive,4095);
});

test('applies the aggregate header text budget before the row limit',()=>{
 const collector=createPackagingHeaderCollector();
 const source=Array.from({length:64},(_,i)=>'const identifier_'+String(i).padStart(2,'0')+'_'+'x'.repeat(42)+' = '+i+';\n').join('');
 assert.ok(Buffer.byteLength(source)<8195);
 collector.push(source);const result=collector.finish();
 assert.ok(result.headers.length<64);
 assert.ok(result.omittedHeaderCandidatesDueToTextBudget>0);
 assert.ok(result.retainedHeaderUtf8BytesIncludingNames<=4096);
 assert.ok(Buffer.byteLength(JSON.stringify(result,null,2))<=49152);
});

test('accepts exactly 69722 source bytes without retaining a giant text result',()=>{
 const collector=createPackagingHeaderCollector();
 for(let i=0;i<8;i++)collector.push('x'.repeat(8192));
 collector.push('x'.repeat(4186));const result=collector.finish();
 assert.equal(result.decodedUtf8Bytes,69722);assert.equal(result.longLineCount,1);assert.ok(result.longLineDetails.length<=32);
 const overLimit=createPackagingHeaderCollector();
 for(let i=0;i<8;i++)overLimit.push('x'.repeat(8192));
 overLimit.push('x'.repeat(4186));assert.throws(()=>overLimit.push('x'),/Invalid header inventory:/);
 const oversizedChunk=createPackagingHeaderCollector();
 assert.throws(()=>oversizedChunk.push('x'.repeat(8196)),/Invalid header inventory:/);
});

test('rejects invalid input and enforces the finished lifecycle',()=>{
 for(const value of [null,1,{},'x\ud800']){const collector=createPackagingHeaderCollector();assert.throws(()=>collector.push(value),/Invalid header inventory:/);}
 const collector=createPackagingHeaderCollector();collector.push('const valid = 1;\n');collector.finish();
 assert.throws(()=>collector.push('const later = 2;\n'),/Invalid header inventory:/);
 assert.throws(()=>collector.finish(),/Invalid header inventory:/);
});
