import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { captureShot, preferenceDialogScreenshot, runCommandPreferenceDialogs } from './run-dd11-preferences-and-fallback.mjs'

const fixtures = [
  { entry: { extensionId: 'owned-preferences-proof', command: 'open' } },
  { entry: { extensionId: 'owned-command-preferences-proof', command: 'open' } },
]

test('distinct preference callers preserve separate evidence despite using the same command name', () => {
  assert.deepEqual(fixtures.map(({entry})=>preferenceDialogScreenshot(entry)), [
    'preference-api-owned-preferences-proof-open.png',
    'preference-api-owned-command-preferences-proof-open.png',
  ])
})

test('a completed first dialog remains available when the second visit is interrupted', async () => {
  const records = []
  const first = { valueUnchanged:true, childRetired:true, focusAfterClose:true }
  await assert.rejects(runCommandPreferenceDialogs(undefined,fixtures,{
    async invoke(_page,{entry}) {
      if(entry===fixtures[0].entry) return first
      throw Error('The second dialog timed out')
    },
    record(entry, result) { records.push({entry,result}) },
  }), /second dialog timed out/u)
  assert.deepEqual(records,[{entry:fixtures[0].entry,result:first}])
})

test('an accidental duplicate screenshot cannot replace prior evidence',async t=>{
  const directory=mkdtempSync(join(realpathSync(tmpdir()),'tockteam-preferences-evidence-test-'))
  t.after(()=>rmSync(directory,{recursive:true,force:false}))
  const outcome = { screenshots:[] }, name='preference-dialog.png'
  const frame = text => ({ async screenshot(options) {
    const bytes=Buffer.from(text)
    if(options.path) writeFileSync(options.path,bytes)
    return bytes
  } })
  await captureShot(frame('first capture'),directory,outcome,name)
  await assert.rejects(captureShot(frame('second capture'),directory,outcome,name),{code:'EEXIST'})
  assert.equal(readFileSync(join(directory,name),'utf8'),'first capture')
  assert.equal(outcome.screenshots.length,1)
})
