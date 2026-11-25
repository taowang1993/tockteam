# Offscreen Menu Artwork Fallback

A first-party MenuBarExtra command ran through the 78aa9a81 signed extension runtime and the production Desktop projection. The status artwork used an approved local asset. Four menu rows used a file URL, inline PNG, loopback HTTP, and a simulated File Icon response. The loopback fixture returned one PNG and one 404. The File Icon fixture supplied a valid 64 × 64 PNG.

AppKit drew 15 frames and six controls into 32 × 32 sRGB bitmaps using the drawing code from the same source revision. The five artwork cases rendered a blue PNG in light mode and a red Checkmark in dark mode. The local, file URL and inline cases promoted the Checkmark to the dark primary. The loopback and File Icon cases drew it from the separate fallback slot. Every restored light bitmap matched the initial bytes. The unclipped control verified the circle boundary. Stroke samples allowed one pixel per axis. [Evidence](proof.json)

The compiler, offscreen renderer and extension child all retired, and the fixture server closed. This run used a simulated Desktop transport and file icon lookup. The live macOS menu and VoiceOver checks remain open.
