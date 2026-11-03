import test from 'node:test';
import assert from 'node:assert/strict';
import { captureNamespaceSummary } from './launcher-package-namespace-summary-01.mjs';
import { createNamespaceSummaryFixture } from './launcher-package-namespace-summary-fixture-01.mjs';

test('captures two stable metadata-only passes without hashing file contents', () => {
  const f=createNamespaceSummaryFixture();
  assert.equal('hashFile' in f.ports,false);
  const result=captureNamespaceSummary(f.ports,f.expectedOptions());
  assert.equal(result.snapshotComplete,true);
  assert.equal(result.contentHashed,false);
  assert.equal(result.toolExecutionAdmitted,false);
  assert.equal(result.rawLiteralLinksOnly,true);
  assert.equal(result.noTotalHeapBoundClaim,true);
  assert.equal(result.passes,2);
  assert.deepEqual(result.rootIdentity,f.identity);
  assert.deepEqual(result.counts,{entries:5,files:3,directories:1,symlinks:1,fileBytes:4102,maxFileBytes:4096});
  assert.match(result.metadataSha256,/^[a-f0-9]{64}$/);
  assert.ok(result.metadataBytes>0);
  assert.equal(f.events.filter(e=>e[0]==='readLink').length,2);
  assert.equal(f.events.some(e=>e[0]==='hashFile'),false);
});
