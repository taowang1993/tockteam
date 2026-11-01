/** Binding-manager stub only; no file ownership or handle-lifecycle authority. */
export function installFixtureFileHandleHooks({ handle, overrides }) {
  return Object.freeze({
    verify: () => false,
    restore: () => true,
    snapshot: () => Object.freeze({ installed: false, restored: false, methodNames: Object.freeze([]) }),
  })
}
