import { join } from 'node:path'
import { packagesDir } from '../../utils/paths.ts'
import { getPackageJsonDeps } from '../../utils/package-metadata.ts'
import { readJsonFile } from '../../utils/files.ts'
import type { PackageJson } from '../../types.ts'
import {
  collectReachablePackages,
  parseStarterLockfile,
  toPackageKey,
  type DependencySection,
} from '../../utils/pnpm-lockfile.ts'

const DEPENDENCY_SECTIONS: DependencySection[] = [
  'dependencies',
  'devDependencies',
]

function isDependencyMap(value: unknown): value is Record<string, string> {
  return (
    value != null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.values(value).every((version) => typeof version === 'string')
  )
}

/**
 * Checks that a first-party dependency manifest is an exact subset of the
 * starter's direct dependency sections, including the pinned versions.
 */
export function validateFirstPartyDependencyManifest(
  manifest: unknown,
  packageJson: PackageJson,
): string[] {
  if (
    manifest == null ||
    typeof manifest !== 'object' ||
    Array.isArray(manifest)
  ) {
    return ['must be a JSON object']
  }

  const manifestRecord = manifest as Record<string, unknown>
  const errors: string[] = []
  const unexpectedKeys = Object.keys(manifestRecord).filter(
    (key) => !DEPENDENCY_SECTIONS.includes(key as DependencySection),
  )
  if (unexpectedKeys.length > 0) {
    errors.push(
      `contains unsupported key(s): ${unexpectedKeys.sort().join(', ')}`,
    )
  }

  for (const section of DEPENDENCY_SECTIONS) {
    const dependencies = manifestRecord[section]
    if (!isDependencyMap(dependencies)) {
      errors.push(`${section} must be an object of package names and versions`)
      continue
    }

    for (const [name, version] of Object.entries(dependencies)) {
      const starterVersion = packageJson[section]?.[name]
      if (starterVersion !== version) {
        errors.push(
          `${section}.${name} is ${version}; starter has ${starterVersion ?? 'no matching entry'}`,
        )
      }
    }
  }

  return errors
}

export function getFirstPartyDependencyManifest(
  packageName: string,
): PackageJson {
  const manifestPath = join(
    packagesDir,
    packageName,
    'first-party-dependencies.json',
  )
  const manifest = readJsonFile<unknown>(manifestPath)
  const errors = validateFirstPartyDependencyManifest(
    manifest,
    getPackageJsonDeps(packageName),
  )
  if (errors.length > 0) {
    throw new Error(
      `Invalid first-party manifest for ${packageName}: ${errors.join('; ')}`,
    )
  }
  return manifest as PackageJson
}

/** Count the resolved graph reachable from the selected direct dependencies. */
export function getFirstPartyDependencyStats(
  manifest: PackageJson,
  lockfileContent: string,
) {
  const lockfile = parseStarterLockfile(lockfileContent)
  const { importer } = lockfile

  const roots: string[] = []
  const directPackageKeys = new Set<string>()
  for (const section of DEPENDENCY_SECTIONS) {
    for (const [name, specifier] of Object.entries(manifest[section] ?? {})) {
      const resolved = importer[section]?.[name]
      if (!resolved || resolved.specifier !== specifier) {
        throw new Error(`Lockfile is out of sync for ${section}.${name}`)
      }
      const snapshotKey = `${name}@${resolved.version}`
      roots.push(snapshotKey)
      directPackageKeys.add(toPackageKey(snapshotKey))
    }
  }

  const packageKeys = collectReachablePackages(lockfile, roots)

  const versionsByName = new Map<string, Set<string>>()
  for (const packageKey of packageKeys) {
    const separator = packageKey.lastIndexOf('@')
    const name = packageKey.slice(0, separator)
    const version = packageKey.slice(separator + 1)
    const versions = versionsByName.get(name) ?? new Set<string>()
    versions.add(version)
    versionsByName.set(name, versions)
  }

  return {
    productionDependencyCount: {
      value: Object.keys(manifest.dependencies ?? {}).length,
      unit: 'count',
    },
    developmentDependencyCount: {
      value: Object.keys(manifest.devDependencies ?? {}).length,
      unit: 'count',
    },
    duplicateDependencyCount: {
      value: [...versionsByName.values()].filter(
        (versions) => versions.size > 1,
      ).length,
      unit: 'count',
    },
    // Every package version the direct dependencies pull in, not counting the
    // direct dependencies themselves.
    transitiveDependencyCount: {
      value: [...packageKeys].filter((key) => !directPackageKeys.has(key))
        .length,
      unit: 'count',
    },
  }
}
