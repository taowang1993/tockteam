export { apply, inject } from './client/plugin.tsx'
export type { WorkspaceTools } from './client/plugin.tsx'
export {
  canonicalTockTeamPath,
  isSettingsPath,
  isTockCoderPath,
  isTockTutorPath,
  readTockTutorRouteLocation,
  resolveTockTutorNavigation,
  SETTINGS_ROUTE_PREFIX,
  TOCKCODER_ROUTE_PREFIX,
  TOCKTUTOR_ROUTE_PREFIX,
  TOCKTUTOR_ROUTE_SLOT,
  TOCKTUTOR_PALETTE_COMMANDS_SLOT,
} from './client/tocktutor-route.ts'
export type {
  TockTutorNavigationMode,
  TockTutorRouteLocation,
  TockTutorRouteOwnerProps,
  TockTutorPaletteCommand,
  TockTutorPaletteOwnerProps,
} from './client/tocktutor-route.ts'
export { DesktopSidebarService } from './client/sidebar-service.ts'
export type {
  DesktopSidebar,
  DesktopSidebarRenderProps,
  DesktopSidebarSnapshot,
  DesktopSidebarTab,
  DesktopSidebarTabDescriptor,
  DesktopSidebarTabSeed,
  DesktopSidebarViewerDescriptor,
  OpenTabResult,
  SidebarFileFetchStrategy,
} from './client/sidebar-service.ts'
