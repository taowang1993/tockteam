import { createFullSavedMenuLifetime, createFullSavedMenuWorkPorts } from './saved-menu-comparison-full-harness.mjs'
import { createFullSavedMenuFixtureOwner } from './saved-menu-comparison-full-fixture-owner-bulk-policy.mjs'

/** Private treated factory; the original ports/lifetime implementations and product graph remain shared. */
export function createFullSavedMenuBulkPolicyHarness(options, applyBulkNoCache) {
  const lifetime = createFullSavedMenuLifetime()
  const ports = createFullSavedMenuWorkPorts(options, lifetime.canCall)
  return createFullSavedMenuFixtureOwner({ ports, lifetime, applyBulkNoCache })
}
