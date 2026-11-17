import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import vm from 'node:vm'
import test from 'node:test'
// @ts-expect-error First-party JavaScript proof module has no declaration file.
import { prepareDetailProof } from '../scripts/raycast-detail-proof-scene.mjs'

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
