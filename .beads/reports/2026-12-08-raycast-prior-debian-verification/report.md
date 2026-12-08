# Debian Rollback Verification

The installed-release test applied the current launcher’s package layout and preload API list to the older Debian package. Both archived Linux runs passed their original checks with 65 launcher assets. The current candidate has 66. The older package was rejected before rollback could start.

Commit `2a9e6f161b42a882c5307cbfdd308ee28f514bdc` records the prior package’s Debian identity, architecture and archive hash. The test changes a launcher setting in a private profile, checks the candidate, forces the intended validation failure and reinstalls the prior package. It requires the recovered application archive to match the original hash and reads the saved setting from the recovered app. The candidate still goes through the full package and installed-renderer checks.

## Focused Checks

The two regression checks failed on the previous verifier. All 62 installed, release-workflow and package-feasibility tests passed with the fix. They cover a different prior version, the original report format, and rejection when the recovered archive, architecture or setting differs. The tagged-release audit continues to require hosted reports for the current runtime. [Source Test Output](source-tests.tap)

```sh
node --test tests/launcher-installed.test.ts tests/release-workflow.test.ts tests/ueli-package-feasibility.test.ts
```

## Debian Package Manager

A disposable Linux container installed two test packages in the order 1.0.0 → 2.0.0 → 1.0.0. Debian’s checksum checks passed at each step, and the restored payload matched the original SHA-256. The check purged the test package and verified that its files were gone. The container and downloaded images were removed. This test exercises the package transition with fixtures. Installed Electron settings recovery still needs the hosted run with the archived package. [Package Manager Receipt](debian-fixture.json)

## Hosted Verification

The prepared branch is `codex/raycast-prior-deb-verification`. Run `35337301769` is the proposed baseline for the next hosted verification. GitHub still lists its archived package, and run `35339263744` independently recorded that package’s Debian archive hash during its own rollback. The next hosted run still needs to install and restore that archived package. [Baseline Run](https://github.com/taowang1993/tockteam/actions/runs/35337301769) · [Earlier Rollback Run](https://github.com/taowang1993/tockteam/actions/runs/35339263744)

Eighteen acceptance items remain open, including 13 live Mac and iPad checks.
