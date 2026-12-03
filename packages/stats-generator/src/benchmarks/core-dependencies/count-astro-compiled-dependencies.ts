import { readdirSync } from 'node:fs'
import { join } from 'node:path'

/**
 * Counts the packages Astro vendors for its asset utilities. Each directory
 * directly under `vendor` represents one dependency. For example,
 * `node_modules/astro/dist/assets/utils/vendor/image-size/detector.js`
 * belongs to `image-size`. An application build may omit this code.
 */
export function countAstroCompiledDependencies(frameworkDir: string): number {
  const vendorDir = join(frameworkDir, 'dist', 'assets', 'utils', 'vendor')
  const packages = readdirSync(vendorDir, { withFileTypes: true }).filter(
    (entry) => entry.isDirectory(),
  )

  if (packages.length === 0) {
    throw new Error(
      `Found no compiled dependencies in ${vendorDir}. Check whether Astro still vendors them there.`,
    )
  }

  return packages.length
}
