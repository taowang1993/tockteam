import { createHash } from 'node:crypto'
import { tockTeamSkin } from '../plugins/skins/src/skins.ts'
import { launcherOriginalThemeTokens, parseLauncherThemeProjection, type LauncherThemeProjection } from './launcher-theme.ts'
import { isUserRaycastHudTitle } from './user-raycast-hud-contract.ts'

export const HUD_DOCUMENT_WIDTH = 640
export const HUD_DOCUMENT_HEIGHT = 160

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/gu, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!)
}

function css(theme: LauncherThemeProjection): string {
  const tokens = theme.skinId === null
    ? launcherOriginalThemeTokens(theme.mode)
    : tockTeamSkin(theme.skinId)!.palettes[theme.mode].tokens
  return `:root{--dsw-alias-bg-overlay:${tokens['--dsw-alias-bg-overlay']};--dsw-alias-label-primary:${tokens['--dsw-alias-label-primary']};--dsw-alias-border-l1:${tokens['--dsw-alias-border-l1']};color-scheme:${theme.mode}}*{box-sizing:border-box}html,body{width:100%;height:100%;margin:0}body{display:grid;place-items:center;background:transparent;font-family:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-size:14px;line-height:20px;font-weight:500;color:var(--dsw-alias-label-primary)}.hud{max-width:min(560px,calc(100vw - 32px));max-height:calc(100% - 16px);padding:16px 24px;border:1px solid var(--dsw-alias-border-l1);border-radius:24px;background:var(--dsw-alias-bg-overlay);box-shadow:0 4px 18px rgb(0 0 0 / 0.14)}.hud__title{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;white-space:pre-wrap;overflow-wrap:anywhere}`
}

export function userRaycastHudDocument(title: string, theme: LauncherThemeProjection): string {
  if (!isUserRaycastHudTitle(title)) throw new Error('Invalid HUD title')
  const projection = parseLauncherThemeProjection(theme)
  const style = css(projection)
  const hash = createHash('sha256').update(style).digest('base64')
  const policy = `default-src 'none'; script-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; style-src 'sha256-${hash}'`
  const skinAttribute = projection.skinId === null ? '' : ` data-tockteam-skin="${escapeHtml(projection.skinId)}"`
  return `<!doctype html><html lang="en"${skinAttribute}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${escapeHtml(policy)}"><title>TockTeam HUD</title><style>${style}</style></head><body><div class="hud" role="status" aria-live="polite" aria-atomic="true"><div class="hud__title">${escapeHtml(title)}</div></div></body></html>`
}
