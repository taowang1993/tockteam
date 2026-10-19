import assert from 'node:assert/strict'
import { test } from 'node:test'
import { userRaycastSVGStyle } from '../src/user-raycast-svg-style.ts'
import { prepareUserRaycastSVG } from '../src/user-raycast-svg.ts'
import { userRaycastImageThemePalette } from '../src/user-raycast-image-tint.ts'
import { userRaycastEmojiSVG } from '../src/user-raycast-image-emoji.ts'

test('SVG inline paints respect valid declaration order and important priority over presentation attributes', () => {
  const style = userRaycastSVGStyle({ fill: 'blue', stroke: 'red', opacity: '.8', style: 'fill: red; fill: green !important; fill: blue; stroke: url(#line) currentColor; opacity: 50%; fill: garbage!important' })
  assert.deepEqual(style, { fill: '#008000ff', stroke: { ref: 'line', fallback: 'currentColor' }, opacity: .5 })
  assert.ok(Object.isFrozen(style) && Object.isFrozen(style.stroke))
  assert.deepEqual(userRaycastSVGStyle({ fill: 'blue', style: 'fill: red!important;fill: yellow ! important;opacity:garbage' }), { fill: '#ffff00ff' })
})

test('admitted SVG palettes and inline priority normalize together without changing local reference names', () => {
  const palette = userRaycastImageThemePalette({ mode: 'dark', skinId: null, revision: 1 })
  const xml = '<svg fill="raycast-red" color="raycast-primary-text" style="stroke:url(#raycast-blue) raycast-blue;fill:raycast-green!important"/>'
  const admitted = prepareUserRaycastSVG(`data:image/svg+xml;base64,${Buffer.from(xml).toString('base64')}`, palette)
  assert.deepEqual(userRaycastSVGStyle(admitted.root.attrs), {
    fill: palette['raycast-green'], color: palette['raycast-primary-text'], stroke: { ref: 'raycast-blue', fallback: palette['raycast-blue'] },
  })
})

test('quoted semicolons reach normalized fonts through SVG admission and palette rewriting', () => {
  const palette = userRaycastImageThemePalette({ mode: 'dark', skinId: null, revision: 1 })
  const xml = '<svg style="font-family:&quot;A; B;fill:raycast-red&quot;;fill:raycast-blue"/>'
  const source = `data:image/svg+xml;base64,${Buffer.from(xml).toString('base64')}`
  const admitted = prepareUserRaycastSVG(source, palette)
  assert.deepEqual(userRaycastSVGStyle(admitted.root.attrs), {
    'font-family': [{ kind: 'family', name: 'A; B;fill:raycast-red' }], fill: palette['raycast-blue'],
  })
})

test('SVG text style keeps font-relative sizes, family identity and literal weight through inline overrides', () => {
  assert.deepEqual(userRaycastSVGStyle({
    'font-family': '"serif", serif', 'font-size': '.5ex', 'font-weight': '350.5',
    style: 'font-family:var(--font);font-size:-2px;font-weight:2000;letter-spacing:normal',
  }), {
    'font-family': [{ kind: 'family', name: 'serif' }, { kind: 'generic', name: 'serif' }],
    'font-size': [.5, 'ex'], 'font-weight': 350.5, 'letter-spacing': 'normal',
  })
  const names = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-opacity', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'clip-path', 'clip-rule', 'mask', 'opacity', 'color', 'stop-color', 'stop-opacity', 'vector-effect', 'text-anchor', 'dominant-baseline', 'font-family', 'font-size', 'font-weight', 'letter-spacing']
  const inherit = Object.fromEntries(names.map(name => [name, 'inherit']))
  assert.deepEqual(userRaycastSVGStyle(inherit), inherit, 'Every admitted presentation property retains explicit inheritance')
})

test('the existing owned emoji SVG retains its font fallback data in the new presentation model', () => {
  const xml = userRaycastEmojiSVG('🙂')!
  const admitted = prepareUserRaycastSVG(`data:image/svg+xml;base64,${Buffer.from(xml).toString('base64')}`)
  const text = admitted.root.children[0]!
  assert.notEqual(typeof text, 'string')
  if (typeof text === 'string') assert.fail('Emoji artwork needs a text element')
  const style = userRaycastSVGStyle(text.attrs)
  assert.deepEqual(style['font-family'], [
    { kind: 'family', name: 'Apple Color Emoji' }, { kind: 'family', name: 'Segoe UI Emoji' }, { kind: 'generic', name: 'sans-serif' },
  ])
  assert.deepEqual(style['font-size'], [64, 'px'])
  assert.equal(style['text-anchor'], 'middle'); assert.equal(style['dominant-baseline'], 'central')
})

test('SVG style normalization bounds source attributes and declarations without truncating priority', () => {
  assert.deepEqual(userRaycastSVGStyle({ style: 'fill:red;'.repeat(256) }), { fill: '#ff0000ff' })
  assert.throws(() => userRaycastSVGStyle({ style: 'fill:red;'.repeat(257) }), /limit/i)
  assert.throws(() => userRaycastSVGStyle(Object.fromEntries(Array.from({ length: 33 }, (_, i) => [`unused${i}`, 'x']))), /limit/i)
  assert.throws(() => userRaycastSVGStyle({ id: 'a'.repeat(4097) }), /limit/i)
  const style = userRaycastSVGStyle({ 'stroke-dasharray': '1 2 3', 'stroke-width': '2em', 'clip-path': 'url(#clip)' })
  assert.ok(Object.isFrozen(style['stroke-width']) && Object.isFrozen(style['stroke-dasharray']))
  if (Array.isArray(style['stroke-dasharray'])) assert.ok(style['stroke-dasharray'].every(Object.isFrozen))
  assert.deepEqual(userRaycastSVGStyle({ 'stroke-dasharray': '1 '.repeat(257).trim() }), {})
})

test('SVG presentation inputs retain stroke, clip, mask, color and text semantics as typed data', () => {
  assert.deepEqual(userRaycastSVGStyle({
    'fill-opacity': '25%', 'fill-rule': 'evenodd', 'stroke-opacity': '120%', 'stroke-width': '2em',
    'stroke-linecap': 'round', 'stroke-linejoin': 'bevel', 'stroke-miterlimit': '4.5',
    'stroke-dasharray': '2 10% .5ex', 'stroke-dashoffset': '-2px', 'clip-path': 'url(#clip)', 'clip-rule': 'evenodd', mask: 'url(#mask)',
    color: '#123456', 'stop-color': 'currentColor', 'stop-opacity': '.3', 'vector-effect': 'non-scaling-stroke',
    'text-anchor': 'end', 'dominant-baseline': 'central', 'letter-spacing': '-.5px',
  }), {
    'fill-opacity': .25, 'fill-rule': 'evenodd', 'stroke-opacity': 1, 'stroke-width': [2, 'em'],
    'stroke-linecap': 'round', 'stroke-linejoin': 'bevel', 'stroke-miterlimit': 4.5,
    'stroke-dasharray': [[2, 'px'], [10, '%'], [.5, 'ex'], [2, 'px'], [10, '%'], [.5, 'ex']],
    'stroke-dashoffset': [-2, 'px'], 'clip-path': { ref: 'clip' }, 'clip-rule': 'evenodd', mask: { ref: 'mask' },
    color: '#123456ff', 'stop-color': 'currentColor', 'stop-opacity': .3, 'vector-effect': 'non-scaling-stroke',
    'text-anchor': 'end', 'dominant-baseline': 'central', 'letter-spacing': [-.5, 'px'],
  })
})

test('invalid SVG declarations preserve earlier valid data and CSS-wide tokens remain explicit', () => {
  assert.deepEqual(userRaycastSVGStyle({ 'stroke-width': '3', color: 'red', mask: 'none', style: 'stroke-width:-2;stroke-dasharray:1,,2;color:none;mask:url(https://example.invalid/m);unknown:red' }), {
    'stroke-width': [3, 'px'], color: '#ff0000ff', mask: 'none',
  })
  assert.deepEqual(userRaycastSVGStyle({ fill: 'inherit', stroke: 'INITIAL', opacity: 'unset', color: 'revert', 'clip-path': 'revert-layer' }), {
    fill: 'inherit', stroke: 'initial', opacity: 'unset', color: 'revert', 'clip-path': 'revert-layer',
  })
  assert.deepEqual(userRaycastSVGStyle({ 'stroke-dasharray': '0 0 0', 'stroke-width': '-0', mask: 'none', 'letter-spacing': 'normal' }), {
    'stroke-dasharray': [], 'stroke-width': [0, 'px'], mask: 'none', 'letter-spacing': 'normal',
  })
  for (const [name, value] of Object.entries({ 'stroke-miterlimit': '.5', 'stroke-dasharray': '1 -2', 'stroke-width': 'Infinity', 'clip-path': 'url(#x) red', 'stop-color': 'none', 'letter-spacing': '2%', 'fill-rule': 'bad', 'stroke-linecap': 'bad' })) assert.deepEqual(userRaycastSVGStyle({ [name]: value }), {}, name)
})

test('inline layer rollback reveals presentation attributes and removes the whole inline property cascade', () => {
  for (const priority of ['', '!important']) {
    assert.deepEqual(userRaycastSVGStyle({ fill: 'blue', opacity: '.5', style: `fill:red;fill:revert-layer${priority};opacity:revert-layer${priority}` }), { fill: '#0000ffff', opacity: .5 })
    assert.deepEqual(userRaycastSVGStyle({ style: `fill:red;fill:revert-layer${priority}` }), { fill: 'revert' })
  }
  assert.deepEqual(userRaycastSVGStyle({ fill: 'blue', style: 'fill:revert-layer!important;fill:red' }), { fill: '#0000ffff' })
  assert.deepEqual(userRaycastSVGStyle({ fill: 'blue', style: 'fill:revert-layer;fill:red' }), { fill: '#ff0000ff' })
  assert.deepEqual(userRaycastSVGStyle({ fill: 'blue', style: 'fill:revert' }), { fill: 'revert' })
})
