# Plan: User-Controlled Launcher Commands

## Scope Decision

On October 30 the user answered **Include the Extra Controls** when asked
whether this delivery should also include Tinycast's custom command shortcuts,
nicknames, icon choices and result ordering. This resolves the adjacent-control
question in `/Users/taowang/research/handoff.md`. Visibility and recoverable build
storage belong to that documented control set. The original macOS compatibility
target remains 37 groups, 131 clauses and three exclusions.

The behavior reference is Tinycast's documentation at
`6fc6aa1b909ca24e3cd25e35c078a7c808ca34a9`, particularly
`docs/features/extensions.md` (Shortcuts, Aliases, and storage/removal). No source
or artwork is copied. The decision grants product scope; third-party execution,
native effects, accounts and verification remain subject to existing authority.

## Ownership

The existing Desktop launcher owns settings, discovery, shortcuts and dispatch.
DSH Profile and Loader remain the sole runtime composition path. Customize a
command by its existing installation ID and command name, separately from its
current approved digest. A saved preference cannot approve, enable, select or
execute an extension. Every execution still authenticates the current target.

Keep customizations outside the provider index and extension-owned SDK storage.
Use the bounded launcher settings repository for nicknames and other inert
choices. Preserve unknown/unavailable installations through discovery and
disable/re-enable; explicit removal prunes only the exact owned installation.
Never infer uninstall from an incomplete scan.

## Delivery Slices

The Beads epic is `tockteam-qwzg.10`; these children are the task status source.

1. **Find Installed Commands by Nickname — `tockteam-qwzg.10.1`.** Add a
   per-command Nickname field to current extension management, with explicit
   save/clear and rejected-draft recovery. Store at most 512 bounded selector/
   nickname records. Feed nicknames into both existing search engines without
   replacing real titles, provider aliases or action payloads. Validate current
   installation/digest/command and UI owner before saving. Cover cold reopen,
   update, disable, uninstall and stale replies with inert fixtures.
2. **Control Command Visibility and Order — `tockteam-qwzg.10.2`.** Reuse
   exclusion/favorite settings and current action ownership. Make visibility
   reversible in management and expose explicit ordering without confusing
   hiding with disabling an extension. Preserve command shortcut availability
   according to the selected enabled/current command policy.
3. **Choose Command Icons — `tockteam-qwzg.10.3`.** Follow the documented
   per-extension SF Symbol/tint override: commands without their own icon inherit
   the extension choice, and command-owned icons remain intact. Resolve bounded
   choices through existing main-owned assets and inert images. Support reset,
   settings backup and unavailable-symbol fallback; retain the renderer's existing
   file/network restrictions. The documentation does not imply a custom image-file
   picker or per-command appearance override. Verify appearance when the guarded
   driver is available.
4. **Launch Commands With Custom Shortcuts — `tockteam-qwzg.10.4`.** Extend the
   Desktop shortcut owner with command bindings, conflict feedback and complete
   disable/update/shutdown retirement. Reuse normal argument and command
   admission. View commands reveal the palette; no-view commands keep their
   established presentation. A binding never grants execution authority.
5. **Recover Extension Build Storage — `tockteam-qwzg.10.5`.** Show reclaimable
   owned abandoned build roots while extensions are disabled. Bound inventory
   and size reads; verify identity and inactive actor ownership again before an
   explicit cleanup. Preserve live roots, replaced roots and arbitrary files.

Nicknames are the first slice. Visibility/order and icons can follow without
new execution authority. Shortcut integration requires the command owner and
Desktop lifecycle. Storage has a separate deletion/ownership review boundary.

## Verification

Use public `node:test` checks on first-party inert installations, existing
settings parsing/persistence and current search APIs. Establish a meaningful
failing regression before each behavior change. Source checks include both
search engines, immutable/bounded inputs, namespace separation, persistence
failures, currentness, teardown and explicit owned removal.

Run the staged Node against each focused test selection, then
`.stage/node-runtime/bin/node node_modules/typescript/bin/tsc --noEmit --pretty false`
and `git diff --check`. Parent and independent final review apply all three
review references. Coordinate source/build/stage/index barriers; do not launch
legacy GUI wrappers, create worktrees or push.

Actual browser/Desktop checks require the supplied extended-display tool and
its owned CDP endpoint, canonical geometry/theme evidence and full cleanup.
That tool is absent at this continuation's discovery. Source/DOM checks may
proceed; visual/native/installed acceptance stays unverified until a supported
route is available. Do not replay the user's completed native actions to erase
their original flagged receipt.

## Existing Work Retained

The fresh-authentication restoration pause remains an open measured P2 at
735.324 ms under `tockteam-qwzg.8.13.8.1.9`. No final-pass yield, authority cache,
second runtime or unmeasured native reader is introduced by these controls.
Outer Desktop proof integration remains open under `tockteam-qwzg.7.3.5`.
Whole compatibility, provider, native/fidelity, installed/release and human
acceptance remain incomplete.

## October 30 Source Checkpoints

Nicknames through `d229959e` passed one CPU build; later source checkpoints are
favorite ordering `1f07ae29`, per-command visibility `3cce678f` and coordinated
display-setting retirement `950cdbed`. Final source verification at the latter
passed 215 checks and TypeScript, with zero remaining independent findings. These
later changes have not received a product build or actual guarded Desktop check.

Grouped/global visibility remains under `.10.2.4`. A whole-extension write must
snapshot every launchable command's prior visibility, validate that exact roster
against the current selected digest and persist one exclusion update. The control
reads on while any command is visible; disabled installations remain editable.
Global display visibility must preserve individual choices and remain separate
from command admission and shortcut availability. Neither change should rescan
providers or erase favorite/nickname/ranking data.

The icon scope above follows `docs/features/extensions.md:864` and `891–917` in
the pinned Tinycast behavior snapshot; the earlier per-command wording was an
agent inference, not a user requirement. Storage behavior is documented at
`844–860`: private build roots under the current TMPDIR, launch cleanup independent
of extension enablement, a Storage view outside the enabled group, off-main size
inventory and no shared pnpm/npm cleanup. Identity/liveness bounds remain local
TockTeam ownership requirements, not a claimed Tinycast implementation copy.
