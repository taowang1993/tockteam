import assert from 'node:assert/strict'
import childProcess, { type ChildProcess, type SpawnOptions } from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import type { TestContext } from 'node:test'
import { hasOwnedChildRetired } from '../../src/user-raycast-process.ts'

/** Observe the exact handles launched by the default build owner in this private source tree. */
export function observePrivateBuildChildren(t: TestContext, workspace: string) {
  const children: ChildProcess[] = []
  const source = join(workspace, 'source'), originalSpawn = childProcess.spawn
  const observedSpawn = function (this: unknown, ...args: unknown[]): ChildProcess {
    const child = Reflect.apply(originalSpawn, this, args) as ChildProcess
    if ((args[2] as SpawnOptions | undefined)?.cwd === source) children.push(child)
    return child
  } as typeof childProcess.spawn
  const mock = t.mock.method(childProcess, 'spawn', observedSpawn)
  syncBuiltinESMExports()

  return {
    capture(pid: number): ChildProcess {
      const matched = children.filter(child => child.pid === pid)
      assert.equal(matched.length, 1, 'Expected exactly one original build tool for the fixture marker')
      return matched[0]!
    },
    assertRetired(): readonly ChildProcess[] {
      for (const child of children) assert.equal(hasOwnedChildRetired(child, { group: true }), true, 'The original build tool and its group must retire')
      return children.slice()
    },
    restore(): void {
      mock.mock.restore()
      syncBuiltinESMExports()
    },
  }
}
