import { createTrustedRaycastFirstUse } from './trusted-raycast-first-use.ts'
import { TrustedRaycastManager } from './trusted-raycast-manager.ts'
import { resolveTrustedTranslateProxy } from './trusted-raycast-translate-proxy.ts'
import { TrustedRaycastTrustStore } from './trusted-raycast-trust.ts'
import { copyTrustedRaycastText } from './trusted-raycast-clipboard-proof.ts'
import { captureTrustedRaycastPriorApp, pasteTrustedRaycastText, readTrustedRaycastSelectedText, TrustedRaycastOrigin, type TrustedRaycastNativeDeps } from './trusted-raycast-native.ts'
import { createTrustedRaycastSettings } from './trusted-raycast-settings.ts'
import { CAN_I_USE_SETTINGS_TARGETS } from './trusted-raycast-settings-catalog.ts'
import { launcherExtensionSupported, type LauncherExtensionId } from './launcher-extension-settings.ts'
import { loadTrustedRaycastPreferenceState, loadTrustedRaycastPreferences, saveTrustedRaycastPreferences } from './trusted-raycast-preferences.ts'
import { DesktopTrustedRaycastChannel } from './trusted-raycast-channel.ts'
import { createTrustedRaycastMutex } from './trusted-raycast-mutex.ts'
import { registerTrustedRaycastIpcHandlers } from './trusted-raycast-ipc.ts'
import { getDesktopWindowCommands, runDesktopWindowCommand, parseDesktopWindowCommand } from './desktop-window-commands.ts'
import { trustedRaycastCommands, trustedRaycastCatalog, isTrustedTranslateProofUrl, TRUSTED_RAYCAST_CAN_I_USE_HANDLER, TRUSTED_RAYCAST_KAOMOJI_HANDLER, TRUSTED_RAYCAST_TRANSLATE_HANDLER, TRUSTED_RAYCAST_TRUST_HANDLER } from './trusted-raycast-catalog.ts'
import { TRUSTED_RAYCAST_IPC_CHANNELS, type TrustedRaycastTrustState } from './trusted-raycast-contract.ts'
import { trustedRaycastDescriptors } from './trusted-raycast-descriptors.ts'
import { loadKaomojiPreferenceState, saveKaomojiPreferences } from './trusted-raycast-kaomoji-preferences.ts'
import { loadTrustedRaycastCanIUsePreferences, saveTrustedRaycastCanIUsePreferences } from './trusted-raycast-can-i-use-preference-store.ts'
import { trustedRaycastCandidateRoot, trustedRaycastDataPaths } from './trusted-raycast-paths.ts'
import { UserRaycastInstallCatalog } from './user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from './user-raycast-install-selection.ts'
import { requestUserRaycastClipboardWrite, snapshotUserRaycastClipboardWrite, type UserRaycastClipboardWrite } from './user-raycast-clipboard-write.ts'
import { writeUserRaycastMacClipboard } from './user-raycast-mac-clipboard.ts'
import { createUserRaycastClipboardPreparer } from './user-raycast-clipboard-preparer.ts'
import { pasteUserRaycastMacClipboard } from './user-raycast-paste.ts'
import { USER_RAYCAST_PREFERENCE_IPC } from './user-raycast-preference-contract.ts'
import { UserRaycastRegistry } from './user-raycast-registry.ts'
import { buildUserRaycastSource, createUserRaycastBuildToolOwner } from './user-raycast-source-build.ts'
import type { UserRaycastBuildToolOwner } from './user-raycast-build-tools.ts'
import { createUserRaycastBuildWorkspaceStore } from './user-raycast-build-workspaces.ts'
import { createUserRaycastBuildStorageController, type UserRaycastBuildStorageContext } from './user-raycast-build-storage-controller.ts'
import { retryUserRaycastGitSourceCleanup } from './user-raycast-git-source.ts'
import { createUserRaycastBuildStorageOwner } from './user-raycast-build-storage-owner.ts'
import { createUserRaycastBuildRecoveryOwner } from './user-raycast-build-recovery-owner.ts'
import { createUserRaycastBuildPresenceProbe } from './user-raycast-build-recovery.ts'
import { UserRaycastManager, userRaycastOAuthCleanupLogDetail, type UserRaycastCommandLaunchOrigin, type UserRaycastOwner } from './user-raycast-manager.ts'
import { createUserRaycastOAuthRegistrations } from './user-raycast-oauth-host.ts'
import { isUserRaycastPkceAuthorizationUrl } from './user-raycast-oauth.ts'
import type { UserRaycastOAuthRegistrationQuery } from './user-raycast-oauth-credential-contract.ts'
import { UserRaycastCommandOwner } from './user-raycast-command-owner.ts'
import { UserRaycastMenuRefreshScheduler, type UserRaycastRefreshCommand } from './user-raycast-menu-refresh-scheduler.ts'
import { UserRaycastCommandLaunchError, type UserRaycastCommandLaunch } from './user-raycast-launch.ts'
import { isUserRaycastDeepLinkProtocol, userRaycastDeepLinkArguments } from './user-raycast-deep-link.ts'
import { resolveUserRaycastDeepLinkTarget } from './user-raycast-deep-link-target.ts'
import { UserRaycastDeepLinkQueue } from './user-raycast-deep-link-queue.ts'
import { requestUserRaycastFinderReveal } from './user-raycast-finder.ts'
import { requestUserRaycastFileOpen } from './user-raycast-open.ts'
import { requestUserRaycastTrash } from './user-raycast-trash.ts'
import { requestUserRaycastApplicationOpen } from './user-raycast-application-open.ts'
import { createUserRaycastApplicationReader } from './user-raycast-applications.ts'
import { createUserRaycastApplicationHelper } from './user-raycast-application-helper.ts'
import { createFinderAccessMenuItem } from './user-raycast-finder-access.ts'
import { createUserRaycastSelectedTextReader } from './user-raycast-selected-text.ts'
import { readUserRaycastClipboard } from './user-raycast-clipboard.ts'
import { requestUserRaycastFileSelection, requestUserRaycastPreferenceSelection, type FileDialogOptions } from './user-raycast-file-picker.ts'
import { showUserRaycastMacFileDialog } from './user-raycast-file-picker-mac.ts'
import { LAUNCHER_DISCOVERY_DEFAULTS } from './launcher-discovery-extensions.ts'
import { colorPickerMenu } from './user-raycast-menu.ts'
import { createUserRaycastDesktopMenus } from './user-raycast-desktop-menus.ts'
import { canRegisterMacCommandShortcut, createUserRaycastMacMenu, getMacSavedMenuDirectoryWalk, readUserRaycastMacMenuBatch } from './user-raycast-mac-menu.ts'
import { createUserRaycastDesktopHud, type UserRaycastHudWindow } from './user-raycast-desktop-hud.ts'
import { createUserRaycastDesktopAlerts, type UserRaycastAlertWindow } from './user-raycast-desktop-alert.ts'
import { createUserRaycastDesktopWindowCloser } from './user-raycast-desktop-window.ts'
import { registerUserRaycastIpcHandlers } from './user-raycast-ipc.ts'
import { USER_RAYCAST_IPC, isUserRaycastWebUrl, type UserRaycastStatus } from './user-raycast-contract.ts'
import { randomBytes } from 'node:crypto'
import { Buffer } from 'node:buffer'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  nativeTheme,
  net,
  Notification,
  screen,
  session,
  safeStorage,
  shell,
  systemPreferences,
  Tray,
  type MenuItemConstructorOptions,
  type Session,
  type WebContents,
} from 'electron'
import { createWriteStream, existsSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync, statSync, writeFileSync, type WriteStream } from 'node:fs'
import { lstat, realpath } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { PluginMarketplaceManager } from '../plugins/plugin-marketplace/src/host/transaction-manager.ts'
import {
  MARKETPLACE_AGENT_TOKEN_ENV,
  MARKETPLACE_AGENT_URL_ENV,
  startMarketplaceAgentGateway,
  type MarketplaceAgentGateway,
} from '../plugins/plugin-marketplace/src/host/agent-gateway.ts'
import {
  findGitHubCli,
  previewRuntimeBaseEnvironment,
  previewSandboxLauncher,
  ProductionMarketplacePlatform,
  withGitHubCredentials,
} from '../plugins/plugin-marketplace/src/host/platform.ts'
import { parseMarketplaceCommand } from '../plugins/plugin-marketplace/src/protocol.ts'
import type { DesktopCommand, DesktopInfo, DesktopRuntimeSnapshot } from './contracts.ts'
import { DesktopCallerAuthorizations, resolveDesktopCallerAuthorizationRequest } from './desktop-caller-authorization.ts'
import { DesktopCallerChannel } from './desktop-caller-channel.ts'
import { isAllowedBrowserNavigation, isAllowedRuntimeNavigation } from './desktop-navigation.ts'
import type {
  DesktopDispatchCompletionRequest,
  DesktopDispatchEvent,
} from './host-contract.ts'
import { allowsRuntimeClipboardWrite, allowsRuntimeMicrophone, allowsTrustedMainIpc, originOf } from './permissions.ts'
import { BUNDLED_DESKTOP_PLUGINS, DESKTOP_PROFILE, ensureDesktopProfile } from './profile.ts'
import {
  WEB_CLIP_GUEST_ARGUMENT,
  WebClipFrameAuthorizations,
  isWebClipPartition,
  shouldReportBlockedWebClipRequest,
  stripWebClipRequestHeaders,
  stripWebClipResponseHeaders,
} from './web-clip-frame.ts'
import { DshRuntimeSupervisor, runDshCommand, type DshRuntimeOptions, type RuntimeExit } from './runtime.ts'
import { readSavedDesktopModelKey } from './desktop-model-credentials.ts'
import { completeDesktopOnboarding, readDesktopOnboardingComplete } from './desktop-onboarding-state.ts'
import { pruneRuntimeBrowserCookies } from './runtime-browser-cookies.ts'
import { DesktopDispatchChannel } from './desktop-dispatch-channel.ts'
import { isTockTutorProtocol, parseSingleInstanceProtocolUrls, resolveTockTutorProtocolRequest } from './desktop-native-policy.ts'
import { applyWebClipFixtureEnvironment, scrubDesktopAuthorityEnvironment } from './desktop-runtime-environment.ts'
import { DesktopMicrophoneChannel } from './desktop-microphone-channel.ts'
import { DesktopPopOutChannel } from './desktop-popout-channel.ts'
import { DesktopPrintExportChannel } from './desktop-print-export-channel.ts'
import { DesktopPrintExportOwner } from './desktop-print-export-owner.ts'
import { DesktopPopOutOwner } from './desktop-popout-owner.ts'
import { DesktopMicrophoneOwner } from './desktop-microphone-owner.ts'
import { DesktopPickerChannel } from './desktop-picker-channel.ts'
import { DesktopPickerOwner, type DesktopPickerDialogOptions } from './desktop-picker-owner.ts'
import { DesktopOpenPathChannel } from './desktop-open-path-channel.ts'
import { performDesktopOpenPath } from './desktop-open-path-native.ts'
import { DesktopCopyPathChannel } from './desktop-copy-path-channel.ts'
import { performDesktopCopyPath } from './desktop-copy-path-native.ts'
import { DesktopRevealChannel } from './desktop-reveal-channel.ts'
import { performDesktopReveal } from './desktop-reveal-native.ts'
import {
  bundledRuntimePaths,
  resolveRuntimeResourcesRoot,
  runtimeSearchPath,
  type BundledRuntimePaths,
} from './runtime-paths.ts'
import { resolveProductVersion } from './version.ts'
import { resolveLandlockLauncher } from './landlock-launcher.ts'
import {
  LAUNCHER_ROLE,
  LAUNCHER_SESSION_PARTITION,
  applyLauncherSessionPolicy,
  createLauncherIpcGuard,
  createLauncherUrlPolicy,
  createLauncherWebPreferences,
  type LauncherUrlPolicy,
} from './launcher-security.ts'
import {
  LauncherActionStore,
  launcherActionCompletion,
  normalizeLauncherActionResult,
  type LauncherActionExecutionResult,
  type LauncherActionOwner,
  type LauncherActionRecord,
} from './launcher-actions.ts'
import { resolveMacOSApplicationIconPath } from './launcher-application-icons.ts'
import { createLauncherDiscoveryExtensions } from './launcher-discovery-extensions.ts'
import { createLauncherDiscoveryScanners, launcherNodeSqliteAvailable } from './launcher-discovery-scanners.ts'
import { createLauncherFileSearchExtensions, launcherFileSearchQuery } from './launcher-file-search.ts'
import { createLauncherFileSearchScanners } from './launcher-file-search-scanners.ts'
import { createLauncherNetworkExtensions } from './launcher-network-extensions.ts'
import { createLauncherOsExtensions } from './launcher-os-extensions.ts'
import { createLauncherTerminal, type LauncherTerminalLaunchRequest, type LauncherTerminalPlatform } from './launcher-terminal.ts'
import { createLauncherWorkflow, type LauncherWorkflowConfirmation } from './launcher-workflow.ts'
import {
  revalidateTrustedWorkflowWindowsExecutable,
  resolveTrustedWorkflowWindowsExecutable,
  runBoundedWorkflowCommand,
  type LauncherTrustedWindowsSystemExecutable,
} from './launcher-workflow-process.ts'
import {
  launchDetachedTerminalInvocation,
  resolveTerminalInvocation,
  resolveTrustedWindowsTerminalExecutable,
  revalidateTrustedWindowsTerminalExecutable,
} from './launcher-terminal-process.ts'
import { createLauncherProviderInvalidator } from './launcher-provider-lifecycle.ts'
import {
  resolveAppearanceInvocation,
  resolveSystemCommandInvocation,
  resolveWindowsControlPanelInvocation,
  resolveWindowsControlPanelScanInvocation,
  parseWindowsControlPanelItems,
} from './launcher-os-process.ts'
import { MACOS_SYSTEM_SETTINGS, WINDOWS_SYSTEM_SETTINGS } from './launcher-os-catalog.ts'
import {
  digestLauncherElevationTarget,
  launchDetachedLauncherExecutable,
  revalidateLauncherExecutable,
  revalidateLauncherPath,
  revalidateLauncherUrl,
  revalidateLauncherVscodeUri,
  launcherPathIdentity,
  resolveLinuxDesktopEntryInvocation,
  resolveWindowsApplicationElevationInvocation,
  resolveWindowsSystemExecutable,
  revalidateLauncherWindowsStoreId,
  statLauncherPathIdentity,
} from './launcher-discovery-process.ts'
import { LauncherPersistenceRepository, createLauncherSecretCodec } from './launcher-persistence.ts'
import { LauncherCustomBrowserController } from './launcher-custom-browser.ts'
import { resolveLauncherSettingDefault } from './launcher-settings-defaults.ts'
import { createLauncherSettingsOperations } from './launcher-settings-operations.ts'
import { launcherSettingRequiresProviderRescan } from './launcher-setting-keys.ts'
import { assertNoLauncherIpcArguments, LAUNCHER_SETTINGS_QUIT_EVENT, LAUNCHER_WINDOW_IPC_CHANNELS } from './launcher-window-contract.ts'
import { createLauncherCoreSearch } from './launcher-core-search.ts'
import { createLauncherCommandAliasStore } from './launcher-command-alias-store.ts'
import { createLauncherCommandVisibilityStore } from './launcher-command-visibility-store.ts'
import { createLauncherCommandSettingsRetirement, formatLauncherCommandSettingsRecoveryError } from './launcher-command-settings-retirement.ts'
import { createLauncherInstalledCommandVisibilityStore } from './launcher-installed-command-visibility-store.ts'
import { createLauncherCommandFallbackStore } from './launcher-command-fallback-store.ts'
import { createLauncherCommandShortcutStore } from './launcher-command-shortcut-store.ts'
import { projectUserRaycastCommandShortcutState } from './user-raycast-command-shortcut-state.ts'
import { LAUNCHER_COMMAND_SHORTCUT_SETTING, snapshotLauncherCommandShortcuts } from './launcher-command-shortcuts.ts'
import { createLauncherCommandShortcutRegistrations } from './launcher-command-shortcut-registrations.ts'
import { createLauncherCommandShortcutIntents, USER_RAYCAST_SHORTCUT_HANDLER, type LauncherCommandShortcutOwner } from './launcher-command-shortcut-intents.ts'
import { LAUNCHER_COMMAND_SHORTCUT_IPC } from './launcher-command-shortcut-contract.ts'
import { registerLauncherCommandShortcutIpc } from './launcher-command-shortcut-ipc.ts'
import { createLauncherCommandShortcutRecording, type LauncherCommandShortcutRecordingOwner } from './launcher-command-shortcut-recording.ts'
import { USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC } from './user-raycast-command-shortcut-recording-contract.ts'
import { createLauncherExtensionAppearanceStore } from './launcher-extension-appearance-store.ts'
import { LAUNCHER_EXTENSION_APPEARANCES_SETTING } from './launcher-extension-appearances.ts'
import { createLauncherExtensionIconAssets } from './launcher-extension-icon-assets.ts'
import { createLauncherResultImages } from './launcher-result-images.ts'
import { LAUNCHER_RESULT_IMAGES_IPC } from './launcher-result-images-contract.ts'
import { createLauncherMacSymbolRenderer } from './launcher-mac-symbol-renderer.ts'
import { loadLauncherSymbolCatalog } from './launcher-mac-symbol-catalog.ts'
import { LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING } from './launcher-installed-command-visibility.ts'
import { createLauncherLocalExtensions, resolveLauncherEnabledExtensionIds } from './launcher-local-extensions.ts'
import { LAUNCHER_LOCAL_EXTENSION_DEFAULTS, LAUNCHER_LOCAL_EXTENSION_IDS } from './launcher-local-extension-config.ts'
import type { LauncherLocalExtensionSettings } from './launcher-local-extension-contract.ts'
import { isLauncherRendererSettingValue } from './launcher-settings-contract.ts'
import { LAUNCHER_COMPOSITION, LAUNCHER_HIDE_WINDOW_ON_DEFAULT, normalizeLauncherLocale, type LauncherLocale, type LauncherProviderStatus } from './launcher-contract.ts'
import { registerLauncherIpcHandlers, type LauncherSearchIpcRegistration } from './launcher-ipc.ts'
import { createUserRaycastLauncherSearch, USER_RAYCAST_SEARCH_HANDLER, USER_RAYCAST_FALLBACK_HANDLER, USER_RAYCAST_SEARCH_SOURCE } from './user-raycast-launcher-search.ts'
import {
  executeTockTeamDestination,
  createTockTeamDestinationResults,
} from './launcher-specialists.ts'
import { LauncherOverlayController, resolveLauncherDisplayWorkArea } from './launcher-window-controller.ts'
import {
  registerLauncherWindowIpcHandlers,
  registerWorkbenchLauncherIpcHandlers,
} from './launcher-window-ipc.ts'
import { LauncherWindowRegistry, type LauncherRegistryWindow } from './launcher-window-registry.ts'
import {
  createLauncherWorkbenchCommandDelivery,
  createLauncherWorkbenchRouteDelivery,
  dispatchLauncherRouteToWorkbench,
} from './launcher-workbench-navigation.ts'
import {
  LAUNCHER_WORKBENCH_ROUTE_CHANNEL,
  parseLauncherDestination,
  parseLauncherWorkbenchRoute,
  type LauncherWorkbenchRoute,
  type TockTeamDestination,
} from './launcher-navigation.ts'
import {
  attemptSecureRelaunchWithRecovery,
  LauncherLifecycleController,
  LauncherToggleIntentQueue,
  SingleOwnedTray,
  readLaunchOnStart,
  setLaunchOnStart,
  shouldCloseToTray,
} from './launcher-lifecycle.ts'
import { createLauncherThemeProjector } from './launcher-theme.ts'
import {
  DESKTOP_APP_UPDATE_CHANNELS,
  parseDesktopAppUpdateActionResult,
  parseDesktopAppUpdateState,
} from './desktop-app-update.ts'
import { createDesktopAppUpdater, type DesktopAppUpdater } from './app-update.ts'
import { migrateLegacyDesktopState } from './data-root.ts'
import { RuntimeStartCancelledError, RuntimeStartGate } from './runtime-start-gate.ts'
import { installLauncherFocusProof, type LauncherFocusProofApp, type LauncherFocusProofChannel } from './launcher-focus-proof.ts'
import { isOwnedApplicationOpenProofRequest, isOwnedOpenWithProofLookup, isOwnedOpenWithProofRequest, ownedOpenWithProofViewerPath, selectOwnedOpenWithProofApplications, isOwnedClipboardProofRequest, isOwnedFilePickerProofOrigin, isOwnedKeyboardSessionConfirmation, isOwnedFinderArtworkProofLookup, isOwnedFinderPresentationAlert, isOwnedHudProofPresentation, isOwnedPreferencePickerProofCandidate, isOwnedPreferencePickerProofSelection, LAUNCHER_OWNED_APPLICATION_OPEN_APPROVED_ENV, LAUNCHER_OWNED_CLIPBOARD_APPROVED_ENV, LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV, LAUNCHER_OWNED_KEYBOARD_SESSION_FOREGROUND_APPROVED_ENV, LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV, resolveLauncherProofMode } from './launcher-proof-mode.ts'
import {
  handleUnexpectedRuntimeExit,
  stopLiveRuntimeForMarketplace,
} from './runtime-lifecycle.ts'

const PRODUCT_NAME = 'TockTeam'
const DATA_DIRECTORY = 'TockTeam-Desktop'
const DEFAULT_UI_ZOOM_FACTOR = 1.12
const currentDir = dirname(fileURLToPath(import.meta.url))
const PRODUCT_VERSION = resolveProductVersion(join(currentDir, '..'))
const splashPath = join(currentDir, 'splash.html')
const preloadPath = join(currentDir, 'preload.cjs')
const launcherHtmlPath = join(currentDir, 'launcher.html')
// Package/installed evidence may fail closed for secure storage because ad-hoc
// CI bundle identities can block macOS Keychain prompts. Both flags are
// explicit test-only controls and require a packaged app.
const launcherPackagedSmokeEnabled = app.isPackaged
  && (
    process.argv.includes('--tockteam-launcher-packaged-smoke')
      && process.env.TOCKTEAM_PACKAGED_SMOKE === '1'
    || process.argv.includes('--tockteam-launcher-installed-smoke')
      && process.env.TOCKTEAM_INSTALLED_SMOKE === '1'
  )
if (process.platform === 'darwin' && launcherPackagedSmokeEnabled) app.commandLine.appendSwitch('use-mock-keychain')
const launcherNetworkFixtureEnabled = !app.isPackaged && process.env.TOCKTEAM_NETWORK_FIXTURE === '1'
const webClipFixtureUrl = !app.isPackaged ? process.env.TOCKTEAM_WEB_CLIP_FIXTURE_URL : undefined
const launcherOsFixtureEnabled = !app.isPackaged && process.env.TOCKTEAM_OS_FIXTURE === '1'
const launcherHiddenVisualProofRequest = process.env.TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF
if (launcherHiddenVisualProofRequest !== undefined && launcherHiddenVisualProofRequest !== '1') throw new Error('Hidden verification requires the explicit value 1.')
const launcherProofMode = resolveLauncherProofMode({
  argv: process.argv,
  denyEffectsRequested: process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF === '1',
  explicitUserDataDir: app.commandLine.hasSwitch('user-data-dir'),
  userDataDir: app.commandLine.getSwitchValue('user-data-dir'),
  inactiveRequested: process.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF === '1',
  foregroundApprovalRequested: process.env[LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV] === '1',
  preferencePickersApprovalRequested: process.env[LAUNCHER_OWNED_PREFERENCE_PICKERS_FOREGROUND_APPROVED_ENV] === '1',
  keyboardSessionApprovalRequested: process.env[LAUNCHER_OWNED_KEYBOARD_SESSION_FOREGROUND_APPROVED_ENV] === '1',
  applicationOpenApprovalRequested: process.env[LAUNCHER_OWNED_APPLICATION_OPEN_APPROVED_ENV] === '1',
  clipboardApprovalRequested: process.env[LAUNCHER_OWNED_CLIPBOARD_APPROVED_ENV] === '1',
  hiddenRequested: launcherHiddenVisualProofRequest === '1',
  ipcConnected: typeof process.send === 'function' && process.connected === true,
  isPackaged: app.isPackaged,
  nonce: process.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE,
  packagedSmokeEnabled: launcherPackagedSmokeEnabled,
})
const launcherInactiveVisualProofEnabled = launcherProofMode.inactive
const launcherHiddenVisualProofEnabled = launcherProofMode.hidden
installLauncherFocusProof({
  app: app as unknown as LauncherFocusProofApp,
  channel: typeof process.send === 'function' ? process as unknown as LauncherFocusProofChannel : undefined,
  emergencyExit: code => { const timer = setTimeout(() => { void emergencyExitAfterClipboardCleanup(code) }, 5_000); timer.unref() },
  enabled: launcherInactiveVisualProofEnabled,
  hidden: launcherHiddenVisualProofEnabled,
  getAllWindows: () => BrowserWindow.getAllWindows(),
  nonce: process.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE,
  scheduleExit: callback => { setImmediate(callback) },
  shutdown: code => { void requestSecureQuit('visual-proof', code) },
})
const trustedRaycastDenyEffectsProofEnabled = launcherProofMode.installedFirstUse || (!app.isPackaged && process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF === '1')
const launcherTerminalFixtureEnabled = !app.isPackaged && process.env.TOCKTEAM_TERMINAL_FIXTURE === '1'
const launcherWorkflowFixtureEnabled = !app.isPackaged && process.env.TOCKTEAM_WORKFLOW_FIXTURE === '1'
const configuredLauncherWorkflowFixtureActionTtlMs = launcherWorkflowFixtureEnabled && process.env.TOCKTEAM_WORKFLOW_ACTION_TTL_MS !== undefined
  ? Number(process.env.TOCKTEAM_WORKFLOW_ACTION_TTL_MS)
  : undefined
const launcherWorkflowFixtureActionTtlMs = configuredLauncherWorkflowFixtureActionTtlMs !== undefined
  && Number.isSafeInteger(configuredLauncherWorkflowFixtureActionTtlMs)
  && configuredLauncherWorkflowFixtureActionTtlMs > 0
  && configuredLauncherWorkflowFixtureActionTtlMs <= 60_000
  ? configuredLauncherWorkflowFixtureActionTtlMs
  : undefined
const launcherWorkflowFixtureSlowHistoryEnabled = launcherWorkflowFixtureEnabled && process.env.TOCKTEAM_WORKFLOW_SLOW_HISTORY === '1'
const launcherBrowserFixtureEnabled = !app.isPackaged && process.env.TOCKTEAM_BROWSER_FIXTURE === '1'
const launcherDiscoveryFixtureRoot = !app.isPackaged ? process.env.TOCKTEAM_DISCOVERY_FIXTURE_ROOT : undefined
const launcherFileSearchFixturePath = !app.isPackaged ? process.env.TOCKTEAM_FILE_SEARCH_FIXTURE_PATH : undefined

type LauncherBrowserFixtureMarker = {
  custom: { count: number; urls: string[] }
  default: { count: number; urls: string[] }
  forbiddenEffects: number
  marker: 'tockteam-browser-fixture-v1'
  picker: number
  revoked: number
  selected: number
}

let launcherBrowserFixtureMarker: LauncherBrowserFixtureMarker = {
  custom: { count: 0, urls: [] },
  default: { count: 0, urls: [] },
  forbiddenEffects: 0,
  marker: 'tockteam-browser-fixture-v1',
  picker: 0,
  revoked: 0,
  selected: 0,
}

function launcherBrowserFixtureMarkerPath(): string {
  return join(app.getPath('userData'), 'launcher', 'browser-fixture-marker.json')
}

function writeLauncherBrowserFixtureMarker(): void {
  if (!launcherBrowserFixtureEnabled) return
  const filePath = launcherBrowserFixtureMarkerPath()
  mkdirSync(dirname(filePath), { mode: 0o700, recursive: true })
  writeFileSync(filePath, JSON.stringify(launcherBrowserFixtureMarker, null, 2), { encoding: 'utf8', mode: 0o600 })
}

function resetLauncherBrowserFixtureMarker(): void {
  if (!launcherBrowserFixtureEnabled) return
  launcherBrowserFixtureMarker = {
    custom: { count: 0, urls: [] },
    default: { count: 0, urls: [] },
    forbiddenEffects: 0,
    marker: 'tockteam-browser-fixture-v1',
    picker: 0,
    revoked: 0,
    selected: 0,
  }
  writeLauncherBrowserFixtureMarker()
}

function launcherBrowserFixturePath(): string {
  const target = join(app.getPath('userData'), 'launcher', 'fixtures', 'TockTeam Fixture Browser.app')
  if (launcherBrowserFixtureEnabled) mkdirSync(target, { mode: 0o700, recursive: true })
  return target
}

function recordLauncherBrowserFixtureSelection(operation: 'select' | 'revoke'): void {
  if (!launcherBrowserFixtureEnabled) return
  if (operation === 'select') launcherBrowserFixtureMarker.selected += 1
  else launcherBrowserFixtureMarker.revoked += 1
  writeLauncherBrowserFixtureMarker()
}

function recordLauncherBrowserFixtureOpen(mode: 'custom' | 'default', url: string): void {
  if (!launcherBrowserFixtureEnabled) return
  const entry = launcherBrowserFixtureMarker[mode]
  launcherBrowserFixtureMarker[mode] = { count: entry.count + 1, urls: [...entry.urls, url].slice(-8) }
  writeLauncherBrowserFixtureMarker()
}

function rejectLauncherBrowserFixtureEffect(effect: string): never {
  if (launcherBrowserFixtureEnabled) {
    launcherBrowserFixtureMarker.forbiddenEffects += 1
    writeLauncherBrowserFixtureMarker()
  }
  throw new Error(`Unexpected browser fixture effect: ${effect}`)
}

type LauncherTerminalFixtureMarker = {
  accepted: { commandLength: number; commandSha256: string; count: number }
  canceled: number
  declined: number
  forbiddenEffects: number
  marker: 'tockteam-terminal-fixture-v1'
}

let launcherTerminalFixtureMarker: LauncherTerminalFixtureMarker = {
  accepted: { commandLength: 0, commandSha256: '', count: 0 },
  canceled: 0,
  declined: 0,
  forbiddenEffects: 0,
  marker: 'tockteam-terminal-fixture-v1',
}

function launcherTerminalFixtureMarkerPath(): string {
  return join(app.getPath('userData'), 'launcher', 'terminal-fixture-marker.json')
}

function writeLauncherTerminalFixtureMarker(): void {
  if (!launcherTerminalFixtureEnabled) return
  const filePath = launcherTerminalFixtureMarkerPath()
  mkdirSync(dirname(filePath), { mode: 0o700, recursive: true })
  writeFileSync(filePath, JSON.stringify(launcherTerminalFixtureMarker, null, 2), { encoding: 'utf8', mode: 0o600 })
}

function resetLauncherTerminalFixtureMarker(): void {
  if (!launcherTerminalFixtureEnabled) return
  launcherTerminalFixtureMarker = {
    accepted: { commandLength: 0, commandSha256: '', count: 0 },
    canceled: 0,
    declined: 0,
    forbiddenEffects: 0,
    marker: 'tockteam-terminal-fixture-v1',
  }
  writeLauncherTerminalFixtureMarker()
}

function recordLauncherTerminalFixtureAudit(record: { commandLength: number; commandSha256: string; outcome: 'denied' | 'failed' | 'launched' }): void {
  if (!launcherTerminalFixtureEnabled) return
  if (record.outcome === 'launched') launcherTerminalFixtureMarker.accepted = { commandLength: record.commandLength, commandSha256: record.commandSha256, count: launcherTerminalFixtureMarker.accepted.count + 1 }
  else if (record.outcome === 'denied') launcherTerminalFixtureMarker.declined += 1
  else launcherTerminalFixtureMarker.forbiddenEffects += 1
  writeLauncherTerminalFixtureMarker()
}

function recordLauncherTerminalFixtureCanceled(): void {
  if (!launcherTerminalFixtureEnabled) return
  launcherTerminalFixtureMarker.canceled += 1
  writeLauncherTerminalFixtureMarker()
}

type LauncherWorkflowFixtureMarker = {
  accepted: number
  canceled: number
  confirmationAccepted: number
  confirmationCanceled: number
  confirmationDeclined: number
  declined: number
  forbiddenEffects: number
  marker: 'tockteam-workflow-fixture-v1'
  order: string[]
}

let launcherWorkflowFixtureMarker: LauncherWorkflowFixtureMarker = {
  accepted: 0,
  canceled: 0,
  confirmationAccepted: 0,
  confirmationCanceled: 0,
  confirmationDeclined: 0,
  declined: 0,
  forbiddenEffects: 0,
  marker: 'tockteam-workflow-fixture-v1',
  order: [],
}

function launcherWorkflowFixtureMarkerPath(): string {
  return join(app.getPath('userData'), 'launcher', 'workflow-fixture-marker.json')
}

function writeLauncherWorkflowFixtureMarker(): void {
  if (!launcherWorkflowFixtureEnabled) return
  const filePath = launcherWorkflowFixtureMarkerPath()
  mkdirSync(dirname(filePath), { mode: 0o700, recursive: true })
  writeFileSync(filePath, JSON.stringify(launcherWorkflowFixtureMarker, null, 2), { encoding: 'utf8', mode: 0o600 })
}

function resetLauncherWorkflowFixtureMarker(): void {
  if (!launcherWorkflowFixtureEnabled) return
  launcherWorkflowFixtureMarker = { accepted: 0, canceled: 0, confirmationAccepted: 0, confirmationCanceled: 0, confirmationDeclined: 0, declined: 0, forbiddenEffects: 0, marker: 'tockteam-workflow-fixture-v1', order: [] }
  writeLauncherWorkflowFixtureMarker()
}

function recordLauncherWorkflowFixtureAudit(outcome: 'cancelled' | 'completed' | 'denied' | 'failed'): void {
  if (!launcherWorkflowFixtureEnabled) return
  if (outcome === 'completed') launcherWorkflowFixtureMarker.accepted += 1
  else if (outcome === 'denied') launcherWorkflowFixtureMarker.declined += 1
  else if (outcome === 'cancelled') launcherWorkflowFixtureMarker.canceled += 1
  else launcherWorkflowFixtureMarker.forbiddenEffects += 1
  writeLauncherWorkflowFixtureMarker()
}

function recordLauncherWorkflowFixtureConfirmation(outcome: 'accepted' | 'canceled' | 'declined'): void {
  if (!launcherWorkflowFixtureEnabled) return
  if (outcome === 'accepted') launcherWorkflowFixtureMarker.confirmationAccepted += 1
  else if (outcome === 'canceled') launcherWorkflowFixtureMarker.confirmationCanceled += 1
  else launcherWorkflowFixtureMarker.confirmationDeclined += 1
  writeLauncherWorkflowFixtureMarker()
}

function recordLauncherWorkflowFixtureEffect(kind: 'OpenFile' | 'OpenUrl' | 'OpenTerminal' | 'ExecuteCommand'): void {
  if (!launcherWorkflowFixtureEnabled) return
  launcherWorkflowFixtureMarker.order = [...launcherWorkflowFixtureMarker.order, kind].slice(-64)
  writeLauncherWorkflowFixtureMarker()
}

function rejectLauncherWorkflowFixtureEffect(kind: string): never {
  if (launcherWorkflowFixtureEnabled) {
    launcherWorkflowFixtureMarker.forbiddenEffects += 1
    writeLauncherWorkflowFixtureMarker()
  }
  throw new Error(`Unexpected workflow fixture effect: ${kind}`)
}

type LauncherOsFixtureMarker = {
  marker: 'tockteam-os-fixture-v1'
  acceptedEffects: { fileReveals: number; lock: number }
  canceledConfirmations: { shutdown: number }
  declinedConfirmations: { controlPanel: number; quit: number; systemCommand: number }
  forbiddenEffects: number
}

let launcherOsFixtureMarker: LauncherOsFixtureMarker = {
  acceptedEffects: { fileReveals: 0, lock: 0 },
  canceledConfirmations: { shutdown: 0 },
  declinedConfirmations: { controlPanel: 0, quit: 0, systemCommand: 0 },
  forbiddenEffects: 0,
  marker: 'tockteam-os-fixture-v1',
}

function launcherOsFixtureMarkerPath(): string {
  return join(app.getPath('userData'), 'launcher', 'os-fixture-marker.json')
}

function writeLauncherOsFixtureMarker(): void {
  if (!launcherOsFixtureEnabled) return
  const filePath = launcherOsFixtureMarkerPath()
  mkdirSync(dirname(filePath), { mode: 0o700, recursive: true })
  writeFileSync(filePath, JSON.stringify(launcherOsFixtureMarker, null, 2), { encoding: 'utf8', mode: 0o600 })
}

function resetLauncherOsFixtureMarker(): void {
  if (!launcherOsFixtureEnabled) return
  launcherOsFixtureMarker = {
    acceptedEffects: { fileReveals: 0, lock: 0 },
    canceledConfirmations: { shutdown: 0 },
    declinedConfirmations: { controlPanel: 0, quit: 0, systemCommand: 0 },
    forbiddenEffects: 0,
    marker: 'tockteam-os-fixture-v1',
  }
  writeLauncherOsFixtureMarker()
}

function recordLauncherOsFixtureConfirmation(kind: 'controlPanel' | 'quit' | 'shutdown' | 'systemCommand', outcome: 'canceled' | 'declined'): void {
  if (!launcherOsFixtureEnabled) return
  if (outcome === 'canceled' && kind === 'shutdown') launcherOsFixtureMarker.canceledConfirmations.shutdown += 1
  else if (outcome === 'declined' && kind === 'controlPanel') launcherOsFixtureMarker.declinedConfirmations.controlPanel += 1
  else if (outcome === 'declined' && kind === 'quit') launcherOsFixtureMarker.declinedConfirmations.quit += 1
  else if (outcome === 'declined' && kind === 'systemCommand') launcherOsFixtureMarker.declinedConfirmations.systemCommand += 1
  writeLauncherOsFixtureMarker()
}

// A partially configured smoke run must never fall through to a real desktop action.
function isLauncherFileSearchFixture(): boolean {
  return launcherOsFixtureEnabled || launcherFileSearchFixturePath !== undefined
}

function recordLauncherOsFixtureAcceptedLock(): void {
  if (!launcherOsFixtureEnabled) return
  launcherOsFixtureMarker.acceptedEffects.lock += 1
  writeLauncherOsFixtureMarker()
}

function rejectLauncherOsFixtureEffect(effect: string): never {
  launcherOsFixtureMarker.forbiddenEffects += 1
  writeLauncherOsFixtureMarker()
  throw new Error(`Unexpected fixture effect: ${effect}`)
}

function launcherNetworkFixtureResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' }, status: 200, ...init })
}

async function launcherNetworkFixtureFetch(url: string, init?: RequestInit): Promise<Response> {
  const parsed = new URL(url)
  if (parsed.origin === 'https://cdn.jsdelivr.net' && parsed.pathname.startsWith('/npm/@fawazahmed0/currency-api@latest/v1/currencies/')) {
    const currency = parsed.pathname.split('/').pop()?.replace(/\.json$/u, '') ?? 'usd'
    return launcherNetworkFixtureResponse({ [currency]: { eur: currency === 'usd' ? 0.9 : 1, usd: currency === 'eur' ? 1.1 : 1, chf: 0.8 } })
  }
  if (parsed.origin === 'https://api-free.deepl.com' && parsed.pathname === '/v2/translate' && init?.method === 'POST') {
    return launcherNetworkFixtureResponse({ translations: [{ text: 'Fixture translation' }] })
  }
  if (parsed.origin === 'https://www.google.com' && parsed.pathname === '/complete/search') {
    if (parsed.searchParams.get('q') === 'error') return launcherNetworkFixtureResponse({ error: 'fixture' }, { status: 503 })
    return launcherNetworkFixtureResponse(['fixture', ['fixture latest']])
  }
  throw new Error('Unexpected launcher network fixture URL')
}

let mainWindow: BrowserWindow | undefined
let runtime: DshRuntimeSupervisor | undefined
let runtimeUrl: URL | undefined
let runtimeOrigin: string | undefined
let previewRuntime: DshRuntimeSupervisor | undefined
let previewWindow: BrowserWindow | undefined
let previewUrl: URL | undefined
let previewOrigin: string | undefined
let previewIdentity: { pluginId: string; transactionId: string } | undefined
let marketplace: PluginMarketplaceManager | undefined
let marketplaceAgentGateway: MarketplaceAgentGateway | undefined
let logStream: WriteStream | undefined
let quitting = false
let reviewingLauncherQuit = false
let closeToTrayNoticeShown = false
let transitioning = false
let queuedPaths: string[] = []
let queuedProtocolUrls: string[] = []
let userRaycastLinksReady = false
let userRaycastLinkWindow: BrowserWindow | undefined
let tockTutorPreviousThemeSource: 'system' | 'light' | 'dark' | undefined
let trustedRaycast: TrustedRaycastManager | undefined
let userRaycast: UserRaycastCommandOwner | undefined
let userRaycastMenuTray: Tray | undefined
let userRaycastMenuTraySession: string | undefined
let userRaycastColorMenu: Menu | undefined
let userRaycastColorTracking: Menu | undefined
let userRaycastDesktopMenu: ReturnType<typeof createUserRaycastDesktopMenus> | undefined
let userRaycastRefresh: UserRaycastMenuRefreshScheduler | undefined
let userRaycastCatalog: UserRaycastInstallCatalog | undefined
const userRaycastOAuthRegistrations = createUserRaycastOAuthRegistrations(process.env.TOCKTEAM_RAYCAST_OAUTH_REGISTRATIONS)
let userRaycastSelection: UserRaycastInstallSelection | undefined
let userRaycastRegistry: UserRaycastRegistry | undefined
let userRaycastSourceBusy = false
let userRaycastFetchAbort: AbortController | undefined
let userRaycastFetchDone: Promise<void> | undefined
let userRaycastBuildAbort: AbortController | undefined
let userRaycastBuildDone: Promise<void> | undefined
let userRaycastBuildWorkspaces: ReturnType<typeof createUserRaycastBuildWorkspaceStore> | undefined
let userRaycastBuildStorage: ReturnType<typeof createUserRaycastBuildStorageController> | undefined
const userRaycastBuildStorageAborts = new Set<AbortController>()
const userRaycastBuildOwners = new Set<UserRaycastBuildToolOwner>()
let trustedRaycastTrust: TrustedRaycastTrustStore | undefined
let trustedRaycastKaomojiTrust: TrustedRaycastTrustStore | undefined
let trustedRaycastCanIUseTrust: TrustedRaycastTrustStore | undefined
let trustedRaycastBootstrap: Promise<void> = Promise.resolve()
const trustedRaycastOrigin = new TrustedRaycastOrigin()
const trustedRaycastMutex = createTrustedRaycastMutex()
let trustedRaycastFirstUse: ReturnType<typeof createTrustedRaycastFirstUse> | undefined
const execFilePromise = promisify(execFile)
const trustedRaycastNativeDeps: TrustedRaycastNativeDeps = Object.freeze({
  execFile: (file, args, options) => execFilePromise(file, args, { timeout: options?.timeout, maxBuffer: options?.maxBuffer }) as Promise<{ stdout: string }>,
  readClipboard: () => clipboard.readText(),
  writeClipboard: (text: string) => text === '' ? clipboard.clear() : clipboard.writeText(text),
  readClipboardFormats: () => clipboard.availableFormats(),
  readClipboardBuffer: (format: string) => clipboard.readBuffer(format),
  writeClipboardBuffer: (format: string, data: Buffer) => clipboard.writeBuffer(format, data),
  ownAppNames: Object.freeze(app.isPackaged ? [app.name] : [app.name, 'Electron']),
})
const trustedRaycastChannel = new DesktopTrustedRaycastChannel(async active => {
  if (!active) trustedRaycastFirstUse?.cancel()
  if (!active) await trustedRaycast?.stop('activation-revoked')
  if (!quitting) await launcherRescan?.().catch(error => appendLog('desktop', String(error).slice(0, 512)))
})
let launcherController: LauncherOverlayController | undefined
let launcherLifecycle: LauncherLifecycleController | undefined
let launcherUpdater: DesktopAppUpdater | undefined
let launcherIpcDisposer: (() => void) | undefined
let workbenchLauncherIpcDisposer: (() => void) | undefined
let secureTeardownPromise: Promise<void> | undefined
let secureTeardownReady = false
let secureTeardownExitCode: 0 | 1 = 0
let launcherUpdaterRuntimeWasActive = false
let launcherRescan: ((owner?: LauncherActionOwner, preserveSignal?: AbortSignal, reason?: string) => Promise<unknown>) | undefined
let launcherCoreFlush: (() => Promise<void>) | undefined
let launcherClipboardCleanup: (() => Promise<void>) | undefined
let launcherFinderAccess: MenuItemConstructorOptions | undefined
let launcherPersistence: LauncherPersistenceRepository | undefined
let launcherCustomBrowser: LauncherCustomBrowserController | undefined
let launcherLocal: ReturnType<typeof createLauncherLocalExtensions> | undefined
let launcherDiscovery: ReturnType<typeof createLauncherDiscoveryExtensions> | undefined
let launcherFileSearch: ReturnType<typeof createLauncherFileSearchExtensions> | undefined
let launcherNetwork: ReturnType<typeof createLauncherNetworkExtensions> | undefined
let launcherOs: ReturnType<typeof createLauncherOsExtensions> | undefined
let launcherTerminal: ReturnType<typeof createLauncherTerminal> | undefined
let launcherWorkflow: ReturnType<typeof createLauncherWorkflow> | undefined
let launcherCore: ReturnType<typeof createLauncherCoreSearch> | undefined
let launcherProviderInvalidator: ReturnType<typeof createLauncherProviderInvalidator> | undefined
let launcherInvalidationController = new AbortController()
let launcherPersistentSetsSync: (() => void) | undefined
let launcherActions: LauncherActionStore | undefined
let launcherOwnerReady: Promise<void> = Promise.resolve()
let launcherOwnerGeneration = 0
let launcherLocale: LauncherLocale = 'en-US'
const launcherSettingsOperations = createLauncherSettingsOperations({ isUnavailable: () => quitting })
const runtimeStartGate = new RuntimeStartGate<void>()
const launcherWindowRegistry = new LauncherWindowRegistry()
const execFileAsync = promisify(execFile)
const launcherToggleQueue = new LauncherToggleIntentQueue()
const userRaycastLinks = new UserRaycastDeepLinkQueue({
  ready: () => userRaycastLinksReady && !quitting,
  open: openUserRaycastDeepLink,
  fail: showUserRaycastDeepLinkFailure,
})

function captureUserRaycastDeepLinks(argv: readonly string[], additionalData: unknown, ingress: 'startup' | 'second-instance' | 'open-url'): boolean {
  const urls = userRaycastDeepLinkArguments(argv, additionalData)
  const proof = launcherProofMode.coldCommandLink ?? launcherProofMode.warmCommandLink ?? launcherProofMode.openUrlCommandLink
  const proofIngress = launcherProofMode.openUrlCommandLink ? 'open-url' : launcherProofMode.warmCommandLink ? 'second-instance' : 'startup'
  if (!quitting) for (const url of urls) {
    if (!proof || (ingress === proofIngress && url === proof.url)) userRaycastLinks.offer(url)
  }
  return urls.length > 0 || argv.some(isUserRaycastDeepLinkProtocol)
}

async function showUserRaycastDeepLinkFailure(signal: AbortSignal, background = false): Promise<void> {
  if (signal.aborted || quitting || trustedRaycastDenyEffectsProofEnabled || !app.isReady()) return
  if (background) {
    const body = 'The command link could not be opened. Check that its extension is installed, approved, and enabled, then try again.'
    if (Notification.isSupported()) new Notification({ title: 'Command Link Unavailable', body, silent: true }).show()
    else appendLog('desktop', body)
    return
  }
  const options: Electron.MessageBoxOptions = {
    title: 'Command Link Unavailable', type: 'warning', buttons: ['OK'], signal,
    message: 'The command link could not be opened.',
    detail: 'Check that the link is valid and its extension is installed, approved, and enabled, then try again. If several links arrived at once, open them one at a time.',
  }
  const parent = mainWindow
  if (parent && !parent.isDestroyed()) await showDesktopMessageBox(parent, options)
  else await showDesktopMessageBox(options)
}

async function openUserRaycastDeepLink(intent: UserRaycastCommandLaunch, signal: AbortSignal): Promise<void> {
  const catalog = userRaycastCatalog, commandOwner = userRaycast, controller = launcherController, selection = userRaycastSelection
  if (!catalog || !commandOwner || !controller || !selection) throw new UserRaycastCommandLaunchError('unavailable')
  const proof = trustedRaycastDenyEffectsProofEnabled
    ? launcherProofMode.coldCommandLink ?? launcherProofMode.warmCommandLink ?? launcherProofMode.openUrlCommandLink : undefined
  const proofIntent = proof !== undefined && JSON.stringify(intent) === JSON.stringify(proof.intent)
  const available = () => !quitting && !signal.aborted && (!trustedRaycastDenyEffectsProofEnabled || proofIntent)
    && userRaycastCatalog === catalog && userRaycast === commandOwner && launcherController === controller && userRaycastSelection === selection
    && !selection.busy && !selection.preferencesOpen && !userRaycastSourceBusy
  const check = (current: () => boolean) => { if (!current()) throw new UserRaycastCommandLaunchError('cancelled') }
  const resolutionGeneration = launcherOwnerGeneration
  const resolving = () => available() && resolutionGeneration === launcherOwnerGeneration
  check(resolving)
  await launcherOwnerReady
  check(resolving)
  const target = await resolveUserRaycastDeepLinkTarget(catalog, intent, resolving)
  check(resolving)
  if (proof && (target.installationId !== proof.installationId || target.digest !== proof.digest
    || target.command !== proof.intent.name || target.mode !== 'view' || target.input.launchType !== 'userInitiated')) {
    throw new UserRaycastCommandLaunchError('unavailable')
  }
  const existingWindow = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed()
    && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher')
  const preparing = () => available() && (existingWindow === undefined || resolutionGeneration === launcherOwnerGeneration)
  const preparedWindow = await controller.prepare(preparing)
  check(preparing)
  const window = BrowserWindow.getAllWindows().find(window => window === preparedWindow && !window.isDestroyed() && !window.webContents.isDestroyed()
    && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher')
  if (!window) throw new UserRaycastCommandLaunchError('cancelled')
  // Only a new hidden window may advance through its first document load.
  if (existingWindow ? window !== existingWindow : launcherOwnerGeneration > resolutionGeneration + 1) throw new UserRaycastCommandLaunchError('cancelled')
  userRaycastLinkWindow = window
  try {
    const generation = launcherOwnerGeneration
    const current = () => available() && generation === launcherOwnerGeneration && !window.isDestroyed() && !window.webContents.isDestroyed()
      && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'
    check(current)
    await launcherOwnerReady
    check(current)
    const review = () => {
      check(current)
      catalog.reviewSelection(target.installationId, target.digest)
      return target.install.prepareCommandLaunch(target.command, target.input, target.digest)
    }
    const reviewed = review()
    if (target.mode !== 'no-view' || target.input.launchType !== 'background') {
      await controller.show(current)
      check(current)
      if (!window.isVisible()) throw new UserRaycastCommandLaunchError('cancelled')
    }
    if (target.mode === 'menu-bar') {
      const release = controller.retainForDialog(window.webContents.id)
      try {
        check(current)
        const decision = await showDesktopMessageBox(window, {
          title: 'Start Menu Command', type: 'warning', buttons: ['Start Menu and Save Inputs', 'Cancel'], defaultId: 1, cancelId: 1, signal,
          message: 'Start this menu command and save its inputs?',
          detail: `TockTeam saves this command's arguments and fallback text, including any passwords, for future menu runs.\n\nCommand: ${reviewed.ownerOrAuthorName ?? 'Unknown Creator'} / ${reviewed.candidate.extensionId} / ${target.command}\nSHA-256: ${target.digest}`,
        })
        check(current)
        if (decision.response !== 0) return
      } finally { release() }
    }
    review()
    check(current)
    await commandOwner.startInstalledCommand(Object.freeze({ webContentsId: window.webContents.id }), target.install, target.command, target.input, target.digest)
    if (target.mode === 'menu-bar') restoreUserRaycastMenus()
  } finally { if (userRaycastLinkWindow === window) userRaycastLinkWindow = undefined }
}

async function launchTrustedLauncherTerminal(
  platform: LauncherTerminalPlatform,
  request: LauncherTerminalLaunchRequest,
  signal?: AbortSignal,
): Promise<void> {
  if (signal?.aborted) throw launcherAbortError(signal)
  const invocation = resolveTerminalInvocation(platform, request)
  if (invocation.waitForExit) {
    await execFileAsync(invocation.executable, [...invocation.args], {
      cwd: invocation.cwd,
      maxBuffer: 1_048_576,
      shell: false,
      ...(signal === undefined ? {} : { signal }),
      timeout: 15_000,
    })
  } else if (platform === 'Windows') {
    const trusted = await resolveTrustedWindowsTerminalExecutable(request.terminalId)
    if (!await revalidateTrustedWindowsTerminalExecutable(trusted)) throw new Error('Windows terminal executable changed before launch')
    await launchDetachedTerminalInvocation({ ...invocation, executable: trusted.executable }, {
      ...(signal === undefined ? {} : { signal }),
      timeoutMs: 5_000,
    })
  } else {
    await launchDetachedTerminalInvocation(invocation, {
      ...(signal === undefined ? {} : { signal }),
      timeoutMs: 5_000,
    })
  }
  if (signal?.aborted) throw launcherAbortError(signal)
}
let launcherTrayOwner: SingleOwnedTray<Tray> | undefined

function launcherAbortError(signal: AbortSignal): Error {
  return signal.reason instanceof Error ? signal.reason : new Error('TockLauncher operation canceled')
}

function assertLauncherSignal(signal?: AbortSignal): void {
  if (signal?.aborted) throw launcherAbortError(signal)
}

function captureLauncherHomeIdentitySync(target: string): ReturnType<typeof launcherPathIdentity> {
  try {
    const selected = lstatSync(target, { bigint: true })
    if (!selected.isDirectory() || selected.isSymbolicLink()) return undefined
    const canonical = realpathSync(target)
    const current = lstatSync(canonical, { bigint: true })
    return current.isDirectory() && !current.isSymbolicLink() ? launcherPathIdentity(current) : undefined
  } catch { return undefined }
}

async function captureLauncherHomeIdentity(target: string): Promise<ReturnType<typeof launcherPathIdentity>> {
  try {
    const selected = await lstat(target, { bigint: true })
    if (!selected.isDirectory() || selected.isSymbolicLink()) return undefined
    const canonical = await realpath(target)
    const current = await lstat(canonical, { bigint: true })
    return current.isDirectory() && !current.isSymbolicLink() ? launcherPathIdentity(current) : undefined
  } catch { return undefined }
}

async function launcherAwaitAbortable<T>(operation: Promise<T>, signal: AbortSignal): Promise<T> {
  const pending = Promise.resolve(operation)
  void pending.catch(() => undefined)
  if (signal.aborted) throw launcherAbortError(signal)
  let onAbort!: () => void
  const canceled = new Promise<never>((_resolve, reject) => {
    onAbort = () => { reject(launcherAbortError(signal)) }
    signal.addEventListener('abort', onAbort, { once: true })
  })
  try { return await Promise.race([pending, canceled]) }
  finally { signal.removeEventListener('abort', onAbort) }
}

async function launcherAwaitAbortableWithTimeout<T>(operation: Promise<T>, signal: AbortSignal, timeoutMs: number, label: string): Promise<T> {
  const pending = Promise.resolve(operation)
  void pending.catch(error => { appendLog('desktop', `${label} rejected: ${error instanceof Error ? error.name : 'unknown'}`) })
  if (signal.aborted) throw launcherAbortError(signal)
  let onAbort!: () => void
  let timer: ReturnType<typeof setTimeout> | undefined
  const canceled = new Promise<never>((_resolve, reject) => {
    onAbort = () => { reject(launcherAbortError(signal)) }
    signal.addEventListener('abort', onAbort, { once: true })
  })
  const timedOut = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out`)), timeoutMs)
  })
  try { return await Promise.race([pending, canceled, timedOut]) }
  finally {
    if (timer !== undefined) clearTimeout(timer)
    signal.removeEventListener('abort', onAbort)
  }
}

function invalidateAllLauncherProviders(reason: string, owner?: LauncherActionOwner, preserveSignal?: AbortSignal): AbortSignal {
  launcherInvalidationController.abort(new Error(reason))
  launcherInvalidationController = new AbortController()
  launcherProviderInvalidator?.invalidateAllLauncherProviders(reason, owner, preserveSignal)
  return launcherInvalidationController.signal
}

async function waitForLauncherProvidersIdle(): Promise<void> {
  await Promise.allSettled([
    launcherDiscovery?.waitForIdle() ?? Promise.resolve(),
    launcherFileSearch?.waitForIdle() ?? Promise.resolve(),
    launcherNetwork?.waitForIdle() ?? Promise.resolve(),
    launcherOs?.waitForIdle() ?? Promise.resolve(),
    launcherTerminal?.waitForIdle() ?? Promise.resolve(),
    launcherWorkflow?.waitForIdle() ?? Promise.resolve(),
    launcherCustomBrowser?.waitForIdle() ?? Promise.resolve(),
    launcherLocal?.waitForIdle() ?? Promise.resolve(),
  ])
}

async function waitForLauncherProvidersIdleBounded(timeoutMs = 1_000): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      waitForLauncherProvidersIdle(),
      new Promise<void>(resolve => { timer = setTimeout(resolve, timeoutMs) }),
    ])
  } finally {
    if (timer !== undefined) clearTimeout(timer)
  }
}

const launcherThemeProjector = createLauncherThemeProjector()
const workbenchRouteDelivery = createLauncherWorkbenchRouteDelivery<BrowserWindow>((window: BrowserWindow, route: LauncherWorkbenchRoute) => {
  window.webContents.send(LAUNCHER_WORKBENCH_ROUTE_CHANNEL, route)
})
const workbenchCommandDelivery = createLauncherWorkbenchCommandDelivery<BrowserWindow, DesktopCommand>((window, command) => {
  window.webContents.send('desktop:command', command)
})
const commandsBeforeWorkbenchWindow: DesktopCommand[] = []
let routeBeforeWorkbenchWindow: LauncherWorkbenchRoute | undefined
let currentWorkbenchDestination: TockTeamDestination = 'tockcoder'
let workbenchGeneration = 0
let workbenchReadyGeneration = -1
const logTail: string[] = []
const desktopCallerAuthorizations = new DesktopCallerAuthorizations()
const webClipFrames = new WebClipFrameAuthorizations()
const webClipSessions = new WeakSet<Session>()
const desktopOpenPathChannel = new DesktopOpenPathChannel({
  isAvailable: () => !launcherHiddenVisualProofEnabled && isEligibleDesktopRevealWindow(),
  onOpen: async (input, signal) => await performDesktopOpenPath(input, {
    isAvailable: () => !launcherHiddenVisualProofEnabled && isEligibleDesktopRevealWindow(),
    openPath: async path => await openDesktopPath(path),
  }, signal),
})
const desktopCopyPathChannel = new DesktopCopyPathChannel({
  isAvailable: () => !launcherHiddenVisualProofEnabled && isEligibleDesktopRevealWindow(),
  onCopy: async (input, signal) => await performDesktopCopyPath(input, {
    isAvailable: () => !launcherHiddenVisualProofEnabled && isEligibleDesktopRevealWindow(),
    lstat: async path => await lstat(path, { bigint: true }),
    realpath: async path => await realpath(path),
    writeText: path => { clipboard.writeText(path) },
  }, signal),
})
const desktopRevealChannel = new DesktopRevealChannel({
  isAvailable: () => !launcherHiddenVisualProofEnabled && isEligibleDesktopRevealWindow(),
  onReveal: async (input, signal) => await performDesktopReveal(input, {
    isAvailable: () => !launcherHiddenVisualProofEnabled && isEligibleDesktopRevealWindow(),
    lstat: async path => await lstat(path, { bigint: true }),
    realpath: async path => await realpath(path),
    reveal: path => { revealDesktopPath(path) },
  }, signal),
})

function pickerDialogTitle(options: DesktopPickerDialogOptions): string {
  if (options.kind === 'save') return options.purpose === 'export-pdf' ? '导出 PDF' : '导出 HTML'
  if (options.purpose === 'activate') return '选择笔记库'
  if (options.purpose === 'vault-backup') return '选择备份目录'
  return '选择导入源'
}

function pickerDialogFilters(options: DesktopPickerDialogOptions): Electron.FileFilter[] {
  return options.extensions.length === 0
    ? []
    : [{ name: options.extensions.map(extension => `.${extension}`).join(', '), extensions: options.extensions }]
}

function readBoundedDesktopClipboard(): string | null {
  try {
    const text = clipboard.readText()
    return text.length <= 4_096 ? text : null
  } catch {
    return null
  }
}

function canonicalDesktopProtocolPath(path: string): string {
  try {
    return realpathSync.native(path)
  } catch {
    try {
      return join(realpathSync.native(dirname(path)), basename(path))
    } catch {
      return resolve(path)
    }
  }
}

function printDocument(title: string, html: string): string {
  const escapedTitle = title.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'none'; media-src 'none'; connect-src 'none'; frame-src 'none'; object-src 'none'"><title>${escapedTitle}</title></head><body>${html}</body></html>`
}

async function withPrintRenderer<Result>(
  title: string,
  html: string,
  render: (window: BrowserWindow) => Promise<Result>,
): Promise<Result> {
  const partition = `tockteam-print-${randomBytes(18).toString('base64url')}`
  const window = new BrowserWindow({
    show: false,
    ...(launcherHiddenVisualProofEnabled ? { focusable: false, fullscreenable: false, maximizable: false } : {}),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      partition,
      sandbox: true,
    },
  })
  const rendererSession = window.webContents.session
  rendererSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  rendererSession.setPermissionCheckHandler(() => false)
  rendererSession.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*', 'file://*/*', 'blob:*', 'ws://*/*', 'wss://*/*'] }, (_details, callback) => callback({ cancel: true }))
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  try {
    const document = Buffer.from(printDocument(title, html), 'utf8').toString('base64')
    await window.loadURL(`data:text/html;base64,${document}`)
    return await render(window)
  } finally {
    if (!window.isDestroyed()) window.destroy()
    await Promise.allSettled([rendererSession.clearCache(), rendererSession.clearStorageData()])
  }
}

let desktopPickerOwner!: DesktopPickerOwner
let desktopPickerChannel!: DesktopPickerChannel
let desktopCallerChannel!: DesktopCallerChannel
let desktopDispatchChannel!: DesktopDispatchChannel
let desktopMicrophoneOwner!: DesktopMicrophoneOwner
let desktopMicrophoneChannel!: DesktopMicrophoneChannel
let desktopPopOutOwner!: DesktopPopOutOwner
let desktopPopOutChannel!: DesktopPopOutChannel
let desktopPrintExportOwner!: DesktopPrintExportOwner
let desktopPrintExportChannel!: DesktopPrintExportChannel
const popOutWindows = new Map<string, BrowserWindow>()
const popOutRouteTokens = new Map<string, string>()

interface MainDispatchLease {
  cleanup(): void
  consumerId: string
  deliveryId: string
  frame: Electron.WebFrameMain
  sender: WebContents
}

const mainDispatchLeases = new Map<string, MainDispatchLease>()
const mainDispatchPolls = new Map<string, Set<AbortController>>()

function dispatchConsumerId(sender: WebContents, frame: Electron.WebFrameMain): string {
  return `trusted-main-${String(sender.id)}-${String(frame.processId)}-${String(frame.routingId)}`
}

function releaseMainDispatchLease(operationId: string, rollback: boolean): void {
  const lease = mainDispatchLeases.get(operationId)
  if (lease === undefined) return
  mainDispatchLeases.delete(operationId)
  lease.cleanup()
  if (rollback) desktopDispatchChannel.rollback(operationId, lease.consumerId)
}

function abortMainDispatchConsumer(consumerId: string, rollback: boolean): void {
  const polls = mainDispatchPolls.get(consumerId)
  if (polls !== undefined) {
    mainDispatchPolls.delete(consumerId)
    for (const poll of polls) poll.abort()
  }
  for (const [operationId, lease] of mainDispatchLeases) {
    if (lease.consumerId === consumerId) releaseMainDispatchLease(operationId, rollback)
  }
}

function clearMainDispatchLeases(): void {
  for (const consumerId of [...mainDispatchPolls.keys()]) abortMainDispatchConsumer(consumerId, false)
  for (const operationId of [...mainDispatchLeases.keys()]) releaseMainDispatchLease(operationId, false)
}

function watchMainDispatch(
  sender: WebContents,
  frame: Electron.WebFrameMain,
  lifetime: AbortController,
  getOperationId: () => string | undefined,
): () => void {
  let cleaned = false
  const abort = (): void => {
    if (cleaned) return
    lifetime.abort()
    const operationId = getOperationId()
    if (operationId !== undefined) releaseMainDispatchLease(operationId, true)
  }
  const navigation = (_event: Electron.Event, _url: string, _inPlace: boolean, isMainFrame: boolean): void => {
    if (isMainFrame) abort()
  }
  sender.once('destroyed', abort)
  sender.once('render-process-gone', abort)
  sender.on('did-start-navigation', navigation)
  return () => {
    if (cleaned) return
    cleaned = true
    sender.removeListener('destroyed', abort)
    sender.removeListener('render-process-gone', abort)
    sender.removeListener('did-start-navigation', navigation)
  }
}

async function stopDesktopDispatchChannel(): Promise<void> {
  clearMainDispatchLeases()
  await desktopDispatchChannel.stop()
}

function initializeDesktopPicker(): void {
  desktopPickerOwner = new DesktopPickerOwner({
    recoveryRoot: join(app.getPath('userData'), 'picker-recovery'),
  isAvailable: () => !launcherHiddenVisualProofEnabled && isEligibleDesktopRevealWindow(),
  showOpenDialog: async options => {
    const electronOptions: Electron.OpenDialogOptions = {
      title: pickerDialogTitle(options),
      filters: pickerDialogFilters(options),
      properties: [
        ...(options.file ? ['openFile' as const] : []),
        ...(options.directory ? ['openDirectory' as const, 'createDirectory' as const] : []),
      ],
    }
    const parent = mainWindow
    const result = parent === undefined || parent.isDestroyed()
      ? await showDesktopOpenDialog(electronOptions)
      : await showDesktopOpenDialog(parent, electronOptions)
    const filePath = result.filePaths[0]
    return filePath === undefined
      ? { canceled: result.canceled }
      : { canceled: result.canceled, filePath }
  },
  onVaultTransition: () => { desktopPopOutOwner?.disposeProvider() },
  showSaveDialog: async options => {
    const electronOptions: Electron.SaveDialogOptions = {
      title: pickerDialogTitle(options),
      filters: pickerDialogFilters(options),
    }
    const parent = mainWindow
    const result = parent === undefined || parent.isDestroyed()
      ? await showDesktopSaveDialog(electronOptions)
      : await showDesktopSaveDialog(parent, electronOptions)
    return result.filePath === undefined
      ? { canceled: result.canceled }
      : { canceled: result.canceled, filePath: result.filePath }
  },
  })
  desktopPickerChannel = new DesktopPickerChannel(desktopPickerOwner)
  desktopCallerChannel = new DesktopCallerChannel({
    authorizations: desktopCallerAuthorizations,
    identity: (operationId, requestId, windowId, frameId, channelSessionId) => {
      const window = mainWindow
      if (window === undefined || window.isDestroyed() || String(window.webContents.id) !== windowId
        || dispatchConsumerId(window.webContents, window.webContents.mainFrame) !== frameId) return undefined
      return desktopPickerOwner.nativeIdentity(operationId, requestId, windowId, channelSessionId)
    },
  })
  desktopDispatchChannel = new DesktopDispatchChannel({
    identity: (operationId, requestId, channelSessionId) => {
      if (mainWindow === undefined || mainWindow.isDestroyed()) return undefined
      return desktopPickerOwner.nativeIdentity(
        operationId,
        requestId,
        String(mainWindow.webContents.id),
        channelSessionId,
      )
    },
    isAvailable: () => !launcherHiddenVisualProofEnabled && isEligibleDesktopRevealWindow(),
    onCallback: (url) => { if (!launcherHiddenVisualProofEnabled) void openDesktopExternal(url) },
    resolveProtocol: request => {
      const records = desktopPickerOwner.protocolVaults()
      const active = records.find(record => {
        const snapshot = desktopPickerOwner.nativeVaultSnapshot()
        return record.id === snapshot.id && record.generation === snapshot.generation
      })
      return resolveTockTutorProtocolRequest(
        request,
        records,
        active,
        request.clipboard === true ? readBoundedDesktopClipboard() : undefined,
        canonicalDesktopProtocolPath,
      )
    },
    onDeliveryExpired: (operationId, consumerId) => {
      const lease = mainDispatchLeases.get(operationId)
      if (lease?.consumerId === consumerId) releaseMainDispatchLease(operationId, false)
    },
  })
  desktopMicrophoneOwner = new DesktopMicrophoneOwner({
    isAvailable: () => !launcherHiddenVisualProofEnabled && isEligibleDesktopRevealWindow(),
    isCurrent: identity => desktopPickerOwner.matchesActiveIdentity(identity),
    requestAccess: async signal => {
      if (signal.aborted) return false
      if (process.platform !== 'darwin') return true
      return await systemPreferences.askForMediaAccess('microphone')
    },
  })
  desktopMicrophoneChannel = new DesktopMicrophoneChannel(desktopMicrophoneOwner)
  desktopPopOutOwner = new DesktopPopOutOwner({
    isAvailable: () => isEligibleDesktopRevealWindow(),
    isCurrent: identity => desktopPickerOwner.matchesActiveIdentity(identity),
    native: {
      close(windowId) {
        const window = popOutWindows.get(windowId)
        popOutRouteTokens.delete(windowId)
        if (window !== undefined && !window.isDestroyed()) window.destroy()
      },
      focus(windowId) {
        if (launcherHiddenVisualProofEnabled) return false
        const window = popOutWindows.get(windowId)
        if (window === undefined || window.isDestroyed()) return false
        window.show()
        window.focus()
        return true
      },
      isOpen(windowId) {
        const window = popOutWindows.get(windowId)
        return window !== undefined && !window.isDestroyed()
      },
      async open(relativePath, routeToken, onClosed) {
        if (runtimeUrl === undefined || runtimeOrigin === undefined) throw new Error('Desktop runtime is unavailable')
        const encodedPath = relativePath.split('/').map(encodeURIComponent).join('/')
        const target = new URL(`/tocktutor/${encodedPath}`, runtimeUrl)
        const window = new BrowserWindow({
          width: 840,
          height: 720,
          minWidth: 480,
          minHeight: 360,
          show: false,
          ...(launcherHiddenVisualProofEnabled ? { focusable: false, fullscreenable: false, maximizable: false } : {}),
          title: relativePath,
          webPreferences: {
            additionalArguments: ['--tockteam-note-popout'],
            contextIsolation: true,
            nodeIntegration: false,
            preload: preloadPath,
            sandbox: true,
          },
        })
        const windowId = String(window.webContents.id)
        popOutWindows.set(windowId, window)
        popOutRouteTokens.set(windowId, routeToken)
        window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
        window.webContents.on('will-navigate', (event, url) => {
          if (originOf(url) !== runtimeOrigin) event.preventDefault()
        })
        window.once('closed', () => {
          popOutWindows.delete(windowId)
          const ownsRoute = popOutRouteTokens.get(windowId) === routeToken
          popOutRouteTokens.delete(windowId)
          if (ownsRoute) onClosed()
        })
        try {
          await window.loadURL(runtimeUrl.href)
          const pathname = JSON.stringify(target.pathname)
          await window.webContents.executeJavaScript(
            `window.history.replaceState(null, '', ${pathname}); window.dispatchEvent(new PopStateEvent('popstate'))`,
            true,
          )
          if (originOf(window.webContents.getURL()) !== runtimeOrigin
            || new URL(window.webContents.getURL()).pathname !== target.pathname) {
            throw new Error('Desktop pop-out route bootstrap failed')
          }
          if (!launcherHiddenVisualProofEnabled) window.show()
          return windowId
        } catch (error) {
          popOutWindows.delete(windowId)
          popOutRouteTokens.delete(windowId)
          if (!window.isDestroyed()) window.destroy()
          throw error
        }
      },
    },
  })
  desktopPopOutChannel = new DesktopPopOutChannel(desktopPopOutOwner)
  desktopPrintExportOwner = new DesktopPrintExportOwner({
    isAvailable: () => !launcherHiddenVisualProofEnabled && isEligibleDesktopRevealWindow(),
    isCurrent: identity => desktopPickerOwner.matchesActiveIdentity(identity),
    native: {
      print: async (html, title, signal) => await withPrintRenderer(title, html, async window => {
        if (signal.aborted) return false
        return await new Promise<boolean>(resolve => {
          window.webContents.print({ printBackground: true }, success => resolve(success))
        })
      }),
      renderPdf: async (html, title, signal) => await withPrintRenderer(title, html, async window => {
        signal.throwIfAborted()
        const output = await window.webContents.printToPDF({ printBackground: true })
        signal.throwIfAborted()
        return new Uint8Array(output)
      }),
    },
    picker: desktopPickerOwner,
  })
  desktopPrintExportChannel = new DesktopPrintExportChannel(desktopPrintExportOwner)
}

function appendLog(stream: 'desktop' | 'stderr' | 'stdout', line: string, error?: Error): void {
  const rendered = `${new Date().toISOString()} [${stream}] ${line}`
  // The tail is also sent to the workbench and used in dialogs. Keep cleanup details on disk.
  const fileOnly = error ? userRaycastOAuthCleanupLogDetail(error) : ''
  logStream?.write(rendered + fileOnly + '\n')
  logTail.push(rendered)
  if (logTail.length > 200) logTail.splice(0, logTail.length - 200)
}

function resourcesRoot(): string {
  return resolveRuntimeResourcesRoot(
    process.resourcesPath,
    join(currentDir, '..', '.stage'),
    app.isPackaged,
  )
}

function runtimePaths(): BundledRuntimePaths {
  return bundledRuntimePaths(resourcesRoot())
}

function desktopInfo(preview: DesktopInfo['preview'] = null): DesktopInfo {
  const appDataPath = app.getPath('userData')
  return {
    appDataPath,
    dshHome: join(appDataPath, 'dsh'),
    platform: process.platform,
    preview,
    profile: DESKTOP_PROFILE,
    version: PRODUCT_VERSION,
  }
}

function desktopRuntimeSnapshot(): DesktopRuntimeSnapshot {
  return {
    bundledPlugins: [...BUNDLED_DESKTOP_PLUGINS],
    logTail: logTail.slice(-100),
    profile: DESKTOP_PROFILE,
    runtimeUrl: runtimeUrl?.href ?? null,
    status: transitioning ? 'restarting' : runtimeUrl === undefined ? 'stopped' : 'ready',
  }
}

function runtimeEnvironment(
  paths: ReturnType<typeof runtimePaths>,
  overrides: { appDataPath?: string; dshHome?: string; preview?: { pluginId: string; transactionId: string } } = {},
): NodeJS.ProcessEnv {
  const info = desktopInfo(overrides.preview ?? null)
  const environment: NodeJS.ProcessEnv = {
    ...(overrides.preview === undefined
      ? process.env
      : previewRuntimeBaseEnvironment(process.env, overrides.appDataPath ?? info.appDataPath)),
    DSH_DESKTOP: '1',
    DSH_DESKTOP_APP_DATA: overrides.appDataPath ?? info.appDataPath,
    DSH_DESKTOP_PROFILE: info.profile,
    DSH_DESKTOP_VERSION: info.version,
    DSH_HOME: overrides.dshHome ?? info.dshHome,
    NODE_USE_ENV_PROXY: '1',
    PATH: runtimeSearchPath(paths),
  }
  scrubDesktopAuthorityEnvironment(environment, [MARKETPLACE_AGENT_URL_ENV, MARKETPLACE_AGENT_TOKEN_ENV])
  applyWebClipFixtureEnvironment(environment, {
    appIsPackaged: app.isPackaged,
    fixtureUrl: webClipFixtureUrl,
    preview: overrides.preview !== undefined,
  })
  const trusted = overrides.preview === undefined ? trustedRaycastChannel.environment : undefined
  if (trusted !== undefined) {
    environment.DSH_DESKTOP_TRUSTED_RAYCAST_ENDPOINT = trusted.endpoint
    environment.DSH_DESKTOP_TRUSTED_RAYCAST_TOKEN = trusted.token
  }
  const openPath = overrides.preview === undefined ? desktopOpenPathChannel.environment : undefined
  if (openPath !== undefined) {
    environment.DSH_DESKTOP_OPEN_PATH_ENDPOINT = openPath.endpoint
    environment.DSH_DESKTOP_OPEN_PATH_TOKEN = openPath.token
  }
  const copyPath = overrides.preview === undefined ? desktopCopyPathChannel.environment : undefined
  if (copyPath !== undefined) {
    environment.DSH_DESKTOP_COPY_PATH_ENDPOINT = copyPath.endpoint
    environment.DSH_DESKTOP_COPY_PATH_TOKEN = copyPath.token
  }
  const reveal = overrides.preview === undefined ? desktopRevealChannel.environment : undefined
  if (reveal !== undefined) {
    environment.DSH_DESKTOP_REVEAL_ENDPOINT = reveal.endpoint
    environment.DSH_DESKTOP_REVEAL_TOKEN = reveal.token
  }
  const picker = overrides.preview === undefined ? desktopPickerChannel.environment : undefined
  if (picker !== undefined) {
    environment.DSH_DESKTOP_PICKER_ENDPOINT = picker.endpoint
    environment.DSH_DESKTOP_PICKER_TOKEN = picker.token
  }
  const caller = overrides.preview === undefined ? desktopCallerChannel.environment : undefined
  if (caller !== undefined) {
    environment.DSH_DESKTOP_CALLER_ENDPOINT = caller.endpoint
    environment.DSH_DESKTOP_CALLER_TOKEN = caller.token
  }
  const dispatch = overrides.preview === undefined ? desktopDispatchChannel.environment : undefined
  if (dispatch !== undefined) {
    environment.DSH_DESKTOP_DISPATCH_ENDPOINT = dispatch.endpoint
    environment.DSH_DESKTOP_DISPATCH_TOKEN = dispatch.token
  }
  const microphone = overrides.preview === undefined ? desktopMicrophoneChannel.environment : undefined
  if (microphone !== undefined) {
    environment.DSH_DESKTOP_MICROPHONE_ENDPOINT = microphone.endpoint
    environment.DSH_DESKTOP_MICROPHONE_TOKEN = microphone.token
  }
  const popOut = overrides.preview === undefined ? desktopPopOutChannel.environment : undefined
  if (popOut !== undefined) {
    environment.DSH_DESKTOP_POPOUT_ENDPOINT = popOut.endpoint
    environment.DSH_DESKTOP_POPOUT_TOKEN = popOut.token
  }
  const printExport = overrides.preview === undefined ? desktopPrintExportChannel.environment : undefined
  if (printExport !== undefined) {
    environment.DSH_DESKTOP_PRINT_EXPORT_ENDPOINT = printExport.endpoint
    environment.DSH_DESKTOP_PRINT_EXPORT_TOKEN = printExport.token
  }
  if (overrides.preview !== undefined) {
    environment.DSH_DESKTOP_PREVIEW = '1'
    environment.DSH_DESKTOP_PREVIEW_PLUGIN = overrides.preview.pluginId
    environment.DSH_DESKTOP_PREVIEW_TRANSACTION = overrides.preview.transactionId
  } else if (marketplaceAgentGateway !== undefined) {
    environment[MARKETPLACE_AGENT_URL_ENV] = marketplaceAgentGateway.url
    environment[MARKETPLACE_AGENT_TOKEN_ENV] = marketplaceAgentGateway.token
  }
  return overrides.preview === undefined
    ? withGitHubCredentials(environment, findGitHubCli(environment))
    : environment
}

function runtimeOptions(): DshRuntimeOptions {
  const paths = runtimePaths()
  const workspaceRoot = join(homedir(), 'DSH Workspaces')
  mkdirSync(workspaceRoot, { recursive: true })
  if (!existsSync(paths.nodeBinary)) {
    throw new Error(`packaged Node runtime is missing: ${paths.nodeBinary}`)
  }
  if (!existsSync(paths.cliEntry)) {
    throw new Error(`packaged DSH CLI is missing: ${paths.cliEntry}`)
  }
  return {
    args: ['--profile', DESKTOP_PROFILE],
    cliEntry: paths.cliEntry,
    cwd: workspaceRoot,
    env: runtimeEnvironment(paths),
    nodeBinary: paths.nodeBinary,
    onLog: (stream, line) => { appendLog(stream, line) },
    readyTimeoutMs: 60_000,
  }
}

function previewRuntimeOptions(input: {
  dshHome: string
  pluginId: string
  sandboxRoot: string
  transactionId: string
}): DshRuntimeOptions {
  const paths = runtimePaths()
  const workspaceRoot = join(input.sandboxRoot, 'workspace')
  const temporary = join(input.sandboxRoot, '.tmp')
  mkdirSync(workspaceRoot, { recursive: true, mode: 0o700 })
  mkdirSync(temporary, { recursive: true, mode: 0o700 })
  if (!existsSync(paths.nodeBinary)) throw new Error(`packaged Node runtime is missing: ${paths.nodeBinary}`)
  if (!existsSync(paths.cliEntry)) throw new Error(`packaged DSH CLI is missing: ${paths.cliEntry}`)
  const preview = { pluginId: input.pluginId, transactionId: input.transactionId }
  const launcher = previewSandboxLauncher({
    readRoots: [paths.runtimeRoot, dirname(paths.nodeBinDirectory)],
    root: input.sandboxRoot,
    sandbox: resolveLandlockLauncher(paths.runtimeRoot),
  })
  return {
    args: ['--profile', DESKTOP_PROFILE],
    cliEntry: paths.cliEntry,
    cwd: workspaceRoot,
    env: {
      ...runtimeEnvironment(paths, {
        appDataPath: input.sandboxRoot,
        dshHome: input.dshHome,
        preview,
      }),
      TEMP: temporary,
      TMP: temporary,
      TMPDIR: temporary,
    },
    launcher,
    nodeBinary: paths.nodeBinary,
    onLog: (stream, line) => { appendLog(stream, `[preview:${input.pluginId}] ${line}`) },
    readyTimeoutMs: 90_000,
  }
}

function isEligibleDesktopRevealWindow(): boolean {
  if (mainWindow === undefined || mainWindow.isDestroyed() || mainWindow.webContents.isDestroyed()) return false
  if (runtimeOrigin === undefined) return false
  return originOf(mainWindow.webContents.getURL()) === runtimeOrigin
}


function assertDesktopPresentationAllowed(): void {
  if (launcherHiddenVisualProofEnabled) throw new Error('Native presentation is unavailable in hidden verification.')
}

function openDesktopExternal(...args: Parameters<typeof shell.openExternal>): ReturnType<typeof shell.openExternal> {
  assertDesktopPresentationAllowed()
  return shell.openExternal(...args)
}

function openDesktopPath(...args: Parameters<typeof shell.openPath>): ReturnType<typeof shell.openPath> {
  assertDesktopPresentationAllowed()
  return shell.openPath(...args)
}

function revealDesktopPath(...args: Parameters<typeof shell.showItemInFolder>): ReturnType<typeof shell.showItemInFolder> {
  assertDesktopPresentationAllowed()
  return shell.showItemInFolder(...args)
}

function showDesktopOpenDialog(options: Electron.OpenDialogOptions): ReturnType<typeof dialog.showOpenDialog>
function showDesktopOpenDialog(owner: BrowserWindow, options: Electron.OpenDialogOptions): ReturnType<typeof dialog.showOpenDialog>
function showDesktopOpenDialog(first: BrowserWindow | Electron.OpenDialogOptions, second?: Electron.OpenDialogOptions): ReturnType<typeof dialog.showOpenDialog> {
  assertDesktopPresentationAllowed()
  return second === undefined ? dialog.showOpenDialog(first as Electron.OpenDialogOptions) : dialog.showOpenDialog(first as BrowserWindow, second)
}

function showDesktopSaveDialog(options: Electron.SaveDialogOptions): ReturnType<typeof dialog.showSaveDialog>
function showDesktopSaveDialog(owner: BrowserWindow, options: Electron.SaveDialogOptions): ReturnType<typeof dialog.showSaveDialog>
function showDesktopSaveDialog(first: BrowserWindow | Electron.SaveDialogOptions, second?: Electron.SaveDialogOptions): ReturnType<typeof dialog.showSaveDialog> {
  assertDesktopPresentationAllowed()
  return second === undefined ? dialog.showSaveDialog(first as Electron.SaveDialogOptions) : dialog.showSaveDialog(first as BrowserWindow, second)
}

function showDesktopMessageBox(options: Electron.MessageBoxOptions): ReturnType<typeof dialog.showMessageBox>
function showDesktopMessageBox(owner: BrowserWindow, options: Electron.MessageBoxOptions): ReturnType<typeof dialog.showMessageBox>
function showDesktopMessageBox(first: BrowserWindow | Electron.MessageBoxOptions, second?: Electron.MessageBoxOptions): ReturnType<typeof dialog.showMessageBox> {
  assertDesktopPresentationAllowed()
  return second === undefined ? dialog.showMessageBox(first as Electron.MessageBoxOptions) : dialog.showMessageBox(first as BrowserWindow, second)
}

function configureWebClipGuest(embedder: WebContents, contents: WebContents): void {
  const frameId = contents.id
  const guestSession = contents.session
  webClipFrames.attach(frameId, embedder.id)
  let lastBlocked = { at: 0, url: '' }
  const reportBlocked = (url: string): void => {
    if (url.length > 4096 || (!url.startsWith('http:') && !url.startsWith('https:'))) return
    const now = Date.now()
    if (lastBlocked.url === url && now - lastBlocked.at < 250) return
    lastBlocked = { at: now, url }
    embedder.send('desktop:web-clip-navigation-blocked', { frameId, url })
  }
  guestSession.setPermissionRequestHandler((_webContents, _permission, callback) => { callback(false) })
  guestSession.setPermissionCheckHandler(() => false)
  guestSession.webRequest.onBeforeRequest({
    urls: [
      'file://*/*',
      'ftp://*/*',
      'http://*/*',
      'https://*/*',
      'ws://*/*',
      'wss://*/*',
    ],
  }, (details, callback) => {
    if (shouldReportBlockedWebClipRequest(details.resourceType)) reportBlocked(details.url)
    callback({ cancel: true })
  })
  guestSession.webRequest.onBeforeSendHeaders((details, callback) => {
    callback({ requestHeaders: stripWebClipRequestHeaders(details.requestHeaders) })
  })
  guestSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      ...(details.responseHeaders === undefined
        ? {}
        : { responseHeaders: stripWebClipResponseHeaders(details.responseHeaders) }),
    })
  })
  guestSession.on('will-download', (event, item) => {
    event.preventDefault()
    item.cancel()
  })
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('login', (event, _details, _authInfo, callback) => {
    event.preventDefault()
    callback()
  })
  const guard = (event: Electron.Event, url: string): void => {
    if (webClipFrames.allows(frameId, url)) return
    event.preventDefault()
    if (url !== 'about:blank') reportBlocked(url)
  }
  contents.on('will-navigate', details => { guard(details, details.url) })
  contents.on('will-redirect', details => { guard(details, details.url) })
  contents.on('did-navigate', (_event, url) => {
    if (webClipFrames.allows(frameId, url)) webClipFrames.commit(frameId)
  })
  contents.once('destroyed', () => {
    webClipFrames.detach(frameId)
    void Promise.allSettled([
      guestSession.clearCache(),
      guestSession.clearStorageData(),
    ])
  })
}

function setTockTutorThemeActive(active: boolean): void {
  if (active) {
    tockTutorPreviousThemeSource ??= nativeTheme.themeSource
    nativeTheme.themeSource = 'light'
  } else if (tockTutorPreviousThemeSource !== undefined) {
    nativeTheme.themeSource = tockTutorPreviousThemeSource
    tockTutorPreviousThemeSource = undefined
  }
  mainWindow?.setBackgroundColor(active
    ? '#ffffff'
    : nativeTheme.shouldUseDarkColors ? '#202020' : '#f7f7f5')
}

function resetTockTutorTheme(window: BrowserWindow): void {
  if (tockTutorPreviousThemeSource === undefined) return
  nativeTheme.themeSource = tockTutorPreviousThemeSource
  tockTutorPreviousThemeSource = undefined
  if (!window.isDestroyed()) {
    window.setBackgroundColor(nativeTheme.shouldUseDarkColors ? '#202020' : '#f7f7f5')
  }
}

function windowIconPath(): string | undefined {
  // Packaged builds carry the icon beside resources/; dev falls back to the
  // rendered set so the window shows the app icon instead of Electron's.
  const packaged = join(process.resourcesPath, 'tockteam-desktop.png')
  if (existsSync(packaged)) return packaged
  const development = join(currentDir, '..', 'assets', 'icons', '512x512.png')
  return existsSync(development) ? development : undefined
}

function launcherPlatform(): 'Linux' | 'macOS' | 'Windows' {
  if (process.platform === 'darwin') return 'macOS'
  if (process.platform === 'win32') return 'Windows'
  if (process.platform === 'linux') return 'Linux'
  throw new Error('Unsupported TockLauncher platform')
}

function launcherDefaultContext(): Readonly<{
  appDataPath: string
  environment: Readonly<Record<string, string | undefined>>
  homePath: string
  locale: string
  platform: 'Linux' | 'macOS' | 'Windows'
}> {
  return Object.freeze({
    appDataPath: app.getPath('userData'),
    environment: process.env,
    homePath: app.getPath('home'),
    locale: app.getLocale?.() ?? 'en-US',
    platform: launcherPlatform(),
  })
}

function launcherSecureStorageAvailable(): boolean {
  if (launcherPackagedSmokeEnabled) return false
  try {
    if (!safeStorage.isEncryptionAvailable()) return false
    if (process.platform === 'linux') {
      const backend = safeStorage.getSelectedStorageBackend()
      if (backend === 'basic_text' || backend === 'unknown') return false
    }
    return true
  } catch { return false }
}

function createMainLauncherSecretCodec() {
  return createLauncherSecretCodec({
    isAvailable: launcherSecureStorageAvailable,
    encrypt: plaintext => {
      if (!launcherSecureStorageAvailable()) throw new Error('TockLauncher secure storage is unavailable')
      return safeStorage.encryptString(plaintext).toString('base64')
    },
    decrypt: ciphertext => {
      if (!launcherSecureStorageAvailable()) throw new Error('TockLauncher secure storage is unavailable')
      return safeStorage.decryptString(Buffer.from(ciphertext, 'base64'))
    },
  })
}

function requireLauncherPersistence(): LauncherPersistenceRepository {
  if (launcherPersistence === undefined) throw new Error('TockLauncher persistence is unavailable')
  return launcherPersistence
}

function runLauncherSettingsOperation<T>(
  operation: () => Promise<T>,
  options: Readonly<{ blockMutationsAfterSuccess?: boolean; mutation?: boolean }> = {},
): Promise<T> {
  return launcherSettingsOperations.run(operation, options)
}

async function runLauncherMutation<T>(
  reason: string,
  operation: (signal: AbortSignal) => Promise<T>,
  options: Readonly<{ invalidate?: boolean; rescan?: boolean }> = {},
): Promise<T> {
  const invalidate = options.invalidate !== false
  const rescan = options.rescan !== false && invalidate
  const signal = invalidate ? invalidateAllLauncherProviders(reason) : launcherInvalidationController.signal
  try {
    const result = await operation(signal)
    assertLauncherSignal(signal)
    if (rescan && !quitting) await launcherRescan?.(undefined, undefined, reason)
    return result
  } catch (error) {
    if (launcherPackagedSmokeEnabled) appendLog('desktop', `TockLauncher ${reason} failed: ${error instanceof Error ? error.stack ?? error.message : String(error)}`)
    if (invalidate && !quitting && !signal.aborted) {
      invalidateAllLauncherProviders(`${reason}-rollback`)
      try { await launcherRescan?.() } catch { /* retain the original mutation error */ }
    }
    throw error
  }
}

async function closeLauncherSettingsOperations(): Promise<void> {
  await launcherSettingsOperations.close()
}

function launcherSettingsSnapshot(): ReturnType<LauncherPersistenceRepository['snapshot']> {
  const repository = requireLauncherPersistence()
  const snapshot = repository.snapshot()
  const context = launcherDefaultContext()
  const values = { ...snapshot.values }
  const dynamicKeys = context.platform === 'Linux'
    ? ['extension[ApplicationSearch].linuxFolders']
    : context.platform === 'Windows'
      ? ['extension[ApplicationSearch].windowsFolders']
      : ['extension[ApplicationSearch].macOsFolders']
  for (const key of [...dynamicKeys, 'extension[VSCode].command', 'appearance.searchBarPlaceholderText']) {
    if (Object.hasOwn(values, key)) continue
    const fallback = resolveLauncherSettingDefault(key, context)
    if (fallback !== undefined) values[key] = fallback
  }
  const customBrowserStatus = launcherCustomBrowser?.snapshot().status ?? 'none'
  return Object.freeze({
    ...snapshot,
    customBrowserStatus,
    externalWriteAvailable: repository.externalWriteAvailable,
    secureStorageAvailable: repository.secureStorageAvailable,
    values: Object.freeze(values),
  })
}

function launcherLocalExtensionSettings(): LauncherLocalExtensionSettings {
  const repository = requireLauncherPersistence()
  const get = <T>(extensionId: string, key: string, fallback: T): T => {
    const fullKey = `extension[${extensionId}].${key}`
    const value = repository.getSetting<unknown>(fullKey, fallback)
    return isLauncherRendererSettingValue(fullKey, value) ? value as T : fallback
  }
  const uuidDefaults = LAUNCHER_LOCAL_EXTENSION_DEFAULTS.UuidGenerator
  const nested = get('UuidGenerator', 'generatorFormat', uuidDefaults.generatorFormat)
  return Object.freeze({
    Base64Conversion: Object.freeze({
      decodePrefix: get('Base64Conversion', 'decodePrefix', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.Base64Conversion.decodePrefix),
      encodeDecodePrefix: get('Base64Conversion', 'encodeDecodePrefix', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.Base64Conversion.encodeDecodePrefix),
      encodePrefix: get('Base64Conversion', 'encodePrefix', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.Base64Conversion.encodePrefix),
    }),
    Calculator: Object.freeze({
      argumentSeparator: get('Calculator', 'argumentSeparator', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.Calculator.argumentSeparator),
      decimalSeparator: get('Calculator', 'decimalSeparator', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.Calculator.decimalSeparator),
      precision: get('Calculator', 'precision', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.Calculator.precision),
    }),
    ColorConverter: Object.freeze({ formats: Object.freeze([...get('ColorConverter', 'formats', [...LAUNCHER_LOCAL_EXTENSION_DEFAULTS.ColorConverter.formats])]) }),
    PasswordGenerator: Object.freeze({
      beginWithALetter: get('PasswordGenerator', 'beginWithALetter', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.PasswordGenerator.beginWithALetter),
      command: get('PasswordGenerator', 'command', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.PasswordGenerator.command),
      includeLowercaseCharacters: get('PasswordGenerator', 'includeLowercaseCharacters', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.PasswordGenerator.includeLowercaseCharacters),
      includeNumbers: get('PasswordGenerator', 'includeNumbers', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.PasswordGenerator.includeNumbers),
      includeSymbols: get('PasswordGenerator', 'includeSymbols', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.PasswordGenerator.includeSymbols),
      includeUppercaseCharacters: get('PasswordGenerator', 'includeUppercaseCharacters', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.PasswordGenerator.includeUppercaseCharacters),
      noDuplicateCharacters: get('PasswordGenerator', 'noDuplicateCharacters', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.PasswordGenerator.noDuplicateCharacters),
      noSequentialCharacters: get('PasswordGenerator', 'noSequentialCharacters', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.PasswordGenerator.noSequentialCharacters),
      noSimilarCharacters: get('PasswordGenerator', 'noSimilarCharacters', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.PasswordGenerator.noSimilarCharacters),
      passwordLength: get('PasswordGenerator', 'passwordLength', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.PasswordGenerator.passwordLength),
      quantity: get('PasswordGenerator', 'quantity', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.PasswordGenerator.quantity),
      symbols: get('PasswordGenerator', 'symbols', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.PasswordGenerator.symbols),
    }),
    QuickFormatter: Object.freeze({
      command: get('QuickFormatter', 'command', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.QuickFormatter.command),
      enableDeepFormatting: get('QuickFormatter', 'enableDeepFormatting', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.QuickFormatter.enableDeepFormatting),
      enableJson: get('QuickFormatter', 'enableJson', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.QuickFormatter.enableJson),
      enableStackTrace: get('QuickFormatter', 'enableStackTrace', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.QuickFormatter.enableStackTrace),
      enableXml: get('QuickFormatter', 'enableXml', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.QuickFormatter.enableXml),
    }),
    RowlandTextEditor: Object.freeze({
      columnSeparator: get('RowlandTextEditor', 'columnSeparator', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.RowlandTextEditor.columnSeparator),
      rowSeparator: get('RowlandTextEditor', 'rowSeparator', LAUNCHER_LOCAL_EXTENSION_DEFAULTS.RowlandTextEditor.rowSeparator),
    }),
    UuidGenerator: Object.freeze({
      braces: get('UuidGenerator', 'braces', nested.braces),
      generatorFormat: Object.freeze({ ...nested }),
      hyphens: get('UuidGenerator', 'hyphens', nested.hyphens),
      numberOfUuids: get('UuidGenerator', 'numberOfUuids', uuidDefaults.numberOfUuids),
      quotes: get('UuidGenerator', 'quotes', nested.quotes),
      searchResultFormats: Object.freeze([...get('UuidGenerator', 'searchResultFormats', [...uuidDefaults.searchResultFormats])]),
      uppercase: get('UuidGenerator', 'uppercase', nested.uppercase),
      uuidVersion: get('UuidGenerator', 'uuidVersion', uuidDefaults.uuidVersion),
      validateStrictly: get('UuidGenerator', 'validateStrictly', uuidDefaults.validateStrictly),
    }),
  }) as LauncherLocalExtensionSettings
}

function launcherEnabledLocalExtensionIds(): readonly string[] {
  const repository = requireLauncherPersistence()
  const context = launcherDefaultContext()
  const resolved = resolveLauncherSettingDefault('extensions.enabledExtensionIds', context)
  const fallback: readonly string[] = Array.isArray(resolved)
    ? resolved.filter((item): item is string => typeof item === 'string')
    : [...LAUNCHER_LOCAL_EXTENSION_IDS]
  const value = repository.getSetting<unknown>('extensions.enabledExtensionIds', fallback)
  return resolveLauncherEnabledExtensionIds(value, fallback)
}

function launcherSurfaceSettings(): import('./launcher-contract.ts').LauncherSurfaceSettings {
  const snapshot = launcherSettingsSnapshot()
  const values = snapshot.values
  const context = launcherDefaultContext()
  const platform = context.platform
  const boolValue = (key: string, fallback: boolean): boolean => typeof values[key] === 'boolean' ? values[key] as boolean : Boolean(resolveLauncherSettingDefault(key, context) ?? fallback)
  const numberValue = (key: string, fallback: number): number => typeof values[key] === 'number' && Number.isFinite(values[key]) ? values[key] as number : Number(resolveLauncherSettingDefault(key, context) ?? fallback)
  const textValue = (key: string, fallback: string): string => typeof values[key] === 'string' && values[key].length > 0 ? values[key] as string : String(resolveLauncherSettingDefault(key, context) ?? fallback)
  const historyEnabled = boolValue('general.searchHistory.enabled', false)
  const historyLimit = Math.min(100, Math.max(1, numberValue('general.searchHistory.limit', 10)))
  const rawHistory = values['general.searchHistory.history']
  const history = historyEnabled && Array.isArray(rawHistory) ? rawHistory.filter(item => typeof item === 'string').slice(0, historyLimit) : []
  const enabled = new Set(launcherEnabledLocalExtensionIds())
  if (launcherWorkflowFixtureEnabled) enabled.add('Workflow')
  const unsupported = new Set(LAUNCHER_COMPOSITION.extensionIds.filter(id => !launcherExtensionSupported(id, platform)))
  const providerErrors = new Set<string>([
    ...(launcherLocal?.getProviderErrors().keys() ?? []),
    ...(launcherDiscovery?.getProviderErrors().keys() ?? []),
    ...(launcherFileSearch?.getProviderErrors().keys() ?? []),
    ...(launcherNetwork?.getProviderErrors().keys() ?? []),
    ...(launcherOs?.getProviderErrors().keys() ?? []),
    ...(launcherTerminal?.getProviderErrors().keys() ?? []),
    ...(launcherWorkflow?.getProviderErrors().keys() ?? []),
  ])
  const providerStatuses: LauncherProviderStatus[] = LAUNCHER_COMPOSITION.extensionIds.map(extensionId => {
    if (!enabled.has(extensionId)) return Object.freeze({ extensionId, state: 'disabled' as const, messageKey: 'disabled' as const })
    if (unsupported.has(extensionId)) return Object.freeze({ extensionId, state: 'unsupported' as const, messageKey: 'unsupported' as const })
    if (providerErrors.has(extensionId)) return Object.freeze({ extensionId, state: 'unavailable' as const, messageKey: 'unavailable' as const })
    return Object.freeze({ extensionId, state: 'ready' as const })
  })
  const language = launcherLocale
  const configuredPlaceholder = textValue('appearance.searchBarPlaceholderText', language === 'zh-CN' ? '在此输入…' : 'Type here...')
  return Object.freeze({
    doubleClickBehavior: values['keyboardAndMouse.doubleClickBehavior'] === 'selectSearchResultItem' ? 'selectSearchResultItem' as const : 'invokeSearchResultItem' as const,
    dragAndDropEnabled: false,
    fuzziness: Math.min(1, Math.max(0, numberValue('searchEngine.fuzziness', 0.5))),
    history: Object.freeze([...history]),
    historyEnabled,
    historyLimit,
    hideWindowOn: Object.freeze((Array.isArray(values['window.hideWindowOn']) ? values['window.hideWindowOn'] : LAUNCHER_HIDE_WINDOW_ON_DEFAULT).filter((reason): reason is 'blur' | 'afterInvocation' | 'escapePressed' => reason === 'blur' || reason === 'afterInvocation' || reason === 'escapePressed')),
    locale: language,
    maxSearchResultItems: Math.min(200, Math.max(1, numberValue('searchEngine.maxResultLength', 50))),
    placeholder: configuredPlaceholder.slice(0, 512),
    preserveUserInput: boolValue('general.preserveUserInput', true),
    providerStatuses: Object.freeze(providerStatuses),
    searchBarAppearance: ['auto', 'outline', 'underline', 'filled-darker', 'filled-lighter'].includes(values['appearance.searchBarAppearance'] as string) ? values['appearance.searchBarAppearance'] as import('./launcher-contract.ts').LauncherSearchBarAppearance : 'auto',
    searchBarSize: ['small', 'medium', 'large'].includes(values['appearance.searchBarSize'] as string) ? values['appearance.searchBarSize'] as import('./launcher-contract.ts').LauncherSearchBarSize : 'large',
    searchEngineId: values['searchEngine.id'] === 'Fuse.js' ? 'Fuse.js' as const : 'fuzzysort' as const,
    searchResultLayout: values['appearance.searchResultListLayout'] === 'detailed' ? 'detailed' as const : 'compact' as const,
    scrollBehavior: ['auto', 'smooth', 'instant'].includes(values['window.scrollBehavior'] as string) ? values['window.scrollBehavior'] as import('./launcher-contract.ts').LauncherScrollBehavior : 'smooth',
    showSearchIcon: boolValue('appearance.showSearchIcon', false),
    singleClickBehavior: values['keyboardAndMouse.singleClickBehavior'] === 'invokeSearchResultItem' ? 'invokeSearchResultItem' as const : 'selectSearchResultItem' as const,
  })
}

async function recordLauncherSearch(query: string): Promise<import('./launcher-contract.ts').LauncherSurfaceSettings> {
  if (launcherWorkflowFixtureSlowHistoryEnabled && query === 'Cancel workflow') await new Promise<void>(resolve => setTimeout(resolve, 750))
  const current = launcherSurfaceSettings()
  await requireLauncherPersistence().recordSearch(query, {
    historyEnabled: current.historyEnabled,
    historyLimit: current.historyLimit,
  })
  return launcherSurfaceSettings()
}

function syncLauncherPersistentSets(core: ReturnType<typeof createLauncherCoreSearch>): void {
  const repository = launcherPersistence
  if (repository === undefined) return
  const favorites = repository.getSetting('favorites', [])
  const excluded = repository.getSetting('searchEngine.excludedItems', [])
  core.replacePersistentSettings({
    excludedItemIds: Array.isArray(excluded) ? excluded.filter(item => typeof item === 'string') : [],
    favoriteItemIds: Array.isArray(favorites) ? favorites.filter(item => typeof item === 'string') : [],
    commandAliases: repository.getSetting('searchEngine.commandAliases', []),
    installedCommandsVisible: repository.getSetting(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, true),
  })
}

function writeLauncherPackagedSmokeSecurity(window: BrowserWindow, launcherSession: Session): void {
  if (!launcherPackagedSmokeEnabled) return
  const filePath = join(app.getPath('userData'), 'launcher', 'packaged-smoke-security.json')
  mkdirSync(dirname(filePath), { mode: 0o700, recursive: true })
  writeFileSync(filePath, JSON.stringify({
    appPath: app.getAppPath(),
    appPathUsesAsar: app.getAppPath().endsWith('app.asar'),
    launcherSessionPartition: window.webContents.session === launcherSession ? LAUNCHER_SESSION_PARTITION : 'unexpected',
    sessionMatches: window.webContents.session === launcherSession,
  }), { encoding: 'utf8', mode: 0o600 })
}

function createLauncherWindow(args: Readonly<{
  launcherSession: Session
  urlPolicy: LauncherUrlPolicy
}>): BrowserWindow {
  const window = new BrowserWindow({
    alwaysOnTop: true,
    focusable: !launcherInactiveVisualProofEnabled,
    frame: false,
    fullscreenable: false,
    height: 475,
    maximizable: false,
    minimizable: false,
    resizable: false,
    show: false,
    skipTaskbar: true,
    title: 'TockLauncher',
    width: 750,
    ...(process.platform === 'darwin' ? { transparent: true, type: 'panel' } : {}),
    webPreferences: {
      ...createLauncherWebPreferences({ electronDir: currentDir, role: LAUNCHER_ROLE }),
      spellcheck: false,
      webviewTag: false,
    },
  })
  if (window.webContents.session !== args.launcherSession) {
    window.destroy()
    throw new Error('TockLauncher window was created with an unexpected session')
  }
  const translateOwner = { webContentsId: window.webContents.id }
  const closeTranslateOwner = (): void => { trustedRaycastOrigin.clear(); trustedRaycastFirstUse?.cancel(translateOwner.webContentsId); void trustedRaycast?.closeOwner(translateOwner).catch(error => appendLog('desktop', String(error).slice(0, 512))) }
  window.on('blur', () => trustedRaycastOrigin.clear())
  window.on('hide', closeTranslateOwner)
  window.webContents.on('render-process-gone', closeTranslateOwner)
  window.webContents.on('did-start-navigation', closeTranslateOwner)
  window.on('closed', closeTranslateOwner)
  writeLauncherPackagedSmokeSecurity(window, args.launcherSession)
  window.removeMenu()
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-attach-webview', event => { event.preventDefault() })
  window.webContents.on('will-navigate', (event, url) => {
    if (!args.urlPolicy.isAllowed(LAUNCHER_ROLE, url)) event.preventDefault()
  })
  window.webContents.on('will-redirect', (event, url) => {
    if (!args.urlPolicy.isAllowed(LAUNCHER_ROLE, url)) event.preventDefault()
  })
  return window
}

function initializeLauncher(): void {
  if (launcherController !== undefined) return
  resetLauncherOsFixtureMarker()
  resetLauncherTerminalFixtureMarker()
  resetLauncherWorkflowFixtureMarker()
  resetLauncherBrowserFixtureMarker()
  const repository = requireLauncherPersistence()
  let userRaycastMutationReady: Promise<void> = Promise.resolve()
  let commandShortcutRegistrations: ReturnType<typeof createLauncherCommandShortcutRegistrations> | undefined
  let commandShortcutIntents: ReturnType<typeof createLauncherCommandShortcutIntents> | undefined
  let commandShortcutRecording: ReturnType<typeof createLauncherCommandShortcutRecording> | undefined
  let commandShortcutRecordingIndexRevision: object = {}
  let commandShortcutInventoryRevision: object = {}
  const commandShortcutItemIds = new Set<string>()
  const commandShortcutsAvailable = () => process.platform === 'darwin' && !quitting && !trustedRaycastDenyEffectsProofEnabled
    && !launcherProofMode.installedFirstUse && !!userRaycast && !!userRaycastSelection
    && !userRaycastSourceBusy && !userRaycastSelection.busy && !userRaycastSelection.preferencesOpen
  const syncCommandShortcuts = (): void => {
    try { commandShortcutRecording?.revalidate() } catch { appendLog('desktop', 'Shortcut recording cleanup could not be confirmed.') }
    try {
      commandShortcutRegistrations?.synchronize(repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []), binding =>
        commandShortcutsAvailable() && commandShortcutItemIds.has(`user-raycast:${binding.installationId}:${binding.command}`))
    } catch { appendLog('desktop', 'Command shortcut registrations could not be confirmed.') }
    try { commandShortcutIntents?.revalidate() } catch { appendLog('desktop', 'Command shortcut cleanup could not be confirmed.') }
  }
  const clearCommandShortcutAvailability = (): void => { commandShortcutItemIds.clear(); commandShortcutInventoryRevision = {}; commandShortcutRecordingIndexRevision = {}; syncCommandShortcuts() }
  const commandFallbacks = createLauncherCommandFallbackStore(repository, {
    run: operation => runLauncherSettingsOperation(
      async () => await runLauncherMutation('launcher-command-fallback-mutation', async () => await operation()),
      { mutation: true },
    ),
    signal: () => launcherInvalidationController.signal,
    changed: () => launcherPersistentSetsSync?.(),
  })
  const launcherSession = session.fromPartition(LAUNCHER_SESSION_PARTITION)
  applyLauncherSessionPolicy(launcherSession)
  const urlPolicy = createLauncherUrlPolicy({ launcherHtmlPath })
  const platform = launcherPlatform()
  const launcherHomePath = app.getPath('home')
  const launcherHomeIdentity = captureLauncherHomeIdentitySync(launcherHomePath)
  const local = createLauncherLocalExtensions({
    copyText: async (text, signal) => {
      if (signal.aborted) throw launcherAbortError(signal)
      clipboard.writeText(text)
      if (signal.aborted) throw launcherAbortError(signal)
    },
    enabledExtensionIds: launcherEnabledLocalExtensionIds,
    getSetting: (key, fallback) => repository.getSetting(key, fallback),
    onProviderError: (extensionId, error) => {
      appendLog('desktop', `TockLauncher provider ${extensionId} failed: ${error instanceof Error ? error.name : 'unknown error'}`)
    },
  })
  const reportDiscoveryError = (extensionId: 'ApplicationSearch' | 'BrowserBookmarks' | 'JetBrainsToolbox' | 'VSCode', error: Error): void => {
    appendLog('desktop', `TockLauncher provider ${extensionId} failed: ${error instanceof Error ? error.name : 'unknown error'}`)
  }
  const discoveryScanners = launcherDiscoveryFixtureRoot === undefined
    ? createLauncherDiscoveryScanners({ onProviderError: reportDiscoveryError })
    : Object.freeze({
      ApplicationSearch: async () => [{ id: 'fixture:application', kind: 'application' as const, name: 'TockTeam Fixture', path: join(launcherDiscoveryFixtureRoot, 'Applications', 'TockTeam Fixture.app') }],
      BrowserBookmarks: async () => [{ browserName: 'Google Chrome', id: 'fixture-bookmark', kind: 'bookmark' as const, name: 'TockTeam Fixture Bookmark', url: 'https://example.com/tockteam-fixture' }],
      JetBrainsToolbox: async () => [{ executable: join(launcherDiscoveryFixtureRoot, 'JetBrains', 'idea'), id: 'fixture-jetbrains', kind: 'jetbrains' as const, name: 'TockTeam Fixture Project', projectPath: join(launcherDiscoveryFixtureRoot, 'JetBrains', 'project'), toolName: 'IntelliJ IDEA' }],
      VSCode: async () => [{ commandArg: '--folder-uri' as const, fileType: 'Folder', id: 'fixture-vscode', kind: 'vscode' as const, label: 'TockTeam Fixture VS Code', path: join(launcherDiscoveryFixtureRoot, 'VSCode', 'project'), uri: 'vscode-remote://fixture/tockteam' }],
    })
  const discovery = createLauncherDiscoveryExtensions({
    appDataPath: launcherPackagedSmokeEnabled ? app.getPath('userData') : app.getPath('appData'),
    effects: {
      confirmOpenApplicationAsAdministrator: async ({ name, target }, signal) => {
        if (signal.aborted) throw launcherAbortError(signal)
        const result = await launcherAwaitAbortable(showDesktopMessageBox({
          buttons: ['Open as administrator', 'Cancel'], cancelId: 1, defaultId: 1,
          detail: [`Application: ${name}`, `Target: ${target}`, 'Windows will request administrator approval.'].join('\\n'),
          message: `Open ${name} as administrator?`, title: PRODUCT_NAME, type: 'warning',
        }), signal)
        return result.response === 0
      },
      copyText: async (text, signal) => {
        if (signal.aborted) throw launcherAbortError(signal)
        clipboard.writeText(text)
        if (signal.aborted) throw launcherAbortError(signal)
      },
      launchExecutable: async (executable, args, signal) => {
        if (signal.aborted) throw launcherAbortError(signal)
        await launchDetachedLauncherExecutable(executable, args, undefined, { signal, timeoutMs: 15_000 })
        if (signal.aborted) throw launcherAbortError(signal)
      },
      openApplication: async (target, signal) => {
        if (signal.aborted) throw launcherAbortError(signal)
        if (platform === 'Linux' && target.endsWith('.desktop')) {
          const invocation = resolveLinuxDesktopEntryInvocation(target)
          await execFileAsync(invocation.executable, [...invocation.args], { maxBuffer: 64 * 1024, signal, timeout: 15_000 })
          return
        }
        if (platform === 'Windows' && revalidateLauncherWindowsStoreId(target)) {
          await execFileAsync(resolveWindowsSystemExecutable('explorer'), [target], { maxBuffer: 64 * 1024, signal, timeout: 15_000, windowsHide: true })
          return
        }
        const error = await launcherAwaitAbortable(openDesktopPath(target), signal)
        if (error) throw new Error(error)
      },
      openApplicationAsAdministrator: async (target, digest, signal) => {
        if (signal.aborted) throw launcherAbortError(signal)
        if (await digestLauncherElevationTarget(target) !== digest) throw new Error('Application changed before elevation')
        if (signal.aborted) throw launcherAbortError(signal)
        const invocation = resolveWindowsApplicationElevationInvocation(target, digest)
        await execFileAsync(invocation.executable, [...invocation.args], { maxBuffer: 64 * 1024, signal, timeout: 15_000, windowsHide: true })
      },
      openExternal: async (url, signal) => {
        if (signal.aborted) throw launcherAbortError(signal)
        if (launcherCustomBrowser === undefined) throw new Error('Custom browser controller is unavailable')
        await launcherAwaitAbortable(launcherCustomBrowser.openUrl(url, signal), signal)
      },
      revealPath: (target, signal) => {
        if (signal.aborted) throw launcherAbortError(signal)
        revealDesktopPath(target)
        if (signal.aborted) throw launcherAbortError(signal)
      },
    },
    captureApplicationDigest: async target => await digestLauncherElevationTarget(target),
    capturePathIdentity: async target => await statLauncherPathIdentity(target),
    enabledExtensionIds: launcherEnabledLocalExtensionIds,
    getApplicationIcon: async (target, signal) => {
      if (signal.aborted || revalidateLauncherWindowsStoreId(target)) return undefined
      const image = platform === 'macOS'
        ? nativeImage.createFromPath(await resolveMacOSApplicationIconPath(
          target,
          join(app.getPath('userData'), 'launcher', 'application-icons'),
          async (executable, args) => {
            const { stdout } = await execFileAsync(executable, [...args], { maxBuffer: 64 * 1024, signal, timeout: 10_000 })
            return { stdout: String(stdout) }
          },
        ))
        : await app.getFileIcon(target, { size: 'normal' })
      if (signal.aborted) throw signal.reason instanceof Error ? signal.reason : new Error('Application icon extraction canceled')
      return image.isEmpty() ? undefined : image.resize({ height: 32, quality: 'good', width: 32 }).toDataURL()
    },
    getSetting: (key, fallback) => repository.getSetting(key, fallback),
    homePath: app.getPath('home'),
    onProviderError: reportDiscoveryError,
    platform,
    revalidate: {
      application: async (target, entry, identity) => {
        if (target !== entry.path) return false
        if (platform === 'Windows' && revalidateLauncherWindowsStoreId(target)) return true
        if (identity === undefined) return false
        const kind = platform === 'macOS' && extname(target).toLocaleLowerCase('en-US') === '.app' ? 'directory' as const : 'file' as const
        return await revalidateLauncherPath(target, { kind, identity })
      },
      bookmark: async (target, entry) => target === entry.url && await revalidateLauncherUrl(target, entry.url),
      jetbrains: async ({ executable, projectPath, entry, executableIdentity, projectIdentity }) => {
        if (executable !== entry.executable || projectPath !== entry.projectPath) return false
        if (executableIdentity === undefined || projectIdentity === undefined) return false
        const executableValid = await revalidateLauncherExecutable(executable, { identity: executableIdentity, ...(entry.installRoot === undefined ? {} : { root: entry.installRoot }) })
        const projectValid = await revalidateLauncherPath(projectPath, { kind: 'directory', identity: projectIdentity })
        return executableValid && projectValid
      },
      reveal: async (target, entry, identity) => {
        if (target !== entry.path || identity === undefined) return false
        const kind = platform === 'macOS' && extname(target).toLocaleLowerCase('en-US') === '.app' ? 'directory' as const : 'file' as const
        return await revalidateLauncherPath(target, { kind, identity })
      },
      vscode: async ({ executable, uri, entry, executableIdentity, identity }) => {
        if (uri !== entry.uri || executableIdentity === undefined || (uri.startsWith('file:') && identity === undefined)) return false
        const executableValid = await revalidateLauncherExecutable(executable, { identity: executableIdentity })
        return executableValid && await revalidateLauncherVscodeUri(uri, { ...(identity === undefined ? {} : { identity }) })
      },
    },
    ...(launcherDiscoveryFixtureRoot === undefined ? {} : {
      resolveExecutable: async () => join(launcherDiscoveryFixtureRoot, 'VSCode', 'code'),
    }),
    scanners: discoveryScanners,
  })
  launcherDiscovery = discovery
  const fileSearchScanners = createLauncherFileSearchScanners()
  const fileSearch = createLauncherFileSearchExtensions({
    effects: {
      openPath: async (target, signal) => {
        if (signal.aborted) throw launcherAbortError(signal)
        if (isLauncherFileSearchFixture()) return rejectLauncherOsFixtureEffect('file open')
        const error = await launcherAwaitAbortable(openDesktopPath(target), signal)
        if (error) throw new Error(error)
      },
      revealPath: (target, signal) => {
        if (signal.aborted) throw launcherAbortError(signal)
        if (isLauncherFileSearchFixture()) {
          if (!launcherOsFixtureEnabled || !launcherFileSearchFixturePath || target !== launcherFileSearchFixturePath) {
            return rejectLauncherOsFixtureEffect('file reveal')
          }
          launcherOsFixtureMarker.acceptedEffects.fileReveals += 1
          writeLauncherOsFixtureMarker()
        } else {
          revealDesktopPath(target)
        }
        if (signal.aborted) throw launcherAbortError(signal)
      },
    },
    enabledExtensionIds: launcherEnabledLocalExtensionIds,
    getSetting: (key, fallback) => repository.getSetting(key, fallback),
    getLocale: () => launcherLocale,
    homePath: app.getPath('home'),
    onProviderError: (extensionId, error) => {
      appendLog('desktop', `TockLauncher provider ${extensionId} failed: ${error instanceof Error ? error.name : 'unknown error'}`)
    },
    platform,
    scanners: launcherFileSearchFixturePath === undefined
      ? fileSearchScanners
      : Object.freeze({
        ...fileSearchScanners,
        queryFileSearch: async ({ searchTerm, signal }) => {
          if (!searchTerm.toLocaleLowerCase('en-US').includes('fixture')) return []
          if (signal.aborted) throw signal.reason instanceof Error ? signal.reason : new Error('TockLauncher file search fixture canceled')
          const identity = await statLauncherPathIdentity(launcherFileSearchFixturePath)
          return identity === undefined ? [] : [{ identity, path: launcherFileSearchFixturePath, type: 'file' as const }]
        },
      }),
  })
  launcherFileSearch = fileSearch
  const network = createLauncherNetworkExtensions({
    copyText: async (text, signal) => {
      if (signal.aborted) throw launcherAbortError(signal)
      clipboard.writeText(text)
      if (signal.aborted) throw launcherAbortError(signal)
    },
    enabledExtensionIds: launcherEnabledLocalExtensionIds,
    fetch: async (url, init) => launcherNetworkFixtureEnabled
      ? await launcherNetworkFixtureFetch(url, init)
      : await net.fetch(url, init) as unknown as Response,
    getSetting: (key, fallback) => repository.getSetting(key, fallback),
    getLocale: () => launcherLocale,
    onProviderError: (extensionId, error) => {
      appendLog('desktop', `TockLauncher provider ${extensionId} failed: ${error.name}`)
    },
    openExternal: async (url, signal) => {
      if (signal.aborted) throw launcherAbortError(signal)
      if (launcherNetworkFixtureEnabled && !launcherBrowserFixtureEnabled) return
      if (launcherCustomBrowser === undefined) throw new Error('Custom browser controller is unavailable')
      await launcherAwaitAbortable(launcherCustomBrowser.openUrl(url, signal), signal)
    },
    ...(launcherNetworkFixtureEnabled ? { resolveAddresses: async () => ['8.8.8.8'] } : null),
  })
  launcherNetwork = network
  const terminalEnabledExtensionIds = (): readonly string[] => launcherTerminalFixtureEnabled
    ? [...new Set([...launcherEnabledLocalExtensionIds(), 'TerminalLauncher'])]
    : launcherEnabledLocalExtensionIds()
  const terminal = createLauncherTerminal({
    effects: {
      auditLaunch: async record => {
        recordLauncherTerminalFixtureAudit(record)
        appendLog('desktop', `TockLauncher terminal ${record.outcome}: terminal=${record.terminalId} commandLength=${record.commandLength} commandSha256=${record.commandSha256} workingDirectory=${record.workingDirectory}`)
      },
      confirmLaunch: async ({ command, terminalName, workingDirectory }, signal) => {
        if (signal.aborted) throw launcherAbortError(signal)
        if (launcherTerminalFixtureEnabled) {
          if (command === 'fixture delayed') {
            await new Promise<void>((resolve, reject) => {
              const finish = (): void => { signal.removeEventListener('abort', abort); resolve() }
              const timer = setTimeout(finish, 5_000)
              const abort = (): void => {
                clearTimeout(timer)
                signal.removeEventListener('abort', abort)
                recordLauncherTerminalFixtureCanceled()
                reject(launcherAbortError(signal))
              }
              signal.addEventListener('abort', abort, { once: true })
            })
          }
          return command === 'fixture accepted'
        }
        const owner = mainWindow
        const pending = owner === undefined || owner.isDestroyed()
          ? showDesktopMessageBox({ buttons: ['Launch', 'Cancel'], cancelId: 1, defaultId: 1, detail: `Terminal: ${terminalName}\\nCommand: ${command}\\nWorking directory: ${workingDirectory}`, message: `Launch command in ${terminalName}?`, title: PRODUCT_NAME, type: 'warning' })
          : showDesktopMessageBox(owner, { buttons: ['Launch', 'Cancel'], cancelId: 1, defaultId: 1, detail: `Terminal: ${terminalName}\\nCommand: ${command}\\nWorking directory: ${workingDirectory}`, message: `Launch command in ${terminalName}?`, title: PRODUCT_NAME, type: 'warning' })
        const result = await launcherAwaitAbortable(pending, signal)
        return result.response === 0
      },
      launchTerminal: async (request, signal) => {
        if (signal.aborted) throw launcherAbortError(signal)
        if (launcherTerminalFixtureEnabled) {
          if (request.command !== 'fixture accepted') {
            launcherTerminalFixtureMarker.forbiddenEffects += 1
            writeLauncherTerminalFixtureMarker()
            throw new Error('Unexpected terminal fixture effect')
          }
          return
        }
        await launchTrustedLauncherTerminal(platform, request, signal)
      },
    },
    enabledExtensionIds: terminalEnabledExtensionIds,
    captureHomeIdentity: async target => await captureLauncherHomeIdentity(target),
    getHomePath: () => app.getPath('home'),
    getSetting: (key, fallback) => repository.getSetting(key, fallback),
    homeIdentity: launcherHomeIdentity,
    homePath: launcherHomePath,
    onProviderError: error => { appendLog('desktop', `TockLauncher Terminal Launcher failed: ${error.name}`) },
    platform,
  })
  launcherTerminal = terminal
  const workflowEnabledExtensionIds = (): readonly string[] => launcherWorkflowFixtureEnabled
    ? [...new Set([...launcherEnabledLocalExtensionIds(), 'Workflow'])]
    : launcherEnabledLocalExtensionIds()
  const confirmWorkflowAction = async (request: LauncherWorkflowConfirmation, signal?: AbortSignal): Promise<boolean> => {
    if (signal?.aborted) throw launcherAbortError(signal)
    const target = request.actionType === 'OpenFile'
      ? `File (${request.kind}): ${request.filePath}`
      : request.actionType === 'OpenUrl'
        ? `URL: ${request.url}`
        : request.actionType === 'OpenTerminal'
          ? `Terminal: ${request.terminalId}\\nCommand: ${request.command}\\nWorking directory: ${request.workingDirectory}`
          : `Command: ${request.command}\\nWorking directory: ${request.workingDirectory}`
    const detail = `Action: ${request.actionName}\n${target}`
    const pending = launcherWorkflowFixtureEnabled
      ? (async () => {
        if (/cancel/iu.test(request.actionName) && signal !== undefined) {
          await new Promise<void>((resolve, reject) => {
            let settled = false
            const finish = (error?: Error): void => {
              if (settled) return
              settled = true
              clearTimeout(timer)
              signal.removeEventListener('abort', abort)
              if (error === undefined) resolve()
              else reject(error)
            }
            const abort = (): void => {
              recordLauncherWorkflowFixtureConfirmation('canceled')
              finish(launcherAbortError(signal))
            }
            const timer = setTimeout(finish, 5_000)
            signal.addEventListener('abort', abort, { once: true })
            if (signal.aborted) abort()
          })
        }
        return { response: /decline/iu.test(request.actionName) ? 1 : 0 }
      })()
      : mainWindow === undefined || mainWindow.isDestroyed()
        ? showDesktopMessageBox({ buttons: ['Continue', 'Cancel'], cancelId: 1, defaultId: 1, detail, message: `Invoke ${request.actionType} in ${request.workflowName}?`, title: PRODUCT_NAME, type: 'warning' })
        : showDesktopMessageBox(mainWindow, { buttons: ['Continue', 'Cancel'], cancelId: 1, defaultId: 1, detail, message: `Invoke ${request.actionType} in ${request.workflowName}?`, title: PRODUCT_NAME, type: 'warning' })
    const result = signal === undefined ? await pending : await launcherAwaitAbortable(pending, signal)
    const approved = result.response === 0
    if (launcherWorkflowFixtureEnabled) recordLauncherWorkflowFixtureConfirmation(approved ? 'accepted' : 'declined')
    return approved
  }
  const workflow = createLauncherWorkflow({
    ...(launcherHomeIdentity === undefined ? {} : { captureHomeIdentity: async target => await captureLauncherHomeIdentity(target) }),
    ...(launcherWorkflowFixtureEnabled ? {
      capturePath: async (target: string) => ({ canonicalPath: target, identity: { dev: '0', ino: '0' }, kind: 'file' as const }),
      revalidatePath: async () => true,
    } : {}),
    effects: {
      auditWorkflow: async record => {
        recordLauncherWorkflowFixtureAudit(record.outcome)
        appendLog('desktop', `TockLauncher workflow ${record.outcome}: actions=${record.actionCount} commands=${record.commandCount} durationMs=${record.durationMs} stdoutBytes=${record.stdoutBytes} stderrBytes=${record.stderrBytes}`)
      },
      confirmAction: async request => await confirmWorkflowAction(request),
      confirmActionWithSignal: async (request, signal) => await confirmWorkflowAction(request, signal),
      executeCommand: async request => {
        if (launcherWorkflowFixtureEnabled) {
          recordLauncherWorkflowFixtureEffect('ExecuteCommand')
          return Object.freeze({ stderrBytes: 0, stdoutBytes: 0 })
        }
        return await runBoundedWorkflowCommand({ command: request.command, platform, signal: request.signal, workingDirectory: request.workingDirectory }, { runtimeRoot: runtimePaths().runtimeRoot })
      },
      openFileWithSignal: async (target, signal) => {
        if (signal.aborted) throw launcherAbortError(signal)
        if (launcherWorkflowFixtureEnabled) {
          recordLauncherWorkflowFixtureEffect('OpenFile')
          return
        }
        const error = await launcherAwaitAbortable(openDesktopPath(target), signal)
        if (error) throw new Error('TockLauncher Workflow file action failed')
      },
      openFile: async target => {
        if (launcherWorkflowFixtureEnabled) return recordLauncherWorkflowFixtureEffect('OpenFile')
        const error = await openDesktopPath(target)
        if (error) throw new Error('TockLauncher Workflow file action failed')
      },
      openTerminalWithSignal: async (request, signal) => {
        if (signal.aborted) throw launcherAbortError(signal)
        if (launcherWorkflowFixtureEnabled) {
          if (request.command !== 'fixture accepted') return rejectLauncherWorkflowFixtureEffect('OpenTerminal')
          recordLauncherWorkflowFixtureEffect('OpenTerminal')
          return
        }
        await launchTrustedLauncherTerminal(platform, request, signal)
      },
      openTerminal: async request => {
        if (launcherWorkflowFixtureEnabled) return recordLauncherWorkflowFixtureEffect('OpenTerminal')
        await launchTrustedLauncherTerminal(platform, request)
      },
      openUrlWithSignal: async (url, signal) => {
        if (signal.aborted) throw launcherAbortError(signal)
        if (launcherWorkflowFixtureEnabled) {
          recordLauncherWorkflowFixtureEffect('OpenUrl')
          return
        }
        if (launcherCustomBrowser === undefined) throw new Error('Custom browser controller is unavailable')
        await launcherAwaitAbortable(launcherCustomBrowser.openUrl(url, signal), signal)
      },
      openUrl: async url => {
        if (launcherWorkflowFixtureEnabled) return recordLauncherWorkflowFixtureEffect('OpenUrl')
        if (launcherCustomBrowser === undefined) throw new Error('Custom browser controller is unavailable')
        await launcherCustomBrowser.openUrl(url)
      },
    },
    enabledExtensionIds: workflowEnabledExtensionIds,
    getSetting: (key, fallback) => repository.getSetting(key, fallback),
    ...(launcherHomeIdentity === undefined ? {} : { homeIdentity: launcherHomeIdentity }),
    homePath: launcherHomePath,
    onProviderError: _error => { appendLog('desktop', 'TockLauncher Workflow is unavailable.') },
    platform,
    validateHome: async (target, expected, signal) => {
      if (signal.aborted) return false
      const current = await captureLauncherHomeIdentity(target)
      return current !== undefined && current.dev === expected.dev && current.ino === expected.ino
    },
    validateTerminal: async (terminalId, signal) => {
      if (signal.aborted) return false
      try {
        const invocation = resolveTerminalInvocation(platform, { command: 'tockteam-workflow-check', terminalId, workingDirectory: launcherHomePath })
        if (platform !== 'Windows') return invocation.executable === '/usr/bin/osascript'
        const trusted = await resolveTrustedWindowsTerminalExecutable(terminalId)
        return await revalidateTrustedWindowsTerminalExecutable(trusted)
      } catch { return false }
    },
  })
  launcherWorkflow = workflow
  launcherLocal = local
  const osEnabledExtensionIds = (): readonly string[] => launcherOsFixtureEnabled
    ? [...new Set([...launcherEnabledLocalExtensionIds(), 'AppearanceSwitcher', 'SystemCommands', 'SystemSettings', 'UeliCommand', 'WindowsControlPanel'])]
    : launcherEnabledLocalExtensionIds()
  const resolveTrustedLauncherOsExecutable = async (executable: string): Promise<string> => {
    if (platform === 'macOS') {
      if (executable !== 'osascript') throw new Error('TockLauncher macOS executable is unavailable')
      return '/usr/bin/osascript'
    }
    if (platform !== 'Windows') throw new Error('TockLauncher OS executable is unavailable')
    const executableName = executable.toLocaleLowerCase('en-US') as LauncherTrustedWindowsSystemExecutable
    if (!['control.exe', 'powershell.exe', 'rundll32.exe', 'shutdown.exe'].includes(executableName)) throw new Error('TockLauncher Windows executable is unavailable')
    const trusted = await resolveTrustedWorkflowWindowsExecutable(executableName, process.env)
    if (!await revalidateTrustedWorkflowWindowsExecutable(trusted)) throw new Error('TockLauncher Windows executable changed')
    return trusted.executable
  }
  // Linux Empty Trash stays unpublished: Node has no atomic unlinkat/openat2 seam here.
  const os = createLauncherOsExtensions({
    effects: {
      confirmPrivilegedAction: async ({ detail, operation, title }, signal) => {
        if (launcherOsFixtureEnabled) {
          if (signal.aborted) throw launcherAbortError(signal)
          if (operation === 'invoke-system-command' && title === 'Shut Down?') {
            return await new Promise<boolean>((resolve, reject) => {
              const timer = setTimeout(() => {
                signal.removeEventListener('abort', abort)
                recordLauncherOsFixtureConfirmation('systemCommand', 'declined')
                resolve(false)
              }, 5_000)
              const abort = (): void => {
                clearTimeout(timer)
                signal.removeEventListener('abort', abort)
                recordLauncherOsFixtureConfirmation('shutdown', 'canceled')
                reject(launcherAbortError(signal))
              }
              signal.addEventListener('abort', abort, { once: true })
            })
          }
          // Fixture confirmation is deliberately entered for every protected row:
          // only Lock is accepted, and its fixed effect remains inert below.
          if (operation === 'invoke-system-command' && title === 'Lock?') return true
          if (operation === 'open-control-panel-item') {
            recordLauncherOsFixtureConfirmation('controlPanel', 'declined')
            return false
          }
          if (operation === 'quit') {
            recordLauncherOsFixtureConfirmation('quit', 'declined')
            return false
          }
          recordLauncherOsFixtureConfirmation('systemCommand', 'declined')
          return false
        }
        if (signal.aborted) throw launcherAbortError(signal)
        const owner = mainWindow
        const pending = owner === undefined || owner.isDestroyed()
          ? showDesktopMessageBox({ buttons: ['Continue', 'Cancel'], cancelId: 1, defaultId: 1, detail, message: title, title: PRODUCT_NAME, type: 'warning' })
          : showDesktopMessageBox(owner, { buttons: ['Continue', 'Cancel'], cancelId: 1, defaultId: 1, detail, message: title, title: PRODUCT_NAME, type: 'warning' })
        const result = await launcherAwaitAbortable(pending, signal)
        return result.response === 0
      },
      invokeSystemCommand: async (command, signal) => {
        try {
          if (signal.aborted) throw launcherAbortError(signal)
          if (launcherOsFixtureEnabled) {
            if (command !== 'lock') return rejectLauncherOsFixtureEffect(`system-command:${command}`)
            recordLauncherOsFixtureAcceptedLock()
            return
          }
          const invocation = resolveSystemCommandInvocation(platform, command)
          if (invocation === undefined) throw new Error('System command is unavailable')
          const executable = await resolveTrustedLauncherOsExecutable(invocation.executable)
          await execFileAsync(executable, [...invocation.args], {
            maxBuffer: 64 * 1024,
            shell: false,
            signal,
            timeout: 15_000,
            ...(platform === 'Windows' ? { windowsHide: true } : {}),
          })
        } catch { throw new Error('TockLauncher system command failed') }
      },
      invokeUeliCommand: async (command, signal) => {
        try {
          if (signal.aborted) throw launcherAbortError(signal)
          if (launcherOsFixtureEnabled && command === 'quit') return rejectLauncherOsFixtureEffect('quit')
          if (launcherLifecycle === undefined) throw new Error('TockLauncher lifecycle is unavailable')
          const lifecycleWork = launcherLifecycle.invokeCommand(command, signal)
          await launcherAwaitAbortable(lifecycleWork, signal)
        } catch { throw new Error('TockLauncher lifecycle command failed') }
      },
      openControlPanelItem: async (canonicalName, signal) => {
        try {
          if (signal.aborted) throw launcherAbortError(signal)
          if (launcherOsFixtureEnabled) return rejectLauncherOsFixtureEffect(`control-panel:${canonicalName}`)
          if (platform !== 'Windows') throw new Error('Windows Control Panel is unavailable')
          const invocation = resolveWindowsControlPanelInvocation(canonicalName)
          const executable = await resolveTrustedLauncherOsExecutable(invocation.executable)
          await execFileAsync(executable, [...invocation.args], { maxBuffer: 64 * 1024, shell: false, signal, timeout: 15_000, windowsHide: true })
        } catch { throw new Error('TockLauncher Control Panel action failed') }
      },
      openSystemSetting: async (target, signal) => {
        const catalog = platform === 'macOS' ? MACOS_SYSTEM_SETTINGS : WINDOWS_SYSTEM_SETTINGS
        if (!catalog.some(row => row.target === target)) throw new Error('System setting is not in the current catalog')
        try {
          if (signal.aborted) throw launcherAbortError(signal)
          if (launcherOsFixtureEnabled) return rejectLauncherOsFixtureEffect(`system-setting:${target}`)
          if (platform === 'Windows') {
            await launcherAwaitAbortable(openDesktopExternal(target), signal)
            return
          }
          const identity = await statLauncherPathIdentity(target)
          if (signal.aborted) throw launcherAbortError(signal)
          if (identity === undefined || !await revalidateLauncherPath(target, { identity, kind: 'directory' })) throw new Error('System setting is unavailable')
          if (signal.aborted) throw launcherAbortError(signal)
          const error = await launcherAwaitAbortable(openDesktopPath(target), signal)
          if (error) throw new Error('System setting is unavailable')
        } catch { throw new Error('TockLauncher system setting action failed') }
      },
      toggleAppearance: async signal => {
        if (tockTutorPreviousThemeSource !== undefined) throw new Error('System appearance is unavailable during a theme override')
        try {
          if (signal.aborted) throw launcherAbortError(signal)
          if (launcherOsFixtureEnabled) return rejectLauncherOsFixtureEffect('appearance')
          const invocation = resolveAppearanceInvocation(platform, nativeTheme.shouldUseDarkColors)
          const executable = await resolveTrustedLauncherOsExecutable(invocation.executable)
          await execFileAsync(executable, [...invocation.args], { maxBuffer: 64 * 1024, shell: false, signal, timeout: 15_000, ...(platform === 'Windows' ? { windowsHide: true } : {}) })
        } catch { throw new Error('TockLauncher appearance action failed') }
      },
    },
    enabledExtensionIds: osEnabledExtensionIds,
    getAppearanceMode: () => tockTutorPreviousThemeSource === undefined ? nativeTheme.shouldUseDarkColors : undefined,
    getSetting: (key, fallback) => repository.getSetting(key, fallback),
    isAppearanceOverridden: () => tockTutorPreviousThemeSource !== undefined,
    onProviderError: (extensionId, error) => {
      const detail = launcherPackagedSmokeEnabled ? error.stack ?? error.message : error.name
      appendLog('desktop', `TockLauncher provider ${extensionId} failed: ${detail}`)
    },
    platform,
    includeControlPanelFixture: launcherOsFixtureEnabled,
    scanControlPanelItems: async signal => {
      if (launcherOsFixtureEnabled) return [{ canonicalName: 'Fixture.System', name: 'Fixture Control Panel' }]
      if (platform !== 'Windows') return []
      const invocation = resolveWindowsControlPanelScanInvocation()
      const executable = await resolveTrustedLauncherOsExecutable(invocation.executable)
      const result = await execFileAsync(executable, [...invocation.args], {
        encoding: 'utf8',
        maxBuffer: 1_048_576,
        shell: false,
        signal,
        timeout: 15_000,
        windowsHide: true,
      }) as unknown as { stdout: string }
      return parseWindowsControlPanelItems(result.stdout)
    },
  })
  launcherOs = os
  const trustedCandidateRoot = trustedRaycastCandidateRoot(app.getAppPath(), app.isPackaged)
  const showUserRaycastFormOpenDialog = (owner: BrowserWindow, options: FileDialogOptions, signal: AbortSignal): Promise<unknown> => {
    if (process.platform !== 'darwin') return showDesktopOpenDialog(owner, options)
    assertDesktopPresentationAllowed()
    return showUserRaycastMacFileDialog(join(trustedCandidateRoot, 'user-raycast', 'file-dialog-native.node'), owner, options.properties, signal,
      () => appendLog('desktop', 'The extension file dialog could not be dismissed.'))
  }
  const userRaycastWindowCloser = createUserRaycastDesktopWindowCloser({
    captureOwner: (owner, origin) => {
      const fixture = trustedRaycastDenyEffectsProofEnabled ? launcherProofMode.ownedWindowClose : undefined
      const proofCommand = fixture !== undefined && origin.mode === 'view' && origin.extensionId === fixture.extensionId
        && origin.command === fixture.command && origin.digest === fixture.digest
      const available = () => !quitting && (!trustedRaycastDenyEffectsProofEnabled || proofCommand) && !userRaycastSourceBusy
        && !userRaycastSelection?.busy && !userRaycastSelection?.preferencesOpen
      if (!available() || !Number.isSafeInteger(owner.webContentsId) || owner.webContentsId <= 0) throw Error('Window closing is unavailable for this owner')
      const window = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed()
        && window.webContents.id === owner.webContentsId && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher')
      if (!window) throw Error('Window close launcher owner is unavailable')
      const contents = window.webContents, frame = contents.mainFrame, url = contents.getURL()
      let documentCurrent = true
      const current = () => documentCurrent && available() && !window.isDestroyed() && !contents.isDestroyed()
        && window.webContents === contents && contents.mainFrame === frame && contents.getURL() === url
        && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'
      return {
        current, canHide: () => current() && launcherController?.canHideForOwner(owner.webContentsId) === true,
        hide: () => {
          if (!current() || !launcherController) throw Error('Window close launcher owner changed')
          launcherController.hideForOwner(owner.webContentsId)
          if (!current() || window.isVisible()) throw Error('Window close launcher could not be hidden')
        },
        watch: invalidate => {
          const lost = () => { documentCurrent = false; invalidate() }
          const navigate = (details: { isMainFrame: boolean }) => { if (details.isMainFrame) lost() }
          const unwatch = () => {
            contents.removeListener('did-start-navigation', navigate); contents.removeListener('render-process-gone', lost)
            contents.removeListener('destroyed', lost); window.removeListener('closed', lost)
          }
          try { contents.on('did-start-navigation', navigate); contents.on('render-process-gone', lost); contents.on('destroyed', lost); window.on('closed', lost) }
          catch (error) { unwatch(); throw error }
          return unwatch
        },
      }
    },
  })
  const userRaycastHud = createUserRaycastDesktopHud({
    createWindow: options => new BrowserWindow(options) as unknown as UserRaycastHudWindow,
    theme: () => launcherThemeProjector.get(),
    captureOwner: (owner, menu, inactive = false) => {
      const allowed = () => !quitting && (!trustedRaycastDenyEffectsProofEnabled || inactive === true && launcherProofMode.ownedHud !== undefined)
      if (!allowed() || !Number.isSafeInteger(owner.webContentsId) || owner.webContentsId === 0 || owner.webContentsId < -1) throw Error('HUD is unavailable for this owner')
      if (menu) {
        // A menu's session grants presentation, never authority over an unrelated launcher screen.
        const workArea = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea
        return { workArea, current: allowed, hide: () => {} }
      }
      const window = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed()
        && window.webContents.id === owner.webContentsId && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher')
      if (!window) throw Error('HUD launcher owner is unavailable')
      const contents = window.webContents, frame = contents.mainFrame, url = contents.getURL()
      const current = () => allowed() && !window.isDestroyed() && !contents.isDestroyed()
        && window.webContents === contents && contents.mainFrame === frame && contents.getURL() === url
        && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'
      return { workArea: screen.getDisplayMatching(window.getBounds()).workArea, current, hide: () => {
        if (!current() || !launcherController) throw Error('HUD launcher owner changed')
        launcherController.hide()
        if (window.isVisible()) throw Error('HUD launcher could not be hidden')
      } }
    },
  })
  const userRaycastAlerts = createUserRaycastDesktopAlerts({
    preloadPath: join(currentDir, 'user-raycast-alert-preload.cjs'),
    createWindow: options => new BrowserWindow(options) as unknown as UserRaycastAlertWindow,
    theme: () => launcherThemeProjector.get(),
    captureOwner: (owner, menu, inactive, request) => {
      const allowed = () => !quitting && (!trustedRaycastDenyEffectsProofEnabled || inactive
        || !menu && isOwnedKeyboardSessionConfirmation(launcherProofMode, request))
      if (!allowed() || !Number.isSafeInteger(owner.webContentsId) || owner.webContentsId === 0 || owner.webContentsId < -1) throw Error('Confirmation is unavailable for this owner')
      if (menu) return {
        workArea: screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea,
        current: allowed, retain: () => () => {},
      }
      const window = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed()
        && window.webContents.id === owner.webContentsId && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher')
      if (!window) throw Error('Confirmation launcher owner is unavailable')
      const contents = window.webContents, frame = contents.mainFrame, url = contents.getURL()
      let documentCurrent = true
      const current = () => documentCurrent && allowed() && !window.isDestroyed() && !contents.isDestroyed()
        && window.webContents === contents && contents.mainFrame === frame && contents.getURL() === url
        && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'
      return {
        parent: window, workArea: screen.getDisplayMatching(window.getBounds()).workArea, current,
        retain: () => {
          if (!current() || !launcherController) throw Error('Confirmation launcher owner changed')
          return launcherController.retainForDialog(owner.webContentsId)
        },
        watch: invalidate => {
          const lost = () => { documentCurrent = false; invalidate() }
          const navigate = (details: { isMainFrame: boolean }) => { if (details.isMainFrame) lost() }
          contents.on('did-start-navigation', navigate); contents.on('render-process-gone', lost); contents.on('destroyed', lost); window.on('closed', lost)
          return () => {
            contents.removeListener('did-start-navigation', navigate); contents.removeListener('render-process-gone', lost); contents.removeListener('destroyed', lost); window.removeListener('closed', lost)
          }
        },
      }
    },
  })
  const userRaycastApplicationHelper = createUserRaycastApplicationHelper(join(trustedCandidateRoot, 'user-raycast', 'applications-helper'))
  if (process.platform === 'darwin' && app.isPackaged && !launcherInactiveVisualProofEnabled
    && !launcherHiddenVisualProofEnabled && !trustedRaycastDenyEffectsProofEnabled) {
    launcherFinderAccess = createFinderAccessMenuItem({
      locale: app.getLocale(),
      isCurrent: () => !quitting && app.isReady(),
      request: userRaycastApplicationHelper.requestFinderAccess,
      show: options => showDesktopMessageBox(options),
    })
  }
  const userRaycastClipboardPreparer = createUserRaycastClipboardPreparer({ nodePath: runtimePaths().nodeBinary, workerPath: join(trustedCandidateRoot, 'user-raycast', 'clipboard-preparer.mjs') })
  launcherClipboardCleanup = userRaycastClipboardPreparer.closeBeforeQuit
  const userRaycastApplications = createUserRaycastApplicationReader({
    helperPath: join(trustedCandidateRoot, 'user-raycast', 'applications-helper'),
    query: userRaycastApplicationHelper.query,
    roots: () => repository.getSetting('extension[ApplicationSearch].macOsFolders',
      LAUNCHER_DISCOVERY_DEFAULTS(platform, app.getPath('home'), app.getPath('appData')).ApplicationSearch.macOsFolders),
  })
  const userRaycastSelections = createUserRaycastSelectedTextReader({ helperPath: join(trustedCandidateRoot, 'user-raycast', 'applications-helper'), query: userRaycastApplicationHelper.query, captureSelection: userRaycastApplicationHelper.captureSelection })
  const googleTrustedPaths = trustedRaycastDataPaths(app.getPath('userData'), 'google-translate')
  const kaomojiTrustedPaths = trustedRaycastDataPaths(app.getPath('userData'), 'kaomoji-search')
  const canIUseTrustedPaths = trustedRaycastDataPaths(app.getPath('userData'), 'can-i-use')
  let launcherResultImages: ReturnType<typeof createLauncherResultImages> | undefined
  const userRaycastIconAssets = process.platform === 'darwin' ? createLauncherExtensionIconAssets({
    renderer: () => createLauncherMacSymbolRenderer(join(trustedCandidateRoot, 'user-raycast', 'menu-native.node')),
    catalog: signal => loadLauncherSymbolCatalog(signal),
    readAppearances: () => repository.getSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, []),
    publish: icons => {
      launcherCore?.replaceExtensionIcons(icons)
      launcherResultImages?.refresh()
    },
  }) : undefined
  if (process.platform === 'darwin') {
    userRaycastCatalog = new UserRaycastInstallCatalog({ root: join(app.getPath('userData'), 'launcher', 'user-raycast-catalog'), legacyRoot: join(app.getPath('userData'), 'launcher', 'user-raycast-install') })
    const commandSettingsOperations = Object.freeze({
      run: (operation: () => Promise<void>) => runLauncherSettingsOperation(operation, { mutation: true }),
      signal: () => launcherInvalidationController.signal,
      changed: () => launcherPersistentSetsSync?.(),
    })
    userRaycastSelection = new UserRaycastInstallSelection({ catalog: userRaycastCatalog,
      onIdle: syncCommandShortcuts,
      onBusy: syncCommandShortcuts,
      commandShortcuts: createLauncherCommandShortcutStore(repository, commandSettingsOperations),
      close: async reason => { if (reason === 'preferences') syncCommandShortcuts(); else clearCommandShortcutAvailability(); await userRaycastRefresh?.stop(); await userRaycast?.close(); destroyUserRaycastMenu() }, blocked: () => quitting || userRaycastSourceBusy,
      commandAliases: createLauncherCommandAliasStore(repository, commandSettingsOperations),
      commandVisibility: createLauncherCommandVisibilityStore(repository, commandSettingsOperations),
      retireCommandSettings: createLauncherCommandSettingsRetirement(repository, commandSettingsOperations),
      launcherVisibility: createLauncherInstalledCommandVisibilityStore(repository, commandSettingsOperations),
      savedTextActions: commandFallbacks,
      extensionAppearance: createLauncherExtensionAppearanceStore(repository, {
        ...commandSettingsOperations,
        prepare: async (appearance, isCurrent) => {
          if (!userRaycastIconAssets) throw Error('Extension icon preparation is unavailable.')
          await userRaycastIconAssets.symbol(appearance, isCurrent)
        },
      }),
    })
    userRaycastRegistry = new UserRaycastRegistry(join(app.getPath('userData'), 'launcher', 'user-raycast-source'))
    const menuNativePath = join(trustedCandidateRoot, 'user-raycast', 'menu-native.node')
    const readMacMenus = readUserRaycastMacMenuBatch.bind(null, menuNativePath)
    userRaycastDesktopMenu = createUserRaycastDesktopMenus({
      catalog: userRaycastCatalog,
      ...(process.platform === 'darwin' ? {
        readDiscoveryBatch: readMacMenus,
        getSavedMenuDirectoryWalk: () => getMacSavedMenuDirectoryWalk(menuNativePath),
      } : {}),
      readSavedMenuBatch: jobs => process.platform === 'darwin' ? readMacMenus(jobs) : undefined,
      createNative: (click, tracking) => createUserRaycastMacMenu(menuNativePath, click, tracking),
      icon: bytes => {
        const image = nativeImage.createFromBuffer(bytes).resize({ width: 36, height: 36 })
        if (image.isEmpty()) throw new Error('Approved menu icon is invalid')
        return image.toPNG()
      },
      open: (target, saved, opening) => {
        if (!userRaycast || quitting || userRaycastSelection?.busy || userRaycastSourceBusy) throw new UserRaycastCommandLaunchError('cancelled')
        // Native tracking owns this menu session; -1 cannot name a renderer or an Electron window.
        return userRaycast.startSavedMenu(Object.freeze({ webContentsId: -1 }), target.install, saved, opening.signal, opening.commit)
      },
      send: (owner, event) => { if (!userRaycast) throw new Error('Extension menu is unavailable'); return userRaycast.send(owner, event) },
      onTracking: (owner, sessionId, open) => userRaycast?.setMenuTracking(owner, sessionId, open),
      onError: () => appendLog('desktop', 'Extension menu action failed. Reopen the menu and try again.'),
    })
    userRaycast = new UserRaycastCommandOwner({
      get install() { return userRaycastSelection!.install },
      closeMainWindow: (...args) => userRaycastWindowCloser(...args),
      resolveInstall: namespace => userRaycastCatalog?.resolveInstall(namespace),
      approveLaunch: async (owner, approval, isCurrent, signal) => {
        const current = () => !quitting && !signal.aborted && isCurrent() && !userRaycastSelection?.busy && !userRaycastSourceBusy
        if (!current() || trustedRaycastDenyEffectsProofEnabled) return false
        const window = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId)
        if (!window) return false
        try {
          const decision = await showDesktopMessageBox(window, {
            title: 'Launch Another Extension', type: 'warning', buttons: ['Allow Once', 'Cancel'], defaultId: 1, cancelId: 1, signal,
            message: `Allow ${approval.source.extensionId} to start ${approval.target.extensionId}?`,
            detail: `Source: ${approval.source.ownerOrAuthorName ?? 'Unknown Creator'} / ${approval.source.extensionId} / ${approval.source.command}\nSource SHA-256: ${approval.source.digest}\n\nTarget: ${approval.target.ownerOrAuthorName ?? 'Unknown Creator'} / ${approval.target.extensionId} / ${approval.target.command}\nTarget SHA-256: ${approval.target.digest}\nMode: ${approval.target.mode} / ${approval.target.launchType}\n\nThis permits this launch once. Both approved extensions have local-program access to your account; this confirmation does not sandbox their code.`,
          })
          return decision.response === 0 && current() && !window.isDestroyed() && !window.webContents.isDestroyed()
        } catch { return false }
      },
      isOwnerCurrent: owner => !quitting && BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId),
      foregroundOwner: async (_owner, isCurrent, signal) => {
        // Authenticated inactive checks may navigate their own palette while
        // preference, consent and native-effect providers keep their deny guards.
        const current = () => !quitting && !signal?.aborted && (isCurrent ? userRaycastSelection !== undefined && !userRaycastSelection.busy
          && !userRaycastSelection.preferencesOpen && !userRaycastSourceBusy
          && (!trustedRaycastDenyEffectsProofEnabled || launcherProofMode.installedFirstUse && launcherInactiveVisualProofEnabled) && isCurrent() : true)
        if (!current()) throw Error('Extension preferences are unavailable or already open')
        await launcherController?.show(current, { focusSearch: false })
        const window = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed() && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher')
        if (!window || !current()) throw new Error('Launcher owner is unavailable')
        return Object.freeze({ webContentsId: window.webContents.id })
      },
      openPreferences: async (owner, install, origin, isCurrent, signal) => {
        if (!userRaycastSelection) throw Error('Extension preferences are unavailable')
        const fixtures = trustedRaycastDenyEffectsProofEnabled
          ? [launcherProofMode.ownedPreferences, launcherProofMode.ownedCommandPreferences] : []
        const proofCommand = origin.mode === 'no-view' && origin.launchType === 'userInitiated'
          && fixtures.some(fixture => fixture !== undefined && origin.extensionId === fixture.extensionId
            && origin.command === fixture.command && origin.digest === fixture.digest)
        const window = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed()
          && window.webContents.id === owner.webContentsId && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher')
        const current = () => !quitting && !userRaycastSourceBusy && (!trustedRaycastDenyEffectsProofEnabled || proofCommand) && !signal.aborted && isCurrent()
          && window !== undefined && !window.isDestroyed() && !window.webContents.isDestroyed()
        if (!current() || !window || !launcherController) throw Error('Extension preference owner is no longer current')
        const release = launcherController.retainForDialog(owner.webContentsId)
        try {
          const opening = userRaycastSelection.openPreferences(install, origin.command, origin.digest, {
            owner: owner.webContentsId, editorId: randomBytes(16).toString('hex'), isCurrent: current, signal,
            publish: view => { if (!current()) throw Error('Extension preference owner is no longer current'); window.webContents.send(USER_RAYCAST_PREFERENCE_IPC.view, view) },
            close: editorId => { release(); syncCommandShortcuts(); if (!window.isDestroyed() && !window.webContents.isDestroyed()) window.webContents.send(USER_RAYCAST_PREFERENCE_IPC.view, { type: 'close', editorId }) },
          })
          syncCommandShortcuts()
          await opening
        } catch (error) { release(); throw error }
        finally { syncCommandShortcuts() }
      },
      onMessage: (owner, message, command) => {
        if (message.type === 'metadata') void launcherRescan?.(undefined, undefined, 'installed-command-metadata').catch(() => appendLog('desktop', 'Installed command search could not be refreshed'))
        if (command.mode === 'menu-bar' && message.extensionId !== 'color-picker' && (message.type === 'ready' || message.type === 'patch' || message.type === 'outcome')) {
          if (!command.menu) throw new Error('Extension menu identity is unavailable')
          userRaycastDesktopMenu!.accept(owner, message, command.menu)
        }
        if (command.mode === 'menu-bar' && message.extensionId === 'color-picker' && (message.type === 'ready' || message.type === 'patch')) {
          if (!userRaycastMenuTray) {
            const icon = nativeImage.createFromBuffer(userRaycast!.menuIcon()).resize({ width: 18, height: 18 })
            if (icon.isEmpty()) throw new Error('Approved menu icon is invalid')
            userRaycastMenuTray = new Tray(icon)
            userRaycastMenuTray.setToolTip('Color Picker')
            userRaycastMenuTraySession = message.sessionId
          }
          const menu = Menu.buildFromTemplate(colorPickerMenu(message.root, eventId => {
            try { userRaycast?.send(owner, { sessionId: message.sessionId, revision: message.revision, eventId, kind: 'action' }) }
            catch (error) { appendLog('desktop', `Color Picker menu action failed: ${String(error).slice(0, 512)}`) }
          }))
          userRaycastColorMenu = menu
          menu.on('menu-will-show', () => {
            if (userRaycastColorMenu !== menu || userRaycastMenuTraySession !== message.sessionId) return
            userRaycastColorTracking = menu; userRaycast?.setMenuTracking(owner, message.sessionId, true)
          })
          menu.on('menu-will-close', () => {
            if (userRaycastColorTracking !== menu || userRaycastMenuTraySession !== message.sessionId) return
            userRaycastColorTracking = undefined; userRaycast?.setMenuTracking(owner, message.sessionId, false)
          })
          userRaycastMenuTray.setContextMenu(menu)
        }
        const window = BrowserWindow.getAllWindows().find(window => window.webContents.id === owner.webContentsId)
        if (window !== undefined && !window.isDestroyed()) window.webContents.send(USER_RAYCAST_IPC.view, message)
      },
      onError: (_owner, error) => {
        const message = error.message.slice(0, 512)
        // An owned sign-out warning can follow a successful command.
        appendLog('desktop', userRaycastOAuthCleanupLogDetail(error) ? message : `User extension failed: ${message}`, error)
      },
      onMenuRun: command => userRaycastRefresh?.recordRun(command),
      onNoViewRun: command => userRaycastRefresh?.recordNoViewRun(command),
      onRetire: (_owner, sessionId, command, released) => {
        if (command.mode !== 'menu-bar' || sessionId === undefined) return
        if (released && command.menu) userRaycastDesktopMenu?.suspend(sessionId)
        else destroyUserRaycastMenu(sessionId)
      },
      createManager: (command, callbacks, install) => {
      const credentialCatalog = userRaycastCatalog
      let credentialInstallationId: string | undefined
      const oauthRegistration = (origin: UserRaycastCommandLaunchOrigin, query: UserRaycastOAuthRegistrationQuery, isCurrent: () => boolean) => {
        try {
          const catalog = credentialCatalog
          if (!catalog || userRaycastCatalog !== catalog || quitting || userRaycastSourceBusy || trustedRaycastDenyEffectsProofEnabled || !isCurrent()) return undefined
          const installationId = credentialInstallationId ??= catalog.idOf(install)
          return userRaycastOAuthRegistrations.get({ installationId, extensionId: origin.extensionId, digest: origin.digest }, query,
            () => !quitting && !userRaycastSourceBusy && !trustedRaycastDenyEffectsProofEnabled && isCurrent() && userRaycastCatalog === catalog && catalog.installation(installationId).sameInstallation(install))
        } catch { return undefined }
      }
      return new UserRaycastManager({
      install,
      oauthRegistration,
      presentOAuth: async (owner, query, isCurrent, signal) => {
        const current = () => !quitting && !userRaycastSourceBusy && !trustedRaycastDenyEffectsProofEnabled && !signal.aborted && isCurrent()
          && (query.origin.mode === 'menu-bar' || BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed()
            && window.webContents.id === owner.webContentsId && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'))
        const registration = oauthRegistration(query.origin, query, current)
        if (!registration || !isUserRaycastPkceAuthorizationUrl(query.url, registration) || !current()) throw Error('OAuth authorization is unavailable')
        await openDesktopExternal(query.url, { activate: true })
        if (!current()) throw Error('OAuth authorization is unavailable')
      },
      oauthCredentials: (origin, providerId, isCurrent) => {
        const catalog = credentialCatalog
        if (!catalog || userRaycastCatalog !== catalog || quitting || trustedRaycastDenyEffectsProofEnabled || !isCurrent()) throw Error('OAuth credentials are unavailable')
        const installationId = credentialInstallationId ??= catalog.idOf(install)
        return install.oauthTokens(installationId, providerId, origin.digest, createMainLauncherSecretCodec(),
          () => !quitting && !trustedRaycastDenyEffectsProofEnabled && isCurrent() && userRaycastCatalog === catalog && catalog.installation(installationId).sameInstallation(install))
      },
      ...(command.scheduled ? { backgroundRefresh: true } : {}),
      runtime: join(trustedCandidateRoot, 'user-raycast'),
      artifact: join(trustedCandidateRoot, 'trusted-raycast', 'artifact.tar'),
      nodePath: runtimePaths().nodeBinary,
      ...(!app.isPackaged && process.env.TOCKTEAM_LINEAR_TEST_CLIENT_ID ? { linearClientId: process.env.TOCKTEAM_LINEAR_TEST_CLIENT_ID } : {}),
      appearanceForSession: () => launcherThemeProjector.get().mode,
      presentHudForSession: (capturedOwner, mode, candidate) => (owner, request, isCurrent, signal, applyCloseOptions) => {
        const current = () => owner.webContentsId === capturedOwner.webContentsId && isCurrent()
          && (!trustedRaycastDenyEffectsProofEnabled || !userRaycastSourceBusy && !userRaycastSelection?.busy)
        const inactive = trustedRaycastDenyEffectsProofEnabled && launcherProofMode.ownedHud !== undefined
          && command.mode === 'no-view' && command.launchType === 'userInitiated' && mode === 'no-view'
          && current() && isOwnedHudProofPresentation(candidate, request)
        return userRaycastHud.present(owner, request, current, signal, applyCloseOptions, mode === 'menu-bar', inactive)
      },
      presentAlert: (owner, request, current, signal) => {
        if (launcherProofMode.foregroundManualKeyboardSession
          && (command.mode !== 'view' || command.launchType !== 'userInitiated' || command.scheduled)) {
          throw Error('Keyboard session confirmation requires a user-initiated view.')
        }
        const inactive = trustedRaycastDenyEffectsProofEnabled && launcherProofMode.ownedFinderPresentations !== undefined
          && command.mode === 'view' && command.launchType === 'userInitiated' && isOwnedFinderPresentationAlert(request)
        return userRaycastAlerts.present(owner, request, current, signal, command.mode === 'menu-bar', inactive)
      },
      preferenceApplication: (owner, path, isCurrent, signal) => {
        const proofCurrent = () => {
          try {
            return command.mode === 'view' && command.launchType === 'userInitiated' && command.scheduled !== true
              && isOwnedPreferencePickerProofSelection(launcherProofMode, install.inventory()?.candidate, app.getPath('userData'), 'fixtureApplication', path)
              && BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed()
                && window.webContents.id === owner.webContentsId && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher')
          } catch { return false }
        }
        return userRaycastApplications.application(path, () => !quitting && (!trustedRaycastDenyEffectsProofEnabled || proofCurrent()) && isCurrent()
          && (command.mode === 'menu-bar' || command.scheduled === true && command.mode === 'no-view' && command.launchType === 'background'
            || BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId)), signal)
      },
      applicationLookupForSession: (capturedOwner, mode, candidate, assetsPath) => {
        const read = userRaycastApplications.forSession(mode)
        const presentations = launcherProofMode.ownedFinderPresentations
        const finderFixture = mode === 'view' ? launcherProofMode.ownedFinderArtwork ?? presentations
          : mode === 'menu-bar' && presentations ? { ...presentations, command: presentations.menuCommand } : undefined
        const proofWindow = launcherProofMode.ownedOpenWith ? BrowserWindow.getAllWindows().find(window => !window.isDestroyed()
          && !window.webContents.isDestroyed() && window.webContents.id === capturedOwner.webContentsId) : undefined
        const proofContents = proofWindow?.webContents, proofFrame = proofContents?.mainFrame, proofUrl = proofContents?.getURL()
        const viewerPath = launcherProofMode.ownedOpenWith ? ownedOpenWithProofViewerPath(app.getPath('home')) : undefined
        const proofInstallationIsCurrent = () => {
          try { return userRaycastCatalog === credentialCatalog && credentialCatalog?.idOf(install) === 'legacy' }
          catch { return false }
        }
        return async (owner, request, isCurrent, signal) => {
          const value = await read(request, () => {
            if (quitting || owner.webContentsId !== capturedOwner.webContentsId || !isCurrent()) return false
            const windowCurrent = () => BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed()
              && window.webContents.id === owner.webContentsId
              && (!trustedRaycastDenyEffectsProofEnabled || launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'))
            if (trustedRaycastDenyEffectsProofEnabled && launcherProofMode.ownedOpenWith !== undefined) return mode === 'view'
              && command.mode === 'view' && command.launchType === 'userInitiated' && command.scheduled !== true
              && !signal.aborted && !userRaycastSourceBusy && !userRaycastSelection?.busy && proofInstallationIsCurrent()
              && proofWindow !== undefined && !proofWindow.isDestroyed() && proofContents !== undefined && !proofContents.isDestroyed()
              && proofWindow.webContents === proofContents && proofContents.mainFrame === proofFrame && proofContents.getURL() === proofUrl
              && launcherWindowRegistry.roleOf(proofWindow as unknown as LauncherRegistryWindow) === 'launcher'
              && isOwnedOpenWithProofLookup(candidate, assetsPath, request)
            if (trustedRaycastDenyEffectsProofEnabled) return finderFixture !== undefined && command.launchType === 'userInitiated'
              && !signal.aborted && windowCurrent() && isOwnedFinderArtworkProofLookup(candidate, assetsPath, request, finderFixture)
            return command.mode === 'menu-bar'
              || command.scheduled === true && command.mode === 'no-view' && command.launchType === 'background' || windowCurrent()
          }, signal)
          return trustedRaycastDenyEffectsProofEnabled && viewerPath !== undefined
            ? selectOwnedOpenWithProofApplications(value, viewerPath) : value
        }
      },
      selectionReadForSession: (capturedOwner, mode, launchType) => {
        const prior = mode !== 'menu-bar' && launchType !== 'background' ? trustedRaycastOrigin.current : undefined
        const ownTarget = prior?.insertText === undefined ? undefined : prior
        const read = userRaycastSelections.forSession(mode, launchType)
        return async (owner, request, readIsCurrent, signal) => {
          const current = () => !quitting && !trustedRaycastDenyEffectsProofEnabled && !signal.aborted
            && owner.webContentsId === capturedOwner.webContentsId && readIsCurrent()
            && (request.kind !== 'text' || ownTarget === undefined || trustedRaycastOrigin.current === ownTarget && ownTarget.isCurrent?.() === true)
            && (command.mode === 'menu-bar'
              || BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId))
          if (!current()) throw Error('Selection is unavailable for this owner')
          if (request.kind === 'text' && ownTarget) {
            if (!ownTarget.readSelectedText) throw Error('Selected text is unavailable in the captured window')
            const value = await ownTarget.readSelectedText(current, signal)
            if (!current()) throw Error('Selection is unavailable for this owner')
            return value
          }
          const value = await read(request, current, signal)
          if (!current()) throw Error('Selection is unavailable for this owner')
          return value
        }
      },
      pasteClipboardForSession: (capturedOwner, mode, launchType) => {
        const prior = mode !== 'menu-bar' && launchType !== 'background' ? trustedRaycastOrigin.current : undefined
        const ownTarget = prior?.insertText === undefined ? undefined : prior
        const target = ownTarget ? {
          isCurrent: () => trustedRaycastOrigin.current === ownTarget && ownTarget.isCurrent?.() === true,
          pasteClipboard: (write: () => boolean, isCurrent: () => boolean) => {
            if (!ownTarget.pasteClipboard || trustedRaycastOrigin.current !== ownTarget) throw Error('The captured Paste owner is no longer current')
            ownTarget.pasteClipboard(write, () => isCurrent() && trustedRaycastOrigin.current === ownTarget)
          },
        } : userRaycastSelections.targetForSession(mode, launchType)
        return async (owner, request, actionIsCurrent) => {
          const window = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId)
          const current = () => !quitting && !trustedRaycastDenyEffectsProofEnabled && actionIsCurrent()
            && owner.webContentsId === capturedOwner.webContentsId && (mode === 'menu-bar' || window !== undefined && !window.isDestroyed() && !window.webContents.isDestroyed())
          if (!current()) throw Error('Paste is unavailable for this owner')
          await pasteUserRaycastMacClipboard(join(trustedCandidateRoot, 'user-raycast', 'clipboard-native.node'), request, target, current, () => {
            if (!current()) throw Error('Paste is no longer current')
            if (window && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher') {
              window.hide()
              if (window.isVisible()) throw Error('The launcher could not be hidden after Paste')
            }
          }, userRaycastClipboardPreparer)
        }
      },
      clipboardRead: (owner, request, readIsCurrent, signal) => readUserRaycastClipboard(request, {
        signal,
        isCurrent: () => !trustedRaycastDenyEffectsProofEnabled && readIsCurrent() && (command.mode === 'menu-bar'
          || BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId)),
        formats: () => clipboard.availableFormats(), text: () => clipboard.readText(), html: () => clipboard.readHTML(),
        fileURL: () => clipboard.read('public.file-url'),
      }),
      clipboardForSession: launcherProofMode.ownedClipboard ? (capturedOwner, mode, candidate, assetsPath) => {
        const window = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed()
          && window.webContents.id === capturedOwner.webContentsId)
        const contents = window?.webContents, frame = contents?.mainFrame, url = contents?.getURL()
        let expected: UserRaycastClipboardWrite | string | undefined
        const current = (owner: UserRaycastOwner, isCurrent: () => boolean) => {
          let installationIsCurrent = false
          try { installationIsCurrent = userRaycastCatalog === credentialCatalog && credentialCatalog?.idOf(install) === 'legacy' }
          catch { /* A removed installation cannot retain clipboard authority. */ }
          return trustedRaycastDenyEffectsProofEnabled && !quitting && !userRaycastSourceBusy && !userRaycastSelection?.busy
            && owner.webContentsId === capturedOwner.webContentsId && isCurrent()
            && mode === 'view' && command.mode === 'view' && command.launchType === 'userInitiated' && installationIsCurrent
            && window !== undefined && !window.isDestroyed() && contents !== undefined && !contents.isDestroyed()
            && window.webContents === contents && contents.id === owner.webContentsId && contents.mainFrame === frame && contents.getURL() === url
            && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'
        }
        return {
          copyText: (owner, text, actionIsCurrent) => {
            const live = () => current(owner, actionIsCurrent) && isOwnedClipboardProofRequest(candidate, assetsPath, text)
            if (!live()) throw Error('Copy is unavailable for this owner')
            expected = undefined
            clipboard.writeText(text)
            if (!live() || clipboard.readText() !== text) throw Error('Copy was not accepted')
            expected = text
          },
          write: async (owner, request, actionIsCurrent) => {
            const copied = snapshotUserRaycastClipboardWrite(request)
            const live = () => copied !== undefined && current(owner, actionIsCurrent) && isOwnedClipboardProofRequest(candidate, assetsPath, copied)
            if (!live()) throw Error('Clipboard write is unavailable for this owner')
            expected = undefined
            await requestUserRaycastClipboardWrite(copied, {
              isCurrent: live,
              write: (wire, isCurrent) => writeUserRaycastMacClipboard(join(trustedCandidateRoot, 'user-raycast', 'clipboard-native.node'), wire, isCurrent, userRaycastClipboardPreparer),
            })
            expected = copied
          },
          read: (owner, request, readIsCurrent, signal) => {
            const copied = expected
            const live = () => !signal.aborted && copied !== undefined && expected === copied && current(owner, readIsCurrent)
              && isOwnedClipboardProofRequest(candidate, assetsPath, copied)
            if (!live()) throw Error('Clipboard read is unavailable for this owner')
            const value = readUserRaycastClipboard(request, {
              signal, isCurrent: live, formats: () => clipboard.availableFormats(), text: () => clipboard.readText(),
              html: () => clipboard.readHTML(), fileURL: () => clipboard.read('public.file-url'),
            })
            const content = typeof copied === 'string' ? { text: copied } : copied?.kind === 'copy' ? copied.content : undefined
            const text = content?.text ?? content?.file ?? ''
            const matches = request.kind === 'text' ? value === (content === undefined ? null : text)
              : value !== null && typeof value === 'object' && value.text === text && value.html === content?.html && value.file === content?.file
            const privacyMatches = typeof copied === 'object' && copied.kind === 'copy' && copied.concealed
              ? clipboard.has('org.nspasteboard.ConcealedType') : true
            const image = content?.file === join(assetsPath, 'clipboard-image.png') ? clipboard.readImage().getSize() : undefined
            if (!live() || !matches || !privacyMatches || image && (image.width !== 1 || image.height !== 1)
              || content === undefined && clipboard.availableFormats().length !== 0) throw Error('Clipboard did not match the expected fixture')
            return value
          },
        }
      } : undefined,
      chooseFiles: async (owner, options, fieldIsCurrent, signal, origin) => {
        const window = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId)
        if (!window) throw new Error('File selection is unavailable')
        const fixture = launcherProofMode.ownedFilePicker, proofCommand = isOwnedFilePickerProofOrigin(launcherProofMode, origin)
        const contents = window.webContents, frame = fixture ? contents.mainFrame : undefined, url = fixture ? contents.getURL() : undefined
        const proofOwnerIsCurrent = () => !fixture || proofCommand
          && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'
          && contents.mainFrame === frame && contents.getURL() === url
        if (fixture && (!proofOwnerIsCurrent() || !window.isFocused())) throw new Error('File selection is unavailable')
        return requestUserRaycastFileSelection(options, {
          signal,
          dialogOwner: window,
          isCurrent: () => !quitting && (!trustedRaycastDenyEffectsProofEnabled || proofCommand) && fieldIsCurrent()
            && !window.isDestroyed() && window.webContents === contents && !contents.isDestroyed() && contents.id === owner.webContentsId && proofOwnerIsCurrent(),
          choose: async options => {
            // Recheck focus at the queued open; the sheet may take focus after this call.
            if (fixture && (!proofOwnerIsCurrent() || !window.isFocused())) throw new Error('File selection is unavailable')
            const release = launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'
              ? launcherController?.retainForDialog(owner.webContentsId) : () => {}
            if (!release) throw new Error('File selection is unavailable')
            try { return await showUserRaycastFormOpenDialog(window, options, signal) }
            finally { release() }
          },
        })
      },
      ...callbacks,
      writeClipboard: (owner, request, actionIsCurrent) => requestUserRaycastClipboardWrite(request, {
        isCurrent: () => !quitting && !trustedRaycastDenyEffectsProofEnabled && actionIsCurrent() && (command.mode === 'menu-bar'
          || BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId)),
        write: (wire, isCurrent) => writeUserRaycastMacClipboard(join(trustedCandidateRoot, 'user-raycast', 'clipboard-native.node'), wire, isCurrent, userRaycastClipboardPreparer),
      }),
      copyText: (owner, text) => {
        if (trustedRaycastDenyEffectsProofEnabled || command.mode !== 'menu-bar' && !BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && window.webContents.id === owner.webContentsId)) throw new Error('Copy is unavailable for this owner')
        clipboard.writeText(text)
        if (clipboard.readText() !== text) throw new Error('Copy was not accepted')
      },
      openWebURL: (owner, url) => {
        if (trustedRaycastDenyEffectsProofEnabled || command.mode !== 'menu-bar' && !BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && window.webContents.id === owner.webContentsId)) throw new Error('Browser is unavailable for this owner')
        if (!isUserRaycastWebUrl(url)) throw new Error('Unsupported browser target')
        return openDesktopExternal(url)
      },
      openFile: (owner, path, actionIsCurrent) => requestUserRaycastFileOpen(path, {
        isCurrent: () => !trustedRaycastDenyEffectsProofEnabled && actionIsCurrent() && (command.mode === 'menu-bar'
          || BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId)),
        openPath: target => openDesktopPath(target),
      }),
      openApplication: (owner, target, application, actionIsCurrent) => requestUserRaycastApplicationOpen(target, application, {
        isCurrent: () => !trustedRaycastDenyEffectsProofEnabled && actionIsCurrent() && (command.mode === 'menu-bar'
          || BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId)),
        open: async (args, signal) => { await execFileAsync('/usr/bin/open', [...args], { shell: false, signal, timeout: 5000, maxBuffer: 4096 }) },
      }),
      openApplicationForSession: launcherProofMode.ownedApplicationOpen ? (capturedOwner, mode, candidate, assetsPath) => {
        const window = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed()
          && window.webContents.id === capturedOwner.webContentsId)
        const contents = window?.webContents, frame = contents?.mainFrame, url = contents?.getURL()
        const viewerPath = join(dirname(app.getPath('userData')), 'owned-viewer', 'TockLauncher File Check.app')
        const chooserViewerPath = launcherProofMode.ownedOpenWith ? ownedOpenWithProofViewerPath(app.getPath('home')) : undefined
        const installationIsCurrent = () => {
          try { return userRaycastCatalog === credentialCatalog && credentialCatalog?.idOf(install) === 'legacy' }
          catch { return false }
        }
        return (owner, target, application, actionIsCurrent) => requestUserRaycastApplicationOpen(target, application, {
          isCurrent: () => trustedRaycastDenyEffectsProofEnabled && !quitting && !userRaycastSourceBusy && !userRaycastSelection?.busy
            && owner.webContentsId === capturedOwner.webContentsId && actionIsCurrent()
            && mode === 'view' && command.mode === 'view' && command.launchType === 'userInitiated'
            && installationIsCurrent()
            && window !== undefined && !window.isDestroyed() && contents !== undefined && !contents.isDestroyed()
            && window.webContents === contents && contents.id === owner.webContentsId && contents.mainFrame === frame && contents.getURL() === url
            && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'
            && (isOwnedApplicationOpenProofRequest(candidate, assetsPath, target, application, viewerPath)
              || chooserViewerPath !== undefined && isOwnedOpenWithProofRequest(candidate, assetsPath, target, application, chooserViewerPath)),
          open: async (args, signal) => { await execFileAsync('/usr/bin/open', [...args], { shell: false, signal, timeout: 5000, maxBuffer: 4096 }) },
        })
      } : undefined,
      trashPaths: (owner, paths, actionIsCurrent) => requestUserRaycastTrash(paths, {
        isCurrent: () => !trustedRaycastDenyEffectsProofEnabled && actionIsCurrent() && (command.mode === 'menu-bar'
          || BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId)),
        trashItem: target => shell.trashItem(target),
      }),
      showInFinder: (owner, path, actionIsCurrent) => requestUserRaycastFinderReveal(path, {
        isCurrent: () => !trustedRaycastDenyEffectsProofEnabled && actionIsCurrent() && (command.mode === 'menu-bar'
          || BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId)),
        showItemInFolder: target => revealDesktopPath(target),
      }),
    })
      },
    })
    userRaycastRefresh = new UserRaycastMenuRefreshScheduler({
      commands: only => {
        const catalog = userRaycastCatalog!, owner = userRaycast
        return (function* (): Generator<readonly UserRaycastRefreshCommand[], void> {
          const assertCurrent = () => {
            if (quitting || catalog !== userRaycastCatalog || owner !== userRaycast) throw new UserRaycastCommandLaunchError('cancelled')
          }
          assertCurrent()
          const items = only ? [catalog.entry(catalog.idOf(only))] : catalog.iterateMenuEntries()
          for (const item of items) {
            const commands: UserRaycastRefreshCommand[] = []
            if (item.inventory?.enabled) {
              const install = catalog.installation(item.id)
              try {
                if (item.inventory.candidate.extensionId !== 'color-picker') commands.push(...install.menuRecords().map(saved => ({ id: item.id, install, saved })))
              } catch {
                appendLog('desktop', 'An extension menu could not refresh. Review the installed extension and try again.')
              }
              try {
                if (install.mayHaveNoViewRefreshState(item.inventory.candidate.extensionId)) commands.push(...install.noViewRefreshRecords().map(({ record: saved }) => ({ id: item.id, install, saved, kind: 'no-view' as const })))
              }
              catch { appendLog('desktop', 'An extension command could not refresh. Review the installed extension and try again.') }
            }
            yield commands
            assertCurrent()
          }
        })()
      },
      blocked: () => quitting || userRaycastSourceBusy || userRaycastSelection?.busy === true,
      run: (install, saved, signal, started) => {
        if (!userRaycast || quitting || userRaycastSourceBusy || userRaycastSelection?.busy) throw new UserRaycastCommandLaunchError('cancelled')
        return userRaycast.refreshSavedMenu(Object.freeze({ webContentsId: -1 }), install, saved, signal, started)
      },
      runNoView: (install, saved, signal, started) => {
        if (!userRaycast || quitting || userRaycastSourceBusy || userRaycastSelection?.busy) throw new UserRaycastCommandLaunchError('cancelled')
        return userRaycast.refreshNoViewCommand(Object.freeze({ webContentsId: -1 }), install, saved, signal, started)
      },
      runNoViewOnce: (install, target, signal, started) => {
        if (!userRaycast || quitting || userRaycastSourceBusy || userRaycastSelection?.busy) throw new UserRaycastCommandLaunchError('cancelled')
        return userRaycast.refreshNoViewCommandOnce(Object.freeze({ webContentsId: -1 }), install, target, signal, started)
      },
      onNoViewChange: settled => {
        if (!quitting) void launcherRescan?.(undefined, undefined, settled ? 'installed-command-refresh-completed' : 'installed-command-refresh')
          .catch(() => appendLog('desktop', 'Installed command refresh status could not be refreshed'))
      },
      onError: () => appendLog('desktop', 'An extension command could not refresh. Review the installed extension and try again.'),
    })
    restoreUserRaycastMenus()
  }
  const translatePreferencesPath = googleTrustedPaths.preferencesFile
  const selectionFixture = !app.isPackaged && process.env.TOCKTEAM_TRUSTED_RAYCAST_SELECTION_FIXTURE === '1'
  const pasteFixture = !app.isPackaged && process.env.TOCKTEAM_TRUSTED_RAYCAST_PASTE_FIXTURE === '1'
  trustedRaycastTrust = new TrustedRaycastTrustStore({
    descriptor: trustedRaycastDescriptors['google-translate'],
    installRoot: googleTrustedPaths.installRoot,
    candidateDir: join(trustedCandidateRoot, 'trusted-raycast'),
    stateFile: googleTrustedPaths.trustFile,
    preview: stagedDir => trustedRaycast === undefined ? Promise.resolve('Translate runtime is unavailable') : trustedRaycast.previewRuntime(stagedDir),
  })
  trustedRaycastKaomojiTrust = new TrustedRaycastTrustStore({
    descriptor: trustedRaycastDescriptors['kaomoji-search'],
    installRoot: kaomojiTrustedPaths.installRoot,
    candidateDir: join(trustedCandidateRoot, 'trusted-raycast-kaomoji'),
    stateFile: kaomojiTrustedPaths.trustFile,
    preview: stagedDir => trustedRaycast === undefined ? Promise.resolve('Kaomoji runtime is unavailable') : trustedRaycast.previewRuntime(stagedDir, 'kaomoji-search'),
  })
  // The pinned trusted runtime currently depends on the POSIX tar executable.
  trustedRaycastCanIUseTrust = process.platform === 'win32' ? undefined : new TrustedRaycastTrustStore({
    descriptor: trustedRaycastDescriptors['can-i-use'],
    installRoot: canIUseTrustedPaths.installRoot,
    candidateDir: join(trustedCandidateRoot, 'trusted-raycast-can-i-use'),
    stateFile: canIUseTrustedPaths.trustFile,
    preview: stagedDir => trustedRaycast === undefined ? Promise.resolve('Can I Use runtime is unavailable') : trustedRaycast.previewRuntime(stagedDir, 'can-i-use'),
  })
  const trustStoreFor = (extensionId: keyof typeof trustedRaycastDescriptors) => extensionId === 'can-i-use' ? trustedRaycastCanIUseTrust : extensionId === 'kaomoji-search' ? trustedRaycastKaomojiTrust : trustedRaycastTrust
  const extensionSettings = createTrustedRaycastSettings({
    read: id => id === 'google-translate' ? loadTrustedRaycastPreferences(translatePreferencesPath)
      : id === 'kaomoji-search' ? loadKaomojiPreferenceState(kaomojiTrustedPaths.preferencesFile).values
      : loadTrustedRaycastCanIUsePreferences(canIUseTrustedPaths.preferencesFile),
    write: async (id, values) => {
      if (id === 'google-translate') await saveTrustedRaycastPreferences(translatePreferencesPath, values)
      else if (id === 'kaomoji-search') await saveKaomojiPreferences(kaomojiTrustedPaths.preferencesFile, values)
      else await saveTrustedRaycastCanIUsePreferences(canIUseTrustedPaths.preferencesFile, values, { canonicalTargets: CAN_I_USE_SETTINGS_TARGETS })
    },
    trust: id => ({ ...(trustStoreFor(id)?.status() ?? { candidateAvailable: false, candidateDigest: '', digest: '', digestApproved: false, enabled: false, hasPrevious: false, installed: false, previewed: false, recovery: '' as const, staged: false }), active: trustedRaycastChannel.active && process.platform === 'darwin' }),
    setEnabled: async (id, enabled) => {
      trustedRaycastFirstUse?.invalidate(id)
      await trustedRaycastMutex(async () => {
        const store = trustStoreFor(id)
        if (!store || !trustedRaycastChannel.active || process.platform !== 'darwin') throw new Error('Extension is unavailable')
        if (enabled) store.enable()
        else {
          if (trustedRaycast?.activeExtensionId === id) await trustedRaycast.stop('capability-disabled')
          store.disable()
        }
        await rescan(undefined, undefined, 'trusted-raycast-settings-enablement')
      })
    },
  })
  trustedRaycast = new TrustedRaycastManager({
    runtimeDir: extensionId => trustStoreFor(extensionId)?.runtimeDir(),
    nodePath: runtimePaths().nodeBinary,
    resolveTranslateProxy: () => resolveTrustedTranslateProxy(url => session.defaultSession.resolveProxy(url)),
    stateFile: extensionId => extensionId === 'can-i-use' ? canIUseTrustedPaths.stateFile : extensionId === 'kaomoji-search' ? kaomojiTrustedPaths.stateFile : googleTrustedPaths.stateFile,
    preferencesConfigured: extensionId => extensionId === 'can-i-use' ? true : extensionId === 'kaomoji-search' ? loadKaomojiPreferenceState(kaomojiTrustedPaths.preferencesFile).configured : loadTrustedRaycastPreferenceState(translatePreferencesPath).configured,
    savePreferences: (preferences, extensionId, previous) => extensionSettings.saveFromCommand(extensionId, preferences, previous),
    saveCanIUsePreferences: (preferences, _canonicalTargets, previous) => extensionSettings.saveFromCommand('can-i-use', preferences, previous),
    openCanIUse: async url => {
      if (trustedRaycastDenyEffectsProofEnabled) throw new Error('Browser opening is disabled in the bounded visual proof')
      await openDesktopExternal(url)
    },
    readSelectedText: async () => {
      if (trustedRaycastDenyEffectsProofEnabled) return { unavailable: 'Selected text is disabled in the bounded visual proof. Manual input is available.' }
      const result = await readTrustedRaycastSelectedText(trustedRaycastOrigin.current, { ...trustedRaycastNativeDeps, ...(selectionFixture ? { fixture: 'selection' as const } : {}) })
      if (selectionFixture && 'text' in result) writeFileSync(join(app.getPath('userData'), 'launcher', 'trusted-raycast-selection-proof.json'), JSON.stringify({ fixture: true }), { mode: 0o600 })
      return result
    },
    pasteText: async text => {
      if (trustedRaycastDenyEffectsProofEnabled) throw new Error('Paste is disabled in the bounded visual proof')
      const result = await pasteTrustedRaycastText(text, trustedRaycastOrigin.current, { ...trustedRaycastNativeDeps, ...(pasteFixture ? { fixture: 'paste' as const } : {}) })
      if (!app.isPackaged) writeFileSync(join(app.getPath('userData'), 'launcher', 'trusted-raycast-paste-proof.json'), JSON.stringify({ target: result.target, fixture: result.fixture, restoration: result.restoration }), { mode: 0o600 })
    },
    copyText: async text => {
      if (trustedRaycastDenyEffectsProofEnabled) throw new Error('Clipboard Copy is disabled in the bounded visual proof')
      const proof = await copyTrustedRaycastText(text, clipboard,
        !app.isPackaged && process.env.TOCKTEAM_TRUSTED_RAYCAST_CLIPBOARD_FIXTURE === '1'
          ? join(app.getAppPath(), 'scripts/trusted-raycast-clipboard-proof.swift') : undefined)
      if (proof) writeFileSync(join(app.getPath('userData'), 'launcher', 'trusted-raycast-clipboard-proof.json'), JSON.stringify(proof), { mode: 0o600 })
    },
    openGoogleTranslate: async url => {
      if (launcherHiddenVisualProofEnabled) throw new Error('Browser opening is disabled in hidden verification.')
      // Bounded development proof owns this private browser; never touch the user's default browser.
      if (!app.isPackaged && process.env.TOCKTEAM_TRUSTED_RAYCAST_BROWSER_FIXTURE === '1') {
        const extended = process.env.TOCKTEAM_LAUNCHER_SMOKE_EXTENDED_DISPLAY === '1'
          ? screen.getAllDisplays().find(display => display.id !== screen.getPrimaryDisplay().id)?.workArea
          : undefined
        if (extended === undefined && process.env.TOCKTEAM_LAUNCHER_SMOKE_REQUIRE_EXTENDED_DISPLAY === '1') throw new Error('Trusted Translate browser proof requires a connected extended display')
        const browser = new BrowserWindow({ width: 900, height: 650, ...(extended === undefined ? {} : { x: extended.x + Math.max(0, Math.floor((extended.width - 900) / 2)), y: extended.y + Math.max(0, Math.floor((extended.height - 650) / 2)) }), webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, partition: `trusted-translate-proof-${randomBytes(16).toString('hex')}` } })
        browser.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
        browser.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
        browser.webContents.session.setPermissionCheckHandler(() => false)
        browser.webContents.on('will-navigate', (event, destination) => { if (!isTrustedTranslateProofUrl(destination)) event.preventDefault() })
        const timer = setTimeout(() => { if (!browser.isDestroyed()) browser.destroy() }, 15000)
        browser.once('closed', () => clearTimeout(timer))
        try { await browser.loadURL(url) } catch (error) { browser.destroy(); throw error }
        return
      }
      await openDesktopExternal(url)
    },
    onMessage: (owner, message) => {
      const window = BrowserWindow.getAllWindows().find(window => window.webContents.id === owner.webContentsId)
      if (window !== undefined && !window.isDestroyed()) window.webContents.send(TRUSTED_RAYCAST_IPC_CHANNELS.patch, message)
    },
    onError: (_owner, error) => appendLog('desktop', error.message.slice(0, 512)),
  })
  const trustedRaycastCatalogAvailability = () => Object.freeze({
    'google-translate': trustedRaycast?.available === true,
    'kaomoji-search': trustedRaycast?.availableFor('kaomoji-search') === true,
    'can-i-use': trustedRaycast?.availableFor('can-i-use') === true,
  })
  // Bundled extensions are product features: admit, preview, install, and enable them before discovery.
  // Existing trust files still preserve explicit user disablement and recovery state.
  trustedRaycastBootstrap = trustedRaycastMutex(async () => {
    for (const [name, store] of [['Translate', trustedRaycastTrust], ['Kaomoji', trustedRaycastKaomojiTrust], ['Can I Use', trustedRaycastCanIUseTrust]] as const) {
      try { await store?.installBundledDefault() }
      catch (error) { appendLog('desktop', `Bundled ${name} activation failed: ${error instanceof Error ? error.message.slice(0, 512) : String(error).slice(0, 512)}`) }
    }
  })
  const userRaycastSearch = createUserRaycastLauncherSearch(() => userRaycastCatalog, {
    readFallbacks: () => commandFallbacks.read(),
    writeFallbacks: (choices, previous) => commandFallbacks.write(choices, previous, () => true),
    onIndexedItems: items => {
      commandShortcutRecordingIndexRevision = {}
      commandShortcutItemIds.clear()
      for (const item of items) commandShortcutItemIds.add(item.id)
      syncCommandShortcuts()
    },
    ...(userRaycastIconAssets === undefined ? {} : { createIconScan: () => userRaycastIconAssets.createScan() }),
  })
  const coreSearch = createLauncherCoreSearch({
    initialExcludedItemIds: repository.getSetting('searchEngine.excludedItems', []),
    initialFavoriteItemIds: repository.getSetting('favorites', []),
    initialCommandAliases: repository.getSetting('searchEngine.commandAliases', []),
    initialInstalledCommandsVisible: repository.getSetting(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, true),
    initialIndexedItems: repository.readIndex().filter(item => !item.id.startsWith('trusted-raycast:') && item.sourceExtension !== USER_RAYCAST_SEARCH_SOURCE),
    initialRanking: repository.readRanking(),
    appendLog: async (_level, message) => { await repository.appendLog('ERROR', message) },
    loadIndexedItems: async (signal, preserveSignal) => {
      await trustedRaycastBootstrap
      const result = await createTockTeamDestinationResults('')
      return [...result.before, ...result.after, ...trustedRaycastCatalog(trustedRaycastChannel.active, trustedRaycastTrust?.status() ?? { digest: '', digestApproved: false, enabled: false, installed: false }, trustedRaycastKaomojiTrust?.status(), trustedRaycastCanIUseTrust?.status(), trustedRaycastCatalogAvailability()), ...await userRaycastSearch.loadIndexedItems(signal), ...await local.loadIndexedItems(), ...await discovery.loadIndexedItems(signal, preserveSignal), ...await fileSearch.loadIndexedItems(signal, preserveSignal), ...await network.loadIndexedItems(signal, preserveSignal), ...await os.loadIndexedItems(signal, preserveSignal), ...await terminal.loadIndexedItems(signal, preserveSignal), ...await workflow.loadIndexedItems(signal, preserveSignal)]
    },
    searchInstant: async searchTerm => {
      const localResults = await local.searchInstant(searchTerm)
      const calculation = localResults.after.some(item => item.sourceExtension === 'Calculator' && item.id === 'calculator:instantResult')
      const [discoveryResults, fileResults, networkResults, terminalResults] = await Promise.all([
        discovery.searchInstant(searchTerm), fileSearch.searchInstant(launcherFileSearchQuery(searchTerm, calculation)), network.searchInstant(searchTerm), terminal.searchInstant(searchTerm),
      ])
      return Object.freeze({
        after: Object.freeze([...localResults.after, ...discoveryResults.after, ...fileResults.after, ...networkResults.after, ...terminalResults.after]),
        before: Object.freeze([...localResults.before, ...discoveryResults.before, ...fileResults.before, ...networkResults.before, ...terminalResults.before]),
        ...(networkResults.lastError === undefined
          ? fileResults.lastError === undefined ? null : { lastError: fileResults.lastError }
          : { lastError: networkResults.lastError }),
      })
    },
    searchFallbacks: searchTerm => repository.getSetting(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, true)
      ? userRaycastSearch.searchFallbacks(searchTerm) : [],
    getIndexedError: () => userRaycastSearch.lastError,
    persistIndex: async items => { await repository.writeIndex(items.filter(item => item.sourceExtension !== USER_RAYCAST_SEARCH_SOURCE)) },
    persistUsage: async (itemId, timestamp) => { await repository.recordUsage(itemId, timestamp) },
    persistSettings: async values => await runLauncherSettingsOperation(
      async () => await runLauncherMutation('launcher-core-settings-mutation', async signal => {
        await repository.updateSettings(values, signal)
        assertLauncherSignal(signal)
        launcherPersistentSetsSync?.()
        return undefined
      }),
      { mutation: true },
    ),
    platform,
  })
  let controller: LauncherOverlayController | undefined
  const actions = new LauncherActionStore({
    // Installed no-view commands may clear root search before their SDK call returns.
    allowSearchWhileActive: record => (record.handlerKey === USER_RAYCAST_SEARCH_HANDLER || record.handlerKey === USER_RAYCAST_FALLBACK_HANDLER || record.handlerKey === USER_RAYCAST_SHORTCUT_HANDLER) && record.acceptsCommandInput === true || userRaycastSearch.isRefreshAction(record) || userRaycastSearch.isRefreshNowAction(record),
    ...(launcherWorkflowFixtureActionTtlMs === undefined ? {} : { ttlMsForSource: sourceExtension => sourceExtension === 'Workflow' ? launcherWorkflowFixtureActionTtlMs : undefined }),
    cancel: async record => await workflow.cancelAction(record),
    onSuccessfulDefaultAction: async record => {
      if (record.isDefaultAction !== true || record.resultItemId === undefined) return
      await coreSearch.recordUsage(record.resultItemId)
    },
    execute: async (record, commandInput) => {
      assertDesktopPresentationAllowed()
      if (commandInput !== undefined && record.handlerKey !== USER_RAYCAST_SEARCH_HANDLER && record.handlerKey !== USER_RAYCAST_FALLBACK_HANDLER && record.handlerKey !== USER_RAYCAST_SHORTCUT_HANDLER) throw new Error('This action does not accept command inputs')
      if (record.handlerKey === USER_RAYCAST_SHORTCUT_HANDLER) {
        if (!userRaycast || !commandShortcutIntents || !commandShortcutsAvailable()) throw Error('Command shortcuts are unavailable or busy')
        try {
          const target = commandShortcutIntents.claim(record, commandInput)
          await userRaycast.startInstalledCommand(record.owner, target.install, target.command, commandInput, target.digest)
        } catch (error) {
          try { await notifyCommandShortcutFailure(record) } catch { appendLog('desktop', 'Command shortcut failure could not be shown.') }
          throw error
        }
        restoreUserRaycastMenus()
        return launcherActionCompletion(true)
      }
      if (userRaycastSearch.isRefreshNowAction(record)) {
        if (!userRaycast || !userRaycastRefresh || userRaycastSelection?.busy || userRaycastSourceBusy || quitting) throw new Error('Background refresh is unavailable or busy')
        const target = userRaycastSearch.resolveRefreshNow(record), generation = launcherOwnerGeneration
        const current = () => !quitting && generation === launcherOwnerGeneration && BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === record.owner.webContentsId)
        await userRaycastRefresh.refreshNow(target.installationId, target.install, target.command, target.digest, current)
        return launcherActionCompletion(true)
      }
      if (userRaycastSearch.isRefreshAction(record)) {
        if (!userRaycastSelection || userRaycastSelection.busy || userRaycastSourceBusy || quitting) throw new Error('Background refresh settings are unavailable or busy')
        const target = userRaycastSearch.resolveRefresh(record), generation = launcherOwnerGeneration
        const current = () => !quitting && generation === launcherOwnerGeneration && BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === record.owner.webContentsId)
        try { await userRaycastSelection.setCommandBackgroundRefresh({ id: target.installationId, digest: target.digest }, target.command, target.enabled, current) }
        finally { if (!userRaycastSelection.busy && !userRaycastSourceBusy) restoreUserRaycastMenus() }
        await rescan(undefined, undefined, 'installed-command-refresh-setting')
        return launcherActionCompletion(true)
      }
      if (record.handlerKey === USER_RAYCAST_SEARCH_HANDLER || record.handlerKey === USER_RAYCAST_FALLBACK_HANDLER) {
        if (!userRaycast || userRaycastSelection?.busy || userRaycastSourceBusy || quitting) throw new Error('Installed commands are unavailable or busy')
        const target = userRaycastSearch.resolve(record)
        if (target.fallback ? !commandInput?.fallbackText?.trim() || commandInput.fallbackText.length > 512 : commandInput?.fallbackText !== undefined) throw new Error('Fallback commands require bounded search text; ordinary commands do not accept it')
        await userRaycast.startInstalledCommand(record.owner, target.install, target.command, commandInput, target.digest, target.fallback)
        restoreUserRaycastMenus()
        return launcherActionCompletion(true)
      }
      if (['user-raycast-add-fallback', 'user-raycast-remove-fallback', 'user-raycast-fallback-up', 'user-raycast-fallback-down'].includes(record.handlerKey)) {
        await userRaycastSearch.executeAction(record)
        return launcherActionCompletion(true)
      }
      const trustedCommand = trustedRaycastCommands.find(command => command.handler === record.handlerKey)
      const checkTrustedLaunch = trustedCommand ? trustedRaycastFirstUse!.captureLaunch(record.owner.webContentsId, trustedCommand.extensionId) : undefined
      if (!trustedCommand) trustedRaycastFirstUse?.cancel(record.owner.webContentsId)
      const setupCommand = record.handlerKey === TRUSTED_RAYCAST_TRUST_HANDLER ? trustedRaycastCommands.find(command => command.extensionId === record.argument) : undefined
      const checkSetup = setupCommand ? trustedRaycastFirstUse!.captureLaunch(record.owner.webContentsId, setupCommand.extensionId) : undefined
      let completion: LauncherActionExecutionResult = normalizeLauncherActionResult(await coreSearch.executeAction(record))
      if (!completion.handled) completion = normalizeLauncherActionResult(await terminal.executeAction(record))
      if (!completion.handled) completion = normalizeLauncherActionResult(await workflow.executeAction(record))
      if (!completion.handled) completion = normalizeLauncherActionResult(await local.executeAction(record))
      if (!completion.handled) completion = normalizeLauncherActionResult(await discovery.executeAction(record))
      if (!completion.handled) completion = normalizeLauncherActionResult(await fileSearch.executeAction(record))
      if (!completion.handled) completion = normalizeLauncherActionResult(await network.executeAction(record))
      if (!completion.handled) completion = normalizeLauncherActionResult(await os.executeAction(record))
      if (!completion.handled && record.handlerKey === TRUSTED_RAYCAST_TRANSLATE_HANDLER) {
        await trustedRaycastBootstrap
        await trustedRaycastMutex(async () => {
          checkTrustedLaunch!()
          if (!trustedRaycastChannel.active || !trustedRaycast?.available || trustedRaycastTrust?.status().enabled !== true || trustedRaycastTrust?.status().digestApproved !== true || record.argument !== 'translate') throw new Error('Translate capability is unavailable')
          try {
            await trustedRaycast.start(record.owner, { extensionId: 'google-translate', sessionId: randomBytes(16).toString('hex'), generation: randomBytes(16).toString('hex'), command: 'translate', preferences: loadTrustedRaycastPreferences(translatePreferencesPath) }, '', checkTrustedLaunch)
            checkTrustedLaunch!()
          } catch (error) { await trustedRaycast.closeOwner(record.owner); throw error }
        })
        completion = launcherActionCompletion(true)
      }
      if (!completion.handled && record.handlerKey === TRUSTED_RAYCAST_KAOMOJI_HANDLER) {
        await trustedRaycastMutex(async () => {
          checkTrustedLaunch!()
          const trust = trustedRaycastKaomojiTrust?.status()
          if (!trustedRaycastChannel.active || !trustedRaycast?.availableFor('kaomoji-search') || trust?.enabled !== true || trust.digestApproved !== true || record.argument !== 'index') throw new Error('Kaomoji Search capability is unavailable')
          try {
            await trustedRaycast.start(record.owner, { extensionId: 'kaomoji-search', sessionId: randomBytes(16).toString('hex'), generation: randomBytes(16).toString('hex'), command: 'index', preferences: loadKaomojiPreferenceState(kaomojiTrustedPaths.preferencesFile).values }, '', checkTrustedLaunch)
            checkTrustedLaunch!()
          } catch (error) { await trustedRaycast.closeOwner(record.owner); throw error }
        })
        completion = launcherActionCompletion(true)
      }
      if (!completion.handled && record.handlerKey === TRUSTED_RAYCAST_CAN_I_USE_HANDLER) {
        await trustedRaycastMutex(async () => {
          checkTrustedLaunch!()
          const trust = trustedRaycastCanIUseTrust?.status()
          if (!trustedRaycastChannel.active || !trustedRaycast?.availableFor('can-i-use') || trust?.enabled !== true || trust.digestApproved !== true || record.argument !== 'index') throw new Error('Can I Use capability is unavailable')
          try {
            await trustedRaycast.start(record.owner, { extensionId: 'can-i-use', sessionId: randomBytes(16).toString('hex'), generation: randomBytes(16).toString('hex'), command: 'index', preferences: loadTrustedRaycastCanIUsePreferences(canIUseTrustedPaths.preferencesFile) }, '', checkTrustedLaunch)
            checkTrustedLaunch!()
          } catch (error) { await trustedRaycast.closeOwner(record.owner); throw error }
        })
        completion = launcherActionCompletion(true)
      }
      if (!completion.handled && record.handlerKey === TRUSTED_RAYCAST_TRUST_HANDLER) {
        if (!trustedRaycastChannel.active) throw new Error('Extensions capability is inactive')
        if (record.argument !== 'manage') {
          const command = trustedRaycastCommands.find(command => command.extensionId === record.argument)
          const store = command && trustStoreFor(command.extensionId)
          if (!command || !store) throw new Error('Reviewed extension is unavailable')
          const state = store.status()
          if (!state.installed && !state.candidateAvailable && !state.recovery) throw new Error('Reviewed candidate is unavailable')
          checkSetup!()
        }
        completion = launcherActionCompletion(true)
      }
      if (!completion.handled) {
        await executeTockTeamDestination(record, () => {
          if (runtimeUrl === undefined) return false
          return mainWindow === undefined || mainWindow.isDestroyed()
            ? true
            : isEligibleDesktopRevealWindow()
        }, destination => {
          dispatchWorkbenchRoute({ destination })
        })
        completion = launcherActionCompletion(true)
      }
      if (record.hideWindowAfterInvocation) controller?.hideAfterInvocation(record.owner.webContentsId)
      return completion
    },
  })
  launcherCore = coreSearch
  launcherResultImages = userRaycastIconAssets ? createLauncherResultImages({
    currentResultSet: owner => actions.currentResultSet(owner),
    project: items => coreSearch.projectExtensionResultImages(items),
    send: (owner, patch) => {
      if (quitting || actions.currentResultSet(owner) !== patch.resultSetId) return false
      const window = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed()
        && window.webContents.id === owner.webContentsId && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher')
      if (!window || window.webContents.session !== launcherSession || !urlPolicy.isAllowed('launcher', window.webContents.getURL())
        || window.webContents.mainFrame.url !== window.webContents.getURL()) return false
      window.webContents.send(LAUNCHER_RESULT_IMAGES_IPC, patch)
      return true
    },
  }) : undefined
  launcherProviderInvalidator = createLauncherProviderInvalidator({
    actions,
    core: coreSearch,
    discovery,
    fileSearch,
    local,
    network,
    os,
    terminal,
    workflow,
    ...(launcherCustomBrowser === undefined ? {} : { browser: launcherCustomBrowser }),
  })
  let pendingRefreshSearchGeneration: number | undefined
  const rescan = async (owner?: LauncherActionOwner, preserveSignal?: AbortSignal, reason = 'launcher-rescan') => {
    // A later rescan can supersede this one. Its publication should still wake this document.
    if (reason === 'installed-command-refresh-completed' || reason === 'runtime-ready') pendingRefreshSearchGeneration = launcherOwnerGeneration
    const invalidationSignal = invalidateAllLauncherProviders(reason, owner, preserveSignal)
    const rescanSignal = preserveSignal === undefined
      ? invalidationSignal
      : AbortSignal.any([invalidationSignal, preserveSignal])
    const refreshing = coreSearch.rescan(rescanSignal, preserveSignal)
    if (reason === 'installed-command-metadata') userRaycastMutationReady = Promise.allSettled([userRaycastMutationReady, refreshing]).then(() => undefined)
    const status = await refreshing
    if (!rescanSignal.aborted && status.rescanStatus === 'idle' && pendingRefreshSearchGeneration !== undefined) {
      const generation = pendingRefreshSearchGeneration
      pendingRefreshSearchGeneration = undefined
      if (!quitting && generation === launcherOwnerGeneration) {
        for (const window of BrowserWindow.getAllWindows()) {
          if (window.isDestroyed() || !window.isVisible() || launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) !== 'launcher') continue
          const contents = window.webContents
          if (contents.isDestroyed() || contents.session !== launcherSession) continue
          const url = contents.getURL(), frame = contents.mainFrame
          if (frame.detached || frame.url !== url || !urlPolicy.isAllowed('launcher', url)) continue
          try { frame.send(LAUNCHER_WINDOW_IPC_CHANNELS.refreshSearch) }
          catch { appendLog('desktop', 'Launcher search refresh could not be delivered') }
        }
      }
    }
    return status
  }
  launcherRescan = rescan
  const onWindowCleared = (window: { webContents: { id: number } }, webContentsId: number): void => {
    const owner = { role: 'launcher' as const, webContentsId }
    try { commandShortcutRecording?.stopOwner(owner, 'closed') } catch { appendLog('desktop', 'Shortcut recording cleanup could not be confirmed.') }
    if (userRaycastLinkWindow === window) {
      userRaycastLinkWindow = undefined
      userRaycastLinks.cancel()
    }
    trustedRaycastOrigin.clear()
    userRaycastApplications.clear()
    userRaycastSelections.clear()
    try { commandShortcutIntents?.closeOwner(owner) } catch { appendLog('desktop', 'Command shortcut cleanup could not be confirmed.') }
    launcherResultImages?.clearOwner(owner)
    trustedRaycastFirstUse?.cancel(owner.webContentsId)
    // Revocation cannot be dropped by the bounded mutation queue; the manager coalesces cleanup.
    void trustedRaycast?.closeOwner(owner).catch(error => appendLog('desktop', String(error).slice(0, 512)))
    void userRaycast?.closeOwner(owner).catch(error => appendLog('desktop', String(error).slice(0, 512)))
    userRaycastSelection?.dismissPreferences(owner.webContentsId)
    void userRaycastSelection?.closePreferences(owner.webContentsId).catch(() => appendLog('desktop', 'Preference chooser cleanup could not be confirmed'))
    // Revoke every provider before clearing this renderer's public action owner.
    invalidateAllLauncherProviders('launcher-owner-clear', owner)
    const ownerGeneration = ++launcherOwnerGeneration
    launcherOwnerReady = (async () => {
      await waitForLauncherProvidersIdle()
      if (ownerGeneration !== launcherOwnerGeneration || quitting) return
      try { await rescan() } catch { /* the next owner will surface a bounded status */ }
    })()
    try { commandShortcutRecording?.revalidate() } catch { appendLog('desktop', 'Shortcut recording cleanup could not be confirmed.') }
  }
  const captureCommandOrigin = async (): Promise<void> => {
    if (process.platform !== 'darwin' || trustedRaycastDenyEffectsProofEnabled) { trustedRaycastOrigin.clear(); userRaycastApplications.clear(); userRaycastSelections.clear(); return }
    await Promise.all([
      userRaycastApplications.capture(),
      userRaycastSelections.capture(),
      trustedRaycastOrigin.capture(() => selectionFixture || pasteFixture
        ? Promise.resolve({ name: 'TockTeam Fixture Target', capturedAt: Date.now() })
        : captureTrustedRaycastPriorApp(trustedRaycastNativeDeps, mainWindow)),
    ])
  }
  const nextController = new LauncherOverlayController({
    beforeShow: captureCommandOrigin,
    // The macOS panel takes key focus itself while preserving the original
    // application's context for the captured command.
    createWindow: () => createLauncherWindow({ launcherSession, urlPolicy }),
    getDisplayWorkArea: () => resolveLauncherDisplayWorkArea(
      screen.getAllDisplays(),
      screen.getPrimaryDisplay().id,
      screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea,
      process.env.TOCKTEAM_LAUNCHER_SMOKE_EXTENDED_DISPLAY === '1',
      process.env.TOCKTEAM_LAUNCHER_SMOKE_REQUIRE_EXTENDED_DISPLAY === '1',
    ),
    getLocale: () => launcherLocale,
    getHideWindowOn: () => {
      const configured = repository.getSetting<unknown>('window.hideWindowOn', LAUNCHER_HIDE_WINDOW_ON_DEFAULT)
      return Array.isArray(configured) ? configured.filter((value): value is string => value === 'blur' || value === 'afterInvocation' || value === 'escapePressed') : LAUNCHER_HIDE_WINDOW_ON_DEFAULT
    },
    globalShortcut: {
      register: (accelerator, callback) => {
        if (launcherProofMode.installedFirstUse || launcherHiddenVisualProofEnabled) return false
        return globalShortcut.register(accelerator, callback)
      },
      unregister: accelerator => { globalShortcut.unregister(accelerator) },
    },
    loadWindow: window => window.loadURL(urlPolicy.entryUrl).then(() => undefined),
    onWindowCleared,
    onWindowHidden: (_window, webContentsId) => {
      try { commandShortcutRecording?.stopOwner({ role: 'launcher', webContentsId }, 'closed') }
      catch { appendLog('desktop', 'Shortcut recording cleanup could not be confirmed.') }
      try { commandShortcutIntents?.ownerHidden({ role: 'launcher', webContentsId }) }
      catch { appendLog('desktop', 'Command shortcut cleanup could not be confirmed.') }
    },
    onWindowBlurred: (_window, webContentsId) => {
      try { commandShortcutRecording?.stopOwner({ role: 'launcher', webContentsId }, 'blurred') }
      catch { appendLog('desktop', 'Shortcut recording cleanup could not be confirmed.') }
    },
    getThemeProjection: () => launcherThemeProjector.get(),
    platform: process.platform,
    showInactive: launcherInactiveVisualProofEnabled,
    hiddenProof: launcherHiddenVisualProofEnabled,
    registerWindow: (_role, window) => launcherWindowRegistry.register(
      'launcher',
      window as unknown as LauncherRegistryWindow,
    ),
  })
  controller = nextController
  launcherController = nextController
  const notifyCommandShortcutFailure = async (record: LauncherActionRecord): Promise<void> => {
    const window = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed()
      && window.webContents.id === record.owner.webContentsId && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher')
    if (!window || window.isVisible()) return
    const generation = launcherOwnerGeneration, contents = window.webContents, frame = contents.mainFrame, url = contents.getURL()
    const current = () => !quitting && !trustedRaycastDenyEffectsProofEnabled && !launcherProofMode.installedFirstUse
      && generation === launcherOwnerGeneration && actions.currentResultSet(record.owner) === record.resultSetId
      && !window.isDestroyed() && !contents.isDestroyed() && window.webContents === contents && contents.mainFrame === frame
      && contents.session === launcherSession && contents.getURL() === url && frame.url === url && urlPolicy.isAllowed('launcher', url)
      && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'
    if (!current()) return
    const title = 'Command Could Not Run', body = 'Review the extension in TockLauncher, then try the shortcut again.'
    let pending = true
    const settle = () => { pending = false }
    const showWarning = async () => {
      if (!pending) return
      settle()
      if (!current() || window.isVisible()) return
      await nextController.show(current, { focusSearch: false })
      if (!current() || !window.isVisible()) return
      const release = nextController.retainForDialog(record.owner.webContentsId)
      try { if (current()) await showDesktopMessageBox(window, { title, message: title, detail: body, type: 'warning', buttons: ['OK'] }) }
      finally { release() }
    }
    try {
      if (Notification.isSupported()) {
        const notice = new Notification({ title, body, silent: true })
        // Only the first delivery outcome counts, even when Electron reports it after show() returns.
        notice.once('show', settle)
        notice.once('close', settle)
        notice.once('failed', () => {
          void showWarning().catch(() => appendLog('desktop', 'Command shortcut failure could not be shown.'))
        })
        notice.show()
        return
      }
    } catch { /* An unavailable notification falls back to this exact owned launcher. */ }
    await showWarning()
  }
  launcherCoreFlush = async () => {
    launcherResultImages?.close()
    const iconCleanup = userRaycastIconAssets?.close() ?? Promise.resolve()
    const storageCleanup = userRaycastBuildStorage?.close() ?? Promise.resolve()
    const sourceCleanup = (async () => {
      userRaycastFetchAbort?.abort()
      await userRaycastFetchDone
      await retryUserRaycastGitSourceCleanup()
    })()
    const buildCleanup = (async () => {
      await userRaycastBuildDone
      const results = await Promise.allSettled([...userRaycastBuildOwners].map(async owner => {
        await owner.close(); userRaycastBuildOwners.delete(owner)
      }))
      const errors = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected').map(result => result.reason)
      if (errors.length) throw new AggregateError(errors, 'Extension build cleanup could not be confirmed')
    })()
    const existingCleanup = (async () => {
      userRaycastLinks.cancel()
      userRaycastSelection?.dismissPreferences()
      userRaycastFetchAbort?.abort()
      userRaycastBuildAbort?.abort()
      await Promise.all([userRaycastFetchDone, userRaycastBuildDone])
      const raycastCleanup = await Promise.allSettled([
        userRaycastSelection?.closePreferences(),
        userRaycastApplications.close(),
        userRaycastSelections.close(),
        userRaycastApplicationHelper.close(),
        userRaycastClipboardPreparer.close(),
        (async () => {
          await userRaycastRefresh?.stop()
          await userRaycast?.close()
          destroyUserRaycastMenu()
        })(),
      ])
      const raycastErrors = raycastCleanup.filter((result): result is PromiseRejectedResult => result.status === 'rejected').map(result => result.reason)
      if (raycastErrors.length) throw new AggregateError(raycastErrors, 'Extension cleanup could not be confirmed')
      await trustedRaycast?.close()
      await launcherCustomBrowser?.close()
      const discoveryClose = discovery.close()
      const fileClose = fileSearch.close()
      const networkClose = network.close()
      const osClose = os.close()
      const terminalClose = terminal.close()
      const workflowClose = workflow.close()
      const localClose = local.close()
      await discoveryClose
      await fileClose
      await networkClose
      await osClose
      await terminalClose
      await workflowClose
      await localClose
      await coreSearch.close()
    })()
    const cleanup = await Promise.allSettled([existingCleanup, buildCleanup, storageCleanup, sourceCleanup, iconCleanup, commandShortcutIntents?.close(), commandShortcutRecording?.close(), commandShortcutRegistrations?.close()])
    const errors = cleanup.filter((result): result is PromiseRejectedResult => result.status === 'rejected').map(result => result.reason)
    if (errors.length === 1) throw errors[0]
    if (errors.length) throw new AggregateError(errors, 'Launcher cleanup could not be confirmed')
  }
  launcherPersistentSetsSync = () => {
    syncLauncherPersistentSets(coreSearch)
    syncCommandShortcuts()
    void userRaycastIconAssets?.synchronize().catch(() => appendLog('desktop', 'Extension icon choices could not be prepared.'))
  }
  launcherPersistentSetsSync()
  launcherActions = actions
  const launcherGuard = createLauncherIpcGuard({
    launcherSession,
    resolveWindow: sender => launcherWindowRegistry.resolveWindow(sender),
    roleOf: window => launcherWindowRegistry.roleOf(window),
    urlPolicy,
  })
  trustedRaycastFirstUse = createTrustedRaycastFirstUse({
    mutex: trustedRaycastMutex, active: () => trustedRaycastChannel.active, store: trustStoreFor,
    rescan: () => rescan(undefined, undefined, 'trusted-raycast-first-use'),
    launch: async (webContentsId, extensionId, check) => {
      check()
      const command = trustedRaycastCommands.find(command => command.extensionId === extensionId)!
      const item = trustedRaycastCatalog(trustedRaycastChannel.active, trustedRaycastTrust!.status(), trustedRaycastKaomojiTrust?.status(), trustedRaycastCanIUseTrust?.status(), trustedRaycastCatalogAvailability()).find(item => item.id === command.id)
      if (!item) throw new Error('Extension command is no longer available')
      const owner = { role: 'launcher' as const, webContentsId }
      // Publish from current Host trust, never replay the consumed setup action after rescan.
      const fresh = actions.publish({ owner, items: [item] }).items[0]!
      check()
      await actions.invoke({ owner, actionId: fresh.defaultAction.actionId })
      check()
    },
  })
  const disposeTrustedRaycast = registerTrustedRaycastIpcHandlers({
    guard: launcherGuard, ipcMain,
    onEvent: (owner, event) => { if (!trustedRaycastChannel.active) throw new Error('Translate capability is inactive'); trustedRaycast?.send(owner, event) },
    onClose: async owner => { trustedRaycastFirstUse?.cancel(owner.webContentsId); await trustedRaycast?.closeOwner(owner) },
    getTrust: extensionId => Object.freeze({ extensionId, state: Object.freeze({ ...(trustStoreFor(extensionId)?.status() ?? Object.freeze({ candidateAvailable: false, candidateDigest: '', digest: '', digestApproved: false, enabled: false, hasPrevious: false, installed: false, previewed: false, recovery: '', staged: false })), active: trustedRaycastChannel.active }) }),
    onFirstUse: async (owner, request) => {
      const store = trustStoreFor(request.extensionId)
      if (!store) throw new Error('Reviewed extension is unavailable')
      const state = (): TrustedRaycastTrustState => ({ ...store.status(), active: trustedRaycastChannel.active })
      try {
        await trustedRaycastFirstUse!.run(owner.webContentsId, request)
        return { extensionId: request.extensionId, ok: true, state: state() }
      } catch (error) {
        return { extensionId: request.extensionId, ok: false, state: state(), error: error instanceof Error ? error.message.slice(0, 512) : 'Extension opening failed' }
      }
    },
    onTrustAction: async request => {
      const { action, extensionId } = request
      trustedRaycastFirstUse?.invalidate(extensionId)
      const store = trustStoreFor(extensionId)
      if (store === undefined) throw new Error('Trusted Extensions are unavailable')
      try {
        return await trustedRaycastMutex(async () => {
          if (!trustedRaycastChannel.active) throw new Error('Extensions capability is inactive')
          if (trustedRaycast?.activeExtensionId === extensionId && action === 'disable') await trustedRaycast.stop('capability-disabled')
          if (trustedRaycast?.activeExtensionId === extensionId && action === 'remove') await trustedRaycast.stop('capability-removed')
          if (trustedRaycast?.activeExtensionId === extensionId && action === 'recover') await trustedRaycast.stop('capability-recovery')
          if (trustedRaycast?.activeExtensionId === extensionId && action === 'apply') await trustedRaycast.stop('capability-rotation')
          const state = (): TrustedRaycastTrustState => Object.freeze({ ...store.status(), active: trustedRaycastChannel.active })
          if (action === 'prepare') { store.stage(); await store.preview() }
          else if (action === 'apply') store.apply()
          else if (action === 'enable') store.enable()
          else if (action === 'disable') store.disable()
          else if (action === 'remove') store.remove()
          else store.recover()
          // Trust mutations change the main-owned catalog; successful mutations must not leave its index stale.
          await rescan(undefined, undefined, 'trusted-raycast-mutation')
          return Object.freeze({ extensionId, ok: true as const, state: state() })
        })
      } catch (error) {
        return Object.freeze({ extensionId, ok: false as const, state: Object.freeze({ ...store.status(), active: trustedRaycastChannel.active }), error: error instanceof Error ? error.message.slice(0, 512) : 'Trusted Extensions action failed' })
      }
    },
  })
  const captureCommandShortcutRecordingOwner = (owner: UserRaycastOwner, isCurrent: () => boolean): LauncherCommandShortcutRecordingOwner => {
    const webContentsId = owner.webContentsId
    const window = BrowserWindow.getAllWindows().find(candidate => !candidate.isDestroyed() && !candidate.webContents.isDestroyed()
      && candidate.webContents.id === webContentsId && launcherWindowRegistry.roleOf(candidate as unknown as LauncherRegistryWindow) === 'launcher')
    if (!window) throw Error('Recording window is unavailable')
    const generation = launcherOwnerGeneration, contents = window.webContents, frame = contents.mainFrame, url = contents.getURL()
    const current = (): boolean => {
      try {
        return !quitting && generation === launcherOwnerGeneration && isCurrent() && !window.isDestroyed() && !contents.isDestroyed()
          && window.webContents === contents && contents.mainFrame === frame && !!frame && contents.getURL() === url && frame.url === url
          && contents.session === launcherSession && urlPolicy.isAllowed('launcher', url)
          && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'
      } catch { return false }
    }
    if (!current()) throw Error('Recording document is unavailable')
    return Object.freeze({
      owner: Object.freeze({ role: 'launcher' as const, webContentsId }), isCurrent: current,
      isVisible: () => !window.isDestroyed() && window.isVisible(), isFocused: () => !window.isDestroyed() && window.isFocused(),
      hide: () => {
        if (window.isDestroyed()) return
        if (window.webContents !== contents) throw Error('Recording window changed')
        nextController.hideForOwner(webContentsId)
      },
      send: view => { if (!current()) throw Error('Recording document changed'); contents.send(USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC.view, view) },
    })
  }
  const presentCommandShortcuts = (state: UserRaycastStatus): UserRaycastStatus => state.commandShortcuts
    ? projectUserRaycastCommandShortcutState(state, commandShortcutRegistrations?.states() ?? []) : state
  const userRaycastState = async (snapshot?: UserRaycastStatus, isCurrent: () => boolean = () => true) => {
    const generation = launcherOwnerGeneration
    const current = () => !quitting && generation === launcherOwnerGeneration && isCurrent()
    if (!current()) throw new Error('Extension state owner changed')
    const status = snapshot ?? await userRaycastSelection?.state(current) ?? { digest: '', enabled: false, hasPrevious: false, installed: false }
    if (!current()) throw new Error('Extension state owner changed')
    const sourceCandidate = userRaycastRegistry?.inspect()
    // Reload Shortcuts can recover a saved choice after an external app releases it.
    if (!snapshot && status.enabled && status.commandShortcuts?.length && commandShortcutRegistrations?.states()
      .some(row => row.installationId === status.selectedId && row.status === 'unavailable')) syncCommandShortcuts()
    const presented = presentCommandShortcuts(status)
    return sourceCandidate ? { ...presented, sourceCandidate } : presented
  }
  const getUserRaycastBuildStorageController = () => {
    if (userRaycastBuildStorage) return userRaycastBuildStorage
    const registryRoot = join(app.getPath('userData'), 'launcher', 'user-raycast-build-workspaces'), temporaryRoot = tmpdir()
    const store = userRaycastBuildWorkspaces ??= createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
    const probe = createUserRaycastBuildPresenceProbe()
    return userRaycastBuildStorage = createUserRaycastBuildStorageController({
      store, probe,
      buildBusy: () => quitting || userRaycastSourceBusy || userRaycastBuildDone !== undefined || userRaycastBuildOwners.size > 0,
      createMeasurementOwner: () => createUserRaycastBuildStorageOwner({ store, registryRoot, temporaryRoot,
        nodePath: runtimePaths().nodeBinary, workerPath: join(trustedCandidateRoot, 'user-raycast', 'build-storage-worker.mjs') }),
      createRecoveryOwner: () => createUserRaycastBuildRecoveryOwner({ store, registryRoot, temporaryRoot, probe,
        nodePath: runtimePaths().nodeBinary, workerPath: join(trustedCandidateRoot, 'user-raycast', 'build-recovery-worker.mjs') }),
    })
  }
  const runUserRaycastBuildStorageRequest = async <T>(owner: UserRaycastOwner, isCurrent: () => boolean,
    work: (controller: ReturnType<typeof createUserRaycastBuildStorageController>, context: UserRaycastBuildStorageContext) => Promise<T>): Promise<T> => {
    const webContentsId = owner.webContentsId
    const window = BrowserWindow.getAllWindows().find(candidate => !candidate.isDestroyed() && !candidate.webContents.isDestroyed()
      && candidate.webContents.id === webContentsId && launcherWindowRegistry.roleOf(candidate as unknown as LauncherRegistryWindow) === 'launcher')
    if (!window) throw Error('Build storage window is unavailable')
    const contents = window.webContents, frame = contents.mainFrame, url = contents.getURL(), generation = launcherOwnerGeneration
    const abort = new AbortController(), remove: Array<() => void> = []
    const cancel = () => abort.abort()
    const navigating = (details: { isMainFrame: boolean; isSameDocument: boolean }) => { if (details.isMainFrame && !details.isSameDocument) cancel() }
    const current = () => {
      try {
        return !abort.signal.aborted && !quitting && isCurrent() && generation === launcherOwnerGeneration
          && !window.isDestroyed() && !contents.isDestroyed() && window.webContents === contents && contents.mainFrame === frame
          && !!frame && contents.getURL() === url && frame.url === url && contents.session === launcherSession
          && urlPolicy.isAllowed('launcher', url) && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'
      } catch { return false }
    }
    try {
      if (!current()) throw Error('Build storage document changed')
      userRaycastBuildStorageAborts.add(abort)
      window.once('closed', cancel); remove.push(() => window.removeListener('closed', cancel))
      contents.once('destroyed', cancel); remove.push(() => contents.removeListener('destroyed', cancel))
      contents.once('render-process-gone', cancel); remove.push(() => contents.removeListener('render-process-gone', cancel))
      contents.on('did-start-navigation', navigating); remove.push(() => contents.removeListener('did-start-navigation', navigating))
      if (!current()) throw Error('Build storage document changed')
      // Controller admission reserves the full operation synchronously, before its first await.
      const result = await work(getUserRaycastBuildStorageController(), { isCurrent: current, signal: abort.signal })
      if (!current()) throw Error('Build storage document changed')
      return result
    } finally {
      cancel()
      userRaycastBuildStorageAborts.delete(abort)
      for (const release of remove.reverse()) release()
    }
  }
  const disposeUserRaycast = registerUserRaycastIpcHandlers({
    guard: launcherGuard, ipcMain,
    buildStorageList: (owner, request, isCurrent) => runUserRaycastBuildStorageRequest(owner, isCurrent, (controller, context) => controller.list(context, request.after)),
    buildStorageMeasure: (owner, request, isCurrent) => runUserRaycastBuildStorageRequest(owner, isCurrent, (controller, context) => controller.measure(context, request.ids)),
    buildStorageRemove: (owner, request, isCurrent) => runUserRaycastBuildStorageRequest(owner, isCurrent, (controller, context) => controller.remove(context, request.id)),
    buildStorageDisposed: () => { for (const abort of userRaycastBuildStorageAborts) abort.abort() },
    commandShortcutRecordingBegin: async (owner, request, isCurrent) => {
      if (!commandShortcutRecording) throw Error('Shortcut recording is unavailable')
      const context = captureCommandShortcutRecordingOwner(owner, isCurrent)
      const lease = await commandShortcutRecording.begin(context, request)
      if (!context.isCurrent()) { commandShortcutRecording.revalidate(); throw Error('Recording document changed') }
      return lease
    },
    commandShortcutRecordingEnd: (owner, request, isCurrent) => {
      if (!commandShortcutRecording || !isCurrent()) throw Error('Recording owner changed')
      commandShortcutRecording.end({ role: 'launcher', webContentsId: owner.webContentsId }, request)
    },
    commandShortcutRecordingAck: (owner, request, isCurrent) => {
      if (!commandShortcutRecording || !isCurrent()) throw Error('Recording owner changed')
      commandShortcutRecording.ack({ role: 'launcher', webContentsId: owner.webContentsId }, request)
    },
    commandShortcutRecordingDisposed: () => { commandShortcutRecording?.revalidate() },
    reportCommandSettingsError: error => appendLog('desktop', formatLauncherCommandSettingsRecoveryError(error)),
    symbolCatalog: async (_owner, request, isCurrent) => {
      if (!userRaycastIconAssets) throw Error('Symbol choices are unavailable')
      const generation = launcherOwnerGeneration
      const catalog = await userRaycastIconAssets.catalog(() => !quitting && generation === launcherOwnerGeneration && isCurrent())
      return { request, source: catalog.source, categories: catalog.categories, ...catalog.search(request.query, { category: request.category, offset: request.offset, limit: 32 }) }
    },
    symbolPreview: async (_owner, appearance, isCurrent) => {
      if (!userRaycastIconAssets) throw Error('Icon previews are unavailable')
      const generation = launcherOwnerGeneration
      const imageUrl = await userRaycastIconAssets.symbol(appearance, () => !quitting && generation === launcherOwnerGeneration && isCurrent())
      return { appearance, imageUrl }
    },
    extensionAppearanceUpdate: async (_owner, request, isCurrent) => {
      if (!userRaycastSelection) throw Error('Extension icon choices are unavailable')
      const generation = launcherOwnerGeneration
      return presentCommandShortcuts(await userRaycastSelection.updateExtensionAppearance(request, () => generation === launcherOwnerGeneration && isCurrent()))
    },
    savedTextActionRemove: async (_owner, request, isCurrent) => {
      if (!userRaycastSelection) throw Error('Saved text actions are unavailable')
      const generation = launcherOwnerGeneration
      return presentCommandShortcuts(await userRaycastSelection.removeSavedTextAction(request, () => generation === launcherOwnerGeneration && isCurrent()))
    },
    launcherVisibilityUpdate: async (_owner, request, isCurrent) => {
      if (!userRaycastSelection) throw Error('Launcher visibility is unavailable')
      const generation = launcherOwnerGeneration
      return presentCommandShortcuts(await userRaycastSelection.updateLauncherVisibility(request, () => generation === launcherOwnerGeneration && isCurrent()))
    },
    extensionVisibilityUpdate: async (_owner, request, isCurrent) => {
      if (!userRaycastSelection) throw Error('Extension visibility is unavailable')
      const generation = launcherOwnerGeneration
      return presentCommandShortcuts(await userRaycastSelection.updateExtensionVisibility(request, () => generation === launcherOwnerGeneration && isCurrent()))
    },
    getState: isCurrent => userRaycastState(undefined, isCurrent),
    commandVisibilityUpdate: async (_owner, request, isCurrent) => {
      if (!userRaycastSelection) throw Error('Command visibility is unavailable')
      const generation = launcherOwnerGeneration
      return presentCommandShortcuts(await userRaycastSelection.updateCommandVisibility(request, () => generation === launcherOwnerGeneration && isCurrent()))
    },
    commandAliasUpdate: async (_owner, request, isCurrent) => {
      if (!userRaycastSelection) throw Error('Command nicknames are unavailable')
      const generation = launcherOwnerGeneration
      return presentCommandShortcuts(await userRaycastSelection.updateCommandAlias(request, () => generation === launcherOwnerGeneration && isCurrent()))
    },
    commandShortcutUpdate: async (_owner, request, isCurrent) => {
      if (!userRaycastSelection) throw Error('Command shortcuts are unavailable')
      const generation = launcherOwnerGeneration
      const current = () => generation === launcherOwnerGeneration && isCurrent()
      await userRaycastSelection.updateCommandShortcut(request, current)
      return userRaycastState(undefined, current)
    },
    preferencesTarget: (owner, request) => userRaycastSelection?.hasPreferencesEditor(owner.webContentsId, request) === true,
    preferencesPresented: (owner, request) => {
      if (!userRaycastSelection) throw Error('Extension preferences are unavailable')
      userRaycastSelection.preferencesPresented(owner.webContentsId, request)
    },
    preferencesDismiss: async (owner, request) => {
      if (!userRaycastSelection) throw Error('Extension preferences are unavailable')
      if (userRaycastSelection.dismissPreferences(owner.webContentsId, request.editorId)) await userRaycastSelection.closePreferences(owner.webContentsId)
    },
    preferencesGet: (owner, request) => {
      if (!userRaycastSelection) throw Error('Local extension preferences are unavailable')
      return userRaycastSelection.preferences(request, () => !quitting && BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId), owner.webContentsId)
    },
    preferencesUpdate: async (owner, request) => {
      if (!userRaycastSelection) throw Error('Local extension preferences are unavailable')
      try {
        const result = await userRaycastSelection.updatePreferences(request, () => !quitting && BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId), owner.webContentsId)
        restoreUserRaycastMenus()
        return result
      } finally { syncCommandShortcuts() }
    },
    preferencesPick: (owner, request) => {
      if (!userRaycastSelection) throw Error('Local extension preferences are unavailable')
      const proofCandidate = () => {
        try {
          const candidate = userRaycastCatalog?.installation(request.id).inventory()?.candidate
          return candidate?.command === request.command && candidate.digest === request.digest
            && ['fixtureFile', 'fixtureFolder', 'fixtureApplication'].includes(request.name)
            && isOwnedPreferencePickerProofCandidate(launcherProofMode, candidate) ? candidate : undefined
        } catch { return undefined }
      }
      const proofSelection = (path: string) => isOwnedPreferencePickerProofSelection(launcherProofMode,
        proofCandidate(), app.getPath('userData'), request.name, path)
      const current = () => !quitting && (!trustedRaycastDenyEffectsProofEnabled || proofCandidate() !== undefined)
        && BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed()
          && window.webContents.id === owner.webContentsId && (!trustedRaycastDenyEffectsProofEnabled
            || launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'))
      return userRaycastSelection.pickPreferences(request, owner.webContentsId, current, (kind, isCurrent, signal) => requestUserRaycastPreferenceSelection(kind, {
        signal, isCurrent,
        choose: async options => {
          const window = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId)
          if (!window || !isCurrent() || signal.aborted) throw Error('Preference chooser owner changed')
          const result = await showDesktopOpenDialog(window, options)
          if (trustedRaycastDenyEffectsProofEnabled && !result.canceled
            && (result.filePaths.length !== 1 || !proofSelection(result.filePaths[0]!))) throw Error('Preference picker proof requires its fixed private sample')
          return result
        },
        application: (path, live, signal) => userRaycastApplications.application(path,
          () => live() && (!trustedRaycastDenyEffectsProofEnabled || proofSelection(path)), signal),
      }))
    },
    choose: async owner => {
      if (!userRaycastCatalog || !userRaycastSelection || userRaycastSelection.busy || userRaycast?.busy || userRaycastSourceBusy || quitting) throw new Error('Local extensions are unavailable or busy')
      const window = BrowserWindow.getAllWindows().find(window => window.webContents.id === owner.webContentsId)
      if (!window || window.isDestroyed()) throw new Error('Extension owner is unavailable')
      userRaycastSourceBusy = true
      syncCommandShortcuts()
      try {
        const result = await showDesktopOpenDialog(window, { title: 'Choose a Built Raycast Extension', properties: ['openDirectory', 'dontAddToRecent'] })
        if (result.canceled || result.filePaths.length !== 1 || window.isDestroyed() || quitting) return undefined
        return await userRaycastCatalog.prepare(result.filePaths[0]!)
      } finally { userRaycastSourceBusy = false; syncCommandShortcuts() }
    },
    sourcePrepare: async (_owner, selection) => {
      if (!userRaycastRegistry || userRaycastSelection?.busy || userRaycast?.busy || userRaycastSourceBusy || quitting) throw new Error('Public extensions are unavailable or busy')
      userRaycastSourceBusy = true
      syncCommandShortcuts()
      const controller = new AbortController()
      userRaycastFetchAbort = controller
      const fetching = userRaycastRegistry.prepare(selection.extensionId, selection.command, controller.signal)
      userRaycastFetchDone = fetching.then(() => undefined, () => undefined)
      try { return await fetching }
      finally { userRaycastFetchAbort = undefined; userRaycastFetchDone = undefined; userRaycastSourceBusy = false; syncCommandShortcuts() }
    },
    sourceBuild: async (owner, digest, isCurrent) => {
      if (!userRaycastRegistry || !userRaycastCatalog || userRaycastSelection?.busy || userRaycast?.busy || userRaycastSourceBusy || userRaycastBuildDone || userRaycastBuildOwners.size || userRaycastBuildStorage?.busy || quitting) throw new Error('Public extensions are unavailable or busy')
      const registry = userRaycastRegistry, catalog = userRaycastCatalog, candidate = registry.inspect()
      const window = BrowserWindow.getAllWindows().find(window => window.webContents.id === owner.webContentsId)
      if (!candidate || candidate.digest !== digest || !window || window.isDestroyed()) throw new Error('Review the public source again')
      const contents = window.webContents, frame = contents.mainFrame, url = contents.getURL(), generation = launcherOwnerGeneration
      const controller = new AbortController()
      userRaycastSourceBusy = true
      userRaycastBuildAbort = controller
      const operation = Promise.resolve().then(async () => {
        let tools: UserRaycastBuildToolOwner | undefined, result: UserRaycastStatus | undefined
        const errors: unknown[] = [], remove: Array<() => void> = []
        const abort = () => controller.abort()
        const navigating = (details: { isMainFrame: boolean }) => { if (details.isMainFrame) abort() }
        const assertCurrent = () => {
          let current = false
          try {
            current = !controller.signal.aborted && !quitting && isCurrent() && generation === launcherOwnerGeneration
              && userRaycastRegistry === registry && userRaycastCatalog === catalog && registry.inspect()?.digest === digest
              && !window.isDestroyed() && !contents.isDestroyed() && window.webContents === contents && contents.mainFrame === frame
              && !!frame && contents.getURL() === url && frame.url === url
          } catch { /* Retired documents and unreadable source records cannot continue a build. */ }
          if (!current) throw Error('Public source build was canceled or changed')
          tools?.assertCurrent()
        }
        try {
          assertCurrent()
          window.once('closed', abort); remove.push(() => window.removeListener('closed', abort))
          contents.once('destroyed', abort); remove.push(() => contents.removeListener('destroyed', abort))
          contents.once('render-process-gone', abort); remove.push(() => contents.removeListener('render-process-gone', abort))
          contents.on('did-start-navigation', navigating); remove.push(() => contents.removeListener('did-start-navigation', navigating))
          syncCommandShortcuts()
          const decision = await showDesktopMessageBox(window, {
            title: 'Build a Public Extension', type: 'warning', buttons: ['Build Reviewed Source', 'Cancel'], defaultId: 1, cancelId: 1, signal: controller.signal,
            message: `Download packages and build ${candidate.title}?`,
            detail: `This runs npm with install scripts disabled, then the selected extension's build tool. Package downloads and build tools run using your account; a separate process is not a security sandbox. Building does not approve running the command.\n\nSource: ${candidate.source}\nCommand: ${candidate.command}\nRevision: ${candidate.revision}\nSource SHA-256: ${candidate.digest}`,
          })
          assertCurrent()
          if (decision.response !== 0) throw Error('Public source build was canceled or changed')
          userRaycastBuildWorkspaces ??= createUserRaycastBuildWorkspaceStore({ registryRoot: join(app.getPath('userData'), 'launcher', 'user-raycast-build-workspaces'), temporaryRoot: tmpdir(), ownerPid: process.pid })
          const lease = userRaycastBuildWorkspaces.create({ digest: candidate.digest, command: candidate.command, title: candidate.title })
          tools = createUserRaycastBuildToolOwner({ lease }); userRaycastBuildOwners.add(tools)
          const built = await buildUserRaycastSource({ source: registry.sourceDirectory(digest), candidate, workspace: lease.workspace, tools, nodePath: runtimePaths().nodeBinary, signal: controller.signal })
          assertCurrent()
          await catalog.prepare(built, candidate.command)
          assertCurrent()
          result = await userRaycastState()
          assertCurrent()
        } catch (error) { errors.push(error) }
        finally {
          try { if (tools) { await tools.close(); userRaycastBuildOwners.delete(tools) } } catch (error) { errors.push(error) }
          for (const release of remove.reverse()) { try { release() } catch (error) { errors.push(error) } }
          if (userRaycastBuildAbort === controller) userRaycastBuildAbort = undefined
          if (userRaycastBuildDone === done) userRaycastBuildDone = undefined
          userRaycastSourceBusy = false
          try { syncCommandShortcuts() } catch (error) { errors.push(error) }
        }
        if (errors.length === 1) throw errors[0]
        if (errors.length) throw new AggregateError(errors, 'Public source build could not be completed')
        return result!
      })
      const done = operation.then(() => undefined, () => undefined)
      userRaycastBuildDone = done
      return await operation
    },
    approve: async (owner, digest, isCurrent) => {
      if (!userRaycastCatalog || userRaycastSelection?.busy || userRaycast?.busy || userRaycastSourceBusy || quitting) throw new Error('Local extensions are unavailable or busy')
      const candidate = userRaycastCatalog.pending()
      const window = BrowserWindow.getAllWindows().find(window => window.webContents.id === owner.webContentsId)
      if (!candidate || candidate.digest !== digest || !window || window.isDestroyed()) throw new Error('Review the selected extension again')
      const generation = launcherOwnerGeneration
      const current = () => !quitting && generation === launcherOwnerGeneration && !window.isDestroyed() && isCurrent()
      userRaycastSourceBusy = true
      syncCommandShortcuts()
      try {
        const decision = await showDesktopMessageBox(window, {
          title: 'Approve a Local Extension', type: 'warning', buttons: ['Approve and Install', 'Cancel'], defaultId: 1, cancelId: 1,
          message: `Run ${candidate.title} as a local program?`,
          detail: `This extension can access files, the network, and processes using your account. A separate child process is not a security sandbox. Review its source before approving.\n\nCommand: ${candidate.command}\nSHA-256: ${candidate.digest}`,
        })
        if (decision.response !== 0 || !current() || userRaycastCatalog.pending()?.digest !== digest) throw new Error('Extension approval was canceled or changed')
        await userRaycastCatalog.approve(digest)
        destroyUserRaycastMenu(); restoreUserRaycastMenus()
        await rescan()
        return userRaycastState()
      } finally { userRaycastSourceBusy = false; syncCommandShortcuts() }
    },
    select: async (owner, selection) => {
      if (!userRaycastSelection) throw new Error('Local extensions are unavailable')
      const generation = launcherOwnerGeneration
      const current = () => !quitting && generation === launcherOwnerGeneration && BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId)
      const inventoryRevision = commandShortcutInventoryRevision
      let state: UserRaycastStatus
      try { state = await userRaycastSelection.select(selection, current) }
      catch (error) {
        if (inventoryRevision !== commandShortcutInventoryRevision) {
          try { await rescan(undefined, undefined, 'installed-command-selection-failed') }
          catch (refresh) { throw new AggregateError([error, refresh], 'Extension selection and command refresh failed') }
        }
        throw error
      }
      if (inventoryRevision !== commandShortcutInventoryRevision) await rescan(undefined, undefined, 'installed-command-selection')
      restoreUserRaycastMenus()
      return userRaycastState(state, current)
    },
    mutate: (action, selection, owner, command) => {
      const changing = (async () => {
        if (!userRaycastSelection || !selection || !owner) throw new Error('Local installation selection is unavailable')
        const generation = launcherOwnerGeneration
        const current = () => !quitting && generation === launcherOwnerGeneration && BrowserWindow.getAllWindows().some(window => !window.isDestroyed() && !window.webContents.isDestroyed() && window.webContents.id === owner.webContentsId)
        let state: UserRaycastStatus
        try { state = await userRaycastSelection.mutate(action, selection, current, command) }
        finally { if (!userRaycastSelection.busy && !userRaycastSourceBusy) restoreUserRaycastMenus() }
        await rescan()
        return userRaycastState(state, current)
      })()
      userRaycastMutationReady = Promise.allSettled([userRaycastMutationReady, changing]).then(() => undefined)
      return changing
    },
    open: async (owner, request) => {
      if (!userRaycast || !userRaycastSelection || userRaycastSelection.busy || userRaycastSourceBusy) throw new Error('Local extensions are unavailable or busy')
      if (userRaycast.menuActive && userRaycastSelection.install.status().mode === 'menu-bar') { if (request) throw new Error('The menu command is already active. Disable it before changing its inputs.'); return }
      await userRaycast.start(owner, request ? { arguments: request.arguments } : undefined, request?.digest)
    },
    send: (owner, event) => { if (!userRaycast) throw new Error('Local extension is unavailable'); return userRaycast.send(owner, event) },
    close: async owner => { userRaycastSelection?.dismissPreferences(owner.webContentsId); await Promise.all([userRaycastSelection?.closePreferences(owner.webContentsId), userRaycast?.closeOwner(owner)]) },
  })
  const disposeWindowIpc = registerLauncherWindowIpcHandlers({
    controller: nextController,
    getTheme: () => launcherThemeProjector.get(),
    guard: launcherGuard,
    ipcMain,
    openSettings: openWorkbenchSettings,
  })
  let disposeSearchIpc: LauncherSearchIpcRegistration | undefined, disposeShortcutIpc: (() => void) | undefined
  const disposeLauncherIpc = (): void => {
    const errors: unknown[] = []
    for (const dispose of [disposeShortcutIpc, disposeSearchIpc, disposeTrustedRaycast, disposeUserRaycast, disposeWindowIpc]) {
      try { dispose?.() } catch (error) { errors.push(error) }
    }
    if (errors.length) throw new AggregateError(errors, 'Launcher IPC cleanup could not be confirmed')
  }
  try {
    const searchIpc = registerLauncherIpcHandlers({
      actions,
      guard: launcherGuard,
      ipcMain,
      onPublished: (owner, resultSetId, items) => launcherResultImages?.observe(owner, resultSetId, items),
      allowPublication: owner => !commandShortcutIntents?.ownsFrame(owner),
      commandInfo: input => {
        const record = actions.inspect(input)
        return record.handlerKey === USER_RAYCAST_SHORTCUT_HANDLER ? commandShortcutIntents!.info(record) : userRaycastSearch.inspect(record)
      },
      search: async (searchTerm) => {
        await launcherOwnerReady
        // A command or management view can close after its write while search indexing is still pending.
        let mutation: Promise<void>
        do { mutation = userRaycastMutationReady; await mutation }
        while (mutation !== userRaycastMutationReady)
        const surface = launcherSurfaceSettings()
        return await coreSearch.search(searchTerm, {
          fuzziness: surface.fuzziness,
          maxSearchResultItems: surface.maxSearchResultItems,
          searchEngineId: surface.searchEngineId,
        })
      },
      surface: {
        getLocalExtensionSettings: launcherLocalExtensionSettings,
        getSettings: launcherSurfaceSettings,
        recordSearch: async query => await runLauncherSettingsOperation(async () => await recordLauncherSearch(query), { mutation: true }),
      },
    })
    disposeSearchIpc = searchIpc
    const prepareCommandShortcutOwner = async (openingCurrent: () => boolean): Promise<LauncherCommandShortcutOwner> => {
      const check = (current: () => boolean) => { if (!current()) throw Error('Command shortcut window changed') }
      const resolutionGeneration = launcherOwnerGeneration
      const resolving = () => openingCurrent() && resolutionGeneration === launcherOwnerGeneration
      check(resolving)
      await launcherOwnerReady
      check(resolving)
      const existing = BrowserWindow.getAllWindows().find(window => !window.isDestroyed() && !window.webContents.isDestroyed()
        && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher')
      const preparing = () => openingCurrent() && (existing === undefined || resolutionGeneration === launcherOwnerGeneration)
      const prepared = await nextController.prepare(preparing)
      check(preparing)
      const window = BrowserWindow.getAllWindows().find(window => window === prepared && !window.isDestroyed() && !window.webContents.isDestroyed()
        && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher')
      if (!window || (existing ? window !== existing : launcherOwnerGeneration > resolutionGeneration + 1)) throw Error('Command shortcut window changed')
      const generation = launcherOwnerGeneration, contents = window.webContents, frame = contents.mainFrame, url = contents.getURL()
      // This document lease deliberately outlives the native callback's opening promise.
      const current = () => !quitting && generation === launcherOwnerGeneration && !window.isDestroyed() && !contents.isDestroyed()
        && window.webContents === contents && contents.mainFrame === frame && contents.getURL() === url && frame.url === url
        && contents.session === launcherSession && urlPolicy.isAllowed('launcher', url)
        && launcherWindowRegistry.roleOf(window as unknown as LauncherRegistryWindow) === 'launcher'
      await launcherOwnerReady
      check(() => openingCurrent() && current())
      return Object.freeze({
        owner: Object.freeze({ role: 'launcher' as const, webContentsId: contents.id }), isCurrent: current, isVisible: () => current() && window.isVisible(),
        show: async isCurrent => { await nextController.show(() => current() && isCurrent(), { focusSearch: false }) },
        captureOrigin: async isCurrent => {
          check(() => current() && isCurrent())
          if (!window.isVisible() || !window.isFocused()) await captureCommandOrigin()
          check(() => current() && isCurrent())
        },
        send: event => { check(current); contents.send(LAUNCHER_COMMAND_SHORTCUT_IPC.view, event) },
      })
    }
    commandShortcutRegistrations = createLauncherCommandShortcutRegistrations({
      globalShortcut: {
        isRegistered: accelerator => globalShortcut.isRegistered(accelerator),
        register: (accelerator, callback) => commandShortcutsAvailable()
          && canRegisterMacCommandShortcut(join(trustedCandidateRoot, 'user-raycast', 'menu-native.node'), accelerator)
          && globalShortcut.register(accelerator, callback),
        unregister: accelerator => globalShortcut.unregister(accelerator),
      },
      execute: async (binding, isCurrent, signal) => { await commandShortcutIntents!.open(binding, isCurrent, signal) },
      onError: () => appendLog('desktop', 'This command shortcut could not be opened. Review Extensions and try again.'),
    })
    commandShortcutRecording = createLauncherCommandShortcutRecording({
      isAvailable: commandShortcutsAvailable,
      prepare: async (request, isPreparing, signal) => {
        if (!userRaycastSelection || signal.aborted || !isPreparing()) throw Error('Recording selection changed')
        const revision = commandShortcutRecordingIndexRevision
        const target = userRaycastSelection.prepareCommandShortcutRecording(request, isPreparing)
        return () => {
          if (!target() || !commandShortcutsAvailable() || revision !== commandShortcutRecordingIndexRevision) return false
          const shortcuts = snapshotLauncherCommandShortcuts(repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []))
          return !!shortcuts && (shortcuts.find(row => row.installationId === request.id && row.command === request.command)?.accelerator ?? '') === request.previousAccelerator
        }
      },
      pauseRoot: paused => nextController.setShortcutPaused(paused),
      pauseCommands: paused => { if (!commandShortcutRegistrations) throw Error('Command shortcuts are unavailable'); commandShortcutRegistrations.setPaused(paused) },
      nonce: () => randomBytes(16).toString('hex'), now: Date.now,
      schedule: (run, delay) => { const timer = setTimeout(run, delay); timer.unref(); return () => clearTimeout(timer) },
      onError: () => appendLog('desktop', 'Shortcut recording cleanup could not be confirmed.'),
    })
    commandShortcutIntents = createLauncherCommandShortcutIntents({
      actions, captureBinding: value => commandShortcutRegistrations!.captureBinding(value),
      prepareTarget: async (binding, isCurrent) => {
        const target = await userRaycastSearch.prepareShortcut(binding, isCurrent)
        if (!isCurrent()) throw Error('Command shortcut changed')
        return Object.freeze({ ...target, item: coreSearch.projectExtensionResultImages([target.item])[0]! })
      },
      resolve: userRaycastSearch.resolve,
      onPublished: (owner, resultSetId, items) => launcherResultImages?.observe(owner, resultSetId, items),
      prepareOwner: prepareCommandShortcutOwner, supersedeSearch: owner => searchIpc.supersedeSearch(owner), isAvailable: commandShortcutsAvailable,
      onError: () => appendLog('desktop', 'Command shortcut cleanup could not be confirmed.'),
    })
    disposeShortcutIpc = registerLauncherCommandShortcutIpc({
      guard: launcherGuard, ipcMain, refresh: (owner, request) => commandShortcutIntents!.refresh(owner, request),
      dismiss: (owner, request) => commandShortcutIntents!.dismiss(owner, request),
    })
    syncCommandShortcuts()
    launcherIpcDisposer = disposeLauncherIpc
  } catch (error) {
    try { disposeLauncherIpc() } catch (cleanup) { throw new AggregateError([error, cleanup], 'Launcher IPC initialization and cleanup failed') }
    throw error
  }
  workbenchLauncherIpcDisposer = registerWorkbenchLauncherIpcHandlers({
    extensionSettings,
    assertTrustedMainIpc: event => { assertTrustedMainIpc(event as Electron.IpcMainInvokeEvent) },
    controller: nextController,
    ipcMain,
    settings: {
      exportSettings: async () => await runLauncherSettingsOperation(exportLauncherSettings),
      getSnapshot: launcherSettingsSnapshot,
      importSettings: async () => {
        const result = await runLauncherSettingsOperation(
          () => runLauncherMutation('launcher-settings-import', signal => importLauncherSettings(signal)),
          { blockMutationsAfterSuccess: true, mutation: true },
        )
        if (!result.canceled) await queueSecureRelaunch('launcher-settings-import')
        return result
      },
      resetSettings: async () => {
        const result = await runLauncherSettingsOperation(
          () => runLauncherMutation('launcher-settings-reset', signal => resetLauncherSettings(signal)),
          { blockMutationsAfterSuccess: true, mutation: true },
        )
        if (!result.canceled) await queueSecureRelaunch('launcher-settings-reset')
        return result
      },
      revokeCustomBrowser: async () => await runLauncherSettingsOperation(
        () => runLauncherMutation('launcher-custom-browser-revoke', signal => revokeCustomLauncherBrowser(signal)),
        { mutation: true },
      ),
      revokeExternalSettings: async () => await runLauncherSettingsOperation(
        () => runLauncherMutation('launcher-external-settings-revoke', signal => revokeExternalLauncherSettings(signal)),
        { mutation: true },
      ),
      selectCustomBrowser: async () => await runLauncherSettingsOperation(
        () => runLauncherMutation('launcher-custom-browser-select', signal => selectCustomLauncherBrowser(signal)),
        { mutation: true },
      ),
      selectExternalSettings: async () => {
        const result = await runLauncherSettingsOperation(
          () => runLauncherMutation('launcher-external-settings-select', signal => selectExternalLauncherSettings(signal)),
          { blockMutationsAfterSuccess: true, mutation: true },
        )
        if (!result.canceled) await queueSecureRelaunch('launcher-settings-import')
        return result
      },
      updateSetting: async (key, value) => await runLauncherSettingsOperation(
        () => runLauncherMutation('launcher-setting-update', async signal => {
          await requireLauncherPersistence().updateSetting(key, value, signal)
          assertLauncherSignal(signal)
          launcherPersistentSetsSync?.()
          await launcherLifecycle?.sync()
          assertLauncherSignal(signal)
          return settingsOperation()
        }, {
          invalidate: launcherSettingRequiresProviderRescan(key),
          rescan: launcherSettingRequiresProviderRescan(key),
        }),
        { mutation: true },
      ),
    },
    onRouteReady: event => {
      const sender = (event as Electron.IpcMainInvokeEvent).sender
      if (sender !== mainWindow?.webContents) throw new Error('Desktop route readiness sender is unavailable')
      const window = mainWindow
      if (window === undefined || window.isDestroyed()) throw new Error('Desktop workbench is unavailable')
      markWorkbenchReady(window)
    },
    syncLocale: (event, locale) => {
      const sender = (event as Electron.IpcMainInvokeEvent).sender
      const window = mainWindow
      if (window === undefined || window.isDestroyed()
        || sender !== window.webContents
        || !workbenchRouteDelivery.isReady(window)
        || workbenchReadyGeneration !== workbenchGeneration) {
        throw new Error('Desktop locale sync is unavailable while the workbench is navigating')
      }
      launcherLocale = locale
      nextController.sendLocale(locale)
      return Object.freeze({ ok: true as const })
    },
    syncTheme: (event, source) => {
      const sender = (event as Electron.IpcMainInvokeEvent).sender
      const window = mainWindow
      if (window === undefined || window.isDestroyed()
        || sender !== window.webContents
        || !workbenchRouteDelivery.isReady(window)
        || workbenchReadyGeneration !== workbenchGeneration) {
        throw new Error('Desktop theme sync is unavailable while the workbench is navigating')
      }
      const projection = launcherThemeProjector.update(source)
      broadcastLauncherTheme(projection)
      return Object.freeze({ ok: true as const })
    },
  })
  nextController.registerShortcut()
}

async function initializeLauncherLifecycle(): Promise<void> {
  if (launcherLifecycle !== undefined) return
  const repository = requireLauncherPersistence()
  initializeLauncherTray()
  const overlay = launcherController
  if (overlay === undefined) throw new Error('TockLauncher overlay is not initialized')
  launcherLifecycle = new LauncherLifecycleController({
    getSetting: (key, fallback) => {
      const context = launcherDefaultContext()
      const resolved = resolveLauncherSettingDefault(key, context)
      return repository.getSetting(key, resolved === undefined ? fallback : resolved)
    },
    openWorkbenchSettings,
    overlay,
    queue: launcherToggleQueue,
    queueSecureRelaunch,
    requestSecureQuit: reason => { void requestInteractiveQuit(reason) },
    rescan: async signal => {
      assertLauncherSignal(signal)
      return await launcherRescan?.(undefined, signal, 'launcher-self-invalidation')
    },
    setDockVisible: setLauncherDockVisible,
    setTrayVisible: setLauncherTrayVisible,
    updateSetting: async (key, value, signal) => {
      const needsRescan = key === 'general.hotkey.enabled'
      assertLauncherSignal(signal)
      if (needsRescan) invalidateAllLauncherProviders('launcher-self-invalidation', undefined, signal)
      try {
        await repository.updateSetting(key, value, signal)
        assertLauncherSignal(signal)
        launcherPersistentSetsSync?.()
        await launcherLifecycle?.sync()
        assertLauncherSignal(signal)
        if (needsRescan) await launcherRescan?.(undefined, signal, 'launcher-self-invalidation')
        assertLauncherSignal(signal)
      } catch (reason) {
        if (needsRescan) {
          try { await launcherRescan?.(undefined, signal, 'launcher-self-invalidation') } catch { /* retain the original mutation error */ }
        }
        throw reason
      }
    },
  })
  try {
    await launcherLifecycle.sync()
  } catch (error) {
    appendLog('desktop', `failed to initialize launcher lifecycle: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function queueCurrentWorkbenchRoute(window: BrowserWindow): void {
  try {
    workbenchRouteDelivery.deliver(window, { destination: currentWorkbenchDestination })
  } catch (error) {
    appendLog('desktop', `failed to queue current workbench route: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function invalidateWorkbenchReadiness(window: BrowserWindow | undefined = mainWindow): void {
  if (window === undefined || window.isDestroyed()) return
  workbenchGeneration += 1
  workbenchReadyGeneration = -1
  workbenchRouteDelivery.markUnready(window)
  workbenchCommandDelivery.markUnready(window)
  queueCurrentWorkbenchRoute(window)
}

function markWorkbenchReady(window: BrowserWindow): void {
  if (window !== mainWindow || window.isDestroyed()) return
  try {
    workbenchRouteDelivery.markReady(window)
    workbenchCommandDelivery.markReady(window)
  } catch (error) {
    workbenchRouteDelivery.markUnready(window)
    workbenchCommandDelivery.markUnready(window)
    queueCurrentWorkbenchRoute(window)
    throw error
  }
  workbenchReadyGeneration = workbenchGeneration
  void launcherLifecycle?.markReady().catch(error => {
    appendLog('desktop', `failed to mark launcher ready: ${error instanceof Error ? error.message : String(error)}`)
  })
}

function assignMainWindow(window: BrowserWindow): BrowserWindow {
  workbenchGeneration += 1
  workbenchReadyGeneration = -1
  mainWindow = window
  workbenchRouteDelivery.markUnready(window)
  workbenchCommandDelivery.markUnready(window)
  const pendingRoute = routeBeforeWorkbenchWindow ?? { destination: currentWorkbenchDestination }
  routeBeforeWorkbenchWindow = undefined
  workbenchRouteDelivery.deliver(window, pendingRoute)
  const pending = commandsBeforeWorkbenchWindow.splice(0)
  for (const command of pending) workbenchCommandDelivery.deliver(window, command)
  return window
}

function activateWorkbench(): void {
  if (mainWindow === undefined || mainWindow.isDestroyed()) {
    if (runtimeUrl === undefined) {
      void showSplash({ error: true, message: 'TockTeam 未运行，请从“DSH”菜单重新启动。' })
      return
    }
    const window = assignMainWindow(createWindow())
    void window.loadURL(runtimeUrl.href).then(flushQueuedOpenRequests).catch(error => {
      appendLog('desktop', `failed to activate workbench: ${error instanceof Error ? error.message : String(error)}`)
    })
    return
  }
  if (launcherHiddenVisualProofEnabled) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function dispatchWorkbenchRoute(route: LauncherWorkbenchRoute): void {
  const parsedRoute = parseLauncherWorkbenchRoute(route)
  currentWorkbenchDestination = parsedRoute.destination
  if (runtimeUrl === undefined) throw new Error('TockTeam workbench is not on an active runtime page')
  if (mainWindow !== undefined && !mainWindow.isDestroyed() && !isEligibleDesktopRevealWindow()) {
    throw new Error('TockTeam workbench is not on an active runtime page')
  }
  const target = dispatchLauncherRouteToWorkbench({
    createWorkbench: () => {
      if (runtimeUrl === undefined) throw new Error('TockTeam runtime is unavailable')
      const window = assignMainWindow(createWindow())
      void window.loadURL(runtimeUrl.href).catch(error => {
        appendLog('desktop', `failed to load workbench route: ${error instanceof Error ? error.message : String(error)}`)
      })
      return window
    },
    destination: parsedRoute.destination,
    send: (window: BrowserWindow, nextRoute: LauncherWorkbenchRoute) => { workbenchRouteDelivery.deliver(window, nextRoute) },
    workbenchWindow: mainWindow,
  })
  if (mainWindow !== target) assignMainWindow(target)
}

async function ensureWorkbenchWindow(): Promise<void> {
  if (runtimeUrl === undefined) throw new Error('TockTeam workbench is unavailable')
  const current = mainWindow
  const window = current === undefined || current.isDestroyed()
    ? assignMainWindow(createWindow())
    : current
  if (!isEligibleDesktopRevealWindow()) await window.loadURL(runtimeUrl.href)
  if (launcherHiddenVisualProofEnabled) return
  if (window.isMinimized()) window.restore()
  window.show()
  window.focus()
}

async function openWorkbenchSettings(extensionId?: LauncherExtensionId): Promise<void> {
  await ensureWorkbenchWindow()
  dispatchWorkbenchRoute({ destination: 'tockcoder' })
  sendCommand({ section: 'tocklauncher', ...(extensionId === undefined ? {} : { extensionId }), type: 'show-settings' })
}

function settingsOperation(canceled = false): Readonly<{ canceled?: boolean; ok: true }> {
  return canceled ? Object.freeze({ canceled: true, ok: true as const }) : Object.freeze({ ok: true as const })
}

async function launcherOpenDialog(options: Electron.OpenDialogOptions): Promise<string | undefined> {
  assertDesktopPresentationAllowed()
  if (launcherBrowserFixtureEnabled && options.title === 'Choose TockLauncher Custom Browser') {
    launcherBrowserFixtureMarker.picker += 1
    writeLauncherBrowserFixtureMarker()
    return launcherBrowserFixturePath()
  }
  const owner = mainWindow
  const result = owner === undefined || owner.isDestroyed()
    ? await showDesktopOpenDialog(options)
    : await showDesktopOpenDialog(owner, options)
  return result.canceled ? undefined : result.filePaths[0]
}

async function launcherSaveDialog(options: Electron.SaveDialogOptions): Promise<string | undefined> {
  assertDesktopPresentationAllowed()
  const owner = mainWindow
  const result = owner === undefined || owner.isDestroyed()
    ? await showDesktopSaveDialog(options)
    : await showDesktopSaveDialog(owner, options)
  return result.canceled ? undefined : result.filePath
}

function launcherPlatformPathExtension(): 'app' | 'exe' {
  if (process.platform === 'darwin') return 'app'
  if (process.platform === 'win32') return 'exe'
  if (process.platform === 'linux') throw new Error('Custom browsers are not supported on Linux')
  throw new Error('Unsupported TockLauncher platform')
}

async function importLauncherSettings(signal?: AbortSignal): Promise<Readonly<{ canceled?: boolean; ok: true }>> {
  const filePath = await launcherOpenDialog({
    properties: ['openFile'],
    title: 'Import TockLauncher Settings',
    filters: [{ name: 'JSON', extensions: ['json'] }],
  })
  assertLauncherSignal(signal)
  if (filePath === undefined) return settingsOperation(true)
  await requireLauncherPersistence().importSettingsFromPath(filePath, signal)
  assertLauncherSignal(signal)
  launcherPersistentSetsSync?.()
  await launcherLifecycle?.sync()
  assertLauncherSignal(signal)
  return settingsOperation()
}

async function exportLauncherSettings(): Promise<Readonly<{ canceled?: boolean; ok: true }>> {
  const filePath = await launcherSaveDialog({
    title: 'Export TockLauncher Settings',
    defaultPath: join(app.getPath('documents'), 'tocklauncher-settings.json'),
    filters: [{ name: 'JSON', extensions: ['json'] }],
  })
  if (filePath === undefined) return settingsOperation(true)
  await requireLauncherPersistence().exportSettingsToPath(filePath)
  return settingsOperation()
}

async function resetLauncherSettings(signal?: AbortSignal): Promise<Readonly<{ canceled?: boolean; ok: true }>> {
  const repository = requireLauncherPersistence()
  if (repository.snapshot().settingsSource === 'external' && !repository.externalWriteAvailable) {
    throw new Error('TockLauncher external settings writes are unavailable on this platform')
  }
  assertLauncherSignal(signal)
  await launcherCustomBrowser?.revoke(signal)
  await repository.resetSettings(signal)
  launcherCore?.replaceRanking(repository.readRanking())
  assertLauncherSignal(signal)
  launcherPersistentSetsSync?.()
  await launcherLifecycle?.sync()
  assertLauncherSignal(signal)
  return settingsOperation()
}

async function selectExternalLauncherSettings(signal?: AbortSignal): Promise<Readonly<{ canceled?: boolean; ok: true }>> {
  const filePath = await launcherOpenDialog({ properties: ['openFile'], title: 'Choose External TockLauncher Settings' })
  assertLauncherSignal(signal)
  if (filePath === undefined) return settingsOperation(true)
  await requireLauncherPersistence().grantExternalSettingsFile(filePath, signal)
  assertLauncherSignal(signal)
  launcherPersistentSetsSync?.()
  await launcherLifecycle?.sync()
  assertLauncherSignal(signal)
  return settingsOperation()
}

async function selectCustomLauncherBrowser(signal?: AbortSignal): Promise<Readonly<{ canceled?: boolean; ok: true }>> {
  if (process.platform === 'linux') throw new Error('Custom browsers are not supported on Linux')
  const extension = launcherPlatformPathExtension()
  const filePath = await launcherOpenDialog({
    properties: ['openFile'],
    title: 'Choose TockLauncher Custom Browser',
    filters: [{ name: extension === 'app' ? 'Browser applications' : 'Browser executables', extensions: [extension] }],
  })
  assertLauncherSignal(signal)
  if (filePath === undefined) return settingsOperation(true)
  await launcherCustomBrowser?.select(filePath, signal)
  assertLauncherSignal(signal)
  return settingsOperation()
}

async function revokeExternalLauncherSettings(signal?: AbortSignal): Promise<Readonly<{ canceled?: boolean; ok: true }>> {
  assertLauncherSignal(signal)
  await requireLauncherPersistence().revokeExternalSettingsFile(signal)
  assertLauncherSignal(signal)
  launcherPersistentSetsSync?.()
  await launcherLifecycle?.sync()
  assertLauncherSignal(signal)
  return settingsOperation()
}

async function revokeCustomLauncherBrowser(signal?: AbortSignal): Promise<Readonly<{ canceled?: boolean; ok: true }>> {
  assertLauncherSignal(signal)
  await launcherCustomBrowser?.revoke(signal)
  assertLauncherSignal(signal)
  return settingsOperation()
}

function transferWorkbenchIntent(window: BrowserWindow): void {
  const pendingRoute = workbenchRouteDelivery.takePending(window)
  routeBeforeWorkbenchWindow = pendingRoute ?? { destination: currentWorkbenchDestination }
  commandsBeforeWorkbenchWindow.push(...workbenchCommandDelivery.takePending(window))
  workbenchRouteDelivery.clear(window)
  workbenchCommandDelivery.clear(window)
}

let workbenchRendererRecovery: Promise<void> | undefined

function replaceWorkbenchAfterRendererFailure(window: BrowserWindow): void {
  if (mainWindow === window) {
    transferWorkbenchIntent(window)
    mainWindow = undefined
  }
  if (!window.isDestroyed()) {
    try { window.destroy() } catch { /* renderer failure cleanup is best effort */ }
  }
  if (quitting || transitioning || runtimeUrl === undefined) return
  const replacement = assignMainWindow(createWindow())
  const url = runtimeUrl
  void replacement.loadURL(url.href).then(flushQueuedOpenRequests).catch(error => {
    appendLog('desktop', `failed to replace crashed workbench: ${error instanceof Error ? error.message : String(error)}`)
  })
}

function recoverWorkbenchRenderer(window: BrowserWindow): void {
  if (quitting || transitioning || runtimeUrl === undefined || workbenchRendererRecovery !== undefined) return
  const url = runtimeUrl.href
  const recovery = (async (): Promise<void> => {
    if (mainWindow === window && !window.isDestroyed()) {
      try {
        await window.loadURL(url)
        return
      } catch (error) {
        appendLog('desktop', `failed to reload crashed workbench: ${error instanceof Error ? error.message : String(error)}`)
      }
    }
    replaceWorkbenchAfterRendererFailure(window)
  })()
  const tracked = recovery.finally(() => {
    if (workbenchRendererRecovery === tracked) workbenchRendererRecovery = undefined
  })
  workbenchRendererRecovery = tracked
  void tracked.catch(error => {
    appendLog('desktop', `workbench renderer recovery failed: ${error instanceof Error ? error.message : String(error)}`)
  })
}

function createWindow(options: { preview?: boolean; title?: string } = {}): BrowserWindow {
  const icon = windowIconPath()
  const displays = screen.getAllDisplays()
  const primaryDisplay = screen.getPrimaryDisplay()
  const targetDisplay = displays.find(display => display.internal === false)
    ?? displays.find(display => display.id !== primaryDisplay.id)
    ?? primaryDisplay
  const defaultBackgroundColor = nativeTheme.shouldUseDarkColors ? '#202020' : '#f7f7f5'
  const window = new BrowserWindow({
    x: targetDisplay.bounds.x,
    y: targetDisplay.bounds.y,
    width: options.preview === true ? 1160 : 1280,
    height: options.preview === true ? 760 : 840,
    minWidth: 900,
    minHeight: 620,
    focusable: !launcherInactiveVisualProofEnabled,
    show: false,
    ...(launcherHiddenVisualProofEnabled ? { fullscreenable: false, maximizable: false } : {}),
    title: options.title ?? PRODUCT_NAME,
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hidden' as const, trafficLightPosition: { x: 16, y: 12 } }
      : {}),
    ...(icon === undefined ? {} : { icon }),
    backgroundColor: defaultBackgroundColor,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: true,
      webviewTag: true,
    },
  })
  const windowId = String(window.webContents.id)
  window.webContents.setZoomFactor(DEFAULT_UI_ZOOM_FACTOR)
  if (!launcherHiddenVisualProofEnabled) {
    if (options.preview !== true && !launcherInactiveVisualProofEnabled) window.maximize()
  }
  window.once('ready-to-show', () => {
    if (launcherHiddenVisualProofEnabled) return
    if (launcherInactiveVisualProofEnabled) window.showInactive()
    else window.show()
  })
  window.on('close', event => {
    if (options.preview === true || !shouldCloseToTray({
      platform: process.platform,
      quitting,
      trayVisible: launcherTrayOwner?.isVisible() === true,
    })) return
    event.preventDefault()
    window.hide()
    if (!closeToTrayNoticeShown && Notification.isSupported()) {
      closeToTrayNoticeShown = true
      new Notification({
        body: 'TockTeam is still running in the tray.',
        title: PRODUCT_NAME,
      }).show()
    }
  })
  window.on('closed', () => {
    if (mainWindow === window) {
      launcherController?.destroyWindow()
      desktopCallerAuthorizations.revokeWindow(windowId)
      const pendingRoute = workbenchRouteDelivery.takePending(window)
      routeBeforeWorkbenchWindow = pendingRoute ?? { destination: currentWorkbenchDestination }
      commandsBeforeWorkbenchWindow.push(...workbenchCommandDelivery.takePending(window))
      workbenchRouteDelivery.clear(window)
      workbenchCommandDelivery.clear(window)
      resetTockTutorTheme(window)
      mainWindow = undefined
    }
    if (previewWindow === window) {
      previewWindow = undefined
      previewUrl = undefined
      previewOrigin = undefined
      previewIdentity = undefined
      const supervisor = previewRuntime
      previewRuntime = undefined
      void supervisor?.stop().catch((error: unknown) => {
        appendLog('desktop', `failed to stop closed preview runtime: ${error instanceof Error ? error.message : String(error)}`)
      })
    }
  })
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (!launcherHiddenVisualProofEnabled && (url.startsWith('https:') || url.startsWith('http:'))) void openDesktopExternal(url)
    return { action: 'deny' }
  })
  window.webContents.on('will-attach-webview', (event, webPreferences, params) => {
    const webClipGuest = isWebClipPartition(params.partition)
    if (webClipGuest
      ? params.src !== undefined && params.src !== '' && params.src !== 'about:blank'
      : !isAllowedBrowserNavigation(params.src ?? 'about:blank', runtimeOrigin, previewOrigin)) {
      event.preventDefault()
      return
    }
    delete webPreferences.preload
    webPreferences.nodeIntegration = false
    webPreferences.nodeIntegrationInSubFrames = false
    webPreferences.contextIsolation = true
    webPreferences.sandbox = true
    webPreferences.webSecurity = true
    webPreferences.allowRunningInsecureContent = false
    if (webClipGuest) {
      webClipSessions.add(session.fromPartition(params.partition ?? ''))
      webPreferences.additionalArguments = [
        ...(webPreferences.additionalArguments ?? []),
        WEB_CLIP_GUEST_ARGUMENT,
      ]
      webPreferences.disableDialogs = true
      webPreferences.javascript = false
      webPreferences.navigateOnDragDrop = false
      webPreferences.spellcheck = false
      webPreferences.webviewTag = false
    }
  })
  window.webContents.on('did-attach-webview', (_event, contents) => {
    if (webClipSessions.has(contents.session)) {
      configureWebClipGuest(window.webContents, contents)
      return
    }
    contents.setWindowOpenHandler(({ url }) => {
      if (!launcherHiddenVisualProofEnabled && (url.startsWith('https:') || url.startsWith('http:'))) void openDesktopExternal(url)
      return { action: 'deny' }
    })
    contents.on('will-navigate', (event, url) => {
      if (isAllowedBrowserNavigation(url, runtimeOrigin, previewOrigin)) return
      event.preventDefault()
    })
  })
  window.webContents.on('did-finish-load', () => {
    if (mainWindow !== window || runtimeOrigin === undefined) return
    if (originOf(window.webContents.getURL()) !== runtimeOrigin) return
    markWorkbenchReady(window)
  })
  window.webContents.on('did-start-navigation', (_event, _url, inPlace, isMainFrame) => {
    if (isMainFrame) {
      desktopCallerAuthorizations.revokeWindow(windowId)
      if (!inPlace && mainWindow === window) {
        invalidateWorkbenchReadiness(window)
        resetTockTutorTheme(window)
      }
    }
  })
  window.webContents.on('render-process-gone', () => {
    desktopCallerAuthorizations.revokeWindow(windowId)
    if (mainWindow !== window) return
    invalidateWorkbenchReadiness(window)
    resetTockTutorTheme(window)
    recoverWorkbenchRenderer(window)
  })
  window.webContents.on('will-navigate', (event, url) => {
    const allowedOrigin = options.preview === true ? previewOrigin : runtimeOrigin
    if (isAllowedRuntimeNavigation(url, allowedOrigin, splashPath)) return
    event.preventDefault()
    if (!launcherHiddenVisualProofEnabled && (url.startsWith('https:') || url.startsWith('http:'))) void openDesktopExternal(url)
  })
  return window
}

async function showSplash(options: { detail?: string; error?: boolean; message?: string } = {}): Promise<void> {
  if (mainWindow === undefined || mainWindow.isDestroyed()) assignMainWindow(createWindow())
  const query: Record<string, string> = {}
  if (options.error === true) query.state = 'error'
  if (options.message !== undefined) query.message = options.message
  if (options.detail !== undefined) query.detail = options.detail.slice(0, 4_000)
  const window = mainWindow
  if (window === undefined || window.isDestroyed()) throw new Error('TockTeam workbench is unavailable')
  await window.loadFile(splashPath, { query })
}

function sendCommand(command: DesktopCommand): boolean {
  const window = mainWindow
  if (window === undefined || window.isDestroyed()) {
    if (commandsBeforeWorkbenchWindow.length >= 128) {
      appendLog('desktop', 'workbench command queue is full')
      return false
    }
    commandsBeforeWorkbenchWindow.push(command)
    return true
  }
  try {
    workbenchCommandDelivery.deliver(window, command)
    return true
  } catch (error) {
    appendLog('desktop', `failed to queue workbench command: ${error instanceof Error ? error.message : String(error)}`)
    // Delivery requeues an unsent command before throwing; only capacity
    // failures remain caller-owned for a later retry.
    return !(error instanceof Error && error.message === 'Workbench command queue is full')
  }
}

function normalizeWorkspacePaths(paths: readonly string[]): string[] {
  const normalized: string[] = []
  for (const candidate of paths) {
    if (!existsSync(candidate)) continue
    const absolute = resolve(candidate)
    const target = statSync(absolute).isDirectory() ? absolute : dirname(absolute)
    if (!normalized.includes(target)) normalized.push(target)
  }
  return normalized
}

function browserDispatchEvent(
  event: DesktopDispatchEvent,
  deliveryId: string,
): import('./contracts.ts').TockTutorDesktopDispatchEvent {
  return event.kind === 'quick-action'
    ? {
        action: event.action,
        deliveryId,
        kind: event.kind,
        operationId: event.identity.operationId,
      }
    : {
        deliveryId,
        kind: event.kind,
        operationId: event.identity.operationId,
        request: event.request,
      }
}

function flushQueuedProtocols(): void {
  const pending = queuedProtocolUrls
  queuedProtocolUrls = []
  for (let index = 0; index < pending.length; index += 1) {
    if (desktopDispatchChannel.publishProtocol(pending[index]!)) continue
    queuedProtocolUrls.push(...pending.slice(index))
    break
  }
}

function flushQueuedPaths(): void {
  const paths = normalizeWorkspacePaths(queuedPaths)
  if (paths.length === 0) {
    queuedPaths = []
    return
  }
  if (sendCommand({ type: 'open-paths', paths })) queuedPaths = []
}

function flushQueuedOpenRequests(): void {
  flushQueuedPaths()
  flushQueuedProtocols()
  void userRaycastLinks.flush()
}

let runtimeStopPromise: Promise<void> | undefined
let runtimeCookieCleanup = Promise.resolve()

async function prepareRuntimeBrowserCookies(): Promise<void> {
  // Main and preview share this cookie jar. Serialize cleanup before either exchanges its launch token.
  const cleanup = runtimeCookieCleanup.then(async () => {
    const removed = await pruneRuntimeBrowserCookies(session.defaultSession.cookies, [runtimeUrl, previewUrl].filter(url => url !== undefined))
    if (removed > 0) appendLog('desktop', `Retired ${String(removed)} stale runtime cookies`)
  })
  runtimeCookieCleanup = cleanup.catch(() => {})
  await cleanup
}

async function stopRuntimeAndChannels(options: Readonly<{ skipStartWait?: boolean }> = {}): Promise<void> {
  invalidateAllLauncherProviders('launcher-runtime-relaunch')
  await launcherWorkflow?.waitForIdle()
  const pendingStart = runtimeStartGate.pending
  runtimeStartGate.invalidate()
  invalidateWorkbenchReadiness()
  if (runtimeStopPromise !== undefined) {
    if (!options.skipStartWait && pendingStart !== undefined) await pendingStart.catch(() => {})
    return await runtimeStopPromise
  }
  const supervisor = runtime
  runtime = undefined
  runtimeUrl = undefined
  runtimeOrigin = undefined
  const operation = (async (): Promise<void> => {
    const results = await Promise.allSettled([
      supervisor?.stop() ?? Promise.resolve(),
      desktopPrintExportChannel.stop(),
      desktopPopOutChannel.stop(),
      desktopMicrophoneChannel.stop(),
      stopDesktopDispatchChannel(),
      desktopCallerChannel.stop(),
      desktopPickerChannel.stop(),
      desktopRevealChannel.stop(),
      desktopOpenPathChannel.stop(),
      desktopCopyPathChannel.stop(),
      trustedRaycastChannel.stop(),
    ])
    const failed = results.find(result => result.status === 'rejected')
    if (failed?.status === 'rejected') throw failed.reason
  })()
  const tracked = operation.finally(() => {
    if (runtimeStopPromise === tracked) runtimeStopPromise = undefined
  })
  runtimeStopPromise = tracked
  if (!options.skipStartWait && pendingStart !== undefined) await pendingStart.catch(() => {})
  return await runtimeStopPromise
}

function handleRuntimeExit(exit: RuntimeExit): void {
  appendLog('desktop', `DSH runtime exited: code=${String(exit.code)} signal=${String(exit.signal)}`)
  if (quitting || transitioning) return
  transitioning = true
  void handleUnexpectedRuntimeExit({
    log: error => {
      appendLog('desktop', error instanceof Error ? error.stack ?? error.message : String(error))
    },
    setTransitioning: value => { transitioning = value },
    showStoppedSplash: () => showSplash({
      error: true,
      message: 'TockTeam 已停止。可从“DSH”菜单重新启动。',
      detail: logTail.slice(-12).join('\n'),
    }),
    stopRuntime: () => stopRuntimeAndChannels(),
  }).catch(error => {
    appendLog('desktop', error instanceof Error ? error.stack ?? error.message : String(error))
    transitioning = false
  })
}

async function startRuntimeOwned(token: Readonly<{ isCurrent: () => boolean }>): Promise<void> {
  const ensureCurrent = (): void => {
    if (quitting || !token.isCurrent()) throw new RuntimeStartCancelledError()
  }
  if (runtime !== undefined || runtimeUrl !== undefined) return
  const info = desktopInfo()
  ensureDesktopProfile(info.dshHome)
  try {
    const startChannel = async (start: () => Promise<unknown>): Promise<void> => {
      await start()
      ensureCurrent()
    }
    await startChannel(() => trustedRaycastChannel.start())
    await startChannel(() => desktopRevealChannel.start())
    await startChannel(() => desktopOpenPathChannel.start())
    await startChannel(() => desktopCopyPathChannel.start())
    await startChannel(() => desktopPickerChannel.start())
    await startChannel(() => desktopCallerChannel.start())
    await startChannel(() => desktopDispatchChannel.start())
    await startChannel(() => desktopMicrophoneChannel.start())
    await startChannel(() => desktopPopOutChannel.start())
    await startChannel(() => desktopPrintExportChannel.start())
    ensureCurrent()
    const supervisor = new DshRuntimeSupervisor(runtimeOptions())
    runtime = supervisor
    supervisor.on('exit', handleRuntimeExit)
    const url = await supervisor.start()
    if (runtime !== supervisor) {
      await supervisor.stop().catch(() => {})
      throw new RuntimeStartCancelledError()
    }
    ensureCurrent()
    runtimeUrl = url
    runtimeOrigin = url.origin
    await prepareRuntimeBrowserCookies()
    ensureCurrent()
    if (mainWindow === undefined || mainWindow.isDestroyed()) assignMainWindow(createWindow())
    const window = mainWindow
    if (window === undefined || window.isDestroyed()) throw new Error('TockTeam workbench is unavailable')
    await window.loadURL(url.href)
    ensureCurrent()
    flushQueuedOpenRequests()
    await launcherRescan?.(undefined, undefined, 'runtime-ready')
  } catch (error) {
    await stopRuntimeAndChannels({ skipStartWait: true }).catch(() => {})
    throw error
  }
}

async function startRuntime(): Promise<void> {
  if (quitting) throw new RuntimeStartCancelledError()
  return await runtimeStartGate.start(startRuntimeOwned)
}

async function stopPreviewSurface(): Promise<void> {
  const window = previewWindow
  const supervisor = previewRuntime
  previewWindow = undefined
  previewRuntime = undefined
  previewUrl = undefined
  previewOrigin = undefined
  previewIdentity = undefined
  if (window !== undefined && !window.isDestroyed()) window.destroy()
  await supervisor?.stop()
}

async function startPreviewSurface(input: {
  dshHome: string
  pluginId: string
  sandboxRoot: string
  transactionId: string
}): Promise<void> {
  await stopPreviewSurface()
  const identity = { pluginId: input.pluginId, transactionId: input.transactionId }
  const supervisor = new DshRuntimeSupervisor(previewRuntimeOptions(input))
  previewRuntime = supervisor
  previewIdentity = identity
  supervisor.on('exit', (exit: RuntimeExit) => {
    if (previewRuntime !== supervisor) return
    appendLog('desktop', `preview runtime exited: code=${String(exit.code)} signal=${String(exit.signal)}`)
    const window = previewWindow
    previewRuntime = undefined
    previewWindow = undefined
    previewUrl = undefined
    previewOrigin = undefined
    previewIdentity = undefined
    if (window !== undefined && !window.isDestroyed()) window.destroy()
  })
  try {
    const url = await supervisor.start()
    if (previewRuntime !== supervisor) throw new Error('plugin preview was stopped before it became ready')
    previewUrl = url
    previewOrigin = url.origin
    await prepareRuntimeBrowserCookies()
    if (previewRuntime !== supervisor) throw new Error('plugin preview was stopped before cookie preparation completed')
    const window = createWindow({
      preview: true,
      title: `Preview ${input.pluginId} — ${PRODUCT_NAME}`,
    })
    previewWindow = window
    await window.loadURL(url.href)
  } catch (error) {
    if (previewRuntime === supervisor) await stopPreviewSurface().catch(() => {})
    throw error
  }
}

async function stopLiveForMarketplace(): Promise<void> {
  if (quitting) return
  await stopLiveRuntimeForMarketplace({
    setTransitioning: value => { transitioning = value },
    showSplash: () => showSplash({ message: '正在应用插件 Profile…' }),
    stopRuntime: () => stopRuntimeAndChannels(),
  })
}

async function startLiveForMarketplace(): Promise<void> {
  if (quitting) return
  try {
    await startRuntime()
  } finally {
    transitioning = false
  }
}

async function restartRuntime(message = '正在重新启动 TockTeam…'): Promise<void> {
  if (transitioning) return
  transitioning = true
  try {
    await showSplash({ message })
    await stopRuntimeAndChannels()
    await startRuntime()
  } catch (error) {
    if (!quitting) {
      appendLog('desktop', error instanceof Error ? error.stack ?? error.message : String(error))
      await showSplash({
        error: true,
        message: 'TockTeam 启动失败。',
        detail: error instanceof Error ? error.message : String(error),
      })
    }
  } finally {
    transitioning = false
  }
}

async function selectWorkspacePaths(): Promise<string[]> {
  assertDesktopPresentationAllowed()
  const options: Electron.OpenDialogOptions = {
    title: '打开 DSH 工作区',
    defaultPath: app.getPath('home'),
    properties: ['openDirectory', 'createDirectory'],
  }
  const parent = mainWindow
  const result = parent === undefined || parent.isDestroyed()
    ? await showDesktopOpenDialog(options)
    : await showDesktopOpenDialog(parent, options)
  return result.canceled ? [] : normalizeWorkspacePaths(result.filePaths)
}

async function chooseWorkspace(): Promise<void> {
  const paths = await selectWorkspacePaths()
  if (paths.length > 0) sendCommand({ type: 'open-paths', paths })
}

async function installLocalPlugin(): Promise<void> {
  assertDesktopPresentationAllowed()
  const options: Electron.OpenDialogOptions = {
    title: '选择 DSH 插件目录',
    buttonLabel: '安装插件',
    properties: ['openDirectory'],
  }
  const parent = mainWindow
  const choice = parent === undefined || parent.isDestroyed()
    ? await showDesktopOpenDialog(options)
    : await showDesktopOpenDialog(parent, options)
  const pluginPath = choice.filePaths[0]
  if (choice.canceled || pluginPath === undefined) return
  transitioning = true
  try {
    await showSplash({ message: '正在安装 DSH 插件…' })
    await stopRuntimeAndChannels()
    const options = runtimeOptions()
    await runDshCommand(options, ['plugin', '--profile', DESKTOP_PROFILE, 'add', pluginPath])
    await startRuntime()
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    appendLog('desktop', detail)
    await showSplash({ error: true, message: '插件安装失败。', detail })
    const errorOptions: Electron.MessageBoxOptions = { type: 'error', message: '插件安装失败', detail }
    const errorParent = mainWindow
    if (errorParent === undefined || errorParent.isDestroyed()) await showDesktopMessageBox(errorOptions)
    else await showDesktopMessageBox(errorParent, errorOptions)
  } finally {
    transitioning = false
  }
}

function createPluginMarketplace(): PluginMarketplaceManager {
  const info = desktopInfo()
  ensureDesktopProfile(info.dshHome)
  const paths = runtimePaths()
  const workingDirectory = join(info.appDataPath, 'plugin-marketplace')
  mkdirSync(workingDirectory, { recursive: true, mode: 0o700 })
  const environment = runtimeEnvironment(paths)
  return new PluginMarketplaceManager({
    appDataPath: info.appDataPath,
    dshHome: info.dshHome,
    platform: new ProductionMarketplacePlatform({
      cliEntry: paths.cliEntry,
      cwd: workingDirectory,
      env: environment,
      nodeBinary: paths.nodeBinary,
      pnpmEntry: paths.pnpmEntry,
      sandboxLauncher: resolveLandlockLauncher(paths.runtimeRoot),
      onLog: line => { appendLog('desktop', `[marketplace] ${line}`) },
    }),
    profile: DESKTOP_PROFILE,
    runtime: {
      startLive: startLiveForMarketplace,
      startPreview: startPreviewSurface,
      stopLive: stopLiveForMarketplace,
      stopPreview: stopPreviewSurface,
    },
  })
}

function labels() {
  const zh = app.getLocale().toLowerCase().startsWith('zh')
  return zh ? {
    dsh: 'DSH',
    focus: '聚焦输入框',
    installPlugin: '从文件夹安装插件…',
    newChat: '新建会话',
    dailyNote: '今日日记',
    quickCapture: '快速记录',
    searchNotes: '搜索笔记',
    tockTutor: 'TockTutor',
    openData: '打开 DSH 数据目录',
    openLogs: '打开日志目录',
    openPluginProfile: '打开插件配置目录',
    openWorkspace: '打开工作区…',
    restart: '重新启动 DSH Runtime',
    settings: '设置…',
    showLauncher: '显示 TockLauncher',
    toggleBottomPanel: '切换底部面板',
    togglePanelMaximized: '展开或还原工具侧栏',
    togglePinnedSummary: '切换置顶摘要',
    toggleSidePanel: '切换工具侧栏',
    toggleWorkspacePanel: '切换工作区面板',
    toggleSidebar: '切换侧栏',
    browser: '浏览器',
    files: '文件',
    review: '审查',
    sideChat: '侧边会话',
    trajectory: '轨迹',
  } : {
    dsh: 'DSH',
    focus: 'Focus Composer',
    installPlugin: 'Install Plugin from Folder…',
    newChat: 'New Chat',
    dailyNote: 'Daily Note',
    quickCapture: 'Quick Capture',
    searchNotes: 'Search Notes',
    tockTutor: 'TockTutor',
    openData: 'Open DSH Data Folder',
    openLogs: 'Open Logs Folder',
    openPluginProfile: 'Open Plugin Profile Folder',
    openWorkspace: 'Open Workspace…',
    restart: 'Restart DSH Runtime',
    settings: 'Settings…',
    showLauncher: 'Show TockLauncher',
    toggleBottomPanel: 'Toggle Bottom Panel',
    togglePanelMaximized: 'Expand or Restore Side Panel',
    togglePinnedSummary: 'Toggle Pinned Summary',
    toggleSidePanel: 'Toggle Side Panel',
    toggleWorkspacePanel: 'Toggle Workspace Panel',
    toggleSidebar: 'Toggle Sidebar',
    browser: 'Browser',
    files: 'Files',
    review: 'Review',
    sideChat: 'Side Chat',
    trajectory: 'Trajectory',
  }
}

function setLauncherDockVisible(visible: boolean): void {
  if (process.platform !== 'darwin' || app.dock === undefined) return
  try {
    if (visible && !launcherHiddenVisualProofEnabled) app.dock.show()
    else app.dock.hide()
  } catch (error) {
    appendLog('desktop', `Dock visibility update failed: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function setLauncherTrayVisible(visible: boolean): void {
  if (launcherTrayOwner === undefined) return
  try {
    launcherTrayOwner.setVisible(visible && !launcherHiddenVisualProofEnabled)
  } catch (error) {
    appendLog('desktop', `tray visibility update failed: ${error instanceof Error ? error.message : String(error)}`)
  }
}

function restoreUserRaycastMenus(): Promise<void> {
  if (quitting) return Promise.resolve()
  const menus = userRaycastDesktopMenu, refresh = userRaycastRefresh, catalog = userRaycastCatalog
  // Cold restoration imports no command code. Transient source/selection locks
  // still fence execution in CommandOwner; they do not retire this Host owner.
  const current = () => !quitting && menus === userRaycastDesktopMenu && refresh === userRaycastRefresh && catalog === userRaycastCatalog
  const failed = () => { if (current()) appendLog('desktop', 'Saved extension menus could not be restored. Review the installed extensions and try again.') }
  return (async () => {
    let restored: boolean | undefined
    try { restored = await menus?.restore(current) }
    catch { failed() }
    if (restored !== false && current()) await refresh?.sync()
  })().catch(failed)
}

function destroyUserRaycastMenu(sessionId?: string): void {
  if (sessionId === undefined || userRaycastMenuTraySession === sessionId) {
    userRaycastColorMenu = undefined; userRaycastColorTracking = undefined
    userRaycastMenuTray?.destroy()
    userRaycastMenuTray = undefined
    userRaycastMenuTraySession = undefined
  }
  userRaycastDesktopMenu?.close(sessionId)
}

function initializeLauncherTray(): void {
  if (launcherTrayOwner !== undefined) return
  launcherTrayOwner = new SingleOwnedTray(() => {
    const icon = windowIconPath()
    if (icon === undefined) throw new Error('TockTeam tray icon is unavailable')
    // macOS uses the image's logical width for its menu-bar slot, not the bar height.
    const tray = new Tray(process.platform === 'darwin'
      ? nativeImage.createFromPath(icon).resize({ width: 18, height: 18 })
      : icon)
    try {
      tray.setToolTip(PRODUCT_NAME)
      tray.setContextMenu(Menu.buildFromTemplate([
        { label: 'Show Workbench', click: () => { activateWorkbench() } },
        { label: 'Show TockLauncher', click: () => { void launcherController?.show().catch(() => {}) } },
        ...(process.platform === 'darwin' && launcherFinderAccess ? [launcherFinderAccess] : []),
        { label: 'Settings', click: () => { void openWorkbenchSettings().catch(() => {}) } },
        { type: 'separator' },
        { label: 'Quit TockTeam', click: () => { void requestInteractiveQuit('tray') } },
      ]))
      tray.on('click', () => { activateWorkbench() })
      return tray
    } catch (error) {
      try { tray.destroy() } catch { /* local native cleanup is best effort */ }
      throw error
    }
  })
}

async function emergencyExitAfterClipboardCleanup(exitCode: 0 | 1): Promise<void> {
  await launcherClipboardCleanup?.()
  secureTeardownReady = true
  app.exit(exitCode)
}

// Electron can veto a quit in beforeunload. Resolve the settings draft first, while
// the workbench still has its IPC handlers, providers and persistence repository.
async function requestInteractiveQuit(reason: 'native-quit' | 'tray' | 'launcher-command-quit'): Promise<void> {
  if (quitting || reviewingLauncherQuit) return
  const owner = mainWindow
  if (!owner || !isEligibleDesktopRevealWindow() || owner.webContents.isCrashed()) {
    void requestSecureQuit(reason)
    return
  }
  reviewingLauncherQuit = true
  try {
    const frame = owner.webContents.mainFrame
    const generation = workbenchGeneration
    const current = () => !quitting && owner === mainWindow && generation === workbenchGeneration
      && isEligibleDesktopRevealWindow() && !frame.detached && owner.webContents.mainFrame === frame
    const name = JSON.stringify(LAUNCHER_SETTINGS_QUIT_EVENT)
    const ready = await frame.executeJavaScript(`window.dispatchEvent(new Event(${name}, { cancelable: true }))`)
    if (!current()) return
    if (ready === false) {
      if (!launcherHiddenVisualProofEnabled && !launcherInactiveVisualProofEnabled) activateWorkbench()
      const discard = await frame.executeJavaScript(`new Promise(resolve => {
        const request = new CustomEvent(${name}, { cancelable: true, detail: resolve })
        if (window.dispatchEvent(request)) resolve(true)
      })`)
      if (!current() || discard !== true) return
    } else if (ready !== true) return
    void requestSecureQuit(reason)
  } catch {
    appendLog('desktop', 'Could not confirm unsaved TockLauncher settings. Quit was canceled.')
  } finally {
    reviewingLauncherQuit = false
  }
}

function requestSecureQuit(_reason: 'native-quit' | 'tray' | 'launcher-command-quit' | 'updater-install' | 'visual-proof', exitCode: 0 | 1 = 0): Promise<void> {
  secureTeardownExitCode = Math.max(secureTeardownExitCode, exitCode) as 0 | 1
  if (secureTeardownExitCode !== 0) process.exitCode = secureTeardownExitCode
  if (secureTeardownPromise !== undefined) return secureTeardownPromise
  secureTeardownPromise = (async () => {
    quitting = true
    userRaycastLinksReady = false
    userRaycastLinks.cancel()
    invalidateAllLauncherProviders('launcher-shutdown')
    await launcherWorkflow?.waitForIdle()
    runtimeStartGate.close()
    launcherLifecycle?.dispose()
    launcherController?.dispose()
    launcherIpcDisposer?.()
    launcherIpcDisposer = undefined
    workbenchLauncherIpcDisposer?.()
    workbenchLauncherIpcDisposer = undefined
    launcherUpdater = undefined
    const settingsGateResult = await Promise.allSettled([closeLauncherSettingsOperations()])
    if (settingsGateResult[0]?.status === 'rejected') appendLog('desktop', 'TockLauncher settings shutdown failed')
    const launcherCloseResults = await Promise.allSettled([
      launcherCoreFlush?.() ?? Promise.resolve(),
      launcherCustomBrowser?.close() ?? Promise.resolve(),
    ])
    for (const result of launcherCloseResults) {
      if (result.status === 'rejected') appendLog('desktop', 'TockLauncher shutdown operation failed')
    }
    const repositoryCloseResult = await Promise.allSettled([launcherPersistence?.close() ?? Promise.resolve()])
    for (const result of repositoryCloseResult) {
      if (result.status === 'rejected') appendLog('desktop', result.reason instanceof Error ? result.reason.message : String(result.reason))
    }
    const results = await Promise.allSettled([
      stopRuntimeAndChannels(),
      stopPreviewSurface(),
      marketplaceAgentGateway?.close() ?? Promise.resolve(),
    ])
    for (const result of results) {
      if (result.status === 'rejected') {
        appendLog('desktop', result.reason instanceof Error ? result.reason.message : String(result.reason))
      }
    }
    await launcherClipboardCleanup?.()
    secureTeardownReady = true
    logStream?.end()
    if (secureTeardownExitCode === 0) app.quit()
    else app.exit(secureTeardownExitCode)
  })()
  void secureTeardownPromise.catch(async error => {
    appendLog('desktop', `secure quit failed: ${error instanceof Error ? error.message : String(error)}`)
    await launcherClipboardCleanup?.()
    secureTeardownReady = true
    if (secureTeardownExitCode === 0) app.quit()
    else app.exit(secureTeardownExitCode)
  })
  return secureTeardownPromise
}

async function reconcileLauncherAfterRelaunchFailure(reason: string): Promise<void> {
  if (quitting) return
  try {
    launcherPersistentSetsSync?.()
    await launcherLifecycle?.sync()
    await waitForLauncherProvidersIdleBounded()
    await launcherRescan?.(undefined, undefined, `${reason}-recovery`)
  } finally {
    if (!quitting) launcherSettingsOperations.reopenMutations()
  }
}

async function queueSecureRelaunch(reason: 'launcher-settings-import' | 'launcher-settings-reset'): Promise<void> {
  if (quitting) return
  invalidateAllLauncherProviders(`launcher-${reason}-relaunch`)
  await launcherWorkflow?.waitForIdle()
  await attemptSecureRelaunchWithRecovery({
    reconcile: async () => await reconcileLauncherAfterRelaunchFailure(reason),
    relaunch: () => { app.relaunch() },
    report: error => {
      appendLog('desktop', `relaunch requested by ${reason} failed: ${error instanceof Error ? error.message : String(error)}`)
    },
    requestQuit: () => { requestSecureQuit('native-quit') },
  })
}

async function prepareUpdaterInstall(): Promise<void> {
  launcherUpdaterRuntimeWasActive = runtime !== undefined && runtimeUrl !== undefined
  if (!launcherUpdaterRuntimeWasActive) return
  transitioning = true
  try {
    await stopRuntimeAndChannels()
  } catch (error) {
    transitioning = false
    throw error
  }
}

async function recoverUpdaterInstall(): Promise<void> {
  if (!launcherUpdaterRuntimeWasActive || quitting) return
  launcherUpdaterRuntimeWasActive = false
  try {
    await startRuntime()
  } finally {
    transitioning = false
  }
}

function broadcastLauncherTheme(projection: ReturnType<typeof launcherThemeProjector.get>): void {
  launcherController?.sendTheme(projection)
}

function broadcastDesktopAppUpdateState(state: ReturnType<DesktopAppUpdater['getState']>): void {
  const window = mainWindow
  if (window === undefined || window.isDestroyed() || window.webContents.isDestroyed()) return
  if (runtimeOrigin === undefined || originOf(window.webContents.getURL()) !== runtimeOrigin) return
  window.webContents.send(DESKTOP_APP_UPDATE_CHANNELS.state, state)
}

async function bypassUpdaterProxy(): Promise<void> {
  const updaterSession = session.fromPartition('electron-updater', { cache: false })
  await updaterSession.setProxy({ mode: 'direct' })
  await updaterSession.closeAllConnections()
  appendLog('desktop', 'configured proxy unreachable; retrying the update directly')
}

function buildMenu(finderAccess?: MenuItemConstructorOptions): void {
  if (launcherHiddenVisualProofEnabled) return
  const text = labels()
  const info = desktopInfo()
  const profile = ensureDesktopProfile(info.dshHome)
  const template: MenuItemConstructorOptions[] = [
    {
      label: PRODUCT_NAME,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { label: text.settings, accelerator: 'CmdOrCtrl+,', click: () => { void openWorkbenchSettings().catch(() => {}) } },
        { label: text.showLauncher, click: () => { void launcherLifecycle?.invokeCommand('show').catch(() => {}) } },
        ...(process.platform === 'darwin'
          ? [
            ...(finderAccess ? [finderAccess] : []),
            { type: 'separator' as const },
            { role: 'services' as const },
            { type: 'separator' as const },
            { role: 'hide' as const },
            { role: 'hideOthers' as const },
            { role: 'unhide' as const },
          ]
          : []),
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'File',
      submenu: [
        { label: text.newChat, accelerator: 'CmdOrCtrl+N', click: () => { sendCommand({ type: 'new-session' }) } },
        { label: text.openWorkspace, accelerator: 'CmdOrCtrl+O', click: () => { void chooseWorkspace() } },
        { type: 'separator' },
        {
          label: text.tockTutor,
          submenu: [
            { label: text.newChat, click: () => { desktopDispatchChannel.publishQuickAction('new') } },
            { label: text.dailyNote, click: () => { desktopDispatchChannel.publishQuickAction('daily') } },
            { label: text.quickCapture, click: () => { desktopDispatchChannel.publishQuickAction('capture') } },
            { label: text.searchNotes, click: () => { desktopDispatchChannel.publishQuickAction('search') } },
          ],
        },
        { type: 'separator' },
        { role: 'close' },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { label: text.toggleSidebar, accelerator: 'CmdOrCtrl+B', click: () => { sendCommand({ type: 'toggle-sidebar' }) } },
        { label: text.togglePanelMaximized, click: () => { sendCommand({ type: 'toggle-panel-maximized' }) } },
        { label: text.toggleBottomPanel, accelerator: 'CmdOrCtrl+J', click: () => { sendCommand({ type: 'toggle-bottom-panel' }) } },
        { label: text.togglePinnedSummary, click: () => { sendCommand({ type: 'toggle-pinned-summary' }) } },
        { label: text.toggleSidePanel, accelerator: 'Alt+CmdOrCtrl+B', click: () => { sendCommand({ type: 'toggle-side-panel' }) } },
        { type: 'separator' },
        { label: text.review, accelerator: 'Ctrl+Shift+G', click: () => { sendCommand({ type: 'open-review' }) } },
        { label: text.browser, accelerator: 'CmdOrCtrl+T', click: () => { sendCommand({ type: 'open-browser' }) } },
        { label: text.files, accelerator: 'CmdOrCtrl+P', click: () => { sendCommand({ type: 'open-files' }) } },
        { label: text.sideChat, accelerator: 'Alt+CmdOrCtrl+S', click: () => { sendCommand({ type: 'open-side-chat' }) } },
        { label: text.trajectory, click: () => { sendCommand({ type: 'open-trajectory' }) } },
        { label: text.toggleWorkspacePanel, click: () => { sendCommand({ type: 'toggle-workspace-panel' }) } },
        { type: 'separator' },
        { label: text.focus, accelerator: 'CmdOrCtrl+L', click: () => { sendCommand({ type: 'focus-composer' }) } },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'forceReload' },
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'resetZoom' },
        { role: 'zoomIn' },
        { role: 'zoomOut' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    {
      label: text.dsh,
      submenu: [
        { label: text.restart, accelerator: 'CmdOrCtrl+Shift+R', click: () => { void restartRuntime() } },
        { type: 'separator' },
        { label: text.installPlugin, click: () => { void installLocalPlugin() } },
        { label: text.openPluginProfile, click: () => { void openDesktopPath(profile.profileDir) } },
        { type: 'separator' },
        { label: text.openData, click: () => { void openDesktopPath(info.dshHome) } },
        { label: text.openLogs, click: () => { void openDesktopPath(join(info.appDataPath, 'logs')) } },
        { type: 'separator' },
        {
          label: 'Copy Diagnostics',
          click: () => {
            clipboard.writeText([
              `${PRODUCT_NAME} ${info.version}`,
              `platform=${process.platform} ${process.arch}`,
              `profile=${info.profile}`,
              `runtime=${runtimeUrl?.href ?? 'stopped'}`,
              '',
              ...logTail.slice(-80),
            ].join('\n'))
          },
        },
      ],
    },
    { role: 'windowMenu' },
  ]
  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}

function assertTrustedMainIpc(event: Electron.IpcMainInvokeEvent): void {
  if (!allowsTrustedMainIpc({
    isMainFrame: event.senderFrame !== null && event.senderFrame === event.sender.mainFrame,
    mainWindowId: mainWindow?.webContents.id,
    runtimeOrigin,
    senderDestroyed: event.sender.isDestroyed(),
    senderId: event.sender.id,
    senderOrigin: originOf(event.senderFrame?.url),
  })) throw new Error('Desktop IPC sender is unavailable')
}

function installIpc(): void {
  ipcMain.handle('desktop:window-commands:list', (event, ...args: unknown[]) => {
    assertTrustedMainIpc(event)
    assertNoLauncherIpcArguments(args)
    return getDesktopWindowCommands(mainWindow)
  })
  ipcMain.handle('desktop:window-commands:run', (event, raw: unknown, ...extra: unknown[]) => {
    assertTrustedMainIpc(event)
    assertNoLauncherIpcArguments(extra)
    return runDesktopWindowCommand(mainWindow, parseDesktopWindowCommand(raw))
  })
  ipcMain.handle('desktop:choose-workspace', async event => {
    assertTrustedMainIpc(event)
    return await selectWorkspacePaths()
  })
  ipcMain.handle('desktop:onboarding:status', (event, ...rawArgs: unknown[]) => {
    assertTrustedMainIpc(event)
    assertNoLauncherIpcArguments(rawArgs)
    return readDesktopOnboardingComplete(app.getPath('userData'))
  })
  ipcMain.handle('desktop:onboarding:complete', (event, ...rawArgs: unknown[]) => {
    assertTrustedMainIpc(event)
    assertNoLauncherIpcArguments(rawArgs)
    completeDesktopOnboarding(app.getPath('userData'))
    return true
  })
  ipcMain.handle('desktop:get-info', event => {
    assertTrustedMainIpc(event)
    return desktopInfo(null)
  })
  ipcMain.handle('desktop:get-runtime-snapshot', event => {
    assertTrustedMainIpc(event)
    return desktopRuntimeSnapshot()
  })
  ipcMain.handle('desktop:models:reveal-saved-key', async (event, raw: unknown, ...extra: unknown[]) => {
    assertTrustedMainIpc(event)
    if (event.senderFrame === null || new URL(event.senderFrame.url).pathname !== '/settings') {
      throw new Error('Models key reveal requires Settings')
    }
    assertNoLauncherIpcArguments(extra)
    const modulePath = join(runtimePaths().runtimeRoot, 'node_modules', '@deepseek-ai', 'dsh-credentials-local', 'lib', 'index.js')
    const { parseCredentialsDocument } = await import(pathToFileURL(modulePath).href) as {
      parseCredentialsDocument(source: string, filename: string): { refs: ReadonlyMap<string, string> }
    }
    return readSavedDesktopModelKey(desktopInfo().dshHome, raw, parseCredentialsDocument)
  })
  ipcMain.handle(DESKTOP_APP_UPDATE_CHANNELS.getState, (event, ...rawArgs: unknown[]) => {
    assertTrustedMainIpc(event)
    assertNoLauncherIpcArguments(rawArgs)
    if (launcherUpdater === undefined) throw new Error('Desktop updater is not initialized')
    return parseDesktopAppUpdateState(launcherUpdater.getState())
  })
  ipcMain.handle(DESKTOP_APP_UPDATE_CHANNELS.check, async (event, ...rawArgs: unknown[]) => {
    assertTrustedMainIpc(event)
    assertNoLauncherIpcArguments(rawArgs)
    if (launcherUpdater === undefined) throw new Error('Desktop updater is not initialized')
    return parseDesktopAppUpdateActionResult(await launcherUpdater.check())
  })
  ipcMain.handle(DESKTOP_APP_UPDATE_CHANNELS.download, async (event, ...rawArgs: unknown[]) => {
    assertTrustedMainIpc(event)
    assertNoLauncherIpcArguments(rawArgs)
    if (launcherUpdater === undefined) throw new Error('Desktop updater is not initialized')
    return parseDesktopAppUpdateActionResult(await launcherUpdater.download())
  })
  ipcMain.handle(DESKTOP_APP_UPDATE_CHANNELS.install, async (event, ...rawArgs: unknown[]) => {
    assertTrustedMainIpc(event)
    assertNoLauncherIpcArguments(rawArgs)
    if (launcherUpdater === undefined) throw new Error('Desktop updater is not initialized')
    return parseDesktopAppUpdateActionResult(await launcherUpdater.install())
  })
  ipcMain.handle('desktop:launch-on-start:get', event => {
    assertTrustedMainIpc(event)
    return readLaunchOnStart(app)
  })
  ipcMain.handle('desktop:launch-on-start:set', (event, raw: unknown) => {
    assertTrustedMainIpc(event)
    if (typeof raw !== 'boolean') throw new Error('Launch on Start must be a boolean')
    return setLaunchOnStart(app, raw)
  })
  ipcMain.handle('desktop:set-tocktutor-active', (event, raw: unknown) => {
    assertTrustedMainIpc(event)
    if (typeof raw !== 'boolean') throw new Error('TockTutor window state must be a boolean')
    setTockTutorThemeActive(raw)
  })
  ipcMain.handle('desktop:workbench-destination', (event, raw: unknown, ...rawArgs: unknown[]) => {
    assertTrustedMainIpc(event)
    assertNoLauncherIpcArguments(rawArgs)
    currentWorkbenchDestination = parseLauncherDestination(raw)
    return Object.freeze({ ok: true as const })
  })
  ipcMain.handle('desktop:tocktutor-authorize', (event, raw: unknown) => {
    assertTrustedMainIpc(event)
    const frame = event.senderFrame
    if (frame === null) throw new Error('Desktop IPC frame is unavailable')
    const request = resolveDesktopCallerAuthorizationRequest(raw, desktopPickerOwner.nativeVaultSnapshot())
    if (request === undefined) throw new Error('Desktop caller authorization request is invalid')
    return desktopCallerAuthorizations.issue(
      request.operation,
      String(event.sender.id),
      dispatchConsumerId(event.sender, frame),
      request.vault,
    )
  })
  ipcMain.handle('desktop:tocktutor-dispatch-next', async event => {
    assertTrustedMainIpc(event)
    const frame = event.senderFrame
    if (frame === null) throw new Error('Desktop IPC frame is unavailable')
    const lifetime = new AbortController()
    const consumerId = dispatchConsumerId(event.sender, frame)
    const polls = mainDispatchPolls.get(consumerId) ?? new Set<AbortController>()
    polls.add(lifetime)
    mainDispatchPolls.set(consumerId, polls)
    let operationId: string | undefined
    let retained = false
    const cleanup = watchMainDispatch(event.sender, frame, lifetime, () => operationId)
    try {
      const dispatched = await desktopDispatchChannel.next(lifetime.signal, consumerId)
      if (dispatched === 'stopped') return 'stopped'
      if (dispatched === undefined) return null
      operationId = dispatched.identity.operationId
      if (lifetime.signal.aborted || event.sender.isDestroyed() || event.senderFrame !== frame) {
        desktopDispatchChannel.rollback(operationId, consumerId)
        return null
      }
      releaseMainDispatchLease(operationId, false)
      const deliveryId = randomBytes(24).toString('base64url')
      mainDispatchLeases.set(operationId, {
        cleanup,
        consumerId,
        deliveryId,
        frame,
        sender: event.sender,
      })
      retained = true
      return browserDispatchEvent(dispatched, deliveryId)
    } finally {
      polls.delete(lifetime)
      if (polls.size === 0) mainDispatchPolls.delete(consumerId)
      if (!retained) cleanup()
    }
  })
  ipcMain.handle('desktop:tocktutor-dispatch-cancel', event => {
    assertTrustedMainIpc(event)
    const frame = event.senderFrame
    if (frame === null) throw new Error('Desktop IPC frame is unavailable')
    abortMainDispatchConsumer(dispatchConsumerId(event.sender, frame), true)
  })
  ipcMain.handle('desktop:tocktutor-dispatch-complete', async (event, raw: unknown) => {
    assertTrustedMainIpc(event)
    const operationId = typeof raw === 'object' && raw !== null
      && typeof (raw as Record<string, unknown>).operationId === 'string'
      ? (raw as { operationId: string }).operationId
      : ''
    const input = typeof raw === 'object' && raw !== null ? raw as Record<string, unknown> : {}
    const deliveryId = typeof input.deliveryId === 'string' ? input.deliveryId : ''
    const status = input.status
    if (Object.keys(input).some(key => key !== 'deliveryId' && key !== 'operationId' && key !== 'status')
      || status !== 'handled' && status !== 'failed' && status !== 'stale') return 'unavailable'
    const lease = mainDispatchLeases.get(operationId)
    if (lease === undefined || lease.deliveryId !== deliveryId) return 'stale'
    if (lease.sender !== event.sender || lease.frame !== event.senderFrame) {
      releaseMainDispatchLease(operationId, true)
      return 'stale'
    }
    const completion: DesktopDispatchCompletionRequest = { operationId, status }
    const result = await desktopDispatchChannel.complete(
      completion,
      new AbortController().signal,
      lease.consumerId,
    )
    if (result !== undefined && result.status !== 'denied' && result.status !== 'cancelled') {
      releaseMainDispatchLease(operationId, false)
    }
    return result?.status === 'handled' || result?.status === 'stale'
      ? result.status
      : 'unavailable'
  })
  ipcMain.handle('desktop:plugin-marketplace-snapshot', event => {
    assertTrustedMainIpc(event)
    if (marketplace === undefined) throw new Error('plugin marketplace is not initialized')
    return marketplace.getSnapshot()
  })
  ipcMain.handle('desktop:plugin-marketplace-dispatch', async (event, raw: unknown) => {
    assertTrustedMainIpc(event)
    if (marketplace === undefined) throw new Error('plugin marketplace is not initialized')
    return await marketplace.dispatch(parseMarketplaceCommand(raw))
  })
  ipcMain.handle('desktop:web-clip-authorize-document', (event, raw: unknown) => {
    assertTrustedMainIpc(event)
    if (typeof raw !== 'object' || raw === null) throw new Error('Web Clip document request is invalid')
    const input = raw as Record<string, unknown>
    if (!Number.isSafeInteger(input.frameId) || typeof input.html !== 'string') {
      throw new Error('Web Clip document request is invalid')
    }
    return webClipFrames.authorize(input.frameId as number, event.sender.id, input.html)
  })
  ipcMain.handle('desktop:open-external', async (event, raw: unknown) => {
    assertTrustedMainIpc(event)
    if (typeof raw !== 'string') throw new Error('external URL must be a string')
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      throw new Error(`unsupported external URL protocol: ${url.protocol}`)
    }
    await openDesktopExternal(url.href)
  })
}

async function bootstrap(): Promise<void> {
  app.setName(PRODUCT_NAME)
  // The visible product name changed in 0.1.x. Keep the existing data path so
  // an in-place upgrade retains sessions, profiles, skins, and credentials.
  // Preserve Electron's standard explicit override for isolated test/deployment profiles.
  if (!app.commandLine.hasSwitch('user-data-dir')) {
    app.setPath('userData', join(app.getPath('appData'), app.isPackaged ? DATA_DIRECTORY : `${DATA_DIRECTORY}-Dev`))
    const migration = migrateLegacyDesktopState({
      appDataRoot: app.getPath('appData'),
      destinationRoot: app.getPath('userData'),
      isPackaged: app.isPackaged,
    })
    if (!migration.complete) {
      throw new Error('legacy Desktop state migration is incomplete; refusing to start')
    }
  }
  // A packaged smoke run with a separate profile must leave the user's protocol handlers alone.
  if (app.isPackaged && !launcherProofMode.installedFirstUse
    && !(launcherPackagedSmokeEnabled && app.commandLine.getSwitchValue('user-data-dir'))) {
    app.setAsDefaultProtocolClient('tocktutor')
    if (process.platform === 'darwin') app.setAsDefaultProtocolClient('tockteam')
  }
  initializeDesktopPicker()
  app.setAboutPanelOptions({
    applicationName: PRODUCT_NAME,
    applicationVersion: PRODUCT_VERSION,
    version: `TockTeam plugin distribution ${PRODUCT_VERSION}`,
  })
  // Capture the launcher intent before app/runtime readiness; repeated intents
  // collapse into one toggle and never become workspace paths.
  launcherToggleQueue.capture(process.argv)
  const gotLock = app.requestSingleInstanceLock({
    tockTutorProtocolUrls: parseSingleInstanceProtocolUrls(process.argv, undefined),
    tockTeamCommandUrls: userRaycastDeepLinkArguments(process.argv, undefined).slice(0, 16),
  })
  if (gotLock && launcherProofMode.warmCommandLink?.role === 'sender') {
    app.exit(1)
    return
  }
  if (!gotLock) {
    app.quit()
    return
  }
  app.on('second-instance', (_event, argv, _workingDirectory, additionalData) => {
    if (launcherProofMode.openUrlCommandLink) return
    const toggle = argv.includes('--toggle')
    const arguments_ = argv.slice(app.isPackaged ? 1 : 2).filter(argument => !argument.startsWith('-') && argument !== '--toggle')
    const protocolUrls = parseSingleInstanceProtocolUrls(arguments_, additionalData)
    const paths = arguments_.filter(argument => !isTockTutorProtocol(argument) && !isUserRaycastDeepLinkProtocol(argument))
    if (launcherProofMode.warmCommandLink && (toggle || protocolUrls.length > 0 || paths.length > 0)) return
    const commandLinks = captureUserRaycastDeepLinks(arguments_, additionalData, 'second-instance')
    queuedProtocolUrls.push(...protocolUrls)
    queuedPaths.push(...paths)
    if (toggle) {
      if (launcherLifecycle === undefined) launcherToggleQueue.capture(argv)
      else void launcherLifecycle.handleSecondInstance(argv, activateWorkbench).catch(error => {
        appendLog('desktop', `second-instance toggle failed: ${error instanceof Error ? error.message : String(error)}`)
      })
      flushQueuedOpenRequests()
      return
    }
    if (!commandLinks || protocolUrls.length > 0 || paths.length > 0) activateWorkbench()
    flushQueuedOpenRequests()
  })
  app.on('open-url', (event, url) => {
    event.preventDefault()
    if (isUserRaycastDeepLinkProtocol(url)) { captureUserRaycastDeepLinks([url], undefined, 'open-url'); return }
    if (launcherProofMode.openUrlCommandLink) return
    if (isTockTutorProtocol(url)) queuedProtocolUrls.push(url)
    if (app.isReady() && runtimeUrl !== undefined) flushQueuedProtocols()
  })
  app.on('open-file', (event, path) => {
    event.preventDefault()
    if (launcherProofMode.openUrlCommandLink) return
    queuedPaths.push(path)
    if (app.isReady()) flushQueuedPaths()
  })
  await app.whenReady()
  if (launcherHiddenVisualProofEnabled) Menu.setApplicationMenu(null)
  if (!launcherNodeSqliteAvailable()) throw new Error('TockLauncher requires Electron built-in node:sqlite support')

  const info = desktopInfo()
  const logsDir = join(info.appDataPath, 'logs')
  mkdirSync(logsDir, { recursive: true })
  logStream = createWriteStream(join(logsDir, 'desktop.log'), { flags: 'a', mode: 0o600 })
  appendLog('desktop', `${PRODUCT_NAME} ${info.version} starting (${process.arch})`)
  launcherPersistence = await LauncherPersistenceRepository.open({
    secretCodec: createMainLauncherSecretCodec(),
    secureStorageAvailable: launcherSecureStorageAvailable(),
    userDataPath: info.appDataPath,
  })
  launcherCustomBrowser = await LauncherCustomBrowserController.open({
    afterGrantMutation: operation => { recordLauncherBrowserFixtureSelection(operation) },
    getSetting: (key, fallback) => requireLauncherPersistence().getSetting(key, fallback),
    launch: async (executable, args, signal) => {
      if (launcherBrowserFixtureEnabled) {
        const expected = launcherBrowserFixturePath()
        const url = args.at(-1)
        if (executable !== '/usr/bin/open' || args.length !== 3 || args[0] !== '-a' || args[1] !== expected || typeof url !== 'string' || !/^https?:\/\//iu.test(url)) return rejectLauncherBrowserFixtureEffect('custom-open')
        recordLauncherBrowserFixtureOpen('custom', url)
        return
      }
      await launchDetachedLauncherExecutable(executable, args, undefined, { ...(signal === undefined ? {} : { signal }), timeoutMs: 15_000 })
    },
    openDefault: async (url, signal) => {
      if (signal?.aborted) throw launcherAbortError(signal)
      if (launcherBrowserFixtureEnabled) {
        recordLauncherBrowserFixtureOpen('default', url)
        return
      }
      const pending = Promise.resolve().then(() => {
        if (signal?.aborted) throw launcherAbortError(signal)
        return openDesktopExternal(url)
      })
      await launcherAwaitAbortableWithTimeout(pending, signal ?? new AbortController().signal, 15_000, 'Default browser launch')
      if (signal?.aborted) throw launcherAbortError(signal)
    },
    effectTimeoutMs: 15_000,
    platform: launcherPlatform(),
    userDataPath: info.appDataPath,
  })
  marketplace = createPluginMarketplace()
  marketplaceAgentGateway = await startMarketplaceAgentGateway(marketplace, {
    onError: error => { appendLog('desktop', `[marketplace-agent] ${String(error)}`) },
  })
  initializeLauncher()
  await initializeLauncherLifecycle()
  launcherUpdater = createDesktopAppUpdater({
    app: {
      getVersion: () => app.getVersion(),
      isPackaged: app.isPackaged,
      resourcesPath: process.resourcesPath,
    },
    bypassProxy: bypassUpdaterProxy,
    onStateChange: broadcastDesktopAppUpdateState,
    prepareInstall: prepareUpdaterInstall,
    recoverInstallFailure: recoverUpdaterInstall,
  })
  launcherLifecycle?.attachUpdater(launcherUpdater)
  installIpc()
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback, details) => {
    if (permission === 'media' && 'mediaTypes' in details && allowsRuntimeMicrophone({
      isMainFrame: details.isMainFrame,
      mediaTypes: details.mediaTypes,
      requestingOrigin: originOf(details.requestingUrl ?? webContents.getURL()),
      runtimeOrigin,
      webContentsIsMainWindow: webContents === mainWindow?.webContents,
    })) {
      callback(desktopMicrophoneOwner.consumePermission())
      return
    }
    callback(allowsRuntimeClipboardWrite({
      isMainFrame: details.isMainFrame,
      permission,
      requestingOrigin: details.requestingUrl === undefined
        ? originOf(webContents.getURL())
        : originOf(details.requestingUrl),
      ...(details.requestingUrl === undefined ? {} : { requestingUrl: details.requestingUrl }),
      runtimeOrigin,
      webContentsIsMainWindow: webContents === mainWindow?.webContents,
    }))
  })
  session.defaultSession.setPermissionCheckHandler((webContents, permission, requestingOrigin, details) => {
    if (permission === 'media' && details.mediaType === 'audio'
      && details.isMainFrame
      && webContents === mainWindow?.webContents
      && requestingOrigin === runtimeOrigin) return desktopMicrophoneOwner.checkPermission()
    return allowsRuntimeClipboardWrite({
      isMainFrame: details.isMainFrame,
      permission,
      requestingOrigin,
      ...(details.requestingUrl === undefined ? {} : { requestingUrl: details.requestingUrl }),
      runtimeOrigin,
      webContentsIsMainWindow: webContents === mainWindow?.webContents,
    })
  })
  const browserSession = session.fromPartition('persist:tockteam-browser')
  browserSession.setPermissionRequestHandler((_webContents, _permission, callback) => { callback(false) })
  browserSession.setPermissionCheckHandler(() => false)
  buildMenu(launcherFinderAccess)
  assignMainWindow(createWindow())
  await showSplash()
  app.on('before-quit', event => {
    if (secureTeardownReady) return
    event.preventDefault()
    void requestInteractiveQuit('native-quit')
  })
  const initialArguments = process.argv.slice(app.isPackaged ? 1 : 2)
    .filter(argument => !argument.startsWith('-') && argument !== '--toggle')
  captureUserRaycastDeepLinks(initialArguments, undefined, 'startup')
  queuedProtocolUrls.push(...initialArguments.filter(isTockTutorProtocol))
  queuedPaths.push(...initialArguments.filter(argument => !isTockTutorProtocol(argument) && !isUserRaycastDeepLinkProtocol(argument)))
  userRaycastLinksReady = true
  void userRaycastLinks.flush()
  await restartRuntime()

  app.on('activate', () => { activateWorkbench() })
  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit()
  })
}

void bootstrap().catch(async (error: unknown) => {
  const detail = error instanceof Error ? error.stack ?? error.message : String(error)
  try { process.stderr.write(`[desktop] ${detail}\n`) } catch { /* stderr may be unavailable during shutdown */ }
  appendLog('desktop', detail)
  if (!app.isReady()) await app.whenReady()
  if (launcherHiddenVisualProofEnabled) Menu.setApplicationMenu(null)
  await showSplash({ error: true, message: 'TockTeam 启动失败。', detail })
})
