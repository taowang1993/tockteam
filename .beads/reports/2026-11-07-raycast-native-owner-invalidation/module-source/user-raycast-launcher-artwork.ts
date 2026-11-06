import { userRaycastMenuImageData } from './user-raycast-menu-image-data.ts'

export type UserRaycastLauncherArtwork = Readonly<{ inheritsExtensionIcon: boolean; png?: Buffer }>

function assetPath(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value || value.length > 1024 || !/^[a-zA-Z0-9_.@/-]+$/.test(value)) return
  const parts = value.split('/')
  if (parts.length > 7 || parts.some(part => !part || part === '.' || part === '..' || part.length > 128)) return
  return `assets/${value}`
}

export function snapshotUserRaycastLauncherPNG(value: unknown): Buffer | undefined {
  try {
    if (!Buffer.isBuffer(value) || !ArrayBuffer.isView(value) || value.length < 45 || value.length > 65536) return
    const bytes = Buffer.from(value)
    const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20)
    if (!width || !height || width > 1024 || height > 1024) return
    const image = userRaycastMenuImageData(`data:image/png;base64,${bytes.toString('base64')}`, 4096)
    return image?.encoded.startsWith('data:image/png;base64,') ? Buffer.from(image.encoded.slice(22), 'base64') : undefined
  } catch { return }
}

/** Inert display bytes from one already authenticated snapshot; never reads a path. */
export function createUserRaycastLauncherArtwork(files: ReadonlyMap<string, Buffer>, extensionIcon: unknown) {
  const cached = new Map<string, Buffer | undefined>()
  const read = (icon: unknown): Buffer | undefined => {
    const path = assetPath(icon)
    if (path === undefined) return
    if (!cached.has(path)) cached.set(path, snapshotUserRaycastLauncherPNG(files.get(path)))
    return cached.get(path)
  }
  return (command: Readonly<{ icon?: unknown }>): UserRaycastLauncherArtwork => {
    const inheritsExtensionIcon = !Object.hasOwn(command, 'icon')
    const bytes = read(inheritsExtensionIcon ? extensionIcon : command.icon)
    return Object.freeze({ inheritsExtensionIcon, ...(bytes === undefined ? {} : { png: Buffer.from(bytes) }) })
  }
}
