# Linux Verification Branch

Local branch codex/raycast-linux-baseline adds one three-file stylesheet commit to published main fa963e2b. Revision 6f1484fe passed a fresh Linux x64 dependency install with Node 24.22.3 and pnpm 11.21.0. The separate TockTutor workspace had no dependency install. The controlled source build produced 203 files and all 66 launcher assets. Sixteen package tests, the package feasibility audit and four focused stylesheet tests passed. [Verification](proof.json)

The first container installed the dependencies and passed the new regression. Its extra tests encountered missing TockTutor development dependencies and macOS archive metadata. The retry excluded the metadata and ran the hosted package gates, the applicable stylesheet tests and the normal source build. Both containers, the temporary Linux image and the source archive were removed.

The branch is local. Once published, it can run the existing Linux-only GitHub workflow with bootstrap_linux_prior=true. The Debian baseline and the subsequent installed rollback run are pending. [Earlier GitHub Run](https://github.com/taowang1993/tockteam/actions/runs/47980691363)
