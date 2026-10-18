import type { DesktopInfo, DesktopRuntimeSnapshot } from './contracts.ts'
import { SKIN_IDS } from '../plugins/skins/src/skin-ids.ts'

/** An explicit, non-secret projection; never serialize the raw Desktop bridge replies. */
export function formatTockTutorDiagnostics(
  info: Pick<DesktopInfo, 'version' | 'platform' | 'preview'>,
  runtime: Pick<DesktopRuntimeSnapshot, 'status' | 'bundledPlugins'>,
  appearance: { colorScheme: string; skinId: string | null },
): string {
  return JSON.stringify({
    app: 'TockTeam Desktop',
    version: /^\d{1,8}\.\d{1,8}\.\d{1,8}(?:[-+][0-9a-z.-]{1,64})?$/iu.test(info.version) ? info.version : 'Unknown',
    platform: ['aix', 'android', 'darwin', 'freebsd', 'linux', 'openbsd', 'sunos', 'win32', 'cygwin', 'netbsd'].includes(info.platform) ? info.platform : 'Unknown',
    surface: 'TockTutor',
    appearance: {
      colorScheme: ['light', 'dark'].includes(appearance.colorScheme) ? appearance.colorScheme : 'Unknown',
      skin: appearance.skinId === null ? 'None' : SKIN_IDS.some(id => id === appearance.skinId) ? appearance.skinId : 'Unknown',
    },
    runtime: {
      status: ['ready', 'restarting', 'stopped'].includes(runtime.status) ? runtime.status : 'Unknown',
      bundledPluginCount: Array.isArray(runtime.bundledPlugins) ? runtime.bundledPlugins.length : 0,
    },
    preview: info.preview !== null,
  }, null, 2)
}
