import type { PackageJson } from '../../types.ts'

/**
 * Counts the packages Nuxt lists in its published package.json under
 * `inlinedDependencies`. For example, Nuxt 4.7.0 lists `{ "untyped": "2.0.0" }`.
 * These packages ship inside Nuxt and may be omitted from an application's build.
 */
export function countNuxtCompiledDependencies({
  inlinedDependencies,
}: PackageJson): number {
  // Restore the missing-key error once the re-runs reach Nuxt 4.7.1.
  if (inlinedDependencies === undefined) return 0

  if (
    inlinedDependencies === null ||
    typeof inlinedDependencies !== 'object' ||
    Array.isArray(inlinedDependencies)
  ) {
    throw new Error(
      'Expected an inlinedDependencies object in the published Nuxt package.json.',
    )
  }

  const count = Object.keys(inlinedDependencies).length
  if (count === 0) {
    throw new Error(
      'Nuxt lists no inlined dependencies. Check whether it still bundles them.',
    )
  }
  return count
}
