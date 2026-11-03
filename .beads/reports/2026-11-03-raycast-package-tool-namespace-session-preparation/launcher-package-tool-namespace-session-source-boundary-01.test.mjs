import assert from 'node:assert/strict'
import test from 'node:test'
import { createToolNamespaceSessionFixture, withPinnedToolNamespaceSession } from './launcher-package-tool-namespace-session-fixture-01.mjs'

test('authenticates the real saved-file identity before any synthetic target callback',async()=>{
 const f=await createToolNamespaceSessionFixture()
 f.config.inputs.identity.ino='0'
 await assert.rejects(()=>withPinnedToolNamespaceSession(f),/Source pin identity changed/)
 assert.equal(f.state.identityCalls,0)
 assert.equal(f.state.portsFactories,0)
 assert.equal(f.state.captureCalls,0)
 assert.equal(f.state.portCalls,0)
 assert.equal(f.state.clockCalls,0)
})

for(const [label,limit,message] of [
 ['per-root metadata bytes',{maxMetadataBytesPerRoot:1},/Metadata stream exceeds its cap/],
 ['per-root port calls',{maxPortCallsPerRoot:1},/Namespace port calls exceed their cap/],
])test('enforces '+label+' inside the real namespace helper',async()=>{
 const f=await createToolNamespaceSessionFixture({limits:limit})
 await assert.rejects(()=>withPinnedToolNamespaceSession(f),message)
 assert.equal(f.state.captureCalls,1)
 assert.ok(f.state.portCalls<=f.expectedPortCalls)
})
