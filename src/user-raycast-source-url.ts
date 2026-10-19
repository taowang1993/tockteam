/** A public source folder is provenance, independent of the package's declared name. */
export function userRaycastSourceFolder(source: unknown, revision: unknown): string | undefined {
  if (typeof revision !== 'string' || !/^[a-f0-9]{40}$/.test(revision) || typeof source !== 'string') return
  const prefix = `https://github.com/raycast/extensions/tree/${revision}/extensions/`
  if (!source.startsWith(prefix)) return
  const folder = source.slice(prefix.length)
  return /^[a-z0-9][a-z0-9_-]{0,63}$/.test(folder) ? folder : undefined
}
