# Offscreen macOS Artwork Checks

Five tests that skip by default passed on the Mac. Four exercised SVG arcs, curve geometry, fills and text. The fifth checked native menu artwork across 15 inputs and 45 offscreen draws, including light and dark colors, orientation and transparent mask edges.

The first run passed all four SVG checks. The menu test stopped before drawing because later status-button and saved-menu work had changed the enclosing source file. The corrected test pins the complete generated drawing program to the hash recorded on November 6. Its extracted production code, fixture and expected pixels matched that record, and TypeScript passed. [Original run](original.tap.gz) · [Corrected run](corrected.tap.gz) · [November 6 baseline](../2026-11-06-raycast-native-mask-boundary/report.md)

Together with the earlier source runs, **7,606 distinct eligible cases passed, 13 skipped and zero remain failed**. Both supervisors verified process retirement, removal of their private temporary roots and preserved repository inputs. Physical display fidelity and VoiceOver remain open. [Earlier source results](../2026-11-22-raycast-startup-search/evidence/source-supplements.json) · [Verification details](proof.json)
