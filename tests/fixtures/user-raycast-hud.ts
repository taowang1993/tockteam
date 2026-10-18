import type { UserRaycastHudPresenter } from '../../src/user-raycast-hud-contract.ts'

/** A no-GUI presenter for source fixtures that only need successful HUD feedback. */
export const inertUserRaycastHudPresenter: UserRaycastHudPresenter = async () => ({
  closed: Promise.resolve(),
  close() {},
})
