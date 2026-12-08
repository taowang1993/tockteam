# Bundled Worker Guard and Release Preflight

The private arm64 package for f0703077 contains the same three bundled extension archives as the earlier reviewed scope. The child and metadata files match the observed 1bcea8cf build and differ from the older f25c66a and 78aa9a81 pins. The existing installed runner refused the current archive during the file-only check.

The byte-identical staged Node and the packaged Node each connected to a private loopback listener before confinement. macOS then refused the socket connection from the worker and its descendant. Nine launch checks verified the expected command and argument shape, preserved the private workspace, and rejected mismatched inputs. The first direct baseline attempt timed out. The repeat on packaged Node passed.

The broader application-host policy failed its probe. The verified guard applies to bundled Node workers. This work leaves the current installed gate in place and does not start the app or execute the bundled commands. The live installed retest still needs the exact current runner binding and the guard wired into the app-scoped harness.

GitHub returned no dispatched runs for f0703077 or the prepared Linux baseline 8d528be3. Current main still points to fa963e2b. Its failed bootstrap returned diagnostics and gate metadata. The older package artifacts remain listed, and the earlier review found them ineligible for current rollback. [Failed Linux Run](https://github.com/taowang1993/tockteam/actions/runs/47980691363)
