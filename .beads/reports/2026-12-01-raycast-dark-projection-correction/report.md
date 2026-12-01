# Dark Artwork Projection Correction

The complete 30833faa source run found four regressions in Grid rendering and accessory projections. Explicit image variants carried private worker metadata even when their values already identified the appearance. Grid rejected that metadata on resolved images. Two checkout-dependent tests also failed in the archive. Both passed in the canonical checkout after 120 inputs matched.

The worker now retains the hint only when an identical local source needs an explicit choice. Distinct sources and file icons retain their existing projection shape. The first-party child checks cover automatic siblings, identical and distinct explicit variants, and primary and fallback sources. The renderer still rejects worker-only fields.

All four cases failed again before the correction and passed afterward. The focused run passed 104 cases and TypeScript passed. The first correction run found two tests that still expected the earlier private fields. The final run required the original output shape. [Verification](proof.json)

The earlier signed 30833faa package matched 150 build members, four command-line resources, 51 notice paths and 50 signature resource hashes. All owned test processes stopped and their temporary data was removed. The revised source needs its own signed package and complete source run.
