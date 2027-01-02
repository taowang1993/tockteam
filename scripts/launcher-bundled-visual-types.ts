// Structural subset used by the two scenes. The signed runner supplies its verified Playwright binding.
interface Selector {
  locator(css: string): Locator
  getByRole(role: string, options?: { name: string, exact?: boolean }): Locator
}

interface Locator extends Selector {
  and(other: Locator): Locator
  click(): Promise<void>
  count(): Promise<number>
  evaluate<T>(fn: (node: HTMLElement) => T): Promise<T>
  evaluateAll<T>(fn: (nodes: HTMLElement[]) => T): Promise<T>
  fill(value: string): Promise<void>
  filter(options: { hasText: string }): Locator
  first(): Locator
  focus(): Promise<void>
  inputValue(): Promise<string>
  isVisible(): Promise<boolean>
  nth(index: number): Locator
  press(key: string): Promise<void>
  selectOption(value: string): Promise<string[]>
  waitFor(): Promise<void>
}

interface Page extends Selector {
  evaluate<T>(fn: () => T): Promise<Awaited<T>>
  getByLabel(text: string): Locator
  getByText(text: string, options: { exact: boolean }): Locator
  keyboard: { press(key: string): Promise<void> }
  waitForFunction(fn: () => boolean): Promise<unknown>
}

export interface BundledVisualContext {
  launcher: Page
  workbench: Pick<Page, 'evaluate'>
  userData: string
  capture(name: string, required: string | string[]): Promise<void>
  checkpoint(label: string): Promise<void>
}
