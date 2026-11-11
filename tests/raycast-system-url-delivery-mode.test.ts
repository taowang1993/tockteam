import assert from 'node:assert/strict'
import test from 'node:test'
import { assertSystemUrlDeliveryMode } from '../scripts/raycast-system-url-delivery-proof.mjs'

const validPath = '/virtual/codex-test-only/system-url-helper-proof.json'
const validSha = 'a'.repeat(64)
const approvedInput = {
  scene: 'open-url-command-link',
  disposableInstalled: true,
  singleInstall: true,
  helperProofPath: validPath,
  helperProofSha256: validSha,
  approved: true,
}

test('legacy scenes stay in default mode without helper proof or approval', () => {
  for (const scene of ['legacy-command', 'color-picker/menu-bar', 'google-chrome/new-window']) {
    assert.equal(assertSystemUrlDeliveryMode({ scene }), false)
  }
})

test('helper proof fields require explicit approval', () => {
  assert.throws(() => assertSystemUrlDeliveryMode({
    scene: 'open-url-command-link',
    helperProofPath: validPath,
    helperProofSha256: validSha,
  }))
  assert.throws(() => assertSystemUrlDeliveryMode({
    scene: 'open-url-command-link',
    approved: true,
    helperProofPath: validPath,
  }))
  assert.throws(() => assertSystemUrlDeliveryMode({
    scene: 'open-url-command-link',
    approved: true,
    helperProofSha256: validSha,
  }))
})

test('approval without both helper proof fields is rejected', () => {
  assert.throws(() => assertSystemUrlDeliveryMode({
    scene: 'open-url-command-link',
    approved: true,
  }))
})

test('helper proof paths must be canonical absolute paths', () => {
  for (const helperProofPath of [
    'relative/helper-proof.json',
    '/virtual/../helper-proof.json',
    '/virtual/codex-test-only/./helper-proof.json',
    '/virtual//codex-test-only/helper-proof.json',
    '/virtual/codex-test-only/\u0000helper-proof.json',
  ]) {
    assert.throws(() => assertSystemUrlDeliveryMode({ ...approvedInput, helperProofPath }))
  }
})

test('helper proof hashes must be exactly 64 lowercase hexadecimal characters', () => {
  for (const helperProofSha256 of [
    'A'.repeat(64),
    'g'.repeat(64),
    'a'.repeat(63),
    'a'.repeat(65),
  ]) {
    assert.throws(() => assertSystemUrlDeliveryMode({ ...approvedInput, helperProofSha256 }))
  }
})

test('approved helper mode requires the exact command-link scene and both private-install flags', () => {
  assert.throws(() => assertSystemUrlDeliveryMode({ ...approvedInput, scene: 'legacy-command' }))
  assert.throws(() => assertSystemUrlDeliveryMode({ ...approvedInput, disposableInstalled: false }))
  assert.throws(() => assertSystemUrlDeliveryMode({ ...approvedInput, singleInstall: false }))
})

test('approved command-link mode accepts complete synthetic proof pins without reading a file', () => {
  assert.equal(assertSystemUrlDeliveryMode(approvedInput), true)
})
