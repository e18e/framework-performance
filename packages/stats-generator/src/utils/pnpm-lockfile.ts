import { parse } from 'yaml'

export type DependencySection = 'dependencies' | 'devDependencies'

interface LockfileDependency {
  specifier: string
  version: string
}

interface LockfileSnapshot {
  dependencies?: Record<string, string>
  optionalDependencies?: Record<string, string>
}

export interface StarterLockfile {
  importer: Partial<
    Record<DependencySection, Record<string, LockfileDependency>>
  >
  packages: Record<string, unknown>
  snapshots: Record<string, LockfileSnapshot>
}

/** Parses a starter's pnpm lockfile, keeping the root importer and its graph. */
export function parseStarterLockfile(content: string): StarterLockfile {
  const lockfile = parse(content) as {
    importers?: Record<string, StarterLockfile['importer']>
    packages?: StarterLockfile['packages']
    snapshots?: StarterLockfile['snapshots']
  }
  const importer = lockfile.importers?.['.']
  const { packages, snapshots } = lockfile
  if (!importer || !packages || !snapshots) {
    throw new Error('Starter pnpm lockfile is missing its dependency graph')
  }
  return { importer, packages, snapshots }
}

/** Strips the peer context from a snapshot key, e.g. `a@1.0.0(b@2.0.0)`. */
export function toPackageKey(snapshotKey: string) {
  return snapshotKey.split('(')[0]!
}

/**
 * Collects every package version reachable from the given snapshot keys,
 * including the roots themselves.
 */
export function collectReachablePackages(
  { packages, snapshots }: StarterLockfile,
  rootSnapshotKeys: string[],
) {
  const pending = [...rootSnapshotKeys]
  const visitedSnapshots = new Set<string>()
  const packageKeys = new Set<string>()
  while (pending.length > 0) {
    const snapshotKey = pending.pop()!
    if (visitedSnapshots.has(snapshotKey)) continue
    const snapshot: LockfileSnapshot | undefined = snapshots[snapshotKey]
    if (!snapshot) {
      throw new Error(`Missing lockfile snapshot: ${snapshotKey}`)
    }
    visitedSnapshots.add(snapshotKey)

    // Peer contexts create separate snapshots, but the packages section has
    // one entry per package version, matching the existing full-graph count.
    const packageKey = toPackageKey(snapshotKey)
    if (!(packageKey in packages)) {
      throw new Error(`Missing lockfile package: ${packageKey}`)
    }
    packageKeys.add(packageKey)

    const dependencies: Record<string, string> = {
      ...snapshot.dependencies,
      ...snapshot.optionalDependencies,
    }
    for (const [name, version] of Object.entries(dependencies)) {
      const dependencyKey = `${name}@${version}`
      // pnpm records aliased dependencies with the real package key as their
      // version, such as `wrap-ansi-cjs: wrap-ansi@7.0.0`.
      if (dependencyKey in snapshots) {
        pending.push(dependencyKey)
      } else if (version in snapshots) {
        pending.push(version)
      } else {
        throw new Error(`Missing lockfile snapshot: ${dependencyKey}`)
      }
    }
  }
  return packageKeys
}

/**
 * Counts the package versions pulled in by the given direct dependencies of
 * the starter, not counting those dependencies themselves. Without `roots`, it
 * starts from every direct dependency.
 */
export function countTransitiveDependencies(
  lockfileContent: string,
  roots?: string[],
): number {
  const lockfile = parseStarterLockfile(lockfileContent)
  const direct = {
    ...lockfile.importer.devDependencies,
    ...lockfile.importer.dependencies,
  }
  const rootKeys = (roots ?? Object.keys(direct)).map((name) => {
    const resolved = direct[name]
    if (!resolved) {
      throw new Error(`${name} is not a direct dependency in the lockfile`)
    }
    return `${name}@${resolved.version}`
  })
  const rootPackageKeys = new Set(rootKeys.map(toPackageKey))
  return [...collectReachablePackages(lockfile, rootKeys)].filter(
    (key) => !rootPackageKeys.has(key),
  ).length
}
