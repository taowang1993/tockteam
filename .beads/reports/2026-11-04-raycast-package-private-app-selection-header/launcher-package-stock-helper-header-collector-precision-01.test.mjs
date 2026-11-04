import assert from 'node:assert/strict';
import test from 'node:test';
import {createPackagingHeaderCollector} from './launcher-package-stock-helper-header-collector-01.mjs';

test('marks incomplete textual prefixes and preserves UTF-8 source offsets without retaining bodies',()=>{
 const collector=createPackagingHeaderCollector();
 collector.push('//🙂\nexport {\n  alpha\n}\nimport {\n  beta\n} from "x";\nexport { ready };\n');
 collector.push('export function one(){ throw new Error("secret body"); }\r\nconst same=1;\nconst same=2;\n');
 const result=collector.finish();
 const [exports,imports,completeList,fn,first,second]=result.headers;
 assert.equal(exports.prefixMayContinue,true);
 assert.equal(imports.prefixMayContinue,true);
 assert.equal(completeList.prefixMayContinue,false);
 assert.equal(fn.prefixMayContinue,true);
 assert.equal(first.prefixMayContinue,true);
 assert.equal(exports.lineNumber,2);
 assert.equal(exports.headerStartByte,Buffer.byteLength('//🙂\n'));
 assert.equal(fn.lineEnding,'CRLF');
 assert.equal(fn.snippet,'export function one(');
 assert.equal(JSON.stringify(result).includes('secret body'),false);
 assert.equal(JSON.stringify(result).includes('same=1'),false);
 assert.deepEqual(result.duplicateNamedDeclarationGroups,[[4,5]]);
 assert.equal(result.importExportDuplicateCandidatesAssessed,false);
 for(const row of result.headers){assert.equal(row.semanticTopLevelEstablished,false);assert.equal(row.syntaxCompletionEstablished,false);}
 assert.equal(result.contractCompletenessEstablished,false);
 assert.equal(result.functionBodiesPersisted,false);
});
