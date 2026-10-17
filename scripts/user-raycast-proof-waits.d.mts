export interface HostProofPage {
  evaluate<Argument>(predicate: (argument: Argument) => boolean | Promise<boolean>, argument: Argument): Promise<boolean>
}
export function waitForHostFunction(page: HostProofPage, predicate: () => boolean | Promise<boolean>, argument?: undefined, deadline?: number): Promise<void>
export function waitForHostFunction<Argument>(page: HostProofPage, predicate: (argument: Argument) => boolean | Promise<boolean>, argument: Argument, deadline?: number): Promise<void>
