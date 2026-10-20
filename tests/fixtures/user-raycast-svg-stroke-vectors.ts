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
nonscaling('use-level vector effect preserves ordinary descendant stroke by default',
  '<svg><defs><line id="l" x2="10" stroke="red" stroke-width="2"/></defs><use href="#l" transform="scale(2)" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix,[2,0,0,-2,0,32]); nonScaling(actual,false)
  })
nonscaling('explicit vector effect on a definition survives use transform',
  '<svg><defs><g id="g"><line x2="10" stroke="red" stroke-width="2" vector-effect="non-scaling-stroke"/></g></defs><use href="#g" transform="scale(3)"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix, [3, 0, 0, -3, 0, 32]); assert.equal(actual.paints[0]!.strokeWidth, 2)
    nonScaling(actual, true)
  })
nonscaling('use-level vector effect reaches an explicitly inheriting shape',
  '<svg><defs><line id="l" x2="10" stroke="red" stroke-width="2" vector-effect="inherit"/></defs><use href="#l" transform="scale(2)" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix,[2,0,0,-2,0,32]); dataClose(actual.paints[0]!.strokePath,[2,0,0,2,0,0])
    dataClose(actual.paints[0]!.strokeOutput,[1,0,0,-1,0,32]); nonScaling(actual,true)
  })
nonscaling('use unset resolves to none before a referenced child inherits',
  '<svg><defs><line id="l" x2="10" stroke="red" stroke-width="2" vector-effect="inherit"/></defs><use href="#l" transform="scale(2)" vector-effect="unset"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix,[2,0,0,-2,0,32]); nonScaling(actual,false)
  })
nonscaling('use initial resolves to none before a referenced child inherits',
  '<svg><defs><line id="l" x2="10" stroke="red" stroke-width="2" vector-effect="inherit"/></defs><use href="#l" transform="scale(2)" vector-effect="initial"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix,[2,0,0,-2,0,32]); nonScaling(actual,false)
  })
nonscaling('use revert resolves to the initial none value before child inherit',
  '<svg><defs><line id="l" x2="10" stroke="red" stroke-width="2" vector-effect="inherit"/></defs><use href="#l" transform="scale(2)" vector-effect="revert"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix,[2,0,0,-2,0,32]); nonScaling(actual,false)
  })
nonscaling('use none is inherited only by a child that explicitly requests inherit',
  '<svg><defs><line id="l" x2="10" stroke="red" stroke-width="2" vector-effect="inherit"/></defs><use href="#l" transform="scale(2)" vector-effect="none"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix,[2,0,0,-2,0,32]); nonScaling(actual,false)
  })
nonscaling('use inherit at the root resolves from the root initial value',
  '<svg><defs><line id="l" x2="10" stroke="red" stroke-width="2" vector-effect="inherit"/></defs><use href="#l" transform="scale(2)" vector-effect="inherit"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix,[2,0,0,-2,0,32]); nonScaling(actual,false)
  })

nonscaling('referenced group resets use effect before its inheriting child',
  '<svg><defs><g id="g" vector-effect="unset"><line x2="10" stroke="red" stroke-width="2" vector-effect="inherit"/></g></defs><use href="#g" transform="scale(2)" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix,[2,0,0,-2,0,32]); nonScaling(actual,false)
  })
nonscaling('explicit inherit on a referenced group carries use effect through an inherit chain',
  '<svg><defs><g id="g" vector-effect="inherit"><line x2="10" stroke="red" stroke-width="2" vector-effect="inherit"/></g></defs><use href="#g" transform="scale(2)" vector-effect="non-scaling-stroke"/></svg>', actual => {
    const paint=actual.paints[0]!
    dataClose(paint.matrix,[2,0,0,-2,0,32]); dataClose(paint.strokePath,[2,0,0,2,0,0])
    dataClose(paint.strokeOutput,[1,0,0,-1,0,32]); nonScaling(actual,true)
  })
nonscaling('an inheriting child does not inherit through a group with initial effect',
  '<svg><defs><g id="g" vector-effect="initial"><line x2="10" stroke="red" stroke-width="2" vector-effect="inherit"/></g></defs><use href="#g" transform="scale(2)" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix,[2,0,0,-2,0,32]); nonScaling(actual,false)
  })

nonscaling('nested use with explicit inherit carries the outer use effect to its line',
  '<svg><defs><line id="l" x2="10" stroke="red" stroke-width="2" vector-effect="inherit"/><use id="inner" href="#l" vector-effect="inherit"/></defs><use href="#inner" transform="scale(2)" vector-effect="non-scaling-stroke"/></svg>', actual => {
    const paint=actual.paints[0]!
    dataClose(paint.matrix,[2,0,0,-2,0,32]); dataClose(paint.strokePath,[2,0,0,2,0,0])
    dataClose(paint.strokeOutput,[1,0,0,-1,0,32]); nonScaling(actual,true)
  })
nonscaling('nested use none resets the outer effect before its inheriting line',
  '<svg><defs><line id="l" x2="10" stroke="red" stroke-width="2" vector-effect="inherit"/><use id="inner" href="#l" vector-effect="none"/></defs><use href="#inner" transform="scale(2)" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(actual.paints[0]!.matrix,[2,0,0,-2,0,32]); nonScaling(actual,false)
  })

nonscaling('sibling uses keep independent computed effects without changing the definition',
  '<svg><defs><line id="l" x2="10" stroke="red" stroke-width="2" vector-effect="inherit"/></defs><use href="#l" transform="scale(2)" vector-effect="non-scaling-stroke"/><use href="#l" transform="scale(3)"/></svg>', actual => {
    assert.equal(actual.paints.length,2)
    dataClose(actual.paints.map(paint=>paint.matrix),[[2,0,0,-2,0,32],[3,0,0,-3,0,32]])
    nonScaling(actual,true,0); nonScaling(actual,false,1)
    dataClose(actual.paints[0]!.strokePath,[2,0,0,2,0,0]); dataClose(actual.paints[0]!.strokeOutput,[1,0,0,-1,0,32])
  }, { paintCount: 2 })
nonscaling('symbol viewport mapping and inherited use effect stay in separate spaces',
  '<svg><symbol id="s" viewBox="0 0 4 4" preserveAspectRatio="none" vector-effect="inherit"><line x2="1" stroke="red" vector-effect="inherit"/></symbol><use href="#s" x="2" y="3" width="16" height="8" vector-effect="non-scaling-stroke"/></svg>', actual => {
    const paint=actual.paints[0]!
    dataClose(paint.strokePath,[4,0,0,2,2,3]); dataClose(paint.strokeOutput,[1,0,0,-1,0,32])
    nonScaling(actual,true)
  })
nonscaling('use effect does not mutate a referenced user-space gradient definition',
  '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="3" y1="4" x2="7" y2="8"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient><line id="l" x2="10" stroke="url(#g)" stroke-width="2" vector-effect="inherit"/></defs><use href="#l" transform="scale(2)" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!.stroke,'geometry'),[3,4,7,8,0]); nonScaling(actual,true)
  })

// The existing fixed-width line budget charges four units. USE should preserve
// that exact boundary for an explicit child inherit, including the one-short
// rejection before any paint is observed.
const useInheritedLine='<svg><defs><line id="l" x2="1" stroke="red" vector-effect="inherit"/></defs><use href="#l" vector-effect="non-scaling-stroke"/></svg>'
for (const [commands,walked,final] of [[32764,true,32768],[32765,false,32767]] as const) {
  nonscaling(`use inherited stroke path copy ${walked ? 'fits exactly' : 'rejects one remaining unit'}`,
    useInheritedLine, actual => {
      assert.equal(actual.budget?.commands,final)
      if(walked) nonScaling(actual,true)
    }, {budget:{commands},walked,paintCount:walked?1:0})
}

// A USE value does not activate host-space dash expansion for its ordinary
// child. The same definition explicitly inheriting that value does, and its
// over-limit expansion is refused before paint.
nonscaling('use-level effect leaves an ordinary dashed definition outside the host expansion budget',
  '<svg><defs><line id="d" x2="10" transform="scale(1000)" stroke="red" stroke-dasharray="1 1"/></defs><use href="#d" vector-effect="non-scaling-stroke"/></svg>', actual => {
    assert.equal(actual.paints[0]!.strokeWidth,1)
    dataClose(actual.paints[0]!.dashes,[1,1]); nonScaling(actual,false)
  })
nonscaling('explicit child inherit applies the existing bound to use-level dashed expansion',
  '<svg><defs><line id="d" x2="10" transform="scale(1000)" stroke="red" stroke-dasharray="1 1" vector-effect="inherit"/></defs><use href="#d" vector-effect="non-scaling-stroke"/></svg>', actual => {
    assert.equal(actual.paints.length,0)
  }, {walked:false,paintCount:0})

for(const reset of ['none','initial','unset'] as const) nonscaling(`explicit referenced ${reset} overrides a use stroke hint`,
  `<svg><defs><line id="l" x2="10" stroke="red" vector-effect="${reset}"/></defs><use href="#l" transform="scale(2)" vector-effect="non-scaling-stroke"/></svg>`,actual=>nonScaling(actual,false))
nonscaling('a symbol resets the use stroke hint without explicit inheritance',
  '<svg><symbol id="s" viewBox="0 0 4 4"><line x2="1" stroke="red" vector-effect="inherit"/></symbol><use href="#s" width="16" height="16" vector-effect="non-scaling-stroke"/></svg>',actual=>nonScaling(actual,false))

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
  const value = Reflect.get(paint, 'capDots') ?? []
  dataClose(value, expected === null ? [] : [expected])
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
nonscaling('a dashed zero-length capped line paints a dash selected at phase zero',
  '<svg><line x2="0" y2="0" stroke="red" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 1"/></svg>', actual => capDot(actual, [-2, -2, 4, 4]))
dot('a single-point path shares the existing basic-line cap handling',
  '<svg><path d="M1 2L1 2" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', 1, [-1, 0, 4, 4])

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
  ['round dot insufficient cumulative reservation', 1, 32761, 32767, false, 0],
  ['square dot exact cumulative reservation', 2, 32756, 32768, true, 1],
  ['square dot insufficient cumulative reservation', 2, 32757, 32767, false, 0],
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
for (const [phase, painted] of [[0, true], [2, true], [3, false]] as const) nonscaling(`zero-length dash coverage at phase ${phase}`,
  `<svg><line stroke="red" stroke-width="2" stroke-linecap="round" stroke-dasharray="2 2" stroke-dashoffset="${phase}"/></svg>`, actual => capDot(actual, painted ? [-1, -1, 2, 2] : null))
const pointStroke = (actual: Observation, expected: boolean, index = 0): void => {
  const paint = actual.paints[index]
  assert.ok(paint, `missing paint ${index}`)
  assert.equal(Reflect.get(paint, 'pointStroke') ?? false, expected)
}
const phaseCase = (name: string, svg: string, phase: number, painted: boolean, cap: 'round' | 'square' = 'round', check?: (actual: Observation) => void, options: Partial<Vector> = {}): void => {
  nonscaling(name, svg, actual => {
    const paint = actual.paints[0]!
    assert.equal(paint.dashPhase, phase)
    pointStroke(actual, true)
    capDot(actual, painted ? [-2, -2, 4, 4] : null)
    if (cap === 'square') capIndex(actual, 2)
    else capIndex(actual, 1)
    nonScaling(actual, true)
    check?.(actual)
  }, options)
}

const phasedDot = (dasharray: string, offset: string, cap: 'round' | 'square' = 'round'): string =>
  `<svg><line x1="0" y1="0" x2="0" y2="0" stroke="red" stroke-width="4" stroke-linecap="${cap}" stroke-dasharray="${dasharray}" stroke-dashoffset="${offset}" vector-effect="non-scaling-stroke"/></svg>`

phaseCase('zero phase selects the first on dash and paints a round point cap', phasedDot('2 2', '0'), 0, true)
phaseCase('phase one remains inside the first on dash', phasedDot('2 2', '1'), 1, true)
phaseCase('exact first boundary belongs to the earlier on dash', phasedDot('2 2', '2'), 2, true)
phaseCase('phase three selects the first off dash without rejecting the walk', phasedDot('2 2', '3'), 3, false)
phaseCase('full cycle wraps to the first painted dash', phasedDot('2 2', '4'), 0, true)
phaseCase('negative one wraps to the off dash', phasedDot('2 2', '-1'), 3, false)
phaseCase('negative two wraps to the exact on boundary', phasedDot('2 2', '-2'), 2, true)
phaseCase('negative three wraps inside the on dash', phasedDot('2 2', '-3'), 1, true)
phaseCase('odd authored dash list repeats before phase selection', phasedDot('2', '3'), 3, false, 'round', actual => {
  dataClose(actual.paints[0]!.dashes, [2, 2])
})
phaseCase('leading zero dash at phase zero is still the selected painted entry', phasedDot('0 2 2 2', '0'), 0, true, 'round', actual => {
  dataClose(actual.paints[0]!.dashes, [0, 2, 2, 2])
})
phaseCase('middle zero dash keeps the preceding entry on an exact boundary', phasedDot('2 0 2 2', '2'), 2, true, 'round', actual => {
  dataClose(actual.paints[0]!.dashes, [2, 0, 2, 2])
})
phaseCase('middle zero dash selects the following on entry immediately after its boundary', phasedDot('2 0 2 2', '2.5'), 2.5, true, 'round', actual => {
  dataClose(actual.paints[0]!.dashes, [2, 0, 2, 2])
})
phaseCase('full cycle with trailing zero entries wraps to the first painted dash', phasedDot('2 2 0 0', '4'), 0, true, 'round', actual => {
  dataClose(actual.paints[0]!.dashes, [2, 2, 0, 0])
})

phaseCase('painted square point cap preserves its cap index', phasedDot('2 2', '1', 'square'), 1, true, 'square')
nonscaling('square point cap uses the authored non-axis host orientation',
  '<svg><line x1="2" y1="3" x2="2" y2="3" transform="matrix(1 1 -1 1 5 7)" stroke="red" stroke-width="4" stroke-linecap="square" stroke-dasharray="2 2" stroke-dashoffset="0" vector-effect="non-scaling-stroke"/></svg>', actual => {
    assert.equal(actual.paints[0]!.dashPhase, 0); pointStroke(actual, true); capIndex(actual, 2); capDot(actual, [2, 10, 4, 4]); nonScaling(actual, true)
    dataClose(actual.paints[0]!.strokePath, [1, 1, -1, 1, 5, 7])
    dataClose(actual.paints[0]!.strokeOutput, [1, 0, 0, -1, 0, 32])
  })
phaseCase('reused zero line applies phase and point-cap status after instance placement',
  '<svg><defs><line id="d" x1="3" y1="4" x2="3" y2="4" stroke="red" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 2" stroke-dashoffset="3" vector-effect="non-scaling-stroke"/></defs><use href="#d" transform="translate(2 1)"/></svg>', 3, false, 'round', actual => {
    dataClose(actual.paints[0]!.strokePath, [1, 0, 0, 1, 2, 1]); dataClose(actual.paints[0]!.strokeOutput, [1, 0, 0, -1, 0, 32])
  })
phaseCase('gradient paint remains in its user coordinate system for a painted dot',
  '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="3" y1="4" x2="7" y2="8"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><line x2="0" y2="0" stroke="url(#g)" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 2" stroke-dashoffset="0" vector-effect="non-scaling-stroke"/></svg>', 0, true, 'round', actual => {
    dataClose(actual.paints[0]!.stroke, { kind: 'Linear', matrix: [1, 0, 0, 1, 0, 0], geometry: [3, 4, 7, 8, 0], stops: [
      { offset: 0, rgba: [1, 0, 0, 1] }, { offset: 1, rgba: [0, 0, 1, 1] },
    ] })
  })
phaseCase('all-zero pattern normalizes to a solid round point cap without dash work',
  phasedDot('0 0', '0'), 0, true, 'round', actual => {
    dataClose(actual.paints[0]!.dashes, [])
  }, { budget: { commands: 32760 } })

// Nonempty normalized pattern has N=2, so its precharge is 2*N+1 = 5.
// A painted point then reserves cap outline cost 6 (round) or 10 (square)
// before its input cost 2; a gap only pays input plus pattern precharge.
phaseCase('round on phase uses exact shared budget for input, helper and dot',
  phasedDot('2 2', '0'), 0, true, 'round', actual => assert.equal(actual.budget?.commands, 32768),
  { budget: { commands: 32755 } })
nonscaling('round on phase retains helper and cap cost when input cannot fit',
  phasedDot('2 2', '0'), actual => assert.equal(actual.budget?.commands, 32767),
  { budget: { commands: 32756 }, walked: false, paintCount: 0 })
phaseCase('gap phase uses exact shared budget without a dot reservation',
  phasedDot('2 2', '3'), 3, false, 'round', actual => assert.equal(actual.budget?.commands, 32768),
  { budget: { commands: 32761 } })
nonscaling('gap phase is rejected when shared budget cannot fit its dash helper',
  phasedDot('2 2', '3'), actual => assert.equal(actual.budget?.commands, 32764),
  { budget: { commands: 32764 }, walked: false, paintCount: 0 })
phaseCase('square on phase uses exact shared budget including its larger dot',
  phasedDot('2 2', '1', 'square'), 1, true, 'square', actual => assert.equal(actual.budget?.commands, 32768),
  { budget: { commands: 32751 } })
nonscaling('all-zero pattern charges no phase helper before its round dot',
  phasedDot('0 0', '0'), actual => {
    assert.equal(actual.budget?.commands, 32768); capDot(actual, [-2, -2, 4, 4]); pointStroke(actual, true)
  }, { budget: { commands: 32760 } })

nonscaling('nonempty dash pattern with no stroke skips point-cap work',
  '<svg><line x2="0" stroke="none" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 2" vector-effect="non-scaling-stroke"/></svg>', actual => {
    assert.equal(actual.budget?.commands, 32768); capDot(actual, null); pointStroke(actual, false)
  }, { budget: { commands: 32766 } })
nonscaling('zero-width dashed stroke skips phase helper and point-cap work',
  '<svg><line x2="0" stroke="red" stroke-width="0" stroke-linecap="square" stroke-dasharray="2 2" vector-effect="non-scaling-stroke"/></svg>', actual => {
    assert.equal(actual.budget?.commands, 32768); capDot(actual, null); pointStroke(actual, false)
  }, { budget: { commands: 32766 } })
dot('single-point path at an on dash phase paints one explicit cap',
  '<svg><path d="M0 0L0 0" stroke="red" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 2" stroke-dashoffset="0" vector-effect="non-scaling-stroke"/></svg>', 1, [-2, -2, 4, 4], actual => {
    pointStroke(actual, true); assert.equal(actual.budget?.commands, 15)
  }, { budget: { commands: 0 } })



phaseCase('exact gap end precedes later zero entries without selecting a new dash', phasedDot('2 2 0 0 2 2', '4'), 4, false)
phaseCase('a leading zero dash does not take the later exact gap end', phasedDot('0 2 2 2', '2'), 2, false)
phaseCase('four-entry normalized pattern reserves both linear scans', phasedDot('2 0 2 2', '2.5'), 2.5, true, 'round', actual => assert.equal(actual.budget?.commands, 32768), { budget: { commands: 32751 } })
phaseCase('three authored entries repeat to six before work reservation', phasedDot('1 1 1', '0'), 0, true, 'round', actual => {
  dataClose(actual.paints[0]!.dashes, [1, 1, 1, 1, 1, 1]); assert.equal(actual.budget?.commands, 32768)
}, { budget: { commands: 32747 } })
nonscaling('a dash gap does not reserve or bound an unused enormous cap',
  '<svg><line stroke="red" stroke-width="1000000000" stroke-linecap="round" stroke-dasharray="2 2" stroke-dashoffset="3"/></svg>', actual => { capDot(actual, null); pointStroke(actual, true) })
for (const [seed, walked, paintCount, commands] of [[32742, true, 2, 32768], [32743, false, 1, 32767]] as const) add(
  'reused point lines share cumulative dash helper and dot work at seed ' + seed,
  '<svg><defs><line id="d" stroke="red" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 2"/></defs><use href="#d"/><use href="#d" x="1"/></svg>',
  actual => assert.equal(actual.budget?.commands, commands), { budget: { commands: seed }, walked, paintCount })
add('mask content can select a dash gap while its target paints a square cap',
  '<svg><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16"><line x1="2" y1="3" x2="2" y2="3" stroke="white" stroke-width="2" stroke-linecap="round" stroke-dasharray="2 2" stroke-dashoffset="3" vector-effect="non-scaling-stroke"/></mask></defs><line x1="4" y1="5" x2="4" y2="5" stroke="red" stroke-width="4" stroke-linecap="square" stroke-dasharray="2 2" vector-effect="non-scaling-stroke" mask="url(#m)"/></svg>', actual => {
    capDot(actual, null, 0); pointStroke(actual, true, 0); capDot(actual, [2, 3, 4, 4], 1); pointStroke(actual, true, 1)
  }, { paintCount: 2 })
dot('single-point path receives the same round cap as a basic line',
  '<svg><path d="M4 5L4 5" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', 1, [2, 3, 4, 4], actual => {
    pointStroke(actual, true); assert.equal(actual.budget?.commands, 10); assert.equal(Reflect.get(actual.paints[0]!, 'kind'), 'Path')
  }, { budget: { commands: 0 } })
dot('closed single-point path receives a square cap with no Quartz stroke',
  '<svg><path d="M1 2Z" stroke="red" stroke-width="4" stroke-linecap="square" vector-effect="non-scaling-stroke"/></svg>', 2, [-1, 0, 4, 4], actual => {
    pointStroke(actual, true); assert.equal(actual.budget?.commands, 14)
  }, { budget: { commands: 0 } })
// Add after the existing capDot/capIndex/dot/nonscaling helpers. These rows
// only cover single-point path classification and its shared cap-dot result;
// parent fixture owns work-budget and enclosing-instance vectors.
dot('coincident path line paints a round point cap',
  '<svg><path d="M0 0 L0 0" fill="blue" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', 1, [-1,-1,2,2], actual => {
    pointStroke(actual, true)
    dataClose(actual.paints[0]!.strokePath, [1,0,0,1,0,0]); dataClose(actual.paints[0]!.strokeOutput, [1,0,0,-1,0,32])
  })
dot('coincident path line paints a square point cap',
  '<svg><path d="M3 4 L3 4" fill="none" stroke="red" stroke-width="4" stroke-linecap="square"/></svg>', 2, [1,2,4,4], actual => pointStroke(actual, true))
dot('coincident cubic path paints the same point cap',
  '<svg><path d="M2 3 C2 3 2 3 2 3" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', 1, [0,1,4,4], actual => pointStroke(actual, true))
dot('coincident quadratic after normalization paints a point cap',
  '<svg><path d="M2 3 Q2 3 2 3" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', 1, [0,1,4,4], actual => pointStroke(actual, true))
dot('single move followed by close is a supported point path',
  '<svg><path d="M2 3 Z" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', 1, [0,1,4,4], actual => pointStroke(actual, true))
dot('closed coincident path preserves its point cap',
  '<svg><path d="M2 3 L2 3 L2 3 Z" stroke="red" stroke-width="4" stroke-linecap="square"/></svg>', 2, [0,1,4,4], actual => pointStroke(actual, true))
dot('multiple coincident line segments remain one point cap',
  '<svg><path d="M1 2 L1 2 L1 2 L1 2" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', 1, [-1,0,4,4], actual => pointStroke(actual, true))
dot('relative coincident commands resolve to one local point',
  '<svg><path d="m1 2 l0 0" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', 1, [-1,0,4,4], actual => pointStroke(actual, true))
dot('repeated coincident cubic commands keep the canonical point',
  '<svg><path d="M-2 5 C-2 5 -2 5 -2 5 L-2 5" stroke="red" stroke-width="2" stroke-linecap="square"/></svg>', 2, [-3,4,2,2], actual => pointStroke(actual, true))
dot('ordinary transformed point cap stays in local outline coordinates',
  '<svg><path d="M1 2 L1 2" transform="translate(10 20)" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', 1, [-1,0,4,4], actual => {
    pointStroke(actual, true); dataClose(actual.paints[0]!.strokeOutput, [1,0,0,-1,10,12])
  })
dot('non-scaling translated point cap is centered in host coordinates',
  '<svg><path d="M1 2 L1 2" transform="translate(10 20)" stroke="red" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', 1, [9,20,4,4], actual => {
    pointStroke(actual, true); nonScaling(actual, true)
    dataClose(actual.paints[0]!.strokePath, [1,0,0,1,10,20]); dataClose(actual.paints[0]!.strokeOutput, [1,0,0,-1,0,32])
  })
dot('non-scaling point cap uses the authored skew basis before root output',
  '<svg><path d="M2 3 L2 3" transform="matrix(1 1 -1 1 5 7)" stroke="red" stroke-width="4" stroke-linecap="square" vector-effect="non-scaling-stroke"/></svg>', 2, [2,10,4,4], actual => {
    pointStroke(actual, true); nonScaling(actual, true)
    dataClose(actual.paints[0]!.strokePath, [1,1,-1,1,5,7]); dataClose(actual.paints[0]!.strokeOutput, [1,0,0,-1,0,32])
  })
dot('ordinary reflected point cap remains centered on its local path point',
  '<svg><path d="M2 3 L2 3" transform="scale(-1 1)" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', 1, [1,2,2,2], actual => {
    pointStroke(actual, true); nonScaling(actual, false)
  })
dot('non-scaling closed point uses host point with unchanged cap size',
  '<svg><path d="M2 3 Z" transform="translate(4 5)" stroke="red" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', 1, [5,7,2,2], actual => {
    pointStroke(actual, true); nonScaling(actual, true)
  })
dot('all-zero dash entries clear before classifying a round path point',
  '<svg><path d="M0 0 L0 0" stroke="red" stroke-width="4" stroke-linecap="round" stroke-dasharray="0 0"/></svg>', 1, [-2,-2,4,4], actual => {
    pointStroke(actual, true); dataClose(actual.paints[0]!.dashes, [])
  })
for (const [phase, painted] of [[0,true],[1,true],[2,true],[3,false],[4,true],[-1,false]] as const) {
  const svg = `<svg><path d="M0 0 L0 0" stroke="red" stroke-width="4" stroke-linecap="round" stroke-dasharray="2 2" stroke-dashoffset="${phase}" vector-effect="non-scaling-stroke"/></svg>`
  nonscaling(`coincident path point dash phase ${phase} ${painted ? 'paints' : 'skips'} its cap`, svg, actual => {
    pointStroke(actual, true); nonScaling(actual, true)
    assert.equal(actual.paints[0]!.dashPhase, ((phase % 4) + 4) % 4)
    capIndex(actual, 1); capDot(actual, painted ? [-2,-2,4,4] : null)
  })
}
nonscaling('odd dash array normalizes before point-path phase selection',
  '<svg><path d="M0 0 L0 0" stroke="red" stroke-width="4" stroke-linecap="round" stroke-dasharray="2" stroke-dashoffset="3" vector-effect="non-scaling-stroke"/></svg>', actual => {
    pointStroke(actual, true); nonScaling(actual, true); capIndex(actual, 1); capDot(actual, null)
    dataClose(actual.paints[0]!.dashes, [2,2]); assert.equal(actual.paints[0]!.dashPhase, 3)
  })
nonscaling('move-only path is admitted without inventing a cap',
  '<svg><path d="M1 2" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', actual => { pointStroke(actual, true); capDot(actual, null) })
nonscaling('multiple point subpaths retain separate cap centers',
  '<svg><path d="M1 2 L1 2 M3 4 L3 4" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', actual => capDots(actual, [[-1,0,4,4],[1,2,4,4]]))
nonscaling('internal constant segment keeps the nonzero stroke without a point cap',
  '<svg><path d="M1 2 L1 2 L3 2" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', actual => { pointStroke(actual,false); capDots(actual,[]); dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,1,2],[1,3,2]]); dataClose(Reflect.get(actual.paints[0]!, 'sourcePath'), [[0,1,2],[1,1,2],[1,3,2]]) })
nonscaling('commands following close start a second point subpath',
  '<svg><path d="M1 2 Z L1 2" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', actual => capDots(actual, [[-1,0,4,4],[-1,0,4,4]]))

dot('duplicate polyline vertices use the shared point-path cap',
  '<svg><polyline points="4,5 4,5" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', 1, [2,3,4,4], actual => {
    pointStroke(actual, true); assert.equal(actual.budget?.commands, 10)
  }, { budget: { commands: 0 } })
dot('duplicate polygon vertices keep a closed point-path cap',
  '<svg><polygon points="4,5 4,5" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', 1, [2,3,4,4], actual => {
    pointStroke(actual, true); assert.equal(actual.budget?.commands, 12)
  }, { budget: { commands: 0 } })
dot('extra Move coordinate pairs normalize into coincident Line segments',
  '<svg><path d="M2 3 2 3 2 3" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', 1, [0,1,4,4], actual => {
    pointStroke(actual, true); assert.equal(actual.budget?.commands, 12)
  }, { budget: { commands: 0 } })
add('nonconstant cubic returning to its start remains an ordinary curve',
  '<svg><path d="M2 3C2 3 4 5 2 3" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', actual => {
    pointStroke(actual, false); capDot(actual, null); assert.equal(actual.budget?.commands, 4)
  }, { budget: { commands: 0 } })
add('omitted same-endpoint arc does not invent a point cap',
  '<svg><path d="M2 3A1 1 0 0 1 2 3" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', actual => { pointStroke(actual, true); capDot(actual, null) })
for (const attrs of ['', 'stroke="red" stroke-width="0"']) add(`unused point path skips classification work with ${attrs ? 'zero width' : 'no stroke'}`,
  `<svg><path d="M0 0L0 0" ${attrs} stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`, actual => {
    pointStroke(actual, false); capDot(actual, null); assert.equal(actual.budget?.commands, 32768)
  }, { budget: { commands: 32766 } })
add('butt cap keeps the ordinary fixed-width point path route',
  '<svg><path d="M0 0L0 0" stroke="red" stroke-width="4" stroke-linecap="butt" vector-effect="non-scaling-stroke"/></svg>', actual => {
    pointStroke(actual, false); capDot(actual, null); assert.equal(actual.budget?.commands, 4)
  }, { budget: { commands: 0 } })
add('point cap does not expand the source object box for a gradient',
  '<svg><defs><linearGradient id="g"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><path d="M2 3L2 3" stroke="url(#g)" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', actual => {
    pointStroke(actual, false); capDot(actual, null); dataClose(actual.paints[0]!.stroke, { none: true, rgba: [0,0,0,0] }); assert.equal(actual.budget?.commands, 2)
  }, { budget: { commands: 0 } })
dot('user-space gradient remains attached to the original point path',
  '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x2="10"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><path d="M2 3L2 3" stroke="url(#g)" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', 1, [0,1,4,4], actual => {
    pointStroke(actual, true); assert.equal(Reflect.get(actual.paints[0]!.stroke, 'kind'), 'Linear')
  })
dot('reused point path retains its instance transform and original cap',
  '<svg><defs><path id="p" d="M3 4L3 4" stroke="red" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></defs><use href="#p" x="2" y="1"/></svg>', 1, [3,3,4,4], actual => {
    pointStroke(actual, true); dataClose(actual.paints[0]!.strokePath, [1,0,0,1,2,1])
  })
add('mask and target preserve independent single-point path cap shapes',
  '<svg><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16"><path d="M2 3Z" stroke="white" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></mask></defs><path d="M4 5L4 5" stroke="red" stroke-width="4" stroke-linecap="square" vector-effect="non-scaling-stroke" mask="url(#m)"/></svg>', actual => {
    pointStroke(actual, true, 0); pointStroke(actual, true, 1); capIndex(actual, 1, 0); capIndex(actual, 2, 1)
    capDot(actual, [1,2,2,2], 0); capDot(actual, [2,3,4,4], 1)
  }, { paintCount: 2 })
add('point-path dash gap skips an otherwise out-of-bound cap reach',
  '<svg><path d="M0 0L0 0" stroke="red" stroke-width="1000000000" stroke-linecap="round" stroke-dasharray="2 2" stroke-dashoffset="3"/></svg>', actual => {
    pointStroke(actual, true); capDot(actual, null); assert.equal(actual.budget?.commands, 9)
  }, { budget: { commands: 0 } })
const pathDot = (cap: 'round' | 'square' = 'round', phase?: number): string =>
  `<svg><path d="M0 0L0 0" stroke="red" stroke-width="4" stroke-linecap="${cap}"${phase === undefined ? '' : ` stroke-dasharray="2 2" stroke-dashoffset="${phase}"`} vector-effect="non-scaling-stroke"/></svg>`
for (const [name, seed, commands, walked, cap, phase] of [
  ['classification rejects before scanning',32767,32767,false,'round',undefined],
  ['failed cap reservation retains only the scan cost',32765,32767,false,'round',undefined],
  ['failed input reservation retains scan and cap cost',32759,32767,false,'round',undefined],
  ['round cap fits the exact cumulative boundary',32758,32768,true,'round',undefined],
  ['square cap fits the exact cumulative boundary',32754,32768,true,'square',undefined],
  ['dash gap fits without cap or path-copy work',32759,32768,true,'round',3],
  ['painted dash fits scan coverage input and cap',32753,32768,true,'round',0],
  ['failed dash coverage retains only scan work',32763,32765,false,'round',0],
] as const) add(`point-path ${name}`, pathDot(cap,phase), actual => assert.equal(actual.budget?.commands, commands),
  { budget: { commands: seed }, walked, paintCount: walked ? 1 : 0 })
for (const [seed,commands,walked,paintCount] of [[32748,32768,true,2],[32749,32767,false,1]] as const) add('reused point paths share one cumulative scan and cap budget',
  '<svg><defs><path id="p" d="M0 0L0 0" stroke="red" stroke-width="4" stroke-linecap="round"/></defs><use href="#p"/><use href="#p" x="1"/></svg>',
  actual => assert.equal(actual.budget?.commands, commands), { budget: { commands: seed }, walked, paintCount })
add('transformed point path rejects a cap beyond the host coordinate bound',
  '<svg><path d="M2 3L2 3" transform="scale(1000000000)" stroke="red" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', undefined, { walked: false, paintCount: 0 })
const capDots = (actual: Observation, expected: number[][], index = 0): void => {
  const paint = actual.paints[index]; assert.ok(paint, `missing paint ${index}`)
  dataClose(Reflect.get(paint, 'capDots') ?? [], expected)
}
add('compound zero-length path retains each cap in one stroke paint',
  '<svg><path d="M1 2L1 2M3 4L3 4" stroke="red" stroke-width="2" stroke-opacity=".5" stroke-linecap="round"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[0,1,2,2],[2,3,2,2]]); dataClose(actual.paints[0]!.stroke, { none: false, rgba: [1,0,0,.5] })
  })
add('Move-only subpaths remain unstroked without rejecting the artwork',
  '<svg><path d="M1 2M3 4" stroke="red" stroke-width="4" stroke-linecap="square"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [])
  })
// Insert after the existing capDots helper. These cases cover only compound
// zero-length subpath classification and outline-space dot results; budget,
// mask, instance and other stress rows remain with the parent fixture.
add('compound zero path omits leading and trailing move-only pieces',
  '<svg><path d="M0 0M1 2L1 2M3 4" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[0,1,2,2]])
  })
add('compound closed and open point subpaths each emit one square cap',
  '<svg><path d="M0 0L0 0ZM4 5C4 5 4 5 4 5" stroke="red" stroke-width="4" stroke-linecap="square"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[-2,-2,4,4],[2,3,4,4]])
  })
add('duplicate coincident subpaths keep separate boxes in source order',
  '<svg><path d="M2 3L2 3M2 3L2 3" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[1,2,2,2],[1,2,2,2]])
  })
add('an MZ subpath is drawable alongside a move-only subpath',
  '<svg><path d="M0 0M3 4ZM8 9" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[2,3,2,2]])
  })
add('repeated close begins a second zero-length subpath at the closed point',
  '<svg><path d="M1 2L1 2ZZ" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[0,1,2,2],[0,1,2,2]])
  })
add('line after close starts a new subpath at the closed point',
  '<svg><path d="M1 2L1 2ZL1 2" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[0,1,2,2],[0,1,2,2]])
  })
add('coincident cubic after close starts a point subpath at the close point',
  '<svg><path d="M2 3L2 3ZC2 3 2 3 2 3" stroke="red" stroke-width="4" stroke-linecap="square"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[0,1,4,4],[0,1,4,4]])
  })
add('a move-only piece between drawable subpaths contributes no dot',
  '<svg><path d="M0 0L0 0M7 8M3 4L3 4" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[-1,-1,2,2],[2,3,2,2]])
  })
add('several coincident lines in one subpath emit one cap not one per segment',
  '<svg><path d="M1 1L1 1L1 1L1 1M5 6L5 6" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[0,0,2,2],[4,5,2,2]])
  })
add('closed cubic point and following MZ remain separate drawable subpaths',
  '<svg><path d="M-2 5C-2 5 -2 5 -2 5Z M4 -1Z" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[-3,4,2,2],[3,-2,2,2]])
  })
add('ordinary translation keeps compound dots in local outline coordinates',
  '<svg><path d="M1 2L1 2M3 4L3 4" transform="translate(10 20)" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    pointStroke(actual, true); nonScaling(actual, false); capDots(actual, [[0,1,2,2],[2,3,2,2]])
    dataClose(actual.paints[0]!.strokeOutput, [1,0,0,-1,10,12])
  })
add('non-scaling translation moves each compound dot into host outline coordinates',
  '<svg><path d="M1 2L1 2M3 4L3 4" transform="translate(10 20)" stroke="red" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', actual => {
    pointStroke(actual, true); nonScaling(actual, true); capDots(actual, [[10,21,2,2],[12,23,2,2]])
  })
add('non-scaling authored skew places distinct compound dots in host coordinates',
  '<svg><path d="M2 3L2 3M3 4L3 4" transform="matrix(1 1 -1 1 5 7)" stroke="red" stroke-width="2" stroke-linecap="square" vector-effect="non-scaling-stroke"/></svg>', actual => {
    pointStroke(actual, true); nonScaling(actual, true); capIndex(actual, 2); capDots(actual, [[3,11,2,2],[3,13,2,2]])
  })
add('reflection preserves source order while moving compound host dots',
  '<svg><path d="M1 2L1 2M3 4L3 4" transform="scale(-1 1)" stroke="red" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[-2,1,2,2],[-4,3,2,2]])
  })
add('one selected on dash paints every zero-length subpath cap',
  '<svg><path d="M0 0L0 0M3 4L3 4M6 8L6 8" stroke="red" stroke-width="2" stroke-linecap="round" stroke-dasharray="2 2" stroke-dashoffset="0"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[-1,-1,2,2],[2,3,2,2],[5,7,2,2]])
    assert.equal(actual.paints[0]!.dashPhase, 0)
  })
add('one selected gap suppresses every zero-length subpath cap',
  '<svg><path d="M0 0L0 0M3 4L3 4" stroke="red" stroke-width="2" stroke-linecap="round" stroke-dasharray="2 2" stroke-dashoffset="3"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, []); assert.equal(actual.paints[0]!.dashPhase, 3)
  })
add('exact on-dash boundary is shared by every compound point cap',
  '<svg><path d="M0 0L0 0M3 4L3 4" stroke="red" stroke-width="2" stroke-linecap="round" stroke-dasharray="2 2" stroke-dashoffset="2"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[-1,-1,2,2],[2,3,2,2]]); assert.equal(actual.paints[0]!.dashPhase, 2)
  })
add('odd dash list normalization is shared by every point subpath',
  '<svg><path d="M0 0L0 0M3 4L3 4" stroke="red" stroke-width="2" stroke-linecap="round" stroke-dasharray="2" stroke-dashoffset="3"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, []); dataClose(actual.paints[0]!.dashes, [2,2])
  })
add('all-zero dash list clears and paints each compound point cap',
  '<svg><path d="M0 0L0 0M3 4L3 4" stroke="red" stroke-width="2" stroke-linecap="round" stroke-dasharray="0 0"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[-1,-1,2,2],[2,3,2,2]]); dataClose(actual.paints[0]!.dashes, [])
  })
add('compound point stroke keeps the original user-space gradient definition',
  '<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="3" y1="4" x2="7" y2="8"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><path d="M1 2L1 2M3 4L3 4" stroke="url(#g)" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', actual => {
    pointStroke(actual, true); capDots(actual, [[0,1,2,2],[2,3,2,2]])
    dataClose(actual.paints[0]!.stroke, { kind: 'Linear', matrix: [1,0,0,1,0,0], geometry: [3,4,7,8,0], stops: [
      { offset: 0, rgba: [1,0,0,1] }, { offset: 1, rgba: [0,0,1,1] },
    ] })
  })
add('overlapping compound caps remain one translucent stroke paint',
  '<svg><path d="M2 3L2 3M2 3L2 3" stroke="red" stroke-width="4" stroke-opacity=".5" stroke-linecap="round"/></svg>', actual => {
    assert.equal(actual.paints.length, 1); pointStroke(actual, true)
    capDots(actual, [[0,1,4,4],[0,1,4,4]])
    dataClose(actual.paints[0]!.stroke, { none: false, rgba: [1,0,0,.5] })
  }, { paintCount: 1 })

const compoundDots = (cap: 'round' | 'square' = 'round', phase?: number): string =>
  `<svg><path d="M0 0L0 0M3 4L3 4" stroke="red" stroke-width="2" stroke-linecap="${cap}"${phase === undefined ? '' : ` stroke-dasharray="2 2" stroke-dashoffset="${phase}"`} vector-effect="non-scaling-stroke"/></svg>`
// N=4 classification, 6/10 per emitted cap, then N=4 input commands.
for (const [name, seed, commands, walked, cap, phase] of [
  ['classification fails before its scan',32765,32765,false,'round',undefined],
  ['all cap work is reserved before metadata mapping',32753,32757,false,'round',undefined],
  ['input failure retains scan and both cap reservations',32749,32765,false,'round',undefined],
  ['round caps fit the exact shared boundary',32748,32768,true,'round',undefined],
  ['square caps fit the exact shared boundary',32740,32768,true,'square',undefined],
  ['dash coverage fails after scan only',32760,32764,false,'round',0],
  ['painted dash reserves each cap once',32743,32768,true,'round',0],
  ['dash gap reserves neither cap',32755,32768,true,'round',3],
] as const) add(`compound point path ${name}`, compoundDots(cap,phase), actual => {
  assert.equal(actual.budget?.commands, commands)
  if (walked) { pointStroke(actual, true); capDots(actual, phase === 3 ? [] : [[-1,-1,2,2],[2,3,2,2]]) }
}, { budget: { commands: seed }, walked, paintCount: walked ? 1 : 0 })
for (const [seed,commands,walked,paintCount] of [[32728,32768,true,2],[32729,32765,false,1]] as const) add('reused compound point paths share scan and outline work',
  '<svg><defs><path id="p" d="M0 0L0 0M3 4L3 4" stroke="red" stroke-width="2" stroke-linecap="round"/></defs><use href="#p"/><use href="#p" x="1"/></svg>', actual => {
    assert.equal(actual.budget?.commands, commands); capDots(actual, [[-1,-1,2,2],[2,3,2,2]],0)
    if (walked) capDots(actual, [[-1,-1,2,2],[2,3,2,2]],1)
  }, { budget: { commands: seed }, walked, paintCount })
for (const attrs of ['', 'stroke-dasharray="2 2"']) add('move-only pieces reserve only scan and input without dash or cap work',
  `<svg><path d="M0 0M3 4" stroke="red" stroke-width="1000000000" stroke-linecap="round" ${attrs}/></svg>`, actual => {
    assert.equal(actual.budget?.commands,32768); pointStroke(actual,true); capDots(actual,[])
  }, { budget: { commands: 32764 } })
add('a large unused dash list cannot reject a Move-only path',
  `<svg><path d="M1 2" stroke="red" stroke-linecap="round" stroke-dasharray="${Array(255).fill('1').join(' ')}"/></svg>`, actual => {
    pointStroke(actual,true); capDots(actual,[]); assert.equal(actual.paints[0]!.dashes.length,510); assert.equal(actual.budget?.commands,32768)
  }, {budget:{commands:32766}})
add('Move-only dash data leaves the shared budget for later visible geometry',
  '<svg><path d="M1 2M3 4" stroke="red" stroke-linecap="round" stroke-dasharray="2 2"/><rect width="2" height="3" fill="blue"/></svg>', actual => {
    pointStroke(actual,true); capDots(actual,[]); assert.equal(Reflect.get(actual.paints[1]!,'kind'),'Rectangle'); assert.equal(actual.budget?.commands,32768)
  }, {budget:{commands:32754},paintCount:2})
for (const source of ['M999999999 0M0 0L0 0','M0 0L0 0M999999999 0']) add('move-only coordinates are validated without unused stroke reach',
  `<svg><path d="${source}" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>`, actual => capDots(actual,[[-2,-2,4,4]]))
add('unused move-only coordinates still obey the raw projection bound',
  '<svg><path d="M999999999 0M0 0L0 0" transform="scale(2)" stroke="red" stroke-width="4" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', undefined, { walked:false,paintCount:0 })
add('a later cap outside the host coordinate bound rejects the whole stroke',
  '<svg><path d="M0 0L0 0M999999999 0L999999999 0" stroke="red" stroke-width="4" stroke-linecap="round"/></svg>', undefined, { walked:false,paintCount:0 })
add('a compound dash gap skips otherwise excessive cap reach',
  '<svg><path d="M0 0L0 0M3 4L3 4" stroke="red" stroke-width="1000000000" stroke-linecap="square" stroke-dasharray="2 2" stroke-dashoffset="3"/></svg>', actual => {
    pointStroke(actual,true); capDots(actual,[]); assert.equal(actual.budget?.commands,13)
  }, { budget:{commands:0} })
add('compound object-bounds gradient uses original centers rather than cap boxes',
  '<svg><defs><linearGradient id="g"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><path d="M2 3L2 3M6 7L6 7" stroke="url(#g)" stroke-width="4" stroke-linecap="round"/></svg>', actual => {
    capDots(actual,[[0,1,4,4],[4,5,4,4]]); dataClose(actual.paints[0]!.stroke,{kind:'Linear',matrix:[4,0,0,4,2,3],geometry:[0,0,1,0,0],stops:[{offset:0,rgba:[1,0,0,1]},{offset:1,rgba:[0,0,1,1]}]})
  })
add('reused fixed-width compound caps map all instance centers',
  '<svg><defs><path id="p" d="M1 2L1 2M3 4Z" stroke="red" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></defs><use href="#p" x="4" y="5"/></svg>', actual => {
    capDots(actual,[[4,6,2,2],[6,8,2,2]]); dataClose(actual.paints[0]!.strokePath,[1,0,0,1,4,5])
  })
add('mask and target retain distinct compound cap collections',
  '<svg><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16"><path d="M2 3ZM4 5Z" stroke="white" stroke-width="2" stroke-linecap="round"/></mask></defs><path d="M4 5L4 5M6 7L6 7" stroke="red" stroke-width="4" stroke-linecap="square" mask="url(#m)"/></svg>', actual => {
    capDots(actual,[[1,2,2,2],[3,4,2,2]],0); capDots(actual,[[2,3,4,4],[4,5,4,4]],1)
  }, {paintCount:2})
add('many compound point caps keep one bounded paint and cumulative work',
  `<svg><path d="${Array.from({length:320},(_,i)=>`M${i%16} ${Math.floor(i/16)}L${i%16} ${Math.floor(i/16)}`).join('')}" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>`, actual => {
    const boxes=Reflect.get(actual.paints[0]!,'capDots'); assert.ok(Array.isArray(boxes)); assert.equal(boxes.length,320)
    dataClose(boxes[0],[-1,-1,2,2]); dataClose(boxes[319],[14,18,2,2]); assert.equal(actual.budget?.commands,32768)
  }, {budget:{commands:29568},paintCount:1})
// A line segment has no join vertex: the special join value should not make
// the line unsupported. Authored scale(2) composed with the default root Y
// reflection gives matrix [2,0,0,-2,0,32]; fixed-width H has
// host-path matrix [2,0,0,2,0,0] and default root output [1,0,0,-1,0,32].
for (const join of ['miter-clip', 'arcs'] as const) {
  const cap = join === 'miter-clip' ? 'round' : 'square'
  add(`${join} join accepts an ordinary solid Line with no junction`,
    `<svg><line x1="1" y1="2" x2="10" y2="2" stroke="red" stroke-width="2" stroke-linejoin="${join}"/></svg>`, actual => {
      assert.equal(actual.paints.length, 1); assert.equal(actual.paints[0]!.strokeWidth, 2)
      dataClose(actual.paints[0]!.matrix, [1,0,0,-1,0,32]); nonScaling(actual, false)
    }, { paintCount: 1 })

  nonscaling(`${join} join accepts transformed fixed-width dashed Line metrics`,
    `<svg><line x2="10" transform="scale(2)" stroke="red" stroke-width="3" stroke-dasharray="2 1" stroke-linejoin="${join}" vector-effect="non-scaling-stroke"/></svg>`, actual => {
      const paint = actual.paints[0]!
      assert.equal(paint.strokeWidth, 3); dataClose(paint.dashes, [2,1])
      dataClose(paint.matrix, [2,0,0,-2,0,32]); dataClose(paint.strokePath, [2,0,0,2,0,0])
      dataClose(paint.strokeOutput, [1,0,0,-1,0,32]); nonScaling(actual, true)
    })

  // The point cap is centered at (2,3), and width 4 gives box (0,1,4,4).
  add(`${join} join accepts a zero-length ${cap}-capped Line`,
    `<svg><line x1="2" y1="3" x2="2" y2="3" stroke="red" stroke-width="4" stroke-linecap="${cap}" stroke-linejoin="${join}"/></svg>`, actual => {
      pointStroke(actual, true); capIndex(actual, cap === 'round' ? 1 : 2); capDots(actual, [[0,1,4,4]])
    }, { paintCount: 1 })

  // Gradient coordinates (3,4) to (7,8) are unchanged because the gradient
  // uses userSpaceOnUse; a Line has no join vertex to resolve.
  add(`${join} join accepts a user-space gradient Line`,
    `<svg><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="3" y1="4" x2="7" y2="8"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><line x2="10" stroke="url(#g)" stroke-width="2" stroke-linejoin="${join}"/></svg>`, actual => {
      assert.equal(actual.paints.length, 1); assert.equal(Reflect.get(actual.paints[0]!.stroke, 'kind'), 'Linear')
      dataClose(actual.paints[0]!.stroke, { kind: 'Linear', matrix: [1,0,0,1,0,0], geometry: [3,4,7,8,0], stops: [
        { offset: 0, rgba: [1,0,0,1] }, { offset: 1, rgba: [0,0,1,1] },
      ] })
    }, { paintCount: 1 })

  add(`${join} join inherited by a Line still has no junction`,
    `<svg><g stroke-linejoin="${join}"><line x2="10" stroke="red" stroke-width="2" stroke-linejoin="inherit"/></g></svg>`, actual => {
      assert.equal(actual.paints.length, 1); dataClose(actual.paints[0]!.matrix, [1,0,0,-1,0,32])
    }, { paintCount: 1 })

  add(`${join} join inherited through use onto a Line target stays supported`,
    `<svg><defs><line id="target" x2="10" stroke="red" stroke-width="2"/></defs><g stroke-linejoin="${join}"><use href="#target"/></g></svg>`, actual => {
      assert.equal(actual.paints.length, 1); dataClose(actual.paints[0]!.matrix, [1,0,0,-1,0,32])
    }, { paintCount: 1 })
}

// Actual multi-segment junctions retain both special join policies.
for (const join of ['miter-clip', 'arcs'] as const) {
  add(`${join} join on a cornered path keeps its policy`,
    `<svg><path d="M0 0L10 0L10 10" stroke="red" stroke-width="2" stroke-linejoin="${join}"/></svg>`, undefined, { walked: true, paintCount: 1 })
}

// These mix supported point subpaths with ordinary drawn geometry. A default
// root maps coordinates with [1,0,0,-1,0,32]; cap boxes use round radius
// strokeWidth/2. `pointStroke` stays false for every mixed/nonzero path.
add('leading point subpath adds one cap before a real line segment',
  '<svg><path d="M0 0L0 0M2 4L12 4" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,2,4],[1,12,4]])
    dataClose(Reflect.get(actual.paints[0]!, 'sourcePath'), [[0,0,0],[1,0,0],[0,2,4],[1,12,4]])
    pointStroke(actual, false); capDots(actual, [[-1,-1,2,2]])
    assert.equal(actual.paints.length, 1); assert.equal(actual.paints[0]!.strokeWidth, 2)
  }, { paintCount: 1 })
add('trailing point subpath adds one cap after a real line segment',
  '<svg><path d="M2 4L12 4M15 7L15 7" stroke="red" stroke-width="4" stroke-linecap="square"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,2,4],[1,12,4]])
    pointStroke(actual, false); capDots(actual, [[13,5,4,4]])
    assert.equal(actual.paints.length, 1)
  }, { paintCount: 1 })
add('alternating point and nonzero subpaths emit only the two point caps in order',
  '<svg><path d="M0 1L0 1M2 3L8 3M10 11L10 11M12 13L18 13" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,2,3],[1,8,3],[0,12,13],[1,18,13]])
    pointStroke(actual, false); capDots(actual, [[-1,0,2,2],[9,10,2,2]])
  }, { paintCount: 1 })
add('constant cubic point and nonconstant returning cubic keep distinct classification',
  '<svg><path d="M1 2C1 2 1 2 1 2M5 5C5 9 9 5 5 5" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,5,5],[2,5,9,9,5,5,5]])
    pointStroke(actual, false); capDots(actual, [[0,1,2,2]])
  }, { paintCount: 1 })
add('constant commands inside a nonzero subpath do not create point caps',
  '<svg><path d="M0 0L0 0L10 0C10 0 10 0 10 0L20 0" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,0,0],[1,10,0],[1,20,0]])
    pointStroke(actual, false); capDots(actual, []); assert.equal(actual.paints.length, 1)
  }, { paintCount: 1 })
add('move-only pieces around a point and a real segment add no extra caps',
  '<svg><path d="M20 30M1 2L1 2M40 50M3 4L9 4M60 70" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,3,4],[1,9,4]])
    pointStroke(actual, false); capDots(actual, [[0,1,2,2]])
  }, { paintCount: 1 })
add('closed point subpath and ordinary open segment retain one paint',
  '<svg><path d="M1 2L1 2ZM4 5L10 5" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,4,5],[1,10,5]])
    pointStroke(actual, false); capDots(actual, [[0,1,2,2]]); assert.equal(actual.paints.length, 1)
  }, { paintCount: 1 })
add('line after close starts at the closed point and can form another point cap',
  '<svg><path d="M1 2L1 2ZL1 2M5 6L9 6" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,5,6],[1,9,6]])
    pointStroke(actual, false); capDots(actual, [[0,1,2,2],[0,1,2,2]])
  }, { paintCount: 1 })
add('coincident cubic after close starts another capped subpath before later geometry',
  '<svg><path d="M2 3L2 3ZC2 3 2 3 2 3M6 7L12 7" stroke="red" stroke-width="2" stroke-linecap="square"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,6,7],[1,12,7]])
    pointStroke(actual, false); capDots(actual, [[1,2,2,2],[1,2,2,2]])
  }, { paintCount: 1 })
add('repeated close contributes its own point cap while remaining path has geometry',
  '<svg><path d="M1 2L1 2ZZM4 5L8 5" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,4,5],[1,8,5]])
    pointStroke(actual, false); capDots(actual, [[0,1,2,2],[0,1,2,2]])
  }, { paintCount: 1 })
add('dash on phase paints each point subpath in a mixed path',
  '<svg><path d="M0 0L0 0M2 3L7 3M10 11L10 11" stroke="red" stroke-width="2" stroke-linecap="round" stroke-dasharray="2 2" stroke-dashoffset="0"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,2,3],[1,7,3]])
    pointStroke(actual, false); capDots(actual, [[-1,-1,2,2],[9,10,2,2]])
    dataClose(actual.paints[0]!.dashes, [2,2]); assert.equal(actual.paints[0]!.dashPhase, 0)
  }, { paintCount: 1 })
add('dash gap phase suppresses all point caps but retains the ordinary path stroke',
  '<svg><path d="M0 0L0 0M2 3L7 3M10 11L10 11" stroke="red" stroke-width="2" stroke-linecap="round" stroke-dasharray="2 2" stroke-dashoffset="3"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,2,3],[1,7,3]])
    pointStroke(actual, false); capDots(actual, []); assert.equal(actual.paints[0]!.dashPhase, 3)
    assert.equal(actual.paints.length, 1)
  }, { paintCount: 1 })
// Under matrix(1 1 -1 1 5 7), source point (2,3) maps to host (4,12);
// width 2 therefore gives the host box [3,11,2,2].
add('fixed-width skewed point subpath uses host cap bounds beside ordinary geometry',
  '<svg><path d="M2 3L2 3M20 30L24 30" transform="matrix(1 1 -1 1 5 7)" stroke="red" stroke-width="2" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,20,30],[1,24,30]])
    pointStroke(actual, false); nonScaling(actual, true); capDots(actual, [[3,11,2,2]])
    dataClose(actual.paints[0]!.strokePath, [1,1,-1,1,5,7]); dataClose(actual.paints[0]!.strokeOutput, [1,0,0,-1,0,32])
  }, { paintCount: 1 })
// Authored translate(10,20) maps source point (1,2) to host (11,22), so a
// fixed width 4 cap is [9,20,4,4]; H's output transform remains root-only.
add('fixed-width translated point cap stays separate from its real line segment',
  '<svg><path d="M1 2L1 2M3 4L9 4" transform="translate(10 20)" stroke="red" stroke-width="4" stroke-linecap="square" vector-effect="non-scaling-stroke"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,3,4],[1,9,4]])
    pointStroke(actual, false); nonScaling(actual, true); capDots(actual, [[9,20,4,4]])
    dataClose(actual.paints[0]!.strokePath, [1,0,0,1,10,20]); dataClose(actual.paints[0]!.strokeOutput, [1,0,0,-1,0,32])
  }, { paintCount: 1 })
add('inherited stroke on a reused mixed path keeps point cap and line together',
  '<svg><defs><path id="mix" d="M1 2L1 2M3 4L9 4"/></defs><g stroke="red" stroke-width="2" stroke-linecap="round"><use href="#mix" x="4" y="5"/></g></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,3,4],[1,9,4]])
    pointStroke(actual, false); capDots(actual, [[0,1,2,2]])
    assert.equal(actual.paints.length, 1); dataClose(actual.paints[0]!.strokePath, [1,0,0,1,0,0]); dataClose(actual.paints[0]!.strokeOutput, [1,0,0,-1,4,27])
  }, { paintCount: 1 })
add('object-bounds stroke gradient uses original mixed path bounds not expanded cap boxes',
  '<svg><defs><linearGradient id="g"><stop stop-color="red"/><stop offset="1" stop-color="blue"/></linearGradient></defs><path d="M2 3L2 3M0 0L10 10" fill="blue" stroke="url(#g)" stroke-width="20" stroke-linecap="round"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,0,0],[1,10,10]])
    pointStroke(actual, false); capDots(actual, [[-8,-7,20,20]])
    // The source path box is [0,0,10,10]. The 20-unit cap extends beyond it,
    // but objectBoundingBox gradient matrix stays the source geometry's 10x10.
    dataClose(actual.paints[0]!.stroke, { kind: 'Linear', matrix: [10,0,0,10,0,0], geometry: [0,0,1,0,0], stops: [
      { offset: 0, rgba: [1,0,0,1] }, { offset: 1, rgba: [0,0,1,1] },
    ] })
  }, { paintCount: 1 })
add('mask and target independently retain caps from mixed point and ordinary paths',
  '<svg><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="16" height="16"><path d="M2 3L2 3M4 5L10 5" stroke="white" stroke-width="2" stroke-linecap="round"/></mask></defs><path d="M4 5L4 5M6 7L12 7" stroke="red" stroke-width="4" stroke-linecap="square" mask="url(#m)"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,4,5],[1,10,5]])
    dataClose(Reflect.get(actual.paints[1]!, 'strokeInput'), [[0,6,7],[1,12,7]])
    assert.equal(actual.paints.length, 2)
    pointStroke(actual, false, 0); pointStroke(actual, false, 1)
    capDots(actual, [[1,2,2,2]], 0); capDots(actual, [[2,3,4,4]], 1)
  }, { paintCount: 2 })

add('nonzero drawing after close starts a new ordinary stroke subpath',
  '<svg><path d="M0 0L3 0ZL0 4" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,0,0],[1,3,0],[3],[0,0,0],[1,0,4]])
    dataClose(Reflect.get(actual.paints[0]!, 'sourcePath'), [[0,0,0],[1,3,0],[3],[1,0,4]])
    pointStroke(actual, false); capDots(actual, [])
  }, { paintCount: 1 })
add('a repeated close after a nonzero subpath adds only its new point cap',
  '<svg><path d="M1 2L4 2ZZ" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,1,2],[1,4,2],[3]])
    pointStroke(actual, false); capDots(actual, [[0,1,2,2]])
  }, { paintCount: 1 })
add('a nonconstant cubic after a closed point keeps its synthesized move',
  '<svg><path d="M1 2ZC1 3 3 2 4 5" stroke="red" stroke-width="2" stroke-linecap="square"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,1,2],[2,1,3,3,2,4,5]])
    pointStroke(actual, false); capDots(actual, [[0,1,2,2]])
  }, { paintCount: 1 })
add('filtering constant segments preserves the close on a returning cubic',
  '<svg><path d="M1 2L1 2C1 6 5 2 1 2L1 2Z" fill="blue" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,1,2],[2,1,6,5,2,1,2],[3]])
    dataClose(Reflect.get(actual.paints[0]!, 'sourcePath'), [[0,1,2],[1,1,2],[2,1,6,5,2,1,2],[1,1,2],[3]])
    dataClose(Reflect.get(actual.paints[0]!, 'fill'), {none:false,rgba:[0,0,1,1]})
    pointStroke(actual, false); capDots(actual, [])
  }, { paintCount: 1 })
add('duplicate point centers beside a nonzero subpath remain one paint',
  '<svg><path d="M1 2ZM1 2ZM3 4L7 4" stroke="red" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
    dataClose(Reflect.get(actual.paints[0]!, 'strokeInput'), [[0,3,4],[1,7,4]])
    dataClose(actual.paints[0]!.stroke, {none:false,rgba:[1,0,0,.5]})
    pointStroke(actual, false); capDots(actual, [[0,1,2,2],[0,1,2,2]])
  }, { paintCount: 1 })
// These check admission before the observing sink. The production sink must
// also reserve native outline enumeration and union growth from this budget.
for (const [commands, walked, final] of [[32747,true,32768],[32748,false,32765]] as const) {
  add(`mixed stroke pre-sink work ${walked ? 'fits exactly' : 'rejects one extra unit'}`,
    '<svg><path d="M0 0L0 0M2 4L12 4" stroke="red" stroke-width="2" stroke-linecap="round"/></svg>', actual => {
      assert.equal(actual.budget?.commands, final)
    }, {budget:{commands},walked,paintCount:walked ? 1 : 0})
}

  return vectors
}
