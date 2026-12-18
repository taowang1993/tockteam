import {test} from 'node:test'
import assert from 'node:assert/strict'
import {locations} from './paths.mjs'
test('The two catalog positions differ by six ancestors and have identical byte lengths',()=>{
  const roots=locations('/private/tmp/tl-check.noindex-Ab1cDe','tockteam-user-raycast-roster-0123.noindex')
  assert.deepEqual(roots.map(r=>r.split('/').length-1),[7,13])
  assert.deepEqual(roots.map(r=>Buffer.byteLength(r)),[227,227])
  for (const r of roots) assert.ok(r.endsWith('/carrier/tockteam-user-raycast-roster-0123.noindex/catalog'))
})
