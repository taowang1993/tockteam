import assert from 'node:assert/strict'
import test from 'node:test'
// @ts-expect-error First-party proof-only AX diagnostic normalizer.
import { ownedExternalAxQueryResult } from '../scripts/raycast-owned-external-effects-proof.mjs'

const stages = [
  'application',
  'application-timeout',
  'focused-element',
  'focused-element-value',
  'focused-timeout',
  'selected-text',
  'selected-text-value',
  'text-encoding',
] as const

test('ordinary selected text and unavailable reasons pass through without diagnostics', () => {
  const selectedText = 'Owned External Selected Text 李'
  const selected = ownedExternalAxQueryResult(selectedText)
  assert.deepEqual(selected, { result: selectedText })
  assert.equal(Object.hasOwn(selected, 'diagnostic'), false)

  for (const unavailable of ['permission', 'target', 'no-selection', 'unavailable']) {
    const value = { unavailable }
    const observed = ownedExternalAxQueryResult(value)
    assert.deepEqual(observed, { result: value })
    assert.equal(Object.hasOwn(observed, 'diagnostic'), false)
  }
})

test('private diagnostics preserve only the value-free reason and bounded stage/status', () => {
  for (const [index, stage] of stages.entries()) {
    const status = index === 0 ? -100000 : index === stages.length - 1 ? 0 : -25202
    const value = { unavailable: 'unavailable', axDiagnostic: { stage, status } }
    const observed = ownedExternalAxQueryResult(value)
    assert.deepEqual(observed, {
      result: { unavailable: 'unavailable' },
      diagnostic: { stage, status },
    })
  }
})

test('malformed diagnostic data is rejected with fixed text without invoking getters', () => {
  const privateText = 'DO NOT DISCLOSE AX VALUE 7b37'
  const validDiagnostic = { stage: 'focused-element', status: -25202 }
  let getterCalls = 0
  const accessorOuterUnavailable = Object.defineProperties({}, {
    unavailable: { enumerable: true, get: () => { getterCalls++; return 'unavailable' } },
    axDiagnostic: { enumerable: true, value: validDiagnostic },
  })
  const accessorOuterDiagnostic = Object.defineProperties({}, {
    unavailable: { enumerable: true, value: 'unavailable' },
    axDiagnostic: { enumerable: true, get: () => { getterCalls++; return validDiagnostic } },
  })
  const accessorInnerStage = Object.defineProperties({}, {
    stage: { enumerable: true, get: () => { getterCalls++; return 'focused-element' } },
    status: { enumerable: true, value: -25202 },
  })
  const accessorInnerStatus = Object.defineProperties({}, {
    stage: { enumerable: true, value: 'focused-element' },
    status: { enumerable: true, get: () => { getterCalls++; return -25202 } },
  })

  const invalidValues: unknown[] = [
    { unavailable: 'permission', axDiagnostic: validDiagnostic },
    { unavailable: 'unavailable', axDiagnostic: { stage: privateText, status: -25202 } },
    { unavailable: 'unavailable', axDiagnostic: { stage: 'focused-element', status: Number.NaN } },
    { unavailable: 'unavailable', axDiagnostic: { stage: 'focused-element', status: 1 } },
    { unavailable: 'unavailable', axDiagnostic: { stage: 'focused-element', status: -100001 } },
    { unavailable: 'unavailable', axDiagnostic: { stage: 'focused-element', status: -2.5 } },
    { unavailable: 'unavailable', axDiagnostic: { stage: 'focused-element', status: Number.MAX_SAFE_INTEGER } },
    { unavailable: 'unavailable', axDiagnostic: { ...validDiagnostic, privateValue: privateText } },
    { unavailable: 'unavailable', axDiagnostic: validDiagnostic, privateValue: privateText },
    { unavailable: 'unavailable', axDiagnostic: validDiagnostic, extra: true },
    accessorOuterUnavailable,
    accessorOuterDiagnostic,
    { unavailable: 'unavailable', axDiagnostic: accessorInnerStage },
    { unavailable: 'unavailable', axDiagnostic: accessorInnerStatus },
    Object.assign(Object.create({ inherited: true }) as object, { unavailable: 'unavailable', axDiagnostic: validDiagnostic }),
    Object.assign(Object.create({ stage: 'focused-element' }) as object, { unavailable: 'unavailable', axDiagnostic: { status: -25202 } }),
    Object.defineProperty({ unavailable: 'unavailable' }, 'axDiagnostic', { value: validDiagnostic, enumerable: false }),
    { unavailable: 'unavailable', axDiagnostic: Object.defineProperty({ ...validDiagnostic }, 'privateValue', { value: privateText, enumerable: false }) },
  ]

  for (const value of invalidValues) {
    assert.throws(() => ownedExternalAxQueryResult(value), (error: unknown) => {
      assert.ok(error instanceof Error)
      assert.equal(error.message, 'Invalid owned AX diagnostic')
      assert.equal(error.message.includes(privateText), false)
      return true
    })
  }
  assert.equal(getterCalls, 0)
})
