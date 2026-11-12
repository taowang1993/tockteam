# System SVG Rendering Feasibility

A fixed first-party trial found a promising implementation shortcut: public AppKit NSImage directly decoded and painted SVG samples containing ordinary text, a color emoji, and Hebrew with direction controls. Both AppKit and ImageIO passed the red PNG positive control. ImageIO produced no SVG image for the four fixed SVG samples. This establishes capability on this arm64 Mac, not product integration or broad fidelity.

The probe compiled universal arm64/x86_64 for macOS 12 and ran locally. Two runs used the same five inputs; the second corrected bitmap orientation. All eight observed actor identities/groups retired, both private runtime roots were removed, and repository/dist/staged/cache snapshots stayed unchanged. No window or product module was used; no SecurityAgent or runtime stderr was observed.

Three confirmed probe issues were corrected; no product-source finding is asserted:

1. **[P2] Direct decoder boundary.** Generic AppKit loading could include filter-only formats. Each attempt now requires exact direct UTI registration, before the first run.
2. **[P2] Draw return type.** An inert candidate assigned the void NSImage draw call to a Boolean. Root corrected it before compilation; pixels prove ink separately.
3. **[P2] Bitmap orientation.** The first run exited 0 but its preview was upside down because context flip metadata was wrong. Root caught this visually. A separate follow-up used flipped:NO, exited 0 and produced the upright preview; original receipts remain intact.

![Experimental Native Rendering](native-system-preview.png)

The preview enlarges two actual 32px bitmaps enlarged 8x: color emoji left, Hebrew right. It is experiment evidence, not a Desktop screenshot or proof of complete bidi positioning. The corrected Latin sample differs from the previously captured Host frame in 90 bytes (maximum 145; 106 versus 88 covered pixels). The cause is unproved, so a wholesale replacement cannot assume pixel parity.

Next decide a narrow integration that preserves strict model validation, resource limits and existing supported paths. No canonical serializer or product fallback is implemented. Full SVG, SDK, native/installed/provider/human and full-goal gates remain open; signed aae is unchanged. [NSImage Direct Types](https://developer.apple.com/documentation/appkit/nsimage/imageunfilteredtypes), [ImageIO Sources](https://developer.apple.com/documentation/imageio/cgimagesource).
