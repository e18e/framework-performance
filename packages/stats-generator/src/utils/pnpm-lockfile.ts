import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdtempDisposableSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parse } from 'yaml'
import project from '../../../../package.json' with { type: 'json' }
import type { PackageJson } from '../types.ts'
import { writeJsonFile } from './files.ts'

export function resolveIsolatedLockfile(
  starterDir: string,
  manifest: PackageJson,
) {
  using directory = mkdtempDisposableSync(
    join(tmpdir(), 'framework-dependencies-'),
  )
  const cwd = directory.path
  for (const file of ['pnpm-workspace.yaml', 'pnpm-lock.yaml']) {
    copyFileSync(join(starterDir, file), join(cwd, file))
  }
  writeJsonFile(join(cwd, 'package.json'), {
    packageManager: project.packageManager,
    ...manifest,
  })
  execFileSync(
    'pnpm',
    ['install', '--lockfile-only', '--no-frozen-lockfile', '--ignore-scripts'],
    {
      cwd,
      stdio: 'inherit',
    },
  )
  return readFileSync(join(cwd, 'pnpm-lock.yaml'), 'utf8')
}

export type DependencySection = 'dependencies' | 'devDependencies'

interface LockfileDependency {
  version: string
}

interface LockfileSnapshot {
  dependencies?: Record<string, string>
  optionalDependencies?: Record<string, string>
}

interface Lockfile {
  importer: Partial<
    Record<DependencySection, Record<string, LockfileDependency>>
  >
  packages: Record<string, unknown>
  snapshots: Record<string, LockfileSnapshot>
}

function parseLockfile(content: string): Lockfile {
  const lockfile = parse(content) as {
    importers?: Record<string, Lockfile['importer']>
    packages?: Lockfile['packages']
    snapshots?: Lockfile['snapshots']
  }
  const importer = lockfile.importers?.['.']
  const { packages, snapshots } = lockfile
  if (!importer || !packages || !snapshots) {
    throw new Error('pnpm lockfile is missing its dependency graph')
  }
  return { importer, packages, snapshots }
}

/** Strips the peer context from a snapshot key, e.g. `a@1.0.0(b@2.0.0)`. */
function toPackageKey(snapshotKey: string) {
  return snapshotKey.split('(', 1)[0]
}

/**
 * Collects every package version reachable from the given snapshot keys,
 * including the roots themselves.
 */
function collectReachablePackages(
  { packages, snapshots }: Lockfile,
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

    // Multiple peer contexts can share a single package version.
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

export function getDependencyGraph(content: string) {
  const lockfile = parseLockfile(content)
  const { importer } = lockfile
  const direct = { ...importer.devDependencies, ...importer.dependencies }
  const roots = Object.entries(direct).map(
    ([name, { version }]) => `${name}@${version}`,
  )
  const packageKeys = collectReachablePackages(lockfile, roots)
  const transitiveCount =
    packageKeys.size - new Set(roots.map(toPackageKey)).size
  return { packageKeys, transitiveCount }
}
