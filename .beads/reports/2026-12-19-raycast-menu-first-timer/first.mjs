import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'

// In-memory trials use the same schedule after the first break.
export function trialSchedule(source, delay = 8) {
  assert.ok(delay === 1 || delay === 8)
  assert.equal(createHash('sha256').update(source).digest('hex'), '2a65f3c74081cf06ce1fc757fe3828cd691e65d4ae7f92ffb86f2b7aa30d99d5')
  const loop = '        for (let offset = 0; offset < buttons.length; offset += buttonsPerTurn) {'
  const check = 'if (offset && !refreshGroup(group, recheck))'
  for (const token of [loop, check]) assert.equal(source.split(token).length, 2)
  const pause = 'const pause = () => new Promise<void>'
  const timer = 'setTimeout(resume, betweenGroupsMs)'
  for (const token of [pause, timer]) assert.equal(source.split(token).length, 2)
  if (delay === 1) {
    source = source.replace(pause, 'const pause = (ms = betweenGroupsMs) => new Promise<void>')
      .replace(timer, 'setTimeout(resume, ms)')
  }
  return source.replace(loop, `        const delayedFirst = buttons.length > buttonsPerTurn
        if (delayedFirst) {
          if (!current()) return false
          await pause(${delay === 1 ? 1 : ""})
        }
${loop}`).replace(check, 'if ((offset || delayedFirst) && !refreshGroup(group, recheck))')
}

// These are elapsed times in the launcher's clock. A gap is the whole interval
// between callbacks, even if several kinds of synchronous work fall inside it.
export function firstIntervals({ samples, finishProfile: finish, groups: [draw], restoreStart, firstButton, publication, wallMs }) {
  assert.ok(samples.every((v,i) => Number.isFinite(v) && (!i || v >= samples[i-1])))
  assert.ok(finish.end >= finish.start && draw.start >= finish.end && firstButton >= draw.start &&
    firstButton <= draw.end && draw.end <= publication.end)
  function containing({ start, end }) {
    const i = samples.findIndex(t => t > start)
    assert.ok(i > 0 && samples[i] >= end, 'Missing or interrupted timer interval')
    return { i, gap: samples[i] - samples[i-1] }
  }
  const validation = containing(finish), update = containing(draw)
  assert.ok(restoreStart <= finish.start && publication.end - restoreStart <= wallMs)
  const elapsed = t => t - restoreStart
  return {
    validationGap: validation.gap, drawGap: update.gap, breaksBeforeFirst: update.i - validation.i,
    before: finish.start - samples[validation.i-1], finish: finish.end - finish.start,
    preparation: draw.start - finish.end, draw: draw.end - draw.start, remainder: samples[update.i] - draw.end,
    firstButtonMs: elapsed(firstButton), firstEightMs: elapsed(draw.end)
  }
}
