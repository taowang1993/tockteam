# Mac Packaging Dependency Preparation

The next dependency inputs were inspected without running package code: 13 named sibling aliases and their 13 package manifests. The observed worker exited with status 0, no signal or error, in 54 ms. Those manifests contain 84 ordinary dependency declarations, 2 optional declarations and 2 peer declarations; they do not establish a recursive dependency graph.

Confirmed findings: **1 open architecture gate; 0 direct-manifest worker defects; 0 product defects.** Independent review applied simplification, security and hardening, and performance perspectives.

1. **[P1] Legacy deployment cannot establish frozen mode from the CLI flag alone.** The exact captured pnpm 11.21.0 bundle passes `frozenLockfile: false` and `preferFrozenLockfile: false` to the legacy installation path at lines 281497–281498. It also removes the deployment destination before recreating it. A packaging design that relies only on `--frozen-lockfile` would lack the intended dependency pinning guarantee. **Status: Open.** The package protocol remains blocked. Its next implementation needs independently authenticated dependency inputs and an owned replacement plan; no deployment was attempted. A direct-copy alternative is under evaluation and remains unimplemented.

The saved partial source projections also show global YAML configuration is read before the user-config/auth choice, and a private XDG configuration location takes precedence over the normal macOS preference directory. The selected notifier branch has offline and CI conditions. These are exact-version static observations, not a full network, lifecycle or configuration audit. Reachability of the separately bundled lifecycle hook helper remains an open inspection question, not a confirmed defect.

A new declaration collector has completed only its first pure TDD slice: recording one isolated seed with no dependency declarations and requiring a final source seal. The same 1,260-byte test failed against the 123-byte stub, then passed against the 967-byte initial implementation, with no skips or cancellations. Source, test and raw terminal pins are included. The collector has no filesystem adapter and no general dependency traversal, hardened path/port validation, resource caps or launch admission yet.

Exact focused test command, run with the recorded clean environment:

```sh
/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node --test --test-reporter=tap --test-concurrency=4 --test-timeout=30000 /Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-declared-graph-01.test.mjs
```

All results remain candidate metadata. Semver satisfaction, actual Node resolution, full tool and production dependency payloads, offline materialization, complete link membership, full-stage copy cost and the packaging phase driver remain unverified. Task `tockteam-qwzg.10.5.12.11`, its parent and the full Raycast objective remain open. No package owner or package approval was created; no package manager, builder, signer, app, native interaction or installed smoke ran. Product source, build outputs and the staged runtime were not changed by this work.
