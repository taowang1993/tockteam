import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

/** Exercise the production search assembly without opening Electron or a browser. */
export function rootSearchMainBindings(part = 'search') {
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const found = []
  const visit = node => {
    const shortcutNames = { 'shortcut-available': 'commandShortcutsAvailable', 'shortcut-sync': 'syncCommandShortcuts', 'shortcut-clear': 'clearCommandShortcutAvailability', 'shortcut-owner': 'prepareCommandShortcutOwner', 'shortcut-failure': 'notifyCommandShortcutFailure', 'shortcut-status-projection': 'presentCommandShortcuts', 'shortcut-management-state': 'userRaycastState', 'recording-owner': 'captureCommandShortcutRecordingOwner' }
    if (shortcutNames[part] && ts.isVariableDeclaration(node) && node.name.getText(source) === shortcutNames[part]) found.push(node.initializer.getText(source))
    const storageNames = { 'build-storage-controller': 'getUserRaycastBuildStorageController', 'build-storage-request': 'runUserRaycastBuildStorageRequest' }
    if (storageNames[part] && ts.isVariableDeclaration(node) && node.name.getText(source) === storageNames[part]) found.push(node.initializer.getText(source))
    const storageCallbacks = { 'build-storage-list': 'buildStorageList', 'build-storage-measure': 'buildStorageMeasure', 'build-storage-remove': 'buildStorageRemove', 'build-storage-disposed': 'buildStorageDisposed' }
    if (storageCallbacks[part] && ts.isCallExpression(node) && node.expression.getText(source) === 'registerUserRaycastIpcHandlers') {
      for (const property of node.arguments[0].properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === storageCallbacks[part]) found.push(property.initializer.getText(source))
    }
    const shortcutFactories = { 'shortcut-registrations': 'createLauncherCommandShortcutRegistrations', 'shortcut-intents': 'createLauncherCommandShortcutIntents', 'shortcut-ipc': 'registerLauncherCommandShortcutIpc', 'recording-factory': 'createLauncherCommandShortcutRecording' }
    if (shortcutFactories[part] && ts.isCallExpression(node) && node.expression.getText(source) === shortcutFactories[part]) found.push(node.getText(source))
    if (['shortcut-command-info', 'shortcut-search-permission'].includes(part) && ts.isCallExpression(node) && node.expression.getText(source) === 'registerLauncherIpcHandlers') {
      const key = part === 'shortcut-command-info' ? 'commandInfo' : 'allowPublication'
      for (const property of node.arguments[0].properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === key) found.push(property.initializer.getText(source))
    }
    if (part === 'shortcut-stop' && ts.isNewExpression(node) && node.expression.getText(source) === 'UserRaycastInstallSelection') {
      for (const property of node.arguments[0].properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === 'close') found.push(property.initializer.getText(source))
    }
    if (part === 'shortcut-selection-owner' && ts.isNewExpression(node) && node.expression.getText(source) === 'UserRaycastInstallSelection') found.push(node.getText(source))
    if (['source-build', 'shortcut-preferences-update', 'shortcut-selection', 'shortcut-alias-update', 'shortcut-edit', 'recording-begin', 'recording-end', 'recording-ack', 'recording-disposed'].includes(part) && ts.isCallExpression(node) && node.expression.getText(source) === 'registerUserRaycastIpcHandlers') {
      const key = { 'source-build': 'sourceBuild', 'shortcut-selection': 'select', 'shortcut-preferences-update': 'preferencesUpdate', 'shortcut-alias-update': 'commandAliasUpdate', 'shortcut-edit': 'commandShortcutUpdate', 'recording-begin': 'commandShortcutRecordingBegin', 'recording-end': 'commandShortcutRecordingEnd', 'recording-ack': 'commandShortcutRecordingAck', 'recording-disposed': 'commandShortcutRecordingDisposed' }[part]
      for (const property of node.arguments[0].properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === key) found.push(property.initializer.getText(source))
    }
    if (part === 'search' && ts.isVariableDeclaration(node) && node.name.getText(source) === 'coreSearch') found.push(node.initializer.getText(source))
    if (part === 'rescan' && ts.isVariableDeclaration(node) && node.name.getText(source) === 'rescan'
      && node.initializer && ts.isArrowFunction(node.initializer)) found.push(node.initializer.getText(source))
    if (part === 'runtime-start-rescan' && ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === 'launcherRescan'
      && ts.findAncestor(node, parent => ts.isFunctionDeclaration(parent) && parent.name?.text === 'startRuntimeOwned')) found.push(node.getText(source))
    if (part === 'provider' && ts.isVariableDeclaration(node) && node.name.getText(source) === 'userRaycastSearch'
      && ts.isCallExpression(node.initializer) && node.initializer.expression.getText(source) === 'createUserRaycastLauncherSearch') found.push(node.initializer.getText(source))
    if (part === 'fallback-store' && ts.isVariableDeclaration(node) && node.name.getText(source) === 'commandFallbacks'
      && ts.isCallExpression(node.initializer) && node.initializer.expression.getText(source) === 'createLauncherCommandFallbackStore') found.push(node.initializer.getText(source))
    if (part === 'appearance-store' && ts.isPropertyAssignment(node) && node.name.getText(source) === 'extensionAppearance'
      && ts.isCallExpression(node.initializer) && node.initializer.expression.getText(source) === 'createLauncherExtensionAppearanceStore') found.push(node.initializer.getText(source))
    if (part === 'icon-assets' && ts.isVariableDeclaration(node) && node.name.getText(source) === 'userRaycastIconAssets') found.push(node.initializer.getText(source))
    if (part === 'result-images' && ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken
      && node.left.getText(source) === 'launcherResultImages') found.push(node.right.getText(source))
    if (part === 'image-publication' && ts.isCallExpression(node) && node.expression.getText(source) === 'registerLauncherIpcHandlers') {
      for (const property of node.arguments[0].properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === 'onPublished') found.push(property.initializer.getText(source))
    }
    if (['symbol-catalog', 'symbol-preview', 'appearance-update'].includes(part)
      && ts.isCallExpression(node) && node.expression.getText(source) === 'registerUserRaycastIpcHandlers') {
      const key = { 'symbol-catalog': 'symbolCatalog', 'symbol-preview': 'symbolPreview', 'appearance-update': 'extensionAppearanceUpdate' }[part]
      for (const property of node.arguments[0].properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === key) found.push(property.initializer.getText(source))
    }
    if ((part === 'persistent-sync' || part === 'flush') && ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken
      && node.left.getText(source) === (part === 'flush' ? 'launcherCoreFlush' : 'launcherPersistentSetsSync')
      && ts.isArrowFunction(node.right)) found.push(node.right.getText(source))
    if (part === 'actions' && ts.isVariableDeclaration(node) && node.name.getText(source) === 'actions' && ts.isNewExpression(node.initializer) && node.initializer.expression.getText(source) === 'LauncherActionStore') found.push(node.initializer.getText(source))
    if (part === 'execute' && ts.isNewExpression(node) && node.expression.getText(source) === 'LauncherActionStore') {
      for (const property of node.arguments[0].properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === 'execute') found.push(property.initializer.getText(source))
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  assert.equal(found.length, 1, 'Use the unique production search assembly')
  return found[0]
}
