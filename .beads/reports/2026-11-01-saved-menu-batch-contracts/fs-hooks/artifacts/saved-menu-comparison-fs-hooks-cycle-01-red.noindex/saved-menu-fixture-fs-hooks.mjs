/** Binding-manager stub only; no file ownership or cleanup authority. */
export function installFixtureFsHooks({ syncOverrides, promiseOverrides }) {
  return Object.freeze({
    verify: () => false,
    restore: () => true,
    snapshot: () => Object.freeze({ installed: false, restored: false, syncNames: Object.freeze([]), promiseNames: Object.freeze([]) }),
  })
}
