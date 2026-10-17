export interface TailwindSource {
  base: string
  negated: boolean
  pattern: string
}

export type TailwindObservation =
  | { kind: 'css' | 'dependency' | 'font'; path: string }
  | { kind: 'scanner'; sources: TailwindSource[]; files: string[] }

export function buildTailwindCss(
  root?: string,
  sources?: TailwindSource[],
  observe?: (event: TailwindObservation) => void,
): Promise<string>
