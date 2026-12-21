import type { PackageJson } from '../../types.ts'

/** Void lists bundled code separately from packages used only for metadata. */
export function countVoidCompiledDependencies({
  inlinedDependencies,
}: PackageJson): number {
  if (
    !Array.isArray(inlinedDependencies) ||
    inlinedDependencies.length === 0 ||
    inlinedDependencies.some((name) => typeof name !== 'string' || !name.trim())
  ) {
    throw new Error(
      'Expected a non-empty inlinedDependencies array of package names in the published Void package.json.',
    )
  }

  return new Set(inlinedDependencies).size
}
