import { userRaycastShortcut } from './user-raycast-shortcut.ts'

export const ToastStyle = Object.freeze({ Success: 'SUCCESS', Failure: 'FAILURE', Animated: 'ANIMATED' } as const)
export type ToastStyle = typeof ToastStyle[keyof typeof ToastStyle]
export type ToastActionOptions = Readonly<{ title: string; shortcut?: unknown; onAction: (toast: ToastHandle) => unknown }>
export type ToastOptions = Readonly<{ title: string; message?: string; style?: ToastStyle | 'success' | 'failure' | 'animated'; primaryAction?: ToastActionOptions; secondaryAction?: ToastActionOptions }>
export type ToastLifecycle = Readonly<{ id: string; operation: 'show' | 'update' | 'hide'; title: string; message: string; style: 'success' | 'failure' | 'animated'; onDismiss: () => void; primaryAction?: Readonly<{ title: string; shortcut?: string; onAction: () => unknown }>; secondaryAction?: Readonly<{ title: string; shortcut?: string; onAction: () => unknown }> }>
export interface ToastHandle { title: string; message: string | undefined; style: ToastOptions['style']; primaryAction: ToastActionOptions | undefined; secondaryAction: ToastActionOptions | undefined; show(): Promise<void>; hide(): Promise<void> }
type State = { title: string; message: string | undefined; style: ToastStyle; primaryAction: ToastActionOptions | undefined; secondaryAction: ToastActionOptions | undefined }
type Publication = { status: 'visible' | 'hidden' | 'rejected' | 'dismissed'; previous: Publication | undefined }
type Provider = { owner: symbol; legacy: (value: { title: string; message: string; style: ToastLifecycle['style'] }) => void; lifecycle?: ((value: ToastLifecycle) => void | Promise<void>) | undefined }
const text = (value: unknown, limit: number): value is string => typeof value === 'string' && value.length <= limit && value.isWellFormed()
const data = (value: unknown): value is Record<string, unknown> => value !== null && typeof value === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(value))
  && Reflect.ownKeys(value).every(key => { const descriptor = Object.getOwnPropertyDescriptor(value, key)!; return typeof key === 'string' && descriptor.enumerable && Object.hasOwn(descriptor, 'value') })
const style = (value: unknown): ToastStyle => {
  if (value === undefined) return ToastStyle.Success
  if (value === 'SUCCESS' || value === 'success') return ToastStyle.Success
  if (value === 'FAILURE' || value === 'failure') return ToastStyle.Failure
  if (value === 'ANIMATED' || value === 'animated') return ToastStyle.Animated
  throw new Error('Invalid Toast style')
}
const shortcut = (value: unknown): unknown => {
  if (value === undefined) return undefined
  if (!data(value) || Object.keys(value).sort().join(',') !== 'key,modifiers' || !text(value.key, 64)
    || !Array.isArray(value.modifiers) || Object.getPrototypeOf(value.modifiers) !== Array.prototype || value.modifiers.length > 4
    || Reflect.ownKeys(value.modifiers).length !== value.modifiers.length + 1
    || !Array.from({ length: value.modifiers.length }, (_, index) => Object.getOwnPropertyDescriptor(value.modifiers, index)).every(item => item?.enumerable && Object.hasOwn(item, 'value') && typeof item.value === 'string')) throw new Error('Invalid Toast shortcut')
  const copy = Object.freeze({ key: value.key, modifiers: Object.freeze([...value.modifiers]) })
  if (!userRaycastShortcut(JSON.stringify(copy), false)) throw new Error('Invalid Toast shortcut')
  return copy
}
const action = (value: unknown): ToastActionOptions | undefined => {
  if (value === undefined) return undefined
  if (!data(value) || Object.keys(value).some(key => !['title', 'onAction', 'shortcut'].includes(key)) || !text(value.title, 512) || !value.title || typeof value.onAction !== 'function') throw new Error('Invalid Toast action')
  return Object.freeze({ title: value.title, onAction: value.onAction as ToastActionOptions['onAction'], ...(value.shortcut === undefined ? {} : { shortcut: shortcut(value.shortcut) }) })
}
const state = (value: unknown): State => {
  if (!data(value) || Object.keys(value).some(key => !['title', 'message', 'style', 'primaryAction', 'secondaryAction'].includes(key))
    || !text(value.title, 512) || value.message !== undefined && !text(value.message, 4096)) throw new Error('Invalid Toast options')
  return { title: value.title, message: value.message as string | undefined, style: style(value.style), primaryAction: action(value.primaryAction), secondaryAction: action(value.secondaryAction) }
}

/** Public handles stay with their creating compatibility owner; callbacks never become wire data. */
export function createUserRaycastToastApi(provider: () => Provider) {
  let sequence = 0
  class Toast {
    static readonly Style = ToastStyle
    readonly #provider: Provider
    readonly #id: string
    #state: State
    #publication: Publication | undefined
    get #visible(): boolean { return this.#publication?.status === 'visible' }
    constructor(options: ToastOptions) {
      this.#state = state(options); this.#provider = provider()
      if (!Number.isSafeInteger(++sequence)) throw new Error('Toast identity is exhausted')
      this.#id = `toast-${sequence}`
    }
    #current(): void { if (provider().owner !== this.#provider.owner) throw new Error('Toast owner is no longer current') }
    #publish(operation: ToastLifecycle['operation'], next = this.#state): void | Promise<void> {
      this.#current()
      if (!this.#provider.lifecycle) throw new Error('Toast lifecycle is unavailable')
      const project = (value: ToastActionOptions | undefined) => value === undefined ? undefined : Object.freeze({ title: value.title,
        ...(value.shortcut === undefined ? {} : { shortcut: JSON.stringify(value.shortcut) }), onAction: () => value.onAction(this) })
      const primaryAction = operation === 'hide' ? undefined : project(next.primaryAction), secondaryAction = operation === 'hide' ? undefined : project(next.secondaryAction)
      // Setters can publish again before an earlier receipt arrives. Keep only
      // the pending chain back to the most recent successful delivery.
      const publication: Publication = { status: operation === 'hide' ? 'hidden' : 'visible', previous: this.#publication }
      const commit = (): void => { publication.previous = undefined }
      const restore = (): void => {
        if (publication.status === 'dismissed') return
        publication.status = 'rejected'
        while (this.#publication?.status === 'rejected') this.#publication = this.#publication.previous
      }
      this.#publication = publication
      try {
        const delivered = this.#provider.lifecycle(Object.freeze({ id: this.#id, operation, title: next.title, message: next.message ?? '', style: next.style.toLowerCase() as ToastLifecycle['style'],
          onDismiss: () => {
            if (publication.status === 'rejected') return
            publication.status = 'dismissed'
            commit()
          },
          ...(primaryAction ? {primaryAction} : {}), ...(secondaryAction ? {secondaryAction} : {}) }))
        // Observe rejection even for setters, which cannot return a delivery receipt.
        if (delivered) void delivered.then(commit, restore)
        else commit()
        return delivered
      } catch (error) { restore(); throw error }
    }
    #change(next: State): void { this.#current(); if (this.#visible) this.#publish('update', next); this.#state = next }
    get title(): string { return this.#state.title }
    set title(value: string) { this.#change(state({ ...this.#state, title: value })) }
    get message(): string | undefined { return this.#state.message }
    set message(value: string | undefined) { this.#change(state({ ...this.#state, message: value })) }
    get style(): ToastStyle { return this.#state.style }
    set style(value: ToastOptions['style']) { this.#change(state({ ...this.#state, style: value })) }
    get primaryAction(): ToastActionOptions | undefined { return this.#state.primaryAction }
    set primaryAction(value: ToastActionOptions | undefined) { this.#change(state({ ...this.#state, primaryAction: value })) }
    get secondaryAction(): ToastActionOptions | undefined { return this.#state.secondaryAction }
    set secondaryAction(value: ToastActionOptions | undefined) { this.#change(state({ ...this.#state, secondaryAction: value })) }
    async show(): Promise<void> {
      await this.#publish(this.#visible ? 'update' : 'show')
      this.#current()
    }
    async hide(): Promise<void> {
      this.#current(); if (!this.#provider.lifecycle) throw new Error('Toast lifecycle is unavailable')
      if (this.#visible) await this.#publish('hide')
      this.#current()
    }
  }
  async function showToast(options: ToastOptions): Promise<Toast>
  async function showToast(style: ToastOptions['style'], title: string, message?: string): Promise<Toast>
  async function showToast(value: ToastOptions | ToastOptions['style'], title?: string, message?: string): Promise<Toast> {
    const options = typeof value === 'string' ? { style: value, title: title ?? '', message } : value
    const toast = new Toast(options as ToastOptions), current = provider()
    if (current.lifecycle) await toast.show()
    else {
      if (toast.primaryAction || toast.secondaryAction) throw new Error('Toast lifecycle actions are unavailable')
      current.legacy({ title: toast.title, message: toast.message ?? '', style: toast.style.toLowerCase() as ToastLifecycle['style'] })
    }
    return toast
  }
  return { Toast, showToast }
}
