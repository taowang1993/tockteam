// Match the reviewed child’s numeric-entity SVG format without loading the extension.
export const kaomojiSvg = (fill: '#000' | '#fff', text: string): string => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100" >\n  <text dominant-baseline="middle" x="45" y="45" text-anchor="middle" fill="${fill}" font-size="8px" text-length="90" length-adjust="spacing">\n    ${[...text].map(value => `&#${value.charCodeAt(0)};`).join('')}\n  </text>\n</svg>`).toString('base64')}`

export function sampleKaomojiGrid() {
  // Use the same 15 examples as the launcher visual reference.
  const faces = [
    ['Happy', '(^_^)'], ['Joy', '(≧▽≦)'], ['Smile', '(•‿•)'], ['Laugh', '(^O^)'], ['Wink', '(^_~)'],
    ['Blush', '(〃▽〃)'], ['Cheer', 'ヽ(^o^)ノ'], ['Love', '(♥‿♥)'], ['Excited', '(☆▽☆)'], ['Pleased', '(´ω`)'],
    ['Sad', '(T_T)'], ['Surprised', '(o_O)'], ['Sleepy', '(-_-)zz'], ['Thinking', '(¬_¬)'], ['Wave', '(^_^)/'],
  ] as const
  const actions = ['Paste in Active App', 'Copy to Clipboard', 'Pin to Favorites', 'Open Extension Preferences']
  const items = faces.map(([title, face], i) => {
    const children = actions.map((label, index) => ({
      type: 'raycast-action', props: { title: label, actionEventId: 'face-' + i + '-' + index }, children: [],
    }))
    return {
      type: 'raycast-grid-item', props: { title, contentDark: kaomojiSvg('#fff', face), contentLight: kaomojiSvg('#000', face) },
      children: [{ type: 'raycast-action-panel', props: {}, children }],
    }
  })
  return {
    type: 'raycast-grid', props: { searchEventId: 'search', searchBarPlaceholder: 'Search by name...', queryCurrent: true },
    children: [{ type: 'raycast-section', props: { title: 'Faces', subtitle: String(items.length) }, children: items }],
  }
}
