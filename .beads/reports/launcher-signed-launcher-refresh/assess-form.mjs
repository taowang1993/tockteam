import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { validateReport, readFileNoFollow, readSafeJsonLine } from './scene-result-reader.mjs'
const stage = import.meta.dirname
const originalStage = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-form-preferences.noindex-wZVf6I'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
assert.equal(hash(fs.readFileSync(join(stage, 'scene-result-reader.mjs'))), 'a159bbd5defe4f48bda7991c3f647ab44f876c0993eb9cab2b78f9e80531debc')
const recipeBytes = readFileNoFollow(join(stage, 'form-launch-inputs.json'), 1024 * 1024).bytes
assert.equal(hash(recipeBytes), 'a44eb16741caac5540c6c7c3f99d712d4426809f7e8b35e45d09cea6bfec1003')
const recipe = JSON.parse(recipeBytes)
const outerPath = join(originalStage, 'form-editing-outer-result.json')
const outerBytes = readFileNoFollow(outerPath, 512 * 1024).bytes
const outer = JSON.parse(outerBytes)
assert.equal(outer.scene, 'form-editing')
assert.equal(outer.scenePassed, false)
assert.equal(outer.appProcessExitVerified, false)
assert.equal(outer.ownedGroupRetired, true)
assert.equal(outer.securityAgentAppeared, false)
assert.equal(outer.outputExceeded, false)
assert.equal(outer.recipeSha256, hash(recipeBytes))
assert.equal(outer.repoHead, recipe.repository.head)
assert.deepEqual(outer.status, { code: 0, signal: null })
assert.equal(outer.errors.length, 1)
assert.equal(outer.errors[0].phase, 'outer-run')
assert.ok(outer.errors[0].stack.includes('validateReport'))
assert.equal(outer.inputPinsAfter.pins, recipe.pins.length)
const stdout = readFileNoFollow(join(originalStage, 'form-editing.stdout.log'), 2 * 1024 * 1024).bytes.toString('utf8')
const start = readSafeJsonLine(stdout, 'starting-composed-private-app'), terminal = readSafeJsonLine(stdout, 'terminal')
assert.equal(terminal.checksPassed, true)
assert.equal(terminal.cleanupPassed, true)
assert.equal(outer.reportPath, terminal.result)
const reportBytes = readFileNoFollow(terminal.result, 8 * 1024 * 1024).bytes
assert.equal(hash(reportBytes), outer.reportSha256)
const report = JSON.parse(reportBytes)
const checked = validateReport('form-editing', recipe, start, terminal, report)
const qaPath = join(stage, 'form-visual-qa.json'), qaBytes = readFileNoFollow(qaPath, 128 * 1024).bytes
const qa = JSON.parse(qaBytes)
assert.equal(qa.allOriginalsInspected, true)
assert.equal(qa.accepted, true)
assert.deepEqual(qa.captures.map(row => ({ file: row.file, bytes: row.bytes, sha256: row.sha256 })), report.captures.map(row => ({ file: row.file, bytes: row.bytes, sha256: row.sha256 })))
const receipt = {
  schema: 'signed-form-saved-assessment/v1',
  scene: 'form-editing',
  sceneEvidenceAccepted: true,
  normalCliExitVerified: true,
  ownedGroupRetired: true,
  securityAgentAppeared: false,
  appProcessExitVerified: false,
  originalOuterFlagsChanged: false,
  originalOuter: { path: outerPath, bytes: outerBytes.length, sha256: hash(outerBytes), originalScenePassed: false, originalErrors: outer.errors },
  report: { path: terminal.result, bytes: reportBytes.length, sha256: hash(reportBytes) },
  visualQa: { path: qaPath, bytes: qaBytes.length, sha256: hash(qaBytes) },
  reader: { path: join(stage, 'scene-result-reader.mjs'), sha256: hash(fs.readFileSync(join(stage, 'scene-result-reader.mjs'))) },
  repoHead: recipe.repository.head,
  packageProofSha256: recipe.packageProof.sha256,
  formRuntimeRecipeSha256: hash(recipeBytes),
  sourceInputPinsStable: recipe.pins.length,
  captureReadbacks: checked.captureReadbacks,
  currentSignedFormAccepted: true,
  interpretation: 'Separate saved-data assessment corrects two reader schema mistakes. Original outer failure and all raw records remain unchanged. No app or producer was rerun.',
  wholeAppBuiltFromCurrentSource: false,
  wholeGoalComplete: false,
}
const output = join(stage, 'form-editing-saved-assessment.json')
fs.writeFileSync(output, JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify({ path: output, sha256: hash(fs.readFileSync(output)), sceneEvidenceAccepted: true, originalOuterScenePassed: false }))
