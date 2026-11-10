import assert from 'node:assert/strict'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import type { TestContext } from 'node:test'
import { observeSpawnedChildren, type CapturedChildRetirement } from './user-raycast-child-retirement.ts'

export function observeTrustedRaycastChildren(t: TestContext) {
  const observer = observeSpawnedChildren(t)
  const receipts = (): readonly CapturedChildRetirement[] => observer.matching(args => {
    const [, loader, resolver, child] = args
    if (loader !== '--import' || !child || basename(child) !== 'child.mjs') return false
    const workspace = dirname(child)
    return basename(workspace).startsWith('tockteam-trusted-raycast-') && dirname(workspace) === tmpdir()
      && resolver === join(workspace, 'resolution.mjs')
  })
  return {
    started(expected: number): readonly CapturedChildRetirement[] {
      const children = receipts()
      assert.equal(children.length, expected, 'Expected original trusted command children')
      return children
    },
    assertRetired(): void {
      for (const child of receipts()) {
        child.assertRetired()
        t.diagnostic(`Retired trusted command child: ${child.pid}`)
      }
    },
  }
}
