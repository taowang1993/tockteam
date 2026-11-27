# Open Refusal in Reviewed Raycast Commands

The reviewed VS Code command calls Open without awaiting the SDK promise. With the c709d381 worker, a private two-request scenario recorded a success and the extension then exited when an Open callback refused. The fixed worker waits for the replies and records both outcomes while the view remains usable. The regression also covers no-view commands and a later refusal that the extension catches.

The signed baseline SDK and helper were reused with a locally rebuilt worker, the genuine reviewed command and a private history fixture. The Open callback checked the app and project paths and used controlled replies. The run retired its processes and removed its temporary files.

The source comparison records the original failure, two failures on the intermediate implementation, 11 focused passes and 26 neighboring passes. Focused TypeScript checking passed. The TAP files are compressed to preserve their original bytes. A signed rebuild, actual editor launch and installed acceptance are pending. [Evidence Index](proof.json)
