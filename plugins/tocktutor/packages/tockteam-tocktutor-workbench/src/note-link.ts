import type { VaultReference } from './types.ts'
import { isSafeVaultRelativePath } from './session.ts'

/** Local links select an already registered Desktop vault; generations are not persisted. */
export function tockTutorNoteLink(vault: VaultReference, path: string): string | null {
  if (!/^vault:[0-9a-f]{64}$/u.test(vault.id) || !Number.isSafeInteger(vault.generation) || vault.generation < 0
    || !isSafeVaultRelativePath(path) || /[\u0000-\u001f\u007f]/u.test(path) || !/\.(?:md|markdown|canvas|base)$/iu.test(path)) return null
  const url = new URL('tocktutor://open')
  url.searchParams.set('vault', vault.id)
  url.searchParams.set('file', path)
  return url.href.length <= 16_384 ? url.href : null
}
