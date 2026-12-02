import { DependencyCountBenchmark } from '@framework-performance/results/benchmark-schemas'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  getFirstPartyDependencyManifest,
  getFirstPartyDependencyStats,
} from './first-party-dependencies.ts'
import { packagesDir } from '../../utils/paths.ts'
import { benchmarkOutputPath } from '../../utils/paths.ts'
import { writeJsonFile } from '../../utils/files.ts'

export async function runFirstPartyDependencyScan(packageName: string) {
  const manifest = getFirstPartyDependencyManifest(packageName)
  const outputPath = benchmarkOutputPath(
    packageName,
    'first-party-dependency-stats.json',
  )
  const lockfile = await readFile(
    join(packagesDir, packageName, 'pnpm-lock.yaml'),
    'utf-8',
  )
  const stats = getFirstPartyDependencyStats(manifest, lockfile)
  writeJsonFile(outputPath, {
    dependencyCounts: DependencyCountBenchmark.pick({
      firstPartyDev: true,
      firstPartyProd: true,
      firstPartyDuplicate: true,
      firstPartyTransitive: true,
    }).parse({
      firstPartyDev: stats.developmentDependencyCount,
      firstPartyProd: stats.productionDependencyCount,
      firstPartyDuplicate: stats.duplicateDependencyCount,
      firstPartyTransitive: stats.transitiveDependencyCount,
    }),
  })
  console.info(`Saved first-party dependency stats to ${outputPath}`)
}
