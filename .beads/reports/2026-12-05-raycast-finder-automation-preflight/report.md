# Finder Automation Permission Preflight

The Finder permission check from e52fc640 ran against the current Finder process. macOS returned `errAEEventWouldRequireUserConsent` (−1744) and the production Finder gate classified it as a permission failure. The stale-process control stopped before calling the permission API. [Evidence](proof.json)

The verifier used Apple’s permission query with prompting disabled. The temporary program had no Apple Event send function linked and returned no Finder paths. The temporary background job and executable were removed. [Apple Developer Documentation](https://developer.apple.com/documentation/coreservices/3025784-aedeterminepermissiontoautomatet)

A separate background selected-text fixture failed its background-state check before the native helper attempted a read. Its temporary copies were removed. This run leaves live Finder selection, Reveal, and live selected text open.
