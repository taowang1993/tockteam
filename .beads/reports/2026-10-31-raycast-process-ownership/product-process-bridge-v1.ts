import type { ChildProcess, spawn } from 'node:child_process'
// @ts-expect-error Shared first-party process ownership is implemented in the build scripts too.
import { spawnOwnedChild as spawnTracked, trackOwnedChild as track, stopOwnedChild as stop } from '../scripts/trusted-raycast-process.mjs'

export const spawnOwnedChild: typeof spawn = spawnTracked
export function trackOwnedChild<T extends ChildProcess>(child: T, options: Readonly<{ detached: boolean }>): T { return track(child, options) as T }
export const stopOwnedChild: (child: ChildProcess, graceMs?: number, group?: boolean) => Promise<void> = stop
