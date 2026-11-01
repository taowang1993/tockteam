# Saved-menu Custody Preparer Review

Review date: 2026-11-01

## Scope and pins

Reviewed the setup-only preparer at `work/saved-menu-snapshot-custody-prepare.mjs`, SHA-256 `1aa32dea66dc71fe327344b79ac85f30901a833090bbdc78d68a2f8d3707c8e8`. Static review only: it was not imported or executed, and no owner or temporary root was created. I applied the Code Simplification, Security and Hardening, and Performance Optimization review references.

The preparer pins Node 24.20.0 / ABI 137 / V8 `13.6.233.17-node.53`, runtime path `/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node`, byte count `121911744`, and SHA-256 `9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a`. It pins all 11 reviewed custody, lifecycle, progress, resource, and supervision modules before importing the sampler/resources modules. Expected repository HEAD is `96552b573b87e7f7a39ff9202a7fdf7f4f3ed9d6`.

## Findings

**Confirmed findings: 0.** The control flow is bounded to setup: validate the minimal environment and exact runtime/source bytes; capture the existing work-volume identity; import only the pinned sampler/resource modules; perform one target-volume resource admission; then create a fresh UUID-named mode-0700 root and `frozen` directory. The resource check occurs before directory, owner, or frozen-file mutation. Refusal or later errors preserve any partial root and report the original failure; the preparer does not spawn a child, remove a root, or retry.

File reads use no-follow/nonblocking descriptors and compare path and descriptor identities before and after streaming. The runtime is hashed with a fixed-size buffer; reviewed modules are small, retained only after their 64 KiB bound is checked, and re-pinned before import. Copies use exclusive mode-0600 creation, fsync, descriptor/path identity comparison, and byte/hash verification. The owner record is capped at 16 KiB and binds phase, HOME, HEAD, root and frozen-directory identities, copied module hashes, runtime hash, preparer identity, and the resource decision. Root and frozen contents are checked again before the prepared command is reported.

## Remaining prerequisites and limits

The frozen source check is same-UID workflow protection, not a sandbox against a concurrent same-UID writer. Before evaluation, the external launcher still needs to verify the exact Node binary, preparer, and module bytes; those external checks have not been performed here. The target-volume resource result is one point-in-time admission and does not establish capacity for later work.

This review is not a small-run or launch approval. The actual custody child, parent/preparer execution, live process identity and close proof, resource behavior during a phase, analyzer, native addon, large fixture, performance comparison, and application gates remain unverified. No source or repository files were changed, and no runtime, test, resource, process, or child operation was run.
