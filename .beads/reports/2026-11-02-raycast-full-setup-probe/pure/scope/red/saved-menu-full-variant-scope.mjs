import assert from 'node:assert/strict'
import { isAbsolute, relative } from 'node:path'

// Contract projection of the existing work-only boundary; no filesystem operation.
export function captureFullVariantScope(options) {
  const fromWork = relative('/Users/taowang/Documents/Codex/2026-10-31/read/work', options.directory)
  assert.ok(fromWork.length > 0 && !isAbsolute(fromWork) && fromWork.split('/').every(part => part !== '..'))
  return options
}
