const { MenuBarExtra } = require('@raycast/api')
const { createElement } = require('react')

exports.default = function CheckShortcutMenu() {
  return createElement(MenuBarExtra, { title: 'Shortcut Menu Ready' },
    createElement(MenuBarExtra.Item, { title: 'Shortcut Menu Item' }))
}
