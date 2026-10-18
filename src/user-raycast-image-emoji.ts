const emoji = /^\p{RGI_Emoji}$/v
const textPresentationEmoji = /^[\p{Emoji}--\p{Emoji_Component}]$/v

/** A single standardized emoji sequence is passive text, never a filename or markup. */
export function userRaycastEmojiSVG(source: unknown): string | undefined {
  if (typeof source !== 'string' || source.length > 64 || !emoji.test(source) && !textPresentationEmoji.test(source)) return
  return `<svg xmlns="http://www.w3.org/2000/svg" width="72" height="72" viewBox="0 0 72 72"><text x="36" y="36" text-anchor="middle" dominant-baseline="central" font-size="64" font-family="Apple Color Emoji, Segoe UI Emoji, sans-serif">${source}</text></svg>`
}
