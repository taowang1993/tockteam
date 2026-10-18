import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useSyncExternalStore, type ComponentType } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { apply } from '../../../../skins/src/client/plugin.tsx'
import { DESKTOP_SKINS_MESSAGES } from '../../../../skins/src/client/i18n.ts'
import type { DesktopSkins, ThemeService, ThemeSnapshot } from '../../../../skins/src/client/skin-controller.ts'
import type { TockTutorPaletteCommand, TockTutorPaletteOwnerProps } from '../../../../sidebar/src/client/tocktutor-route.ts'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

type RowState = { activeId: string; ready: boolean; revision: number; mode: 'dark' | 'light' }
type Actions = { sync(activeId: string, ready: boolean, revision: number, mode: 'dark' | 'light'): void }
type OwnerProps = TockTutorPaletteOwnerProps & {
  t(key: keyof typeof DESKTOP_SKINS_MESSAGES.en): string
  useStore<T>(selector: (state: RowState) => T): T
}

function fixture(load?: Promise<Response>) {
  let preferences = { activeId: null as string | null, fallbackTheme: 'dark', version: 2 }
  const fetch = vi.fn(async (_input, init) => {
    if (init?.method === 'PUT') preferences = JSON.parse(init.body)
    return load && !init?.method ? await load : new Response(JSON.stringify(preferences), { status: 200 })
  })
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('__TOCKTEAM_TAILWIND_CSS__', '')
  let snapshot: ThemeSnapshot = { preference: 'dark', active: { id: 'dark', colorScheme: 'dark', tokens: {} }, revision: 0 }
  let onThemeChange: ((value: ThemeSnapshot) => void) | undefined
  const theme: ThemeService = {
    getTheme: () => snapshot,
    setTheme: vi.fn(id => {
      snapshot = { preference: id, active: { id: id === 'system' ? 'dark' : id, colorScheme: id === 'light' ? 'light' : 'dark', tokens: {} }, revision: snapshot.revision + 1 }
      onThemeChange?.(snapshot)
    }),
    overrideTokens: (_source, tokens) => {
      const refresh = (values: ThemeSnapshot['active']['tokens']) => { snapshot = { ...snapshot, active: { ...snapshot.active, tokens: values }, revision: snapshot.revision + 1 }; onThemeChange?.(snapshot) }
      refresh(Object.fromEntries(Object.entries(tokens).map(([key, pair]) => [key, pair[snapshot.active.colorScheme]])))
      return () => refresh({})
    },
  }
  let row: RowState = { activeId: '', ready: false, revision: -1, mode: 'dark' }
  const listeners = new Set<() => void>()
  const actions: Actions = { sync(activeId, ready, revision, mode) { row = { activeId, ready, revision, mode }; for (const listener of listeners) listener() } }
  const useStore: OwnerProps['useStore'] = selector => selector(useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener) } }, () => row))
  const registrations = new Map<string, { component: ComponentType<OwnerProps>; injected: object }>()
  const published = new Map<string, readonly TockTutorPaletteCommand[]>()
  const publishCommands: OwnerProps['publishCommands'] = (provider, commands) => { published.set(provider, commands); return () => { published.delete(provider) } }
  const disposers: (() => void)[] = []
  let skins!: DesktopSkins
  const ctx = {
    get: (name: string) => name === 'theme' ? theme : name === 'locale' ? { register: () => () => {} } : {
      inject: (_name: string, register: () => unknown) => { register() },
      register: (options: { id: string; inject?: (actions: Actions) => object }, component: ComponentType<OwnerProps>) => {
        registrations.set(options.id, { component, injected: options.inject?.(actions) ?? {} })
      },
    },
    effect: (effect: () => (() => void) | void) => { const stop = effect(); if (stop) disposers.push(stop) },
    on: (_event: string, listener: typeof onThemeChange) => { onThemeChange = listener; return () => { onThemeChange = undefined } },
    reflect: { provide: (_name: string, value: DesktopSkins) => { skins = value; return () => {} } },
  }
  apply(ctx as Parameters<typeof apply>[0])
  const registration = registrations.get('tockteam-skins-palette-commands')!
  const t: OwnerProps['t'] = key => DESKTOP_SKINS_MESSAGES.en[key]
  const view = render(<registration.component {...registration.injected} publishCommands={publishCommands} useStore={useStore} t={t} />)
  return { command: (label: string) => published.get('skins')?.find(command => command.label === label), fetch, preferences: () => preferences,
    registrations, skins, theme, row: () => row, renderSettings: () => {
      const settings = registrations.get('tockteam-skins')!
      return render(<settings.component {...settings.injected} useStore={useStore} t={t} publishCommands={publishCommands} />)
    },
    async dispose() { view.unmount(); for (const stop of disposers.toReversed()) stop(); await Promise.resolve() },
  }
}

async function openPicker(owner: ReturnType<typeof fixture>) {
  await waitFor(() => expect(owner.command('Change Theme…')?.run).toBeTypeOf('function'))
  act(() => owner.command('Change Theme…')!.run!())
  return screen.findByRole('dialog', { name: 'Change Theme' })
}

it('publishes Change Theme from the skin owner and opens the existing picker without applying a choice', async () => {
  const owner = fixture()
  try {
    await waitFor(() => expect(owner.row().ready).toBe(true))
    const before = owner.theme.getTheme()
    const stored = owner.preferences()
    const dialog = await openPicker(owner)
    expect(owner.command('Change Theme…')?.handoff).toBe(true)
    expect(owner.theme.getTheme()).toEqual(before)
    expect(owner.preferences()).toEqual(stored)
    expect(within(dialog).getByRole('radiogroup', { name: 'TockTeam Skin' })).toBeDefined()
    expect(within(dialog).getByRole('radio', { name: 'Default' }).getAttribute('aria-checked')).toBe('true')
    expect(['Navy', 'Jade', 'Ember'].map(name => within(dialog).getByRole('radio', { name }).textContent)).toHaveLength(3)
    expect(owner.registrations.has('tockteam-skins')).toBe(true)
  } finally { await owner.dispose() }
})

it.each(['Navy', 'Jade', 'Ember'] as const)('applies %s through the existing skin owner and lets Default restore the built-in theme', async name => {
  const owner = fixture()
  try {
    const dialog = await openPicker(owner)
    fireEvent.click(within(dialog).getByRole('radio', { name }))
    await waitFor(() => expect(owner.skins.getSnapshot().activeId).toBe(`tockteam-skin-${name.toLowerCase()}`))
    expect(owner.theme.getTheme().preference).toBe('dark')
    expect(document.body.dataset.tockteamSkin).toBe(`tockteam-skin-${name.toLowerCase()}`)
    await waitFor(() => expect(owner.preferences().activeId).toBe(`tockteam-skin-${name.toLowerCase()}`))
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Default' }))
    await waitFor(() => expect(owner.skins.getSnapshot().activeId).toBeNull())
    expect(owner.theme.getTheme().preference).toBe('dark')
    expect(document.body.dataset.tockteamSkin).toBeUndefined()
    await waitFor(() => expect(owner.preferences().activeId).toBeNull())
  } finally { await owner.dispose() }
})

it('keeps the picker synchronized with Settings and leaves the four existing appearance commands usable', async () => {
  const owner = fixture()
  try {
    await waitFor(() => expect(owner.row().ready).toBe(true))
    const settings = owner.renderSettings()
    fireEvent.click(within(settings.container).getByRole('radio', { name: 'Jade' }))
    const dialog = await openPicker(owner)
    expect(within(dialog).getByRole('radio', { name: 'Jade' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Ember' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(within(settings.container).getByRole('radio', { name: 'Ember' }).getAttribute('aria-checked')).toBe('true')
    for (const [label, expected] of [['Use Light Theme', 'light'], ['Use Dark Theme', 'dark'], ['Use System Theme', 'system'], ['Toggle Theme', 'light']] as const) {
      act(() => owner.command(label)!.run!())
      expect(owner.theme.getTheme().preference).toBe(expected)
      expect(owner.skins.getSnapshot().activeId).toBe('tockteam-skin-ember')
    }
    settings.unmount()
  } finally { await owner.dispose() }
})

it('disables Change Theme until saved preferences are loaded', async () => {
  let release!: (value: Response) => void
  const owner = fixture(new Promise<Response>(resolve => { release = resolve }))
  try {
    expect(owner.command('Change Theme…')?.run).toBeUndefined()
    expect(screen.queryByRole('dialog', { name: 'Change Theme' })).toBeNull()
    await act(async () => { release(new Response('{"activeId":null,"fallbackTheme":"dark","version":2}', { status: 200 })) })
    expect(await openPicker(owner)).toBeDefined()
  } finally { release(new Response('{}')); await owner.dispose() }
})

it('dismisses on Escape and returns keyboard focus to the original editor, not the removed palette', async () => {
  const editor = render(<textarea aria-label="Note Draft" defaultValue="Unsaved draft remains intact." />)
  const owner = fixture()
  try {
    const draft = screen.getByRole('textbox', { name: 'Note Draft' }) as HTMLTextAreaElement
    act(() => draft.focus())
    const palette = render(<div role="dialog" aria-label="Command Palette"><input aria-label="Search Commands" /></div>)
    act(() => screen.getByRole('textbox', { name: 'Search Commands' }).focus())
    await waitFor(() => expect(owner.command('Change Theme…')?.run).toBeTypeOf('function'))
    act(() => { owner.command('Change Theme…')!.run!(); palette.unmount() })
    const dialog = await screen.findByRole('dialog', { name: 'Change Theme' })
    await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole('radio', { name: 'Default' })))
    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Change Theme' })).toBeNull())
    await waitFor(() => expect(document.activeElement).toBe(draft))
    expect(draft.value).toBe('Unsaved draft remains intact.')
  } finally { await owner.dispose(); editor.unmount() }
})

it('dismisses by clicking outside the picker without changing the selected theme', async () => {
  const owner = fixture()
  try {
    await openPicker(owner)
    const before = owner.theme.getTheme()
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    const overlay = document.querySelector('[data-slot="dialog-overlay"]')!
    fireEvent.pointerDown(overlay, { button: 0, isPrimary: true })
    fireEvent.pointerUp(overlay, { button: 0, isPrimary: true })
    fireEvent.click(overlay)
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Change Theme' })).toBeNull())
    expect(owner.theme.getTheme()).toEqual(before)
  } finally { await owner.dispose() }
})

it('does not restore focus to an editor that has gone away', async () => {
  const editor = render(<textarea aria-label="Note Draft" />)
  const owner = fixture()
  try {
    act(() => screen.getByRole('textbox', { name: 'Note Draft' }).focus())
    const dialog = await openPicker(owner)
    editor.unmount()
    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Change Theme' })).toBeNull())
    expect(document.activeElement).toBe(document.body)
  } finally { await owner.dispose(); editor.unmount() }
})

it('does not revive a removed owner when preference loading finishes late', async () => {
  let release!: (value: Response) => void
  const owner = fixture(new Promise<Response>(resolve => { release = resolve }))
  await owner.dispose()
  await act(async () => { release(new Response('{"activeId":"tockteam-skin-navy","fallbackTheme":"dark","version":2}', { status: 200 })) })
  expect(owner.command('Change Theme…')).toBeUndefined()
  expect(owner.skins.getSnapshot().activeId).toBeNull()
  expect(document.body.dataset.tockteamSkin).toBeUndefined()
})

it('withdraws the command and picker when the owning slot unmounts', async () => {
  const owner = fixture()
  await openPicker(owner)
  await owner.dispose()
  expect(owner.command('Change Theme…')).toBeUndefined()
  expect(screen.queryByRole('dialog', { name: 'Change Theme' })).toBeNull()
  expect(document.querySelector('[data-tockteam-skins]')).toBeNull()
  expect(document.body.dataset.tockteamSkin).toBeUndefined()
})
