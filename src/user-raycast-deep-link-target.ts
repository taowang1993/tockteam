import { setImmediate } from 'node:timers/promises'
import type { UserRaycastInstallCatalog } from './user-raycast-catalog.ts'
import type { UserRaycastInstall } from './user-raycast-install.ts'
import { snapshotUserRaycastCommandLaunch, UserRaycastCommandLaunchError, type UserRaycastCommandLaunch, type UserRaycastLaunchProps } from './user-raycast-launch.ts'

export type UserRaycastDeepLinkTarget = Readonly<{ installationId: string; install: UserRaycastInstall; command: string; digest: string; mode: 'view' | 'no-view' | 'menu-bar'; input: UserRaycastLaunchProps }>

/** Resolve current installed bytes only; execution still belongs to the existing command owner. */
export async function resolveUserRaycastDeepLinkTarget(catalog: UserRaycastInstallCatalog, request: UserRaycastCommandLaunch, isCurrent: () => boolean = () => true): Promise<UserRaycastDeepLinkTarget> {
  const current = () => { if (!isCurrent()) throw new UserRaycastCommandLaunchError('cancelled') }
  current()
  let intent: UserRaycastCommandLaunch
  try {
    intent = snapshotUserRaycastCommandLaunch(request)
    if (Reflect.ownKeys(request).length !== Object.keys(intent).length || !intent.extensionName || !intent.ownerOrAuthorName
      || intent.context !== undefined || intent.fallbackText?.includes('\0')) throw Error('Invalid link intent')
  } catch { throw new UserRaycastCommandLaunchError('invalid-input') }
  const matches: Array<{ id: string; digest: string; ownerOrAuthorName?: string }> = []
  for (const entry of catalog.iterateIdentities()) {
    current()
    const identity = entry.identity
    if (identity?.candidate.extensionId === intent.extensionName) matches.push({ id: entry.id, digest: identity.candidate.digest,
      ...(identity.ownerOrAuthorName === undefined ? {} : { ownerOrAuthorName: identity.ownerOrAuthorName }) })
    await setImmediate(); current()
  }
  const exact = matches.filter(match => match.ownerOrAuthorName === intent.ownerOrAuthorName)
  if (exact.length > 1 || exact.length === 0 && matches.length !== 1) throw new UserRaycastCommandLaunchError('not-installed')
  const selected = (exact[0] ?? matches[0])!, install = catalog.reviewSelection(selected.id, selected.digest).install
  const prepared = install.prepareCommandLaunch(intent.name, { launchType: intent.type,
    ...(intent.arguments === undefined ? {} : { arguments: intent.arguments }), ...(intent.fallbackText === undefined ? {} : { fallbackText: intent.fallbackText }) }, selected.digest)
  const mode = prepared.candidate.mode ?? 'view'
  if (mode === 'menu-bar' && intent.type === 'background') throw new UserRaycastCommandLaunchError('invalid-input')
  current()
  return Object.freeze({ installationId: selected.id, install, command: intent.name, digest: selected.digest, mode, input: prepared.launch })
}
