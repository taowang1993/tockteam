export {
  canonicalTockTeamPath,
  isTockCoderPath,
  isTockTutorPath,
  TOCKCODER_ROUTE_PREFIX,
  readTockTutorRouteLocation,
  resolveTockTutorNavigation,
  TOCKTUTOR_ROUTE_PREFIX,
  TOCKTUTOR_ROUTE_SLOT,
  TOCKTUTOR_PALETTE_COMMANDS_SLOT,
} from '../plugins/sidebar/src/client/tocktutor-route.ts'
export type { DesktopCallerOperation } from './host-contract.ts'
export type {
  TockTutorDesktopCallerBridge,
  TockTutorDesktopDispatchCompletionRequest,
  TockTutorDesktopDispatchEvent,
} from './contracts.ts'
export type {
  TockTutorNavigationMode,
  TockTutorRouteLocation,
  TockTutorRouteOwnerProps,
  TockTutorPaletteCommand,
  TockTutorPaletteOwnerProps,
} from '../plugins/sidebar/src/client/tocktutor-route.ts'
