import { resolveUserRaycastImageSource, type UserRaycastResolvedImage } from './user-raycast-image-assets.ts'
import { snapshotUserRaycastAlertOptions, type UserRaycastAlertIcon } from './user-raycast-alert-contract.ts'
import { snapshotUserRaycastAlertArtwork, type UserRaycastAlertArtwork } from './user-raycast-alert-artwork-contract.ts'
import type { LauncherThemeProjection } from './launcher-theme.ts'
import { userRaycastImageResourceTarget } from './user-raycast-image-resource-target.ts'
import type { createUserRaycastMarkdownImageResources } from './user-raycast-markdown-image-resources.ts'

export { snapshotUserRaycastAlertArtwork } from './user-raycast-alert-artwork-contract.ts'
const invalid = (): never => { throw new Error('Invalid or unsupported confirmation artwork') }

/** Resolve child-owned artwork before crossing into Host or browser presentation. */
export async function resolveUserRaycastAlertArtwork(icon: UserRaycastAlertIcon, assets: string, signal: AbortSignal, mode: LauncherThemeProjection['mode'], resources?: Pick<ReturnType<typeof createUserRaycastMarkdownImageResources>, 'resolve'>): Promise<UserRaycastAlertArtwork> {
  signal.throwIfAborted()
  if (mode !== 'light' && mode !== 'dark') return invalid()
  const normalized = snapshotUserRaycastAlertOptions({ title: '', icon }).request.icon
  if (normalized === undefined) return invalid()
  type Source = Extract<UserRaycastAlertIcon, { source: unknown }>['source']
  const select = (input: Source) => ({
    source: typeof input === 'string' || 'fileIcon' in input ? input : input[mode],
    preferDarkAsset: mode === 'dark' && typeof input === 'string',
  })
  const style = typeof normalized === 'string' ? undefined : normalized
  const primaryInput = typeof normalized === 'string' ? normalized : 'fileIcon' in normalized ? { fileIcon: normalized.fileIcon } : normalized.source
  const inputs = [select(primaryInput), style?.fallback == null ? undefined : select(style.fallback)]
  let rejectedSource = false
  let images: Array<UserRaycastResolvedImage | undefined>
  if (resources) {
    const slots = inputs.map(input => {
      if (input?.source === undefined) return undefined
      try { return userRaycastImageResourceTarget(input.source, assets, input.preferDarkAsset) } catch { rejectedSource = true; return undefined }
    })
    if (slots.every(slot => slot === undefined)) return invalid()
    const values = await resources.resolve(slots.flatMap(slot => slot ? [slot.target] : []), signal)
    let index = 0
    images = slots.map(slot => {
      if (!slot) return undefined
      const value = values[index++]
      return value?.status === 'ready' ? { source: value.source, ...(slot.rendering ? { rendering: slot.rendering } : {}) } : undefined
    })
  } else {
    images = inputs.map(input => {
      if (typeof input?.source !== 'string') return undefined
      signal.throwIfAborted()
      try { return resolveUserRaycastImageSource(input.source, assets, input.preferDarkAsset) } catch { return undefined }
    })
  }
  signal.throwIfAborted()
  const [primary, alternative] = images, fallback = style?.fallback === null ? null : alternative
  const source = primary ?? fallback
  if (source == null) return resources && !rejectedSource ? null : invalid()
  if (typeof normalized === 'string') return snapshotUserRaycastAlertArtwork(source.rendering ? { source: source.source, sourceRendering: source.rendering } : source.source)
  const resolved: UserRaycastAlertArtwork = Object.freeze({ source: source.source,
    ...(source.rendering ? { sourceRendering: source.rendering } : {}),
    ...(primary !== undefined && fallback !== undefined ? { fallback: fallback?.source ?? null, ...(fallback?.rendering ? { fallbackRendering: fallback.rendering } : {}) } : {}),
    ...(style?.mask === undefined ? {} : { mask: style.mask }),
    ...(style?.tintColor === undefined ? {} : { tintColor: style.tintColor }),
  })
  return snapshotUserRaycastAlertArtwork(resolved)
}
