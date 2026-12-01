import assert from 'node:assert/strict'
import { isDeepStrictEqual } from 'node:util'

const explanation = error => String(error?.message ?? error).slice(0, 650)

export async function runLinkPhases(result, { observe, cold, warm, resume, beforeWarm }) {
  let at = 'initial-handlers'
  result.coldVerified = false
  result.warmAttempted = false
  result.warmVerified = false
  result.handlerAudit = { final: 'not-sampled' }
  try {
    result.before = observe()
    if (resume) {
      at = 'resume-baseline'
      assert.deepEqual(result.before, resume.baseline, 'Current link handlers differ from the preserved cold check')
      result.cold = resume.cold
    } else {
      at = 'cold'
      result.cold = await cold(result)
    }
    result.coldVerified = true
    at = 'between-handlers'
    result.between = observe()
    assert.deepEqual(result.between, result.before, 'The default link handlers changed before warm delivery')
    if (beforeWarm) {
      at = 'before-warm'
      await beforeWarm(result.cold.result, result)
    }
    at = 'warm'
    result.warmAttempted = true
    result.warm = await warm(result.cold.result, result)
    result.warmVerified = true
  } catch (error) {
    result.failureAt = at
    result.failure = explanation(error)
  } finally {
    if (result.before !== undefined) {
      try {
        result.after = observe()
        result.handlerAudit.final = isDeepStrictEqual(result.before, result.after) ? 'unchanged' : 'changed'
      } catch (error) {
        result.handlerAudit.final = 'unavailable'
        result.handlerAudit.failure = explanation(error)
      }
    }
    if (!result.failure && result.handlerAudit.final !== 'unchanged') {
      result.failureAt = 'final-handlers'
      result.failure = result.handlerAudit.failure ?? 'The default link handlers changed before the final observation'
    }
    result.success = result.warmVerified && !result.failure && result.handlerAudit.final === 'unchanged'
  }
  return result
}

export function coldForWarmResume(previous, { config, coldPath }) {
  assert.equal(previous.schema, 'tockteam-command-links-sequence-result/v2')
  assert.equal(previous.config, config, 'The earlier receipt belongs to a different configuration')
  assert.equal(previous.success,false)
  assert.equal(previous.warmAttempted,false,'Warm was already attempted or its state is unknown')
  assert.equal(previous.warmVerified,false)
  assert.equal(previous.warm,undefined)
  assert.equal(previous.coldVerified,true,'The cold delivery was unverified')
  assert.equal(previous.cold.groupRetired,true)
  assert.deepEqual(previous.cold.exit,{code:0,signal:null})
  assert.equal(previous.cold.result.path,coldPath)
  assert.match(previous.cold.result.sha256,/^[a-f0-9]{64}$/u)
  assert.equal(previous.handlerAudit.final,'unchanged')
  assert.ok(previous.before && previous.after)
  assert.deepEqual(previous.before,previous.after)
  assert.deepEqual(previous.between ?? previous.after,previous.before,'The default link handlers changed before warm delivery')
  return { cold:previous.cold, baseline:previous.before }
}
