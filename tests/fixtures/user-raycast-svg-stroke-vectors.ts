import assert from 'node:assert/strict'

type Paint = { matrix: number[]; strokeWidth: number; dashes: number[]; stroke: { rgba?: number[] }; strokePath?: number[]; strokeOutput?: number[]; dashPhase?: number }
type Observation = { paints: Paint[]; budget: { commands?: number } | null }
type Vector = { name: string; svg: string; check?: (actual: Observation) => void; walked?: boolean; paintCount?: number; budget?: { commands?: number } }

// First-party SVG strings and numeric observations only. Registration shares
// the strict-model Walker fixture; it starts no native or browser effects.
export function userRaycastSVGStrokeVectors(dataClose: (actual: unknown, expected: unknown) => void): Vector[] {
  const vectors: Vector[] = []
  const add = (name: string, svg: string, check?: Vector['check'], options: Partial<Vector> = {}): void => { vectors.push({ name, svg, ...(check ? { check } : {}), ...options }) }
add('fixed-width dash expansion uses the transformed host path', '<svg><line x2="10" transform="scale(1000)" stroke="red" stroke-dasharray="1 1" vector-effect="non-scaling-stroke"/></svg>', undefined, { walked: false, paintCount: 0 })
add('fixed-width outline is not enlarged by object scale', '<svg><line x2=".5" transform="scale(1000000000)" stroke="red" vector-effect="non-scaling-stroke"/></svg>', undefined, { paintCount: 1 })
add('fixed-width outline is not shrunk by object scale at the coordinate bound', '<svg><line x2="1" transform="matrix(.1 0 0 .1 600000000 0)" stroke="red" stroke-width="300000000" vector-effect="non-scaling-stroke"/></svg>', undefined, { walked: false, paintCount: 0 })
add('fixed-width gradient host coordinates are bounded before native shading', '<svg width="4096" height="1"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x2="100"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><line x2="1" transform="scale(100000000)" stroke="url(#g)" vector-effect="non-scaling-stroke"/></svg>', undefined, { walked: false, paintCount: 0 })
const nonScaling = (actual: Observation, expected: boolean, index = 0) => {
  const paint = actual.paints[index]
  assert.ok(paint, `missing paint ${index}`)
  assert.equal(Reflect.get(paint, 'nonScaling') ?? false, expected)
}
const nonscaling = (name: string, svg: string, check: NonNullable<Vector['check']>, options: Partial<Vector> = {}) => {
  add(name, svg, check, { paintCount: 1, ...options })
}
nonscaling('root fit stays external to authored root transforms and viewBox mapping',
  '<svg width="16" height="8" viewBox="2 3 4 4" preserveAspectRatio="none" transform="translate(1 2)"><g transform="skewX(45)"><line x2="1" stroke="red" stroke-width="25%" stroke-dasharray="1 2" stroke-dashoffset="-4" vector-effect="non-scaling-stroke"/></g></svg>', actual => {
    const p=actual.paints[0]!
    dataClose(p.matrix, [8, 0, 8, -4, -14, 32]); dataClose(p.strokePath, [4, 0, 4, 2, -7, -4])
    dataClose(p.strokeOutput, [2, 0, 0, -2, 0, 24]); assert.equal(p.strokeWidth, 1); assert.equal(p.dashPhase, 2)
  })
nonscaling('symbol viewport mapping changes the host path without replacing the root fit',
  '<svg><symbol id="s" viewBox="0 0 4 4" preserveAspectRatio="none"><line x2="1" stroke="red" vector-effect="non-scaling-stroke"/></symbol><use href="#s" x="2" y="3" width="16" height="8"/></svg>', actual => {
    dataClose(actual.paints[0]!.strokePath, [4, 0, 0, 2, 2, 3]); dataClose(actual.paints[0]!.strokeOutput, [1, 0, 0, -1, 0, 32])
  })
nonscaling('mask content and target keep the same external root fit',
  '<svg width="16" height="16"><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16"><line x2="1" transform="scale(3)" stroke="white" vector-effect="non-scaling-stroke"/></mask></defs><line x2="2" stroke="red" vector-effect="non-scaling-stroke" mask="url(#m)"/></svg>', actual => {
    dataClose(actual.paints.map(p=>p.strokeOutput), [[2, 0, 0, -2, 0, 32], [2, 0, 0, -2, 0, 32]])
    dataClose(actual.paints.map(p=>p.strokePath), [[3, 0, 0, 3, 0, 0], [1, 0, 0, 1, 0, 0]])
  }, { paintCount: 2 })
for (const [name, commands, walked, paintCount] of [
  ['exact remaining copy budget', 32764, true, 1], ['insufficient remaining copy budget', 32765, false, 0],
] as const) nonscaling(`fixed-width path uses the ${name}`,
  '<svg><line x2="1" stroke="red" vector-effect="non-scaling-stroke"/></svg>', actual => assert.equal(actual.budget?.commands, walked ? 32768 : 32767),
  { budget: { commands }, walked, paintCount })
nonscaling('unused fixed-width stroke does not reserve a host path copy or expand dashes',
  '<svg><line x2="1" vector-effect="non-scaling-stroke" stroke-dasharray="1e-12 1e-12"/></svg>', actual => assert.equal(actual.budget?.commands, 32768), { budget: { commands: 32766 } })
nonscaling('zero-width fixed stroke does not reserve a host path copy or expand dashes',
  '<svg><line x2="1" stroke="red" stroke-width="0" vector-effect="non-scaling-stroke" stroke-dasharray="1e-12 1e-12"/></svg>', actual => assert.equal(actual.budget?.commands, 32768), { budget: { commands: 32766 } })

nonscaling('flagged stroke keeps its resolved metrics through a uniform scale',
  '<svg><line x2="10" transform="scale(2)" stroke="red" stroke-width="3" stroke-dasharray="2 1" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix, [2, 0, 0, -2, 0, 32])
    assert.equal(actual.paints[0]!.strokeWidth, 3); dataClose(actual.paints[0]!.dashes, [2, 1])
    dataClose(actual.paints[0]!.strokePath, [2, 0, 0, 2, 0, 0]); dataClose(actual.paints[0]!.strokeOutput, [1, 0, 0, -1, 0, 32])
    nonScaling(actual, true)
  })
nonscaling('flagged stroke follows rotation without changing source-space width',
  '<svg><line x2="10" transform="translate(8 4) rotate(90)" stroke="red" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix, [0, -1, -1, 0, 8, 28]); assert.equal(actual.paints[0]!.strokeWidth, 2)
    nonScaling(actual, true)
  })
nonscaling('flagged stroke follows skew without changing source-space dashes',
  '<svg><line x2="10" transform="skewX(45)" stroke="red" stroke-width="2" stroke-dasharray="3 2" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix, [1, 0, 1, -1, 0, 32]); dataClose(actual.paints[0]!.dashes, [3, 2])
    nonScaling(actual, true)
  })
nonscaling('flagged stroke follows reflection and preserves its paint',
  '<svg><line x2="10" transform="scale(-1 1)" stroke="blue" stroke-width="4" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix, [-1, 0, 0, -1, 0, 32]); dataClose(actual.paints[0]!.stroke.rgba, [0, 0, 1, 1])
    nonScaling(actual, true)
  })
nonscaling('root viewBox transform does not replace the flagged width or dash values',
  '<svg viewBox="0 0 100 100"><line x2="50" stroke="red" stroke-width="4" stroke-dasharray="1 2" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix, [.32, 0, 0, -.32, 0, 32]); assert.equal(actual.paints[0]!.strokeWidth, 4)
    dataClose(actual.paints[0]!.strokePath, [1, 0, 0, 1, 0, 0]); dataClose(actual.paints[0]!.strokeOutput, [.32, 0, 0, -.32, 0, 32])
    dataClose(actual.paints[0]!.dashes, [1, 2]); nonScaling(actual, true)
  })
nonscaling('explicit root dimensions fit before the root viewBox transform',
  '<svg width="16" height="16" viewBox="0 0 16 16"><line x2="8" stroke="red" stroke-width="10%" stroke-dasharray="5% 5%" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix, [2, 0, 0, -2, 0, 32]); assert.equal(actual.paints[0]!.strokeWidth, 1.6)
    dataClose(actual.paints[0]!.strokePath, [1, 0, 0, 1, 0, 0]); dataClose(actual.paints[0]!.strokeOutput, [2, 0, 0, -2, 0, 32])
    dataClose(actual.paints[0]!.dashes, [.8, .8]); nonScaling(actual, true)
  })
nonscaling('nested SVG viewBox preserves the flagged source matrix and metrics',
  '<svg viewBox="0 0 32 32"><svg x="8" y="4" width="16" height="8" viewBox="0 0 8 8"><line x2="8" stroke="red" stroke-width="2" vector-effect="non-scaling-stroke"/></svg></svg>', actual => {
    dataClose(actual.paints[0]!.matrix, [1, 0, 0, -1, 12, 28]); assert.equal(actual.paints[0]!.strokeWidth, 2)
    dataClose(actual.paints[0]!.strokePath, [1, 0, 0, 1, 12, 4]); dataClose(actual.paints[0]!.strokeOutput, [1, 0, 0, -1, 0, 32])
    nonScaling(actual, true)
  })
nonscaling('percentage width and dashes use the root viewBox diagonal basis',
  '<svg viewBox="0 0 100 100"><line x2="50" stroke="red" stroke-width="4%" stroke-dasharray="1% 2%" vector-effect="non-scaling-stroke"/></svg>', actual => {
    assert.equal(actual.paints[0]!.strokeWidth, 4); dataClose(actual.paints[0]!.dashes, [1, 2])
    dataClose(actual.paints[0]!.matrix, [.32, 0, 0, -.32, 0, 32]); nonScaling(actual, true)
  })
nonscaling('percentage width and dashes use the nearest nested viewport',
  '<svg viewBox="0 0 32 32"><svg x="8" y="4" width="16" height="8" viewBox="0 0 8 8"><line x2="8" stroke="red" stroke-width="25%" stroke-dasharray="12.5% 25%" vector-effect="non-scaling-stroke"/></svg></svg>', actual => {
    assert.equal(actual.paints[0]!.strokeWidth, 2); dataClose(actual.paints[0]!.dashes, [1, 2])
    dataClose(actual.paints[0]!.matrix, [1, 0, 0, -1, 12, 28]); nonScaling(actual, true)
  })
nonscaling('vector effect does not inherit from a group by default',
  '<svg><g vector-effect="non-scaling-stroke"><line x2="10" stroke="red" stroke-width="2"/></g></svg>', actual => {
    dataClose(actual.paints[0]!.matrix, [1, 0, 0, -1, 0, 32]); assert.equal(actual.paints[0]!.strokeWidth, 2)
    nonScaling(actual, false)
  })
nonscaling('an explicit vector-effect inherit activates the group value',
  '<svg><g transform="scale(2)" vector-effect="non-scaling-stroke"><line x2="10" stroke="red" stroke-width="2" vector-effect="inherit"/></g></svg>', actual => {
    dataClose(actual.paints[0]!.matrix, [2, 0, 0, -2, 0, 32]); assert.equal(actual.paints[0]!.strokeWidth, 2)
    nonScaling(actual, true)
  })
nonscaling('unimplemented use-level vector effect omits the optional artwork',
  '<svg><defs><line id="l" x2="10" stroke="red" stroke-width="2"/></defs><use href="#l" transform="scale(2)" vector-effect="non-scaling-stroke"/></svg>', () => {}, { walked: false, paintCount: 0 })
nonscaling('explicit vector effect on a definition survives use transform',
  '<svg><defs><g id="g"><line x2="10" stroke="red" stroke-width="2" vector-effect="non-scaling-stroke"/></g></defs><use href="#g" transform="scale(3)"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix, [3, 0, 0, -3, 0, 32]); assert.equal(actual.paints[0]!.strokeWidth, 2)
    nonScaling(actual, true)
  })
nonscaling('use-level vector effect stays unsupported even with an inheriting child',
  '<svg><defs><line id="l" x2="10" stroke="red" stroke-width="2" vector-effect="inherit"/></defs><use href="#l" transform="scale(2)" vector-effect="non-scaling-stroke"/></svg>', () => {}, { walked: false, paintCount: 0 })
nonscaling('transformed shape keeps a user-space gradient paint definition',
  '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="3" y1="4" x2="7" y2="8"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><line x2="10" transform="skewX(45)" fill="none" stroke="url(#g)" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix, [1, 0, 1, -1, 0, 32])
    dataClose(actual.paints[0]!.stroke, { kind: 'Linear', matrix: [1, 0, 0, 1, 0, 0], geometry: [3, 4, 7, 8, 0], stops: [
      { offset: 0, rgba: [1, 0, 0, 1] }, { offset: 1, rgba: [0, 0, 1, 1] },
    ] })
    nonScaling(actual, true)
  })
nonscaling('cumulative transformed dash expansion over the command budget omits the scene',
  '<svg><defs><line id="d" x2="100" transform="scale(8)" stroke="red" stroke-dasharray="1 1" vector-effect="non-scaling-stroke"/></defs>' + '<use href="#d"/>'.repeat(11) + '</svg>', () => {}, { walked: false, paintCount: 10 })
nonscaling('one transformed host stroke over the dash-command cap is omitted',
  '<svg><line x2="10" transform="scale(1000)" stroke="red" stroke-dasharray="1 1" vector-effect="non-scaling-stroke"/></svg>', () => {}, { walked: false, paintCount: 0 })
nonscaling('ordinary stroke retains its flag distinction beside a scaled sibling',
  '<svg><g transform="scale(2)"><line x2="10" stroke="red" stroke-width="2"/><line x2="10" y1="4" stroke="blue" stroke-width="2" vector-effect="non-scaling-stroke"/></g></svg>', actual => {
    dataClose(actual.paints.map(paint => paint.matrix), [[2, 0, 0, -2, 0, 32], [2, 0, 0, -2, 0, 32]])
    dataClose(actual.paints.map(paint => paint.strokeWidth), [2, 2]); nonScaling(actual, false, 0); nonScaling(actual, true, 1)
  }, { paintCount: 2 })
  for (const cap of ['round', 'square']) add(`undashed zero-length line paints its ${cap} cap`,
    `<svg><line x1="2" y1="3" x2="2" y2="3" stroke="red" stroke-width="4" stroke-linecap="${cap}"/></svg>`, undefined, { paintCount: 1 })
const capIndex = (actual: Observation, expected: number, index = 0): void => {
  const paint = actual.paints[index]
  assert.ok(paint, `missing paint ${index}`)
  assert.equal(Reflect.get(paint, 'cap'), expected)
}
const capDot = (actual: Observation, expected: number[] | null, index = 0): void => {
  const paint = actual.paints[index]
  assert.ok(paint, `missing paint ${index}`)
  const value = Reflect.get(paint, 'capDot')
  if (expected === null) assert.ok(value == null, `unexpected cap dot: ${JSON.stringify(value)}`)
  else dataClose(value, expected)
}
const dot = (name: string, svg: string, cap: number, bounds: number[], check?: (actual: Observation) => void, options: Partial<Vector> = {}): void => {
  nonscaling(name, svg, actual => {
    capIndex(actual, cap); capDot(actual, bounds); check?.(actual)
  }, options)
}

dot('zero-length round line emits a circular cap bound at the origin',
  '<svg><line x1="0" y1="0" x2="0" y2="0" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', 1, [-2, -2, 4, 4], actual => {
    dataClose(actual.paints[0]!.strokePath, [1, 0, 0, 1, 0, 0]); dataClose(actual.paints[0]!.strokeOutput, [1, 0, 0, -1, 0, 32])
    nonScaling(actual, false)
  })
dot('zero-length square line keeps its square cap index and matching bound',
  '<svg><line x1="0" y1="0" x2="0" y2="0" stroke="red" stroke-width="4" stroke-linecap="square"/></svg>', 2, [-2, -2, 4, 4], actual => {
    dataClose(actual.paints[0]!.strokePath, [1, 0, 0, 1, 0, 0]); dataClose(actual.paints[0]!.strokeOutput, [1, 0, 0, -1, 0, 32])
    nonScaling(actual, false)
  })
dot('ordinary translated zero-length line keeps its dot in local outline coordinates',
  '<svg><line x1="1" y1="2" x2="1" y2="2" transform="translate(10 20)" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', 1, [-1, 0, 4, 4], actual => {
    dataClose(actual.paints[0]!.matrix, [1, 0, 0, -1, 10, 12]); dataClose(actual.paints[0]!.strokePath, [1, 0, 0, 1, 0, 0])
    dataClose(actual.paints[0]!.strokeOutput, [1, 0, 0, -1, 10, 12]); nonScaling(actual, false)
  })
dot('ordinary reflected square zero-length line keeps local cap orientation',
  '<svg><line x1="1" y1="2" x2="1" y2="2" transform="scale(-1 1)" stroke="red" stroke-width="4" stroke-linecap="square"/></svg>', 2, [-1, 0, 4, 4], actual => {
    dataClose(actual.paints[0]!.matrix, [-1, 0, 0, -1, 0, 32]); dataClose(actual.paints[0]!.strokePath, [1, 0, 0, 1, 0, 0])
    dataClose(actual.paints[0]!.strokeOutput, [-1, 0, 0, -1, 0, 32]); nonScaling(actual, false)
  })
dot('ordinary scale transforms a zero-length square cap after local outline',
  '<svg><line x1="2" y1="3" x2="2" y2="3" transform="scale(3)" stroke="red" stroke-width="4" stroke-linecap="square"/></svg>', 2, [0, 1, 4, 4], actual => {
    dataClose(actual.paints[0]!.matrix, [3, 0, 0, -3, 0, 32]); dataClose(actual.paints[0]!.strokePath, [1, 0, 0, 1, 0, 0])
    dataClose(actual.paints[0]!.strokeOutput, [3, 0, 0, -3, 0, 32]); nonScaling(actual, false)
  })
dot('non-scaling translated zero-length line moves the host-space dot before root output',
  '<svg><line x1="1" y1="2" x2="1" y2="2" transform="translate(10 20)" stroke="red" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', 1, [9, 20, 4, 4], actual => {
    dataClose(actual.paints[0]!.strokePath, [1, 0, 0, 1, 10, 20]); dataClose(actual.paints[0]!.strokeOutput, [1, 0, 0, -1, 0, 32])
    nonScaling(actual, true)
  })
dot('non-scaling reflected square dot remains axis aligned in host outline space',
  '<svg><line x1="1" y1="2" x2="1" y2="2" transform="scale(-1 1)" stroke="red" stroke-width="4" stroke-linecap="square" vector-effect="non-scaling-stroke"/></svg>', 2, [-3, 0, 4, 4], actual => {
    dataClose(actual.paints[0]!.strokePath, [-1, 0, 0, 1, 0, 0]); dataClose(actual.paints[0]!.strokeOutput, [1, 0, 0, -1, 0, 32])
    nonScaling(actual, true)
  })
dot('non-scaling root fit leaves a host-width dot for the output transform',
  '<svg width="16" height="16" viewBox="0 0 16 16"><line x1="4" y1="4" x2="4" y2="4" stroke="red" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', 1, [2, 2, 4, 4], actual => {
    dataClose(actual.paints[0]!.strokePath, [1, 0, 0, 1, 0, 0]); dataClose(actual.paints[0]!.strokeOutput, [2, 0, 0, -2, 0, 32])
    nonScaling(actual, true)
  })
dot('non-scaling instance transform places a reused degenerate line in host space',
  '<svg><defs><line id="dot" x1="3" y1="4" x2="3" y2="4" stroke="red" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></defs><use href="#dot" transform="translate(2 1)"/></svg>', 1, [3, 3, 4, 4], actual => {
    dataClose(actual.paints[0]!.strokePath, [1, 0, 0, 1, 2, 1]); dataClose(actual.paints[0]!.strokeOutput, [1, 0, 0, -1, 0, 32])
    nonScaling(actual, true)
  })

dot('all-zero dash entries normalize away before the round dot is admitted',
  '<svg><line x2="0" y2="0" stroke="red" stroke-width="4" stroke-linecap="round" stroke-dasharray="0 0"/></svg>', 1, [-2, -2, 4, 4], actual => {
    dataClose(actual.paints[0]!.dashes, []); nonScaling(actual, false)
  })
nonscaling('a dashed zero-length capped line stays fail-closed',
  '<svg><line x2="0" y2="0" stroke="red" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 1"/></svg>', () => {}, { walked: false, paintCount: 0 })
nonscaling('a degenerate complex path remains fail-closed beside supported basic lines',
  '<svg><path d="M1 2L1 2" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', () => {}, { walked: false, paintCount: 0 })

nonscaling('no stroke adds only the ordinary line command cost',
  '<svg><line x2="0" y2="0" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', actual => {
    capDot(actual, null); assert.equal(actual.budget?.commands, 32768); nonScaling(actual, true)
  }, { budget: { commands: 32766 } })
nonscaling('zero width adds no dot commands',
  '<svg><line x2="0" y2="0" stroke="red" stroke-width="0" stroke-linecap="square" vector-effect="non-scaling-stroke"/></svg>', actual => {
    capIndex(actual, 2); capDot(actual, null); assert.equal(actual.budget?.commands, 32768); nonScaling(actual, true)
  }, { budget: { commands: 32766 } })

dot('zero-length gradient stroke preserves the gradient user-space paint',
  '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="3" y1="4" x2="7" y2="8"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><line x2="0" y2="0" stroke="url(#g)" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', 1, [-2, -2, 4, 4], actual => {
    dataClose(actual.paints[0]!.stroke, { kind: 'Linear', matrix: [1, 0, 0, 1, 0, 0], geometry: [3, 4, 7, 8, 0], stops: [
      { offset: 0, rgba: [1, 0, 0, 1] }, { offset: 1, rgba: [0, 0, 1, 1] },
    ] }); nonScaling(actual, true)
  })
add('mask content and target preserve their separate zero-length cap dots',
  '<svg><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16"><line x1="2" y1="3" x2="2" y2="3" stroke="white" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></mask></defs><line x1="4" y1="5" x2="4" y2="5" stroke="red" stroke-width="4" stroke-linecap="square" vector-effect="non-scaling-stroke" mask="url(#m)"/></svg>', actual => {
    assert.equal(actual.paints.length, 2)
    capIndex(actual, 1, 0); capDot(actual, [1, 2, 2, 2], 0); nonScaling(actual, true, 0)
    capIndex(actual, 2, 1); capDot(actual, [2, 3, 4, 4], 1); nonScaling(actual, true, 1)
  }, { paintCount: 2 })

for (const [name, cap, seed, expectedCommands, walked, paintCount] of [
  ['round dot exact cumulative reservation', 1, 32760, 32768, true, 1],
  ['round dot insufficient cumulative reservation', 1, 32761, 32763, false, 0],
  ['square dot exact cumulative reservation', 2, 32756, 32768, true, 1],
  ['square dot insufficient cumulative reservation', 2, 32757, 32759, false, 0],
] as const) nonscaling(`non-scaling zero-length ${name} adds input plus dot cost only`,
  `<svg><line x2="0" y2="0" stroke="red" stroke-width="4" stroke-linecap="${cap === 1 ? 'round' : 'square'}" vector-effect="non-scaling-stroke"/></svg>`, actual => {
    assert.equal(actual.budget?.commands, expectedCommands)
    if (walked) { capIndex(actual, cap); capDot(actual, [-2, -2, 4, 4]); nonScaling(actual, true) }
  }, { budget: { commands: seed }, walked, paintCount })

nonscaling('transformed zero-length dot beyond the coordinate bound is rejected',
  '<svg><line x1="2" y1="0" x2="2" y2="0" transform="scale(1000000000)" stroke="red" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', () => {}, { walked: false, paintCount: 0 })


dot('non-scaling square uses the zero-length positive-X fallback in host space',
  '<svg><line x1="2" y1="3" x2="2" y2="3" transform="matrix(0 1 -1 0 5 7)" stroke="red" stroke-width="4" stroke-linecap="square" vector-effect="non-scaling-stroke"/></svg>', 2, [0, 7, 4, 4], actual => {
    dataClose(actual.paints[0]!.strokePath, [0, 1, -1, 0, 5, 7]); dataClose(actual.paints[0]!.strokeOutput, [1, 0, 0, -1, 0, 32])
  })
nonscaling('zero-size source bounds do not become the cap box for gradient resolution',
  '<svg><defs><linearGradient id="g"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><line stroke="url(#g)" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', actual => {
    capDot(actual, null); dataClose(actual.paints[0]!.stroke, { none: true, rgba: [0, 0, 0, 0] })
  })
nonscaling('zero-length cap reach above the coordinate limit stays omitted',
  '<svg><line stroke="red" stroke-width="1000000000" stroke-linecap="round"/></svg>', () => {}, { walked: false, paintCount: 0 })
  return vectors
}
