import { ToggleGroup, ToggleGroupItem } from '@tockteam/ui/toggle-group'
import { Dialog, DialogContent, DialogTitle } from '@tockteam/ui/dialog'
import { defineStore } from '@deepseek-ai/dsh-client-store'
import { Check } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { TockTutorPaletteContribution } from '../../../shared/tocktutor-palette.ts'
import { TOCKTUTOR_PALETTE_COMMANDS_SLOT, type TockTutorPaletteOwnerProps } from '../../../sidebar/src/client/tocktutor-route.ts'
import type { LocaleService, Translate } from '../../../shared/i18n.ts'
import { installButtonHintPolicy } from '../../../shared/button-hints.ts'
import {
  DESKTOP_SKINS_MESSAGES,
  type DesktopSkinsMessage,
} from './i18n.ts'
import {
  DesktopSkinsController,
  matchesThemeHotkey,
  type DesktopSkinsSnapshot,
  type ThemeService,
  type ThemeSnapshot,
} from './skin-controller.ts'
import { SkinDomPresenter } from './skin-dom.ts'
import {
  DesktopSkinPreferencesStorage,
  type PreferencesFetch,
} from './preferences-storage.ts'
import { DESKTOP_SKINS, type DesktopSkin } from './skins.ts'

interface BoundSkinActions {
  sync(activeId: string, ready: boolean, revision: number, mode: 'light' | 'dark'): void
}

interface SkinRowState {
  activeId: string
  ready: boolean
  revision: number
  mode: 'light' | 'dark'
}

interface SkinRowProps {
  setSkin(id: string | null): void
  t: Translate<DesktopSkinsMessage>
  useStore<T>(selector: (state: SkinRowState) => T): T
}

interface SlotsService {
  inject(name: string, register: () => unknown): void
  register<Props>(options: {
    id: string
    inject?(actions: BoundSkinActions): object
    locale: string
    name: string
    order: number
    store?: unknown
  }, component: (props: Props) => ReactNode): unknown
}

interface ClientContext {
  effect(effect: () => (() => void) | void, label?: string): void
  get(name: string): unknown
  on(event: 'theme/change', listener: (snapshot: ThemeSnapshot) => void): (() => void) | void
  reflect: {
    provide(name: string, value: unknown, options?: unknown): (() => Promise<void> | void) | void
  }
}

interface SkinOption {
  id: string | null
  label: DesktopSkinsMessage
  mode: DesktopSkinsMessage
  preview: { light: string; dark: string }
  accent: string
}

export const inject = ['locale', 'slots', 'theme']

const SETTINGS_NAMESPACE = 'tockteam.skins'
const SETTINGS_STYLE_ATTRIBUTE = 'data-tockteam-skins'

const DEFAULT_OPTION: SkinOption = {
  id: null,
  label: 'skins.name.default',
  mode: 'skins.mode.system',
  preview: { light: '#fff', dark: '#1e1e1e' },
  accent: '#80868f',
}

function optionFor(skin: DesktopSkin, mode: 'light' | 'dark'): SkinOption {
  return {
    id: skin.id,
    label: skin.label,
    mode: 'skins.mode.system',
    preview: { light: skin.palettes.light.tokens['--dsw-alias-bg-base']!, dark: skin.palettes.dark.tokens['--dsw-specific-sidebar-fill']! },
    accent: skin.palettes[mode].accent,
  }
}

function SkinSettingsRow({ setSkin, t, useStore }: SkinRowProps): JSX.Element {
  const activeId = useStore(state => state.activeId)
  const ready = useStore(state => state.ready)
  const mode = useStore(state => state.mode)
  return (
    <div className="flex flex-col gap-2.5 border-b border-border py-4">
      <div className="flex flex-col gap-0.5">
        <div className="text-sm font-medium leading-[22px] text-foreground">{t('skins.title')}</div>
        <div className="text-xs leading-[18px] text-subtle-foreground">{t('skins.description')}</div>
      </div>
      <ToggleGroup unstyled type="single" aria-label={t('skins.title')} value={activeId || 'original'} disabled={!ready} onValueChange={value => { if (value) setSkin(value === 'original' ? null : value) }} className="grid grid-cols-[repeat(auto-fit,minmax(126px,1fr))] gap-[9px] max-[720px]:grid-cols-2">
        {[DEFAULT_OPTION, ...DESKTOP_SKINS.map(skin => optionFor(skin, mode))].map(option => {
          const selected = activeId === (option.id ?? '')
          return (
            <ToggleGroupItem unstyled
              key={option.id ?? 'default'}
              value={option.id ?? 'original'}
              className="relative flex min-w-0 cursor-pointer flex-col overflow-hidden rounded-[14px] border border-border bg-surface p-0 text-left font-[inherit] text-foreground transition-[border-color,box-shadow,transform] duration-[120ms] ease-in-out hover:-translate-y-px hover:border-border-strong disabled:cursor-wait disabled:opacity-[.58] disabled:transform-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand data-[state=on]:border-brand data-[state=on]:shadow-[0_0_0_1px_var(--dsw-alias-brand-primary)] motion-reduce:transition-none"
              aria-label={t(option.label)}
            >
              <span
                aria-hidden="true"
                data-tockteam-skin-preview="diagonal"
                className="block aspect-video w-full border-b border-[var(--dsw-alias-border-l1)] bg-[linear-gradient(135deg,var(--tockteam-skin-preview-light)_0_49%,var(--tockteam-skin-preview-dark)_50%_100%)]"
                style={{ '--tockteam-skin-preview-light': option.preview.light, '--tockteam-skin-preview-dark': option.preview.dark } as CSSProperties}
              />
              <span className="grid grid-cols-[9px_minmax(0,1fr)_auto] items-center gap-1.5 px-[9px] pt-2 pb-[9px]">
                <span className="size-2 rounded-full" style={{ background: option.accent }} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-xs font-semibold leading-[17px]">{t(option.label)}</span>
                  <span className="truncate text-[10px] leading-[14px] text-subtle-foreground">{t(option.mode)}</span>
                </span>
                {selected && (
                  <span className="grid size-[18px] place-items-center rounded-full bg-brand text-[var(--dsw-alias-bg-base)] [&_svg]:size-3 [&_svg]:stroke-[2.5]" title={t('skins.selected')}><Check aria-hidden="true" /></span>
                )}
              </span>
            </ToggleGroupItem>
          )
        })}
      </ToggleGroup>
    </div>
  )
}

function installSettingsStyles(): () => void {
  const style = document.createElement('style')
  style.setAttribute(SETTINGS_STYLE_ATTRIBUTE, 'true')
  style.textContent = __TOCKTEAM_TAILWIND_CSS__
  document.head.append(style)
  return () => { style.remove() }
}

function syncActions(
  actions: BoundSkinActions | undefined,
  snapshot: DesktopSkinsSnapshot,
  ready: boolean,
  mode: 'light' | 'dark',
): void {
  actions?.sync(snapshot.activeId ?? '', ready, snapshot.revision, mode)
}

function SkinPaletteCommands(props: TockTutorPaletteOwnerProps & SkinRowProps & {
  setTheme(id: 'dark' | 'light' | 'system'): void
  toggleTheme(): void
  useStore<T>(selector: (state: SkinRowState) => T): T
}): ReactNode {
  const ready = props.useStore(state => state.ready)
  const [pickerOpen, setPickerOpen] = useState(false)
  const pickerOpener = useRef<HTMLElement | null>(null)
  useEffect(() => {
    // The command palette disappears on handoff; retain its still-mounted opener.
    const rememberFocus = (): void => {
      const target = document.activeElement
      if (target instanceof HTMLElement && target !== document.body && !target.closest('[role="dialog"]')) pickerOpener.current = target
    }
    rememberFocus()
    document.addEventListener('focusin', rememberFocus)
    return () => document.removeEventListener('focusin', rememberFocus)
  }, [])
  const commands = useMemo(() => [
    { handoff: true, label: 'Change Theme…', run: ready ? () => setPickerOpen(true) : undefined },
    ...([['dark', 'Use Dark Theme'], ['light', 'Use Light Theme'], ['system', 'Use System Theme']] as const)
      .map(([id, label]) => ({ label, run: ready ? () => props.setTheme(id) : undefined })),
    { label: 'Toggle Theme', run: ready ? props.toggleTheme : undefined },
  ], [ready, props.setTheme, props.toggleTheme])
  return <>
    <TockTutorPaletteContribution {...props} commands={commands} provider="skins" />
    <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
      <DialogContent aria-describedby={undefined} onCloseAutoFocus={event => {
        event.preventDefault()
        const opener = pickerOpener.current
        if (opener?.isConnected && !opener.closest('[aria-hidden="true"], [inert]')) opener.focus()
      }}>
        <DialogTitle>Change Theme</DialogTitle>
        <SkinSettingsRow setSkin={props.setSkin} t={props.t} useStore={props.useStore} />
      </DialogContent>
    </Dialog>
  </>
}

export function apply(ctx: ClientContext): void {
  const locale = ctx.get('locale') as LocaleService
  const slots = ctx.get('slots') as SlotsService
  const theme = ctx.get('theme') as ThemeService

  ctx.effect(
    () => locale.register('tockteam.skins', DESKTOP_SKINS_MESSAGES),
    'tockteam-skins: dictionaries',
  )
  ctx.effect(
    () => typeof document === 'undefined' ? undefined : installSettingsStyles(),
    'tockteam-skins: Tailwind utilities',
  )

  ctx.effect(
    () => typeof document === 'undefined' ? undefined : installButtonHintPolicy(document),
    'tockteam-skins: button hover hints',
  )

  const storage = typeof fetch === 'undefined'
    ? memoryStorage()
    : new DesktopSkinPreferencesStorage(fetch.bind(globalThis) as PreferencesFetch)
  const controller = new DesktopSkinsController(
    theme,
    storage,
    new SkinDomPresenter(typeof document === 'undefined' ? undefined : document),
  )
  const store = defineStore({
    init: () => ({ activeId: '', ready: false, revision: -1, mode: theme.getTheme().active.colorScheme }),
    actions: {
      sync: (draft, activeId: string, ready: boolean, revision: number, mode: 'light' | 'dark') => {
        if (revision < draft.revision) return
        draft.activeId = activeId
        draft.ready = ready
        draft.revision = revision
        draft.mode = mode
      },
    },
  })
  let bound: BoundSkinActions | undefined
  let paletteBound: BoundSkinActions | undefined
  let ready = false
  const syncOwners = (snapshot: DesktopSkinsSnapshot, ready: boolean, mode: 'light' | 'dark'): void => {
    for (const actions of [bound, paletteBound]) syncActions(actions, snapshot, ready, mode)
  }

  ctx.effect(() => {
    let disposed = false
    let started = false
    let stopTheme: (() => void) | void
    let stopController: (() => void) | undefined
    let removeService: (() => Promise<void> | void) | void
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (!ready || !matchesThemeHotkey(event)) return
      event.preventDefault()
      event.stopPropagation()
      controller.toggleTheme()
    }
    if (typeof window !== 'undefined') window.addEventListener('keydown', handleKeyDown, true)
    // DSH resolves required client services before remote preferences finish loading.
    // Consumers can subscribe now; the controller publishes the saved choice on start().
    removeService = ctx.reflect.provide('desktopSkins', controller, undefined)
    const boot = async (): Promise<void> => {
      if (storage instanceof DesktopSkinPreferencesStorage) {
        try {
          await storage.load()
        } catch (error) {
          console.error('skins: failed to load preferences', error)
        }
      }
      if (disposed) return
      controller.start()
      started = true
      ready = true
      stopTheme = ctx.on('theme/change', snapshot => {
        controller.adopt(snapshot)
        syncOwners(controller.getSnapshot(), true, snapshot.active.colorScheme)
      })
      stopController = controller.subscribe(() => {
        syncOwners(controller.getSnapshot(), true, theme.getTheme().active.colorScheme)
      })
      syncOwners(controller.getSnapshot(), true, theme.getTheme().active.colorScheme)
    }
    void boot()
    return () => {
      disposed = true
      ready = false
      if (typeof window !== 'undefined') window.removeEventListener('keydown', handleKeyDown, true)
      stopTheme?.()
      stopController?.()
      if (started) controller.dispose()
      void removeService?.()
    }
  }, 'tockteam-skins: controller')

  slots.inject(TOCKTUTOR_PALETTE_COMMANDS_SLOT, () => slots.register({
    id: 'tockteam-skins-palette-commands', name: TOCKTUTOR_PALETTE_COMMANDS_SLOT, order: 0,
    locale: SETTINGS_NAMESPACE, store,
    inject: actions => {
      paletteBound = actions
      syncActions(actions, controller.getSnapshot(), ready, theme.getTheme().active.colorScheme)
      return { setTheme: (id: 'dark' | 'light' | 'system') => { if (ready) theme.setTheme(id) }, toggleTheme: () => { if (ready) controller.toggleTheme() }, setSkin: (id: string | null) => { if (ready) controller.setSkin(id) } }
    },
  }, SkinPaletteCommands))

  // The pinned General section has no heading; use its own localized nav label.
  slots.inject('settings.general.item', () => slots.register({
    name: 'settings.general.item',
    id: 'tockteam-general-heading',
    order: -100,
    locale: 'settings',
  }, ({ t }: { t: (key: 'general.nav') => string }) => (
    <h2 className="m-0 mb-3 text-lg font-semibold leading-6 text-foreground">{t('general.nav')}</h2>
  )))

  slots.inject('settings.general.item', () => slots.register({
    name: 'settings.general.item',
    id: 'tockteam-skins',
    order: 20,
    store,
    locale: SETTINGS_NAMESPACE,
    inject: actions => {
      bound = actions
      syncActions(bound, controller.getSnapshot(), ready, theme.getTheme().active.colorScheme)
      return { setSkin: (id: string | null) => { if (ready) controller.setSkin(id) } }
    },
  }, SkinSettingsRow))
}

function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    get length() { return values.size },
    clear: () => { values.clear() },
    getItem: key => values.get(key) ?? null,
    key: index => [...values.keys()][index] ?? null,
    removeItem: key => { values.delete(key) },
    setItem: (key, value) => { values.set(key, value) },
  }
}
