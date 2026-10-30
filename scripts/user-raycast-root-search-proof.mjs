import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

/** Exercise the production search assembly without opening Electron or a browser. */
export function rootSearchMainBindings(part = 'search') {
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const found = []
  const visit = node => {
    if (part === 'search' && ts.isVariableDeclaration(node) && node.name.getText(source) === 'coreSearch') found.push(node.initializer.getText(source))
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
