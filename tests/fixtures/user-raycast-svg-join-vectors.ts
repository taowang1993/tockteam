type Paint = { matrix: number[]; strokeWidth: number; dashes: number[]; stroke: { rgba?: number[] }; strokePath?: number[]; strokeOutput?: number[] }
type Observation = { paints: Paint[]; budget: { commands?: number } | null }
type Vector = { name: string; svg: string; check?: (actual: Observation) => void; walked?: boolean; paintCount?: number }

// Supplied SVG and shape-level observations only; native join geometry is
// checked separately with supplied points through the production math helper.
export function userRaycastSVGJoinVectors(dataClose: (actual: unknown, expected: unknown) => void): Vector[] {
  const vectors: Vector[] = []
  const add = (name: string, svg: string, check?: Vector['check'], options: Partial<Vector> = {}): void => {
    vectors.push({ name, svg, ...(check ? { check } : {}), walked: true, paintCount: 1, ...options })
  }
  const joined = (actual: Observation, expected: number[] = [3]): void => {
    const values = actual.paints.map(paint => Reflect.get(paint, 'join')).filter(value => value !== undefined)
    dataClose(values, expected)
  }

  add('miter-clip left turn retains the joined path', '<svg><path d="M2 4 L14 4 L14 16" fill="none" stroke="red" stroke-width="2" stroke-linejoin="miter-clip"/></svg>', actual => joined(actual))
  add('miter-clip right turn retains the joined path', '<svg><path d="M2 16 L14 16 L14 4" fill="none" stroke="blue" stroke-width="3" stroke-linejoin="miter-clip"/></svg>', actual => joined(actual))
  add('miter-clip low miter limit is accepted at a sharp corner', '<svg><path d="M1 16 L10 2 L19 16" fill="none" stroke="red" stroke-width="4" stroke-linejoin="miter-clip" stroke-miterlimit="1"/></svg>', actual => joined(actual))
  add('miter-clip higher miter limit keeps the same corner policy', '<svg><path d="M1 16 L10 2 L19 16" fill="none" stroke="red" stroke-width="4" stroke-linejoin="miter-clip" stroke-miterlimit="4"/></svg>', actual => joined(actual))
  add('closed miter-clip triangle retains every corner', '<svg><path d="M2 2 L18 2 L10 18 Z" fill="none" stroke="red" stroke-width="2" stroke-linejoin="miter-clip"/></svg>', actual => joined(actual))
  add('closed miter-clip rectangle retains its four corners', '<svg><rect x="2" y="3" width="12" height="8" fill="none" stroke="red" stroke-width="2" stroke-linejoin="miter-clip"/></svg>', actual => joined(actual))
  add('rounded miter-clip rectangle retains curved and straight joins', '<svg><rect x="2" y="3" width="12" height="8" rx="2" fill="none" stroke="red" stroke-width="2" stroke-linejoin="miter-clip"/></svg>', actual => joined(actual))
  add('miter-clip applies at a cubic-to-line corner', '<svg><path d="M1 12 C4 2 8 2 10 12 L18 12" fill="none" stroke="red" stroke-width="2" stroke-linejoin="miter-clip"/></svg>', actual => joined(actual))
  add('miter-clip keeps a straight two-segment path', '<svg><path d="M2 8 L10 8 L18 8" fill="none" stroke="red" stroke-width="2" stroke-linejoin="miter-clip"/></svg>', actual => joined(actual))
  add('miter-clip handles a zero-length leading segment before a real corner', '<svg><path d="M2 2 L2 2 L12 2 L12 12" fill="none" stroke="red" stroke-width="2" stroke-linejoin="miter-clip"/></svg>', actual => joined(actual))
  add('miter-clip handles an internal constant segment without changing paint count', '<svg><path d="M2 2 L12 2 L12 2 L12 12" fill="none" stroke="red" stroke-width="2" stroke-linejoin="miter-clip"/></svg>', actual => joined(actual))
  add('miter-clip retains joins across a close and following segment', '<svg><path d="M2 2 L12 2 L12 12 Z L2 12 L2 2" fill="none" stroke="red" stroke-width="2" stroke-linejoin="miter-clip"/></svg>', actual => joined(actual))
  add('dashed miter-clip path preserves dash metrics', '<svg><path d="M2 4 L14 4 L14 16" fill="none" stroke="red" stroke-width="2" stroke-dasharray="3 2" stroke-dashoffset="1" stroke-linejoin="miter-clip"/></svg>', actual => {
    joined(actual); dataClose(actual.paints[0]!.dashes, [3, 2])
  })
  add('transformed fixed-width miter-clip path keeps host-space transforms', '<svg><path d="M2 4 L14 4 L14 16" transform="scale(2)" fill="none" stroke="red" stroke-width="3" stroke-linejoin="miter-clip" vector-effect="non-scaling-stroke"/></svg>', actual => {
    joined(actual); dataClose(actual.paints[0]!.strokePath, [2, 0, 0, 2, 0, 0]); dataClose(actual.paints[0]!.strokeOutput, [1, 0, 0, -1, 0, 32])
  })
  add('inherited miter-clip reaches a path in a group', '<svg><g stroke="red" stroke-width="2" stroke-linejoin="miter-clip"><path d="M2 4 L14 4 L14 16" fill="none"/></g></svg>', actual => joined(actual))
  add('inherited miter-clip reaches a referenced path instance', '<svg><defs><path id="p" d="M2 4 L14 4 L14 16" fill="none"/></defs><g stroke="red" stroke-width="2" stroke-linejoin="miter-clip"><use href="#p"/></g></svg>', actual => joined(actual))
  add('miter-clip preserves user-space gradient coordinates', '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="3" y1="4" x2="7" y2="8"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><path d="M2 4 L14 4 L14 16" fill="none" stroke="url(#g)" stroke-width="2" stroke-linejoin="miter-clip"/></svg>', actual => {
    joined(actual); dataClose(Reflect.get(actual.paints[0]!.stroke, 'geometry'), [3, 4, 7, 8, 0])
  })
  add('miter-clip coexists with a round point cap in mixed path stroke', '<svg><path d="M2 2 L2 2 M3 3 L13 3 L13 13" fill="none" stroke="red" stroke-width="2" stroke-linecap="round" stroke-linejoin="miter-clip"/></svg>', actual => {
    joined(actual); dataClose(Reflect.get(actual.paints[0]!, 'capDots'), [[1, 1, 2, 2]])
    dataClose(Reflect.get(actual.paints[0]!, 'pointStroke') ?? false, false)
  })
  add('miter-clip coexists with a square point cap in mixed path stroke', '<svg><path d="M2 2 L2 2 M3 3 L13 3 L13 13" fill="none" stroke="red" stroke-width="2" stroke-linecap="square" stroke-linejoin="miter-clip"/></svg>', actual => {
    joined(actual); dataClose(Reflect.get(actual.paints[0]!, 'capDots'), [[1, 1, 2, 2]])
    dataClose(Reflect.get(actual.paints[0]!, 'pointStroke') ?? false, false)
  })
  add('miter-clip stroke remains present through mask content and target', '<svg><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><path d="M2 4 L14 4 L14 16" fill="none" stroke="white" stroke-width="2" stroke-linejoin="miter-clip"/></mask></defs><rect x="1" y="1" width="20" height="20" fill="red" mask="url(#m)"/></svg>', actual => joined(actual), { paintCount: 2 })
  add('unsupported arcs join stays fail-closed on a real corner', '<svg><path d="M2 2 L12 2 L12 12" fill="none" stroke="red" stroke-width="2" stroke-linejoin="arcs"/></svg>', undefined, { walked: false, paintCount: 0 })

  add('miter-clip admits an ellipse with smooth native segments', '<svg><ellipse cx="10" cy="10" rx="6" ry="4" fill="none" stroke="red" stroke-width="2" stroke-linejoin="miter-clip"/></svg>', actual => joined(actual))
  add('unused miter-clip does not discard fill-only artwork', '<svg><path d="M2 2L12 2L12 12Z" fill="blue" stroke="none" stroke-linejoin="miter-clip"/></svg>', actual => {
    joined(actual,[]); dataClose(Reflect.get(actual.paints[0]!, 'fill'), {none:false,rgba:[0,0,1,1]})
  })

  // The observer emits only the distinct clipped join; inert standard joins are omitted.
  const blueFill=(actual: Observation): void => {
    joined(actual,[]); dataClose(Reflect.get(actual.paints[0]!, 'fill'), {none:false,rgba:[0,0,1,1]})
  }
  add('an unused arcs join preserves a closed path fill', '<svg><path d="M2 2L12 2L12 12Z" fill="blue" stroke="none" stroke-linejoin="arcs"/></svg>', blueFill)
  add('an unused arcs join preserves a rounded rectangle fill', '<svg><rect x="2" y="3" width="12" height="8" rx="2" fill="blue" stroke="none" stroke-linejoin="arcs"/></svg>', blueFill)
  add('an unused inherited arcs join preserves an ellipse fill', '<svg><g fill="blue" stroke="none" stroke-linejoin="arcs"><ellipse cx="10" cy="10" rx="6" ry="4"/></g></svg>', blueFill)
  add('an unused arcs join preserves a referenced fill', '<svg><defs><path id="p" d="M2 2L12 2L12 12Z"/></defs><use href="#p" fill="blue" stroke="none" stroke-linejoin="arcs"/></svg>', blueFill)
  add('an unresolved stroke paint without fallback leaves an unused arcs join', '<svg><path d="M2 2L12 2L12 12Z" fill="blue" stroke="url(#missing)" stroke-linejoin="arcs"/></svg>', blueFill)
  add('an unused arcs join preserves gradient fill coordinates', '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="3" y1="4" x2="7" y2="8"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><path d="M2 2L12 2L12 12Z" fill="url(#g)" stroke="none" stroke-linejoin="arcs"/></svg>', actual => {
    joined(actual,[]); dataClose(Reflect.get(Reflect.get(actual.paints[0]!, 'fill'), 'geometry'),[3,4,7,8,0])
  })
  for(const join of ['arcs','miter-clip']) {
    add(`zero-width ${join} preserves solid fill`, `<svg><path d="M2 2L12 2L12 12Z" fill="blue" stroke="red" stroke-width="0" stroke-linejoin="${join}"/></svg>`, actual => {
      blueFill(actual); dataClose(actual.paints[0]!.strokeWidth,0)
    })
    add(`font-relative zero-width ${join} preserves fixed-width fill`, `<svg><path d="M2 2L12 2L12 12Z" fill="blue" stroke="red" font-size="0" stroke-width="2em" stroke-linejoin="${join}" vector-effect="non-scaling-stroke" transform="scale(2)"/></svg>`, actual => {
      blueFill(actual); dataClose(actual.paints[0]!.strokeWidth,0)
    })
  }
  add('an unused arcs join in mask content preserves the target fill', '<svg><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><path d="M2 2L12 2L12 12Z" fill="white" stroke="none" stroke-linejoin="arcs"/></mask></defs><rect x="1" y="1" width="20" height="20" fill="blue" mask="url(#m)"/></svg>', actual => joined(actual,[]),{paintCount:2})
  add('an unresolved stroke paint with a solid fallback keeps active arcs unavailable', '<svg><path d="M2 2L12 2L12 12Z" fill="blue" stroke="url(#missing) red" stroke-linejoin="arcs"/></svg>',undefined,{walked:false,paintCount:0})

  return vectors
}
