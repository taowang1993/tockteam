import { createHash } from 'node:crypto'
import { tockTeamSkin } from '../plugins/skins/src/skins.ts'
import { launcherOriginalThemeTokens, parseLauncherThemeProjection, type LauncherThemeProjection } from './launcher-theme.ts'
import { snapshotUserRaycastAlertRequest, type UserRaycastAlertRequest } from './user-raycast-alert-contract.ts'
import { snapshotUserRaycastAlertArtwork, type UserRaycastAlertArtwork } from './user-raycast-alert-artwork-contract.ts'
import { isUserRaycastRasterSource } from './user-raycast-grid-content.ts'
import { canonicalUserRaycastSVG } from './user-raycast-svg.ts'
import { userRaycastImageThemePalette, userRaycastImageTint } from './user-raycast-image-tint.ts'
import type { UserRaycastSVGPalette } from './user-raycast-svg-palette.ts'

export const USER_RAYCAST_ALERT_DOCUMENT_WIDTH = 520
export const USER_RAYCAST_ALERT_DOCUMENT_HEIGHT = 420

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/gu, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!)
}

function style(theme: LauncherThemeProjection): string {
  const tokens = theme.skinId === null
    ? launcherOriginalThemeTokens(theme.mode)
    : tockTeamSkin(theme.skinId)!.palettes[theme.mode].tokens
  return `:root{color-scheme:${theme.mode};--dsw-alias-bg-overlay:${tokens['--dsw-alias-bg-overlay']};--dsw-alias-label-primary:${tokens['--dsw-alias-label-primary']};--dsw-alias-border-l1:${tokens['--dsw-alias-border-l1']};--dsw-alias-state-error-primary:${tokens['--dsw-alias-state-error-primary']}}*{box-sizing:border-box}html,body{width:100%;height:100%;margin:0}body{display:grid;place-items:center;padding:16px;background:transparent;color:var(--dsw-alias-label-primary);font:14px/20px system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.alert{display:grid;grid-template-rows:auto minmax(0,1fr) auto;gap:16px;width:min(100%,488px);max-height:calc(100% - 8px);padding:24px;border:1px solid var(--dsw-alias-border-l1);border-radius:16px;background:var(--dsw-alias-bg-overlay);box-shadow:0 8px 28px rgb(0 0 0 / .18)}.alert__heading{display:flex;align-items:center;gap:12px;min-width:0}.alert__art{width:48px;height:48px;object-fit:contain;flex:none}.alert__title{min-width:0;margin:0;font-size:18px;line-height:24px;font-weight:650;overflow-wrap:anywhere}.alert__message{min-height:0;max-height:min(50vh,240px);overflow:auto;white-space:pre-wrap;overflow-wrap:anywhere;color:var(--dsw-alias-label-primary)}.alert__actions{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}.alert__dismiss{margin-right:auto}.alert button{min-height:36px;max-width:100%;padding:7px 12px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:transparent;color:inherit;font:inherit;font-weight:600;white-space:normal;overflow-wrap:anywhere;cursor:pointer}.alert button[data-style="default"]{background:var(--dsw-alias-label-primary);color:var(--dsw-alias-bg-overlay)}.alert button[data-style="destructive"]{border-color:var(--dsw-alias-state-error-primary);color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 72%,var(--dsw-alias-label-primary))}.alert button:focus-visible,.alert input:focus-visible,.alert__message:focus-visible{outline:2px solid var(--dsw-alias-label-primary);outline-offset:2px}.alert button:disabled,.alert input:disabled{opacity:.55;cursor:default}.alert__remember{display:flex;align-items:center;gap:8px;flex:1 0 100%;font-size:12px}.alert__status{min-height:0;color:color-mix(in srgb,var(--dsw-alias-state-error-primary) 72%,var(--dsw-alias-label-primary));font-size:12px}.alert__status:empty{display:none}`
}

function artwork(value: UserRaycastAlertArtwork | undefined, theme: LauncherThemeProjection): { node: string; css: string } {
  if (value == null) return { node: '', css: '' }
  const icon = snapshotUserRaycastAlertArtwork(value)
  if (icon === null) return { node: '', css: '' }
  let palette: UserRaycastSVGPalette | undefined
  // Only canonical base64 URLs enter CSS, including validated passive SVG.
  const source = (input: string | Readonly<{ light: string; dark: string }>): string => {
    const selected = typeof input === 'string' ? input : input[theme.mode]
    return isUserRaycastRasterSource(selected) ? selected : canonicalUserRaycastSVG(selected, palette ??= userRaycastImageThemePalette(theme))
  }
  const primary = source(typeof icon === 'string' ? icon : icon.source)
  const fallback = typeof icon === 'object' && icon.fallback != null ? source(icon.fallback) : undefined
  const mask = typeof icon === 'object' ? icon.mask : undefined
  const tint = userRaycastImageTint(typeof icon === 'object' ? icon.tintColor : undefined, theme)
  const fit = mask ? 'cover' : 'contain'
  const primaryTint = tint ?? (typeof icon === 'object' && icon.sourceRendering === 'template' ? 'var(--dsw-alias-label-primary)' : undefined)
  const fallbackTint = tint ?? (typeof icon === 'object' && icon.fallbackRendering === 'template' ? 'var(--dsw-alias-label-primary)' : undefined)
  const hasPaint = primaryTint !== undefined || fallback !== undefined && fallbackTint !== undefined
  const paint = (state: 'primary' | 'fallback', data: string, color: string | undefined): string => color === undefined ? ''
    : `.alert__art[data-image="${state}"] #${state === 'primary' ? 'alert-art' : 'alert-art-fallback'}{opacity:0}.alert__art[data-image="${state}"] #alert-art-tint{display:block;background-color:${color};mask-image:url("${data}")}`
  const tintCSS = hasPaint ? `#alert-art-tint{display:none;position:absolute;inset:0;mask-mode:alpha;mask-size:${fit};mask-position:center;mask-repeat:no-repeat}${paint('primary', primary, primaryTint)}${fallback === undefined ? '' : paint('fallback', fallback, fallbackTint)}` : ''
  const css = `.alert__art{position:relative;overflow:hidden}.alert__art img{display:block;width:100%;height:100%;object-fit:${fit}}.alert__art [hidden]{display:none!important}.alert__art[data-mask="circle"]{border-radius:50%}.alert__art[data-mask="roundedRectangle"]{border-radius:20%}${tintCSS}`
  const image = (id: string, data: string, hidden = false): string => `<img id="${id}" alt="" data-source="${escapeHtml(data)}"${hidden ? ' hidden' : ''}>`
  const node = `<span id="alert-art-frame" class="alert__art" aria-hidden="true" data-image="primary"${mask ? ` data-mask="${mask}"` : ''}>${image('alert-art', primary)}${fallback === undefined ? '' : image('alert-art-fallback', fallback, true)}${hasPaint ? '<span id="alert-art-tint"></span>' : ''}</span>`
  return { node, css }
}

export function userRaycastAlertDocument(value: UserRaycastAlertRequest, theme: LauncherThemeProjection, art?: UserRaycastAlertArtwork): string {
  const request = snapshotUserRaycastAlertRequest(value), projection = parseLauncherThemeProjection(theme)
  const rendered = artwork(art, projection)
  const css = style(projection) + rendered.css, hash = createHash('sha256').update(css).digest('base64')
  const policy = `default-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; script-src 'none'; img-src data:; style-src 'sha256-${hash}'`
  const skin = projection.skinId === null ? '' : ` data-tockteam-skin="${escapeHtml(projection.skinId)}"`
  const artNode = rendered.node
  const remember = request.rememberUserChoice
    ? '<label id="alert-remember-label" class="alert__remember" for="alert-remember"><input id="alert-remember" type="checkbox">Do Not Show This Message Again</label>' : ''
  const aria = (title: string, fallback: string): string => title ? '' : ` aria-label="${fallback}"`
  return `<!doctype html><html lang="en"${skin}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${escapeHtml(policy)}"><title>${escapeHtml(request.title)}</title><style>${css}</style></head><body data-alert-primary-style="${request.primaryAction.style}"><main class="alert" role="dialog" aria-modal="true" aria-labelledby="alert-title" aria-describedby="alert-message"><header class="alert__heading">${artNode}<h1 id="alert-title" class="alert__title">${escapeHtml(request.title)}</h1></header><div id="alert-message" class="alert__message">${escapeHtml(request.message)}</div><footer class="alert__actions"><button id="alert-dismiss" class="alert__dismiss" type="button" data-style="${request.dismissAction.style}"${aria(request.dismissAction.title, 'Cancel')}>${escapeHtml(request.dismissAction.title)}</button><button id="alert-primary" type="button" data-style="${request.primaryAction.style}"${aria(request.primaryAction.title, 'Confirm')}>${escapeHtml(request.primaryAction.title)}</button>${remember}<p id="alert-status" class="alert__status" role="status" aria-live="polite"></p></footer></main></body></html>`
}
