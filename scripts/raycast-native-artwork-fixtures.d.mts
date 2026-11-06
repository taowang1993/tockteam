export type NativeArtworkFixtureId = 'asymmetric-tight' | 'asymmetric-padded' | 'transparent-blank' | 'malformed-decode'

export interface NativeArtworkFixture {
  readonly id: NativeArtworkFixtureId
  readonly width: number
  readonly height: number
  readonly png: Buffer
}

export declare function createNativeArtworkFixtures(): readonly [NativeArtworkFixture, NativeArtworkFixture, NativeArtworkFixture, NativeArtworkFixture]
