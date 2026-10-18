# Graph Startup OpenSSL Configuration Review

## Scope and Verdict

The user approved inspecting the blocked settings file without launching anything or changing the safety rules. This review used only inert file text, file/linkage metadata, installed documentation and the already preserved startup failure. **No new protected startup attempt, Node/OpenSSL configuration execution, owner/API control, environment override, permission change, source build or app/browser/capture/publication occurred.**

The configuration matches both copies of the installed OpenSSL package's example/default **byte for byte**. Its active contents do not contain an include, custom provider-module path, engine setting, explicit provider activation or Node-specific initialization setting. Nothing reviewed justifies reading the example certificate/private-key files or enabling additional providers.

The saved failure is consistent with an unavailable required configuration-file read under the literal-only startup policy, not a corrupt configuration. **Reading the file outside that protected job does not prove startup will pass.**

## Confirmed Findings

**Total confirmed findings: 1 startup-environment compatibility gap; 0 confirmed configuration-content or Graph bugs.** The environment-blocked check itself is not counted as a product bug.

1. **Medium — This Homebrew-linked Node driver attempts to open a configuration file absent from the approved literal read set.** Impact: driver preparation exits before the target command, preventing Graph Desktop verification and the four pending screenshots. Affected paths: `/opt/homebrew/etc/openssl@4/openssl.cnf` and the frozen `prepare.json` in the earlier `graph-completion-startup.noindex-yucOM9` root. Verification: the preserved native receipt identifies the exact `fopen` denial with `driverStartupExit` preparing/code 1/signal null; passive inspection finds no occurrence of that path in the saved packet, and the earlier approved policy is literal-only and deny-by-default. **Not fixed:** the sandbox was enforcing its approved boundary. Adding access would be a new permission decision, not an authorized repair in this read-only review. No old packet or grant was changed.

## File Identity and Package Comparison

Reviewed file:

```text
/opt/homebrew/etc/openssl@4/openssl.cnf
```

- SHA-256: `33251bd9a351ff125255b070a1e25c29f47856e8932c8996e43668e1301ff8a6`.
- Regular file; 12840 bytes; one link; owner UID 501, group 80; mode 0644.
- Device `16777234`, inode `340189695`; mtime and ctime `1791151327` seconds.
- A no-follow held-file read matched the path's pre/post identity and the reviewed digest. These review statistics use seconds, **not a future sealed nine-field nanosecond identity pin**.
- Both installed copies in `/opt/homebrew/Cellar/openssl@4/4.0.3/.bottle/etc/openssl@4/` — `openssl.cnf` and `openssl.cnf.dist` — have the same digest and exact bytes. This is a local installed-package comparison, not an independent upstream signature or provenance attestation.

The original file was neither copied into a replacement configuration nor modified. Its final digest remained unchanged.

## Active Contents and Startup Semantics

The relevant active assignments are:

```ini
HOME = .
openssl_conf = openssl_init
config_diagnostics = 1

[openssl_init]
providers = provider_sect

[provider_sect]
default = default_sect

[default_sect]
# activate = 1
```

- The `.include filename` and `.include fipsmodule.cnf` examples are comments. There is no active include or pragma and no active `$ENV::` substitution. No additional configuration file needed inspection.
- The generic `openssl_conf` chain names only the default provider section, which has no active setting. There is no active module path, provider activation, FIPS setting, engine setting or custom initialization module.
- Installed OpenSSL 4 documentation says a `module` value is a shared-library path and `activate` enables a provider. It also describes implicit default-provider activation when none is explicitly activated. This review does not attest which provider or library image the failed Node process actually loaded.
- The certificate-generation, CA, TSA and CMP examples contain filenames and example values, but they are separate command-specific sections. Their presence does not establish a startup read of a certificate/private key or a network connection. Those files, keys, directories and endpoints were not opened, contacted or granted access.
- Node's installed manual says its default initialization selector is **`nodejs_conf`**, not the generic `openssl_conf`; `--openssl-shared-config` changes that behavior and warns of unwanted implications. This file contains neither a `nodejs_conf` assignment nor section. The generic chain above is therefore not presented as observed Node startup execution.
- The same Node manual explicitly says an existing unreadable default OpenSSL configuration file can be fatal during startup. Opening/parsing the configuration and selecting its initialization section are different stages.
- The pinned driver source in `jobs.cjs:79–81` launches `/usr/bin/env -i` with the fixed PATH/LANG/compile-cache/IPC entries, then the owner's `process.execPath` and bootstrap. It does not pass `OPENSSL_CONF`, `OPENSSL_MODULES`, `NODE_OPTIONS`, `--openssl-config` or `--openssl-shared-config`. This is source evidence, not a new live-owner environment or mapped-image attestation.
- `otool -L` passively reports linkage to Homebrew's `libcrypto.4.dylib` and `libssl.4.dylib`. It reads load-command metadata; it does not execute the binary or prove which images a prior process mapped.

The manual documents disabling configuration loading with an empty `OPENSSL_CONF`. **That bypass was not used or proposed as a repair.** Diagnostics and the user's configuration were left intact.

## Verification and Evidence

The held-file/static assertion check passed for the exact reviewed hash, size, singleton regular-file identity, pre/post stability, both package byte comparisons, and absence of the active directives described above. It is a check of these specific audited bytes, **not a general OpenSSL parser, protected startup regression test or configuration-execution test**.

Relevant passive commands:

```sh
/usr/bin/shasum -a 256 /opt/homebrew/etc/openssl@4/openssl.cnf
/usr/bin/cmp -s /opt/homebrew/Cellar/openssl@4/4.0.3/.bottle/etc/openssl@4/openssl.cnf /opt/homebrew/etc/openssl@4/openssl.cnf
/usr/bin/otool -L /opt/homebrew/Cellar/node@24/24.21.0_2/bin/node
rg -n -F '/opt/homebrew/etc/openssl@4/openssl.cnf' /private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-completion-startup.noindex-yucOM9/prepare.json
```

The comparison returned 0; the packet search returned 1 for no match. Installed compressed manual pages were decompressed only as inert documentation. The review root contains those two documentation extracts and the new exclusive-write evidence record, not an executable configuration:

```text
/private/var/folders/fv/18g6fp8n0xnbycsgy4zsj7f40000gn/T/graph-openssl-review.noindex-xlJNNz/config-review-evidence.json
```

Evidence SHA-256: `8a560a3f3e52a9e5d45dc260fc854c5008d9367b59c3b247d377a452c7864185`.

An independent bounded static reviewer found **0 confirmed material configuration findings** in the allowed file/documentation/source ranges. They corroborated the empty default-provider section, no active include/module/engine/Node-specific initialization, dormant command examples, diagnostics behavior, Node selector inference boundary and the driver's clean environment. They agreed that an exactly-one-file proposal requires a new explicit decision and separately reviewed concrete design; pathname permission does not close a check-to-open race. They did not independently recompute the configuration digest, metadata or local package byte comparisons; those remain Parent-verified. No edits, configuration execution, runtime/probe/job/app/API or log/session actions were performed by that review, and it grants no execution permission.

All six current shared guard source digests still match the prior reviewed values. Earlier reports, root/owner histories, sealed packets/grants/receipts/clocks, C/21, user-owned PID 48389, screenshots and Gallery entries were not modified. No staging, commit or push occurred.

## Proposed Next Step — Not Authorized or Applied

The smallest candidate is a **single read-only literal for this exact reviewed configuration file in one newly approved isolated startup check**, without changing the file, disabling its loading, sharing a different initialization section, granting a directory/subpath, or adding writes, certificate/key reads, provider modules, network or other capability access.

**This adds one file-read permission and therefore requires explicit approval beyond this read-only inspection.** It would require a new packet, complete command/policy fingerprint, fresh owner and bounded attempt, with the existing identity, original-lifetime, native ownership and cleanup gates preserved. Before any such attempt, the exact configuration contents and full identity must be revalidated. A literal pathname allow rule alone does not cryptographically enforce the bytes seen by a later OpenSSL open; any proposed pinning mechanism must state its race/attestation limits rather than claiming atomic hash enforcement.

No new packet, policy or execution task was prepared here. A future successful startup would still not automatically authorize screenshots before the applicable Desktop ownership/capture/release gates are met.

## Unverified or Still Pending

Successful protected Node startup, any subsequent dependency denial, the prior actual owner binary/version/images, full historical managed descendant/broker closure, Electron Graph verification, all four screenshot receipts and user visual acceptance remain unverified or pending. Static inspection neither fixes nor reclassifies those missing proofs. `tockteam-nq5v.22`, `.5` and the Graph epic remain unfinished.
