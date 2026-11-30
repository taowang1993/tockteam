const { Detail } = require('@raycast/api')
const { createElement } = require('react')

exports.default = function CheckShortcutView(props) {
  const matched = props.arguments.sample === 'tockteam-test-only'
  return createElement(Detail, { markdown: matched ? '# Shortcut View Ready' : '# Enter the Test Passphrase' })
}
