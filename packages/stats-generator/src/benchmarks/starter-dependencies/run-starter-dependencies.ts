import { DependencyCountBenchmark } from '@framework-performance/results/benchmark-schemas'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { getPackageJsonDeps } from '../../utils/package-metadata.ts'
import { packagesDir } from '../../utils/paths.ts'
import { countTransitiveDependencies } from '../../utils/pnpm-lockfile.ts'

interface E18eReport {
  stats: {
    installSize: number
    extraStats: { name: string; value: number | string }[]
  }
}

export function runStarterDependencies(
  packageName: string,
  { stats }: E18eReport,
) {
  const { dependencies, devDependencies } = getPackageJsonDeps(packageName)
  const lockfile = readFileSync(
    join(packagesDir, packageName, 'pnpm-lock.yaml'),
    'utf8',
  )

  return DependencyCountBenchmark.pick({
    starterDev: true,
    starterProd: true,
    starterDuplicate: true,
    starterTransitive: true,
    starterDependencyInstallSize: true,
  }).parse({
    starterDev: { value: Object.keys(devDependencies).length },
    starterProd: { value: Object.keys(dependencies).length },
    starterDuplicate: {
      value: stats.extraStats.find(
        ({ name }) => name === 'duplicateDependencyCount',
      )?.value,
    },
    starterTransitive: { value: countTransitiveDependencies(lockfile) },
    starterDependencyInstallSize: { value: stats.installSize },
  })
}
