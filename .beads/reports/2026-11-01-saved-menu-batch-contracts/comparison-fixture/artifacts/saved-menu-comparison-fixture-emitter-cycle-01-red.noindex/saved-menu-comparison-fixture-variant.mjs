/** Source-only emitter stub; never imports or runs the original benchmark. */
export function emitFixtureVariant({ directory }) {
  return { directory, modulePath: null, modulePin: null, sourcePin: null, helperPin: null, blocks: null }
}
