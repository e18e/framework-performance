import { DependencyCountBenchmark } from '@framework-performance/results/benchmark-schemas'
import { fdir } from 'fdir'
import { readFile, realpath, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { getPackageJsonDeps } from '../../utils/package-metadata.ts'
import { packagesDir } from '../../utils/paths.ts'
import { countTransitiveDependencies } from '../../utils/pnpm-lockfile.ts'

interface E18eReport {
  stats: {
    extraStats: { name: string; value: number | string }[]
  }
}

async function getInstallSize(directory: string) {
  const files = await new fdir()
    .withFullPaths()
    .withSymlinks()
    .withErrors()
    .crawl(await realpath(directory))
    .withPromise()

  let size = 0
  for (const file of files) {
    size += (await stat(file)).size
  }
  return size
}

export async function runStarterDependencies(
  packageName: string,
  { stats }: E18eReport,
) {
  const { dependencies, devDependencies } = getPackageJsonDeps(packageName)
  const starterDir = join(packagesDir, packageName)
  const lockfile = await readFile(join(starterDir, 'pnpm-lock.yaml'), 'utf8')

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
    starterDependencyInstallSize: {
      value: await getInstallSize(join(starterDir, 'node_modules')),
    },
  })
}
