import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

const bundledModulePath = /^\/\/ ((?:\.\.\/)+node_modules\/\S+)\r?$/gm
const nodeModules = '/node_modules/'

/** Counts package names from the module-path comments in Void's bundles. */
export function countVoidCompiledDependencies(frameworkDir: string): number {
  const distDir = join(frameworkDir, 'dist')
  const packages = new Set<string>()
  const entries = readdirSync(distDir, { recursive: true, withFileTypes: true })

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.mjs')) continue

    const source = readFileSync(join(entry.parentPath, entry.name), 'utf8')
    for (const [, modulePath] of source.matchAll(bundledModulePath)) {
      const packagePath = modulePath.slice(
        modulePath.lastIndexOf(nodeModules) + nodeModules.length,
      )
      // Void embeds the Vite+ version from its package manifest.
      if (packagePath.endsWith('/package.json')) continue

      const [first, second] = packagePath.split('/')
      packages.add(first.startsWith('@') ? `${first}/${second}` : first)
    }
  }

  if (packages.size === 0) {
    throw new Error(
      `Found no bundled dependency paths in ${distDir}. Check whether Void changed its build output.`,
    )
  }

  return packages.size
}
