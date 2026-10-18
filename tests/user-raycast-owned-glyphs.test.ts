import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
// @ts-expect-error First-party build-time artwork helper uses JavaScript.
import { userRaycastOwnedGlyph } from '../scripts/user-raycast-owned-glyphs.mjs'
import { canonicalUserRaycastSVG, isUserRaycastSVGSource } from '../src/user-raycast-svg.ts'
import { isUserRaycastBrowserImageSource } from '../src/user-raycast-svg-content.ts'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const { JSDOM } = require('jsdom')
const data = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
const parse = (svg: string) => new JSDOM(svg, { contentType: 'image/svg+xml' })

function assertPassiveImage(svg: string): void {
  assert.match(svg, /^<svg\b/u)
  assert.match(svg, /\bwidth="24"/u)
  assert.match(svg, /\bheight="24"/u)
  assert.match(svg, /\bviewBox="0 0 24 24"/u)
  assert.doesNotMatch(svg.replace(/\sxmlns="[^"]+"/u, ''), /<script\b|<foreignObject\b|<iframe\b|\bon[a-z]+\s*=|\banimate\b|https?:|javascript:/iu)
  const source = data(svg)
  assert.equal(isUserRaycastSVGSource(source), true, svg)
  const canonical = canonicalUserRaycastSVG(source)
  assert.equal(isUserRaycastSVGSource(canonical), true)
  assert.equal(canonicalUserRaycastSVG(canonical), canonical)
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  try {
    assert.equal(isUserRaycastBrowserImageSource(dom.window.document, source), true, svg)
    assert.equal(isUserRaycastBrowserImageSource(dom.window.document, canonical), true)
    assert.equal(dom.window.document.body.children.length, 0)
  } finally {
    dom.window.close()
  }
}

test('owned number glyphs draw centered decimal text for every supported integer', () => {
  for (let value = 0; value <= 99; value++) {
    const svg = userRaycastOwnedGlyph('number', value)
    assertPassiveImage(svg)
    const dom = parse(svg)
    try {
      const text = dom.window.document.querySelector('text')
      assert.equal(text?.textContent, String(value))
      assert.equal(text?.getAttribute('text-anchor'), 'middle')
      assert.equal(text?.getAttribute('dominant-baseline'), 'central')
      assert.equal(text?.getAttribute('font-family'), 'system-ui')
      assert.equal(text?.getAttribute('font-weight'), '700')
      assert.equal(text?.getAttribute('x'), '12')
      assert.equal(text?.getAttribute('y'), '12')
    } finally {
      dom.window.close()
    }
  }
})

test('owned exclamation glyphs use centered repeated bar and dot shapes', () => {
  for (const value of [1, 2, 3]) {
    const svg = userRaycastOwnedGlyph('exclamation', value)
    assertPassiveImage(svg)
    const dom = parse(svg)
    try {
      assert.equal(dom.window.document.querySelectorAll('rect').length, value)
      assert.equal(dom.window.document.querySelectorAll('circle').length, value)
      assert.equal(dom.window.document.querySelectorAll('text').length, 0)
      assert.equal(dom.window.document.querySelectorAll('g[transform]').length, value)
    } finally {
      dom.window.close()
    }
  }
})

test('owned progress glyphs draw static clockwise ring segments for the five supported values', () => {
  for (const value of [0, 25, 50, 75, 100]) {
    const svg = userRaycastOwnedGlyph('progress', value)
    assertPassiveImage(svg)
    const dom = parse(svg)
    try {
      const circles = [...dom.window.document.querySelectorAll('circle')]
      assert.equal(circles.length, 2)
      assert.equal(circles[0]?.getAttribute('opacity'), '0.2')
      assert.equal(circles[1]?.getAttribute('transform'), 'rotate(-90 12 12)')
      assert.ok(circles[1]?.hasAttribute('stroke-dasharray'))
      assert.equal(dom.window.document.querySelectorAll('animate, animateTransform, set').length, 0)
    } finally {
      dom.window.close()
    }
  }
})

test('owned stacked-bar glyphs activate the requested number of bottom bars', () => {
  for (const value of [1, 2, 3, 4]) {
    const svg = userRaycastOwnedGlyph('stacked-bars', value)
    assertPassiveImage(svg)
    const dom = parse(svg)
    try {
      const bars = [...dom.window.document.querySelectorAll('rect')]
      assert.equal(bars.length, 4)
      assert.equal(bars.filter(bar => bar.getAttribute('opacity') === '0.2').length, 4 - value)
      assert.equal(bars.filter(bar => !bar.hasAttribute('opacity')).length, value)
      assert.deepEqual(bars.map(bar => Number(bar.getAttribute('y'))).sort((a, b) => a - b), [3, 8, 13, 18])
    } finally {
      dom.window.close()
    }
  }
})

test('owned filled-circle symbols use a local mask to make the symbol transparent', () => {
  for (const value of ['arrow-down', 'arrow-up', 'arrow-left', 'arrow-right', 'plus', 'minus', 'x']) {
    const svg = userRaycastOwnedGlyph('filled-circle-symbol', value)
    assertPassiveImage(svg)
    const dom = parse(svg)
    try {
      const circle = dom.window.document.querySelector('circle')
      const mask = dom.window.document.querySelector('mask')
      const reference = circle?.getAttribute('mask')
      assert.equal(circle?.getAttribute('fill'), 'currentColor')
      assert.match(reference ?? '', /^url\(#[\w.-]+\)$/u)
      assert.equal(mask?.getAttribute('id'), reference?.slice(5, -1))
      assert.equal(mask?.querySelector('rect[fill="white"]') !== null, true)
      assert.ok(mask?.querySelector('path[stroke="black"], path[fill="black"]'))
      assert.equal(dom.window.document.querySelectorAll('use[href]').length, 0)
    } finally {
      dom.window.close()
    }
  }
})

test('owned star-circle glyph has an original outlined circle and star polygon', () => {
  const svg = userRaycastOwnedGlyph('star-circle', undefined)
  assertPassiveImage(svg)
  const dom = parse(svg)
  try {
    const circle = dom.window.document.querySelector('circle')
    const star = dom.window.document.querySelector('polygon')
    assert.equal(circle?.getAttribute('fill'), 'none')
    assert.equal(circle?.getAttribute('stroke'), 'currentColor')
    assert.ok(star?.getAttribute('points'))
    assert.equal(star?.getAttribute('fill'), 'currentColor')
  } finally {
    dom.window.close()
  }
})

test('owned equipment glyphs use original passive silhouettes and seams', () => {
  for (const [kind, value] of [
    ['earbuds', undefined], ['american-football', undefined], ['chess-knight', undefined], ['racket', undefined],
    ['cricket-ball', undefined], ['tennis-ball', undefined], ['soccer-ball', undefined],
  ] as const) {
    const svg = userRaycastOwnedGlyph(kind, value)
    assertPassiveImage(svg)
    const dom = parse(svg)
    try {
      const document = dom.window.document
      if (kind === 'earbuds') {
        assert.equal(document.querySelectorAll('ellipse').length, 2)
        assert.equal(document.querySelectorAll('rect[rx]').length, 2)
      } else if (kind === 'american-football') {
        assert.equal(document.querySelectorAll('g[transform="rotate(-35 12 12)"] > ellipse').length, 1)
        assert.ok(document.querySelector('g[transform="rotate(-35 12 12)"] > path[stroke="currentColor"]'))
      } else if (kind === 'chess-knight') {
        assert.ok(document.querySelector('path[fill="none"][stroke="currentColor"]'))
        assert.ok(document.querySelector('circle[fill="currentColor"]'))
      } else if (kind === 'racket') {
        const clip = document.querySelector('clipPath')
        assert.ok(clip?.querySelector('ellipse'))
        assert.match(document.querySelector('g[clip-path]')?.getAttribute('clip-path') ?? '', /^url\(#[\w.-]+\)$/u)
        assert.ok(document.querySelector('path[stroke="currentColor"]'))
      } else if (kind === 'cricket-ball') {
        assert.ok(document.querySelector('circle[stroke="currentColor"]'))
        assert.ok(document.querySelectorAll('path[stroke="currentColor"]').length >= 2)
      } else if (kind === 'tennis-ball') {
        assert.ok(document.querySelector('circle[stroke="currentColor"]'))
        assert.equal(document.querySelectorAll('path[stroke="currentColor"]').length, 2)
      } else {
        assert.ok(document.querySelector('circle[stroke="currentColor"]'))
        assert.equal(document.querySelectorAll('polygon').length, 1)
        assert.equal(document.querySelectorAll('path[stroke="currentColor"]').length, 5)
      }
    } finally {
      dom.window.close()
    }
  }
})

test('owned window glyphs draw 2x2 and 3x3 cell grids or three list rows', () => {
  for (const value of [2, 3]) {
    const svg = userRaycastOwnedGlyph('window-grid', value)
    assertPassiveImage(svg)
    const dom = parse(svg)
    try {
      assert.ok(dom.window.document.querySelector('rect[rx][fill="none"]'))
      assert.equal(dom.window.document.querySelectorAll('rect').length, value * value + 1)
      assert.equal(dom.window.document.querySelectorAll('circle').length, 3)
    } finally {
      dom.window.close()
    }
  }
  const list = userRaycastOwnedGlyph('window-list', undefined)
  assertPassiveImage(list)
  const dom = parse(list)
  try {
    assert.equal(dom.window.document.querySelectorAll('rect').length, 4)
    assert.equal(dom.window.document.querySelectorAll('circle').length, 6)
  } finally {
    dom.window.close()
  }
})

test('owned Raycast monogram variants draw an original R with a genuine positive knockout', () => {
  const positive = userRaycastOwnedGlyph('raycast-monogram', 'positive')
  assertPassiveImage(positive)
  const positiveDom = parse(positive)
  try {
    const mask = positiveDom.window.document.querySelector('mask')
    assert.ok(positiveDom.window.document.querySelector('rect[mask^="url(#"][fill="currentColor"]'))
    assert.equal(mask?.querySelector('text')?.textContent, 'R')
    assert.equal(mask?.querySelector('text')?.getAttribute('fill'), 'black')
    assert.equal(mask?.querySelector('rect[fill="white"]') !== null, true)
  } finally {
    positiveDom.window.close()
  }
  const negative = userRaycastOwnedGlyph('raycast-monogram', 'negative')
  assertPassiveImage(negative)
  const negativeDom = parse(negative)
  try {
    const text = negativeDom.window.document.querySelector('text')
    assert.equal(negativeDom.window.document.querySelector('rect')?.getAttribute('fill'), 'none')
    assert.equal(text?.textContent, 'R')
    assert.equal(text?.getAttribute('fill'), 'currentColor')
  } finally {
    negativeDom.window.close()
  }
})

test('owned action and object glyphs draw their requested static geometry', () => {
  for (const kind of ['eject', 'germ', 'windsock', 'crossed-tools'] as const) {
    const svg = userRaycastOwnedGlyph(kind, undefined)
    assertPassiveImage(svg)
    const dom = parse(svg)
    try {
      const document = dom.window.document
      if (kind === 'eject') {
        assert.equal(document.querySelectorAll('polygon').length, 1)
        assert.ok(document.querySelector('rect'))
      } else if (kind === 'germ') {
        assert.equal(document.querySelectorAll('circle').length, 9)
        assert.equal(document.querySelectorAll('line').length, 8)
      } else if (kind === 'windsock') {
        assert.ok(document.querySelector('line'))
        assert.equal(document.querySelectorAll('path[stroke="currentColor"]').length, 3)
        assert.ok(document.querySelector('path[d="M4 7L21 10V14L4 17Z"]'))
        assert.ok(document.querySelector('path[d="M9 7.9V16.1"]'))
        assert.ok(document.querySelector('path[d="M14 8.8V15.2"]'))
      } else {
        assert.equal(document.querySelectorAll('g').length, 2)
        assert.ok(document.querySelectorAll('path[stroke="currentColor"]').length >= 2)
      }
    } finally {
      dom.window.close()
    }
  }
})

test('owned gender and mug variants match the selected form', () => {
  for (const value of ['female', 'male'] as const) {
    const svg = userRaycastOwnedGlyph('gender', value)
    assertPassiveImage(svg)
    const dom = parse(svg)
    try {
      assert.ok(dom.window.document.querySelector('circle[fill="none"][stroke="currentColor"]'))
      assert.ok(dom.window.document.querySelector('path[stroke="currentColor"]'))
    } finally {
      dom.window.close()
    }
  }
  for (const value of ['plain', 'steam'] as const) {
    const svg = userRaycastOwnedGlyph('mug', value)
    assertPassiveImage(svg)
    const dom = parse(svg)
    try {
      assert.ok(dom.window.document.querySelector('path[fill="none"][stroke="currentColor"]'))
      assert.equal(dom.window.document.querySelectorAll('path').length, value === 'steam' ? 5 : 2)
    } finally {
      dom.window.close()
    }
  }
})

test('owned text-lines glyphs use 2 or 4 paragraph lines with a shorter final line', () => {
  for (const value of [2, 4]) {
    const svg = userRaycastOwnedGlyph('text-lines', value)
    assertPassiveImage(svg)
    const dom = parse(svg)
    try {
      const lines = [...dom.window.document.querySelectorAll('rect')]
      assert.equal(lines.length, value)
      assert.ok(Number(lines.at(-1)?.getAttribute('width')) < Number(lines[0]?.getAttribute('width')))
      assert.ok(lines.every(line => line.getAttribute('fill') === 'currentColor'))
    } finally {
      dom.window.close()
    }
  }
})

test('owned glyph helper rejects unknown kinds and invalid parameters', () => {
  for (const [kind, value] of [
    ['unknown', 1], ['number', -1], ['number', 100], ['number', 1.5], ['number', NaN], ['number', '1'],
    ['exclamation', 0], ['exclamation', 4], ['exclamation', 1.1],
    ['progress', -1], ['progress', 1], ['progress', 50.5], ['progress', 101],
    ['stacked-bars', 0], ['stacked-bars', 5], ['stacked-bars', 2.5],
    ['filled-circle-symbol', 'check'], ['filled-circle-symbol', undefined], ['star-circle', 'star'], ['star-circle', 0],
    ['earbuds', 1], ['window-grid', 1], ['window-grid', 4], ['window-grid', 2.5], ['window-list', 1],
    ['american-football', 1], ['chess-knight', 1], ['racket', 1], ['cricket-ball', 1], ['tennis-ball', 1], ['soccer-ball', 1],
    ['raycast-monogram', 'R'], ['raycast-monogram', undefined], ['eject', 1], ['gender', 'other'], ['gender', undefined],
    ['mug', 'coffee'], ['mug', undefined], ['germ', 1], ['windsock', 1], ['crossed-tools', 1],
    ['text-lines', 1], ['text-lines', 3], ['text-lines', 5], ['text-lines', undefined],
    [undefined, undefined], [null, null],
  ] as const) {
    assert.throws(() => userRaycastOwnedGlyph(kind, value))
  }
})
