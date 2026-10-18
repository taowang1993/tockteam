import { tockTeamSkin } from '../plugins/skins/src/skins.ts'
import { launcherOriginalThemeTokens, parseLauncherThemeProjection, type LauncherThemeProjection } from './launcher-theme.ts'
import { userRaycastImageColor, userRaycastImagePalette, type UserRaycastImageColor, type UserRaycastImageColorContext } from './user-raycast-image-color.ts'
import type { UserRaycastSVGPalette } from './user-raycast-svg-palette.ts'

export type UserRaycastImageTint = UserRaycastImageColor

function userRaycastImageColorContext(theme: LauncherThemeProjection): UserRaycastImageColorContext {
  const projection = parseLauncherThemeProjection(theme)
  const tokens = projection.skinId === null ? launcherOriginalThemeTokens(projection.mode) : tockTeamSkin(projection.skinId)!.palettes[projection.mode].tokens
  return {
    mode: projection.mode,
    primary: tokens['--dsw-alias-label-primary']!,
    secondary: tokens['--dsw-alias-label-secondary']!,
    background: tokens['--dsw-alias-bg-overlay']!,
  }
}

/** Resolve the fixed SVG palette against the captured Host theme. */
export function userRaycastImageThemePalette(theme: LauncherThemeProjection): UserRaycastSVGPalette {
  return userRaycastImagePalette(userRaycastImageColorContext(theme))
}

/** Resolve a selected tint against the captured Host theme and card surface. */
export function userRaycastImageTint(value: UserRaycastImageTint | null | undefined, theme: LauncherThemeProjection): string | undefined {
  const projection = parseLauncherThemeProjection(theme)
  if (value === undefined || value === null) return
  return userRaycastImageColor(value, userRaycastImageColorContext(projection))
}
