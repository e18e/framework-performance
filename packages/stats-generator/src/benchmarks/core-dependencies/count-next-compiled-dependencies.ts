import { readdirSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Counts the compiled dependencies shipped in the installed Next.js package.
 * An application's production build may include only a subset of them.
 *
 * In this example, `cookie` and `@vercel/nft` each count as one dependency.
 *
 * ```text
 * node_modules/next/dist/compiled/
 * ├── cookie/
 * │   └── index.js
 * └── @vercel/
 *     └── nft/
 *         └── index.js
 * ```
 */
export function countNextCompiledDependencies(frameworkDir: string): number {
  const compiledDir = join(frameworkDir, 'dist', 'compiled')
  let count = 0

  for (const entry of readdirSync(compiledDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue

    // Next.js ships its own server and devtools bundles alongside dependencies so ignore anything with `next-` at the start
    if (entry.name.startsWith('next-')) continue

    if (entry.name.startsWith('@')) {
      const scopeDir = join(compiledDir, entry.name)
      count += readdirSync(scopeDir, { withFileTypes: true }).filter((child) =>
        child.isDirectory(),
      ).length
    } else {
      count += 1
    }
  }

  if (count === 0) {
    throw new Error(
      `Found no compiled dependencies in ${compiledDir}. Check whether Next.js still bundles them there.`,
    )
  }

  return count
}
