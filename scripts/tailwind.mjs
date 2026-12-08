import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const defaultRoot = join(dirname(fileURLToPath(import.meta.url)), '..')

async function tailwindModules(root) {
  const require = createRequire(join(root, 'plugins', 'skins', 'package.json'))
  const [{ compile, optimize }, { Scanner }] = await Promise.all([
    import(pathToFileURL(require.resolve('@tailwindcss/node')).href),
    import(pathToFileURL(require.resolve('@tailwindcss/oxide')).href),
  ])
  return { compile, optimize, Scanner }
}

export async function buildTailwindCss(root = defaultRoot, sources, observe) {
  const input = join(root, 'plugins', 'skins', 'src', 'client', 'tailwind.css')
  const { compile, optimize, Scanner } = await tailwindModules(root)
  const requireRoot = createRequire(join(root, 'package.json'))
  const requireWorkbench = createRequire(requireRoot.resolve('@tockteam/tocktutor-workbench/package.json'))
  observe?.({ kind: 'css', path: input })
  const compiler = await compile(await readFile(input, 'utf8'), {
    base: dirname(input),
    from: input,
    onDependency: path => observe?.({ kind: 'dependency', path }),
    // The root install supplies the Workbench and its pinned editor dependency.
    customCssResolver: async id => id === '@milkdown/crepe/theme/common/style.css' ? requireWorkbench.resolve(id) : undefined,
  })
  const scanSources = sources ?? compiler.sources
  const scanner = new Scanner({ sources: scanSources })
  const candidates = scanner.scan()
  observe?.({ kind: 'scanner', sources: scanSources.map(source => ({ ...source })), files: [...scanner.files] })
  const css = optimize(compiler.build(candidates), { file: input, minify: true }).code
  const fontRoot = join(dirname(createRequire(requireWorkbench.resolve('@milkdown/crepe')).resolve('katex/package.json')), 'dist', 'fonts')
  const fonts = [...css.matchAll(/url\((?:\.\/)?fonts\/(KaTeX_[\w-]+\.(?:woff2?|ttf))\)/gu)]
  const encoded = await Promise.all(fonts.map(async ([, name, ext]) => {
    const path = join(fontRoot, name)
    observe?.({ kind: 'font', path })
    return [name, `url(data:font/${ext};base64,${(await readFile(path)).toString('base64')})`]
  }))
  const data = new Map(encoded)
  return css.replace(/url\((?:\.\/)?fonts\/(KaTeX_[\w-]+\.(?:woff2?|ttf))\)/gu, (_url, name) => data.get(name))
}
