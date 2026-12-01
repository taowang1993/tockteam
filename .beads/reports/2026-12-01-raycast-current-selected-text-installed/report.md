# Current Signed Package and Installed Checks

The current source at 8d526576 has 7,675 passing cases, 11 skips and three held test files. Both builds matched across 208 outputs. All 250 cited tests passed. The readback checked all 629 links and 510 anchors across 217 files, including four earlier reviewed replacements. [Source Check](../2026-12-01-raycast-selected-text-current-source/proof.json) · [Citation Coordinates](evidence/citation-coordinates.json)

The rebuilt ad hoc Mac package matched the earlier signed artifact byte for byte. All 3,896 archive files were checked. The helper is the sole replaced archive member, and all 51 notice payloads carry forward by byte equality. The inactive app used a distinct bundle identity with its URL declarations removed. Its signed archive and unsigned executable payload matched the intended inputs. [Package Readback](evidence/package-readback.json)

All 15 scenarios passed across five app sessions with normal quits. All 853 observed processes retired. The four isolated profiles and the disposable app were removed. The default link handlers matched throughout. The Visual Studio Code fixture retained its known application lookup warning. Four screenshots match the previous captures byte for byte. The three changed captures show the Translate preference save, Kaomoji fixture and guarded Copy, and Can I Use detail. [Results and Captures](proof.json)

An earlier launcher check stopped on a retired helper path. The first re-signing comparison treated the updated app as a separate copy and rejected its unchanged inodes. A following launcher exited before reporting any readback. The verified readback reused the staged app and compared it with the original package. The original records are included. [Setup Records](proof.json)

Live selection, Mac and iPad input and accessibility, provider evidence, and normal release signing remain open.
