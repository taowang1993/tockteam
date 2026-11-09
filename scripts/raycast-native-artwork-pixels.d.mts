export interface NativeArtworkPixelBounds {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

export type NativeArtworkRgba = readonly [number, number, number, number]
export type NativeArtworkSampleSet = Readonly<Record<'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight' | 'tile' | 'center' | 'corner', NativeArtworkRgba>>

export interface NativeArtworkOutputRecord {
  readonly id: string
  readonly pngBase64: string
  readonly sha256: string
}

export interface NativeArtworkImageRow {
  readonly id: string
  readonly sha256: string
  readonly width: number
  readonly height: number
  readonly colorSpace: 'srgb'
  readonly bounds: NativeArtworkPixelBounds | null
  readonly allTransparent: boolean
  readonly samples: NativeArtworkSampleSet
  readonly glyph?: Readonly<{ whitePixels: number; bounds: NativeArtworkPixelBounds | null }>
}

export interface NativeArtworkPaletteEntry {
  readonly id: string
  readonly color: string
}

export interface NativeArtworkImageSummary {
  readonly passed: true
  readonly paletteCount: 18
  readonly artworkBounds: Readonly<Record<'asymmetric-tight' | 'asymmetric-padded', NativeArtworkPixelBounds>>
  readonly symbolExtentRange: Readonly<{ min: number; max: number }>
  readonly glyphs: readonly Readonly<{ id: string; whitePixels: number; whiteArea: number; centerFilled: boolean }>[]
  readonly tolerance: 2
}

export declare function inspectNativeArtworkImages(nativeOutputRecords: readonly NativeArtworkOutputRecord[]): Promise<NativeArtworkImageRow[]>
export declare function assertNativeArtworkImages(rows: readonly NativeArtworkImageRow[], palette: readonly NativeArtworkPaletteEntry[]): NativeArtworkImageSummary
