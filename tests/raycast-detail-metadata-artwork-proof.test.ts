import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import vm from 'node:vm'
import test from 'node:test'
// @ts-expect-error First-party JavaScript proof module has no declaration file.
import { prepareDetailProof, readMarkdown } from '../scripts/raycast-detail-proof-scene.mjs'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')

function element(type: unknown, props: Record<string, unknown> | null, children: unknown[]) {
  const resolvedProps = { ...(props ?? {}) }
  if (children.length === 1) resolvedProps.children = children[0]
  if (children.length > 1) resolvedProps.children = children
  return { type, props: resolvedProps }
}

function descendants(root: unknown): Array<{ type: unknown; props: Record<string, unknown> }> {
  const found: Array<{ type: unknown; props: Record<string, unknown> }> = []
  const visit = (value: unknown) => {
    if (Array.isArray(value)) {
      value.forEach(visit)
      return
    }
    if (!value || typeof value !== 'object' || !('type' in value) || !('props' in value)) return
    const node = value as { type: unknown; props: Record<string, unknown> }
    found.push(node)
    visit(node.props.children)
  }
  visit(root)
  return found
}

test('detail proof fixture carries colored metadata label and tag artwork in both views', async () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'raycast-detail-artwork-')))
  const fixture = join(root, 'fixture')
  const userData = join(root, 'user-data')
  mkdirSync(fixture, { mode: 0o700 })
  mkdirSync(userData, { mode: 0o700 })

  try {
    prepareDetailProof(fixture, userData)
    const source = readFileSync(join(fixture, 'show.js'), 'utf8')
    const pushed: unknown[] = []
    const Color = { Red: 'raycast-red', Blue: 'raycast-blue' }
    const Icon = { Star: 'raycast-star' }
    const Detail = Object.assign(function Detail() {}, {
      Metadata: Object.assign(function Metadata() {}, {
        Label: function MetadataLabel() {},
        Separator: function MetadataSeparator() {},
        TagList: Object.assign(function TagList() {}, { Item: function TagItem() {} }),
      }),
    })
    const List = Object.assign(function List() {}, {
      Item: Object.assign(function ListItem() {}, { Detail: function ListItemDetail() {} }),
    })
    const Action = function Action() {}
    const ActionPanel = function ActionPanel() {}
    const React = {
      createElement: (type: unknown, props: Record<string, unknown> | null, ...children: unknown[]) =>
        element(type, props, children),
      useState: (initial: unknown) => [initial, (_next: unknown) => {}],
      useRef: (current: unknown) => ({ current }),
    }
    const api = {
      Detail,
      List,
      Action,
      ActionPanel,
      Color,
      Icon,
      useNavigation: () => ({ push: (view: unknown) => pushed.push(view) }),
    }
    const requireAllowlist = (specifier: string) => {
      if (specifier === 'react') return React
      if (specifier === '@raycast/api') return api
      throw new Error(`Unexpected fixture dependency: ${specifier}`)
    }
    const module = { exports: {} as Record<string, unknown> }
    const wrapper = new vm.Script(`(function (exports, require, module) {\n${source}\n})`, {
      filename: 'first-party-show.js',
    }).runInNewContext(Object.create(null), { timeout: 1000 }) as (
      exports: Record<string, unknown>,
      require: (specifier: string) => unknown,
      module: { exports: Record<string, unknown> },
    ) => void
    wrapper(module.exports, requireAllowlist, module)

    const command = module.exports.default as () => { type: unknown; props: Record<string, unknown> }
    const standalone = command()
    const showSelected = descendants(standalone.props.actions)
      .find(node => node.type === Action && node.props.title === 'Show Selected Detail')
    assert.ok(showSelected, 'first-party fixture exposes its selected-detail action')
    ;(showSelected.props.onAction as () => void)()

    assert.equal(pushed.length, 1, 'fixture action pushes one selected-detail view')
    const selected = (pushed[0] as { type: () => { props: Record<string, unknown> } }).type()
    const secondRow = descendants(selected)
      .find(node => node.type === List.Item && node.props.id === 'second')
    assert.ok(secondRow, 'fixture includes the second selected row')
    const selectedDetail = secondRow.props.detail as { props: Record<string, unknown> }

    const expectedLabelIcon = { source: Icon.Star, tintColor: Color.Blue }
    const expectedTagColor = { light: Color.Red, dark: Color.Blue, adjustContrast: false }
    const assertArtwork = (metadata: unknown, view: string) => {
      const nodes = descendants(metadata)
      const label = nodes.find(node => node.type === Detail.Metadata.Label && node.props.title === 'Artwork Label')
      assert.ok(label, `${view} has the artwork metadata label`)
      assert.deepEqual(structuredClone(label.props.text), { value: 'Colored Label', color: Color.Red })
      assert.deepEqual(structuredClone(label.props.icon), expectedLabelIcon)

      const tag = nodes.find(node => node.type === Detail.Metadata.TagList.Item && node.props.text === 'Artwork Tag')
      assert.ok(tag, `${view} has the artwork metadata tag`)
      assert.deepEqual(structuredClone(tag.props.icon), expectedLabelIcon)
      assert.deepEqual(structuredClone(tag.props.color), expectedTagColor)
    }

    assertArtwork(standalone.props.metadata, 'standalone detail')
    assertArtwork(selectedDetail.props.metadata, 'selected second-row detail')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('Detail markdown readback excludes metadata artwork while detecting active body markup', async () => {
  const dom = new JSDOM(`<!doctype html><main aria-label="Extension Detail">
    <article data-slot="detail-text">
      <h1>Readable Markdown</h1>
      <p><strong>Bold</strong> <em>Italic</em> <code>Inline Code</code></p>
      <blockquote>A quoted note.</blockquote>
      <ol start="3"><li>First item<ul><li>Nested item</li></ul></li><li>Second item</li></ol>
      <pre><code>const value = 1;</code></pre>
      <hr>
      <table><thead><tr><th>Name</th><th>State</th></tr></thead><tbody><tr><td>Fixture</td><td>Ready</td></tr></tbody></table>
    </article>
    <aside aria-label="Detail Metadata"><img alt="Metadata label icon"><img alt="Metadata tag icon"></aside>
  </main>`, { runScripts: 'outside-only', pretendToBeVisual: true })
  Object.defineProperty(dom.window.document, 'fonts', { configurable: true, value: { ready: Promise.resolve() } })

  try {
    const read = dom.window.eval(`(${readMarkdown.toString()})`) as () => Promise<{ activeHtml: number }>
    assert.equal((await read()).activeHtml, 0, 'sibling metadata artwork is outside the markdown safety count')

    dom.window.document.querySelector('[data-slot="detail-text"]')!.insertAdjacentHTML('beforeend', `
      <script>window.__detailScriptRan = true</script>
      <img src="inert:body-image" onerror="void 0">
      <a href="#active">active link</a>
      <iframe></iframe><svg></svg>
      <div href="#attribute"></div><div src="inert:attribute"></div><div onerror="void 0"></div>`)
    const withActiveMarkup = await read()
    assert.equal(withActiveMarkup.activeHtml, 8, 'active markup in the markdown body remains counted')
    assert.equal(dom.window.__detailScriptRan, undefined, 'the inert test realm does not execute fixture scripts')
  } finally {
    dom.window.close()
  }
})
