import assert from 'node:assert/strict'
import test from 'node:test'
import { createPayloadCaptureSession } from './launcher-package-production-payload-capture-01.mjs'
import { makePayloadFixture } from './launcher-package-production-payload-fixtures-01.mjs'
const cases=[['undefined',undefined],['null',null],['false',false],['zero',0],['empty string','']]
for(const [label,value] of cases) test('retains a failed session when a port throws '+label,()=>{
  const f=makePayloadFixture(),session=createPayloadCaptureSession(f.options)
  f.ports.stat=path=>{f.events.push({operation:'throwing-stat',path});throw value}
  let caught=false
  try {session.capture(f.request,f.ports)} catch(error) {caught=true;assert.equal(error,value)}
  assert.equal(caught,true)
  assert.equal(session.summary().failed,true)
  const count=f.events.length
  let repeated=false
  try {session.capture(f.request,f.ports)} catch(error) {repeated=true;assert.equal(error,value)}
  assert.equal(repeated,true)
  assert.equal(f.events.length,count)
})
