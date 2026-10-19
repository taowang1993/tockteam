/** Regular-file bytes plus the owner-execute bit retained by Git and private copies. */
export class UserRaycastFiles extends Map<string, Buffer> {
  private readonly executable = new Set<string>()
  constructor() { super() }
  override set(path: string, bytes: Buffer, executable = false): this {
    super.set(path, bytes)
    if (executable) this.executable.add(path); else this.executable.delete(path)
    return this
  }
  override delete(path: string): boolean { this.executable.delete(path); return super.delete(path) }
  override clear(): void { this.executable.clear(); super.clear() }
  isExecutable(path: string): boolean { return this.has(path) && this.executable.has(path) }
}

export function userRaycastFileMode(files: Map<string, Buffer>, path: string): 0o600 | 0o700 {
  return files instanceof UserRaycastFiles && files.isExecutable(path) ? 0o700 : 0o600
}
