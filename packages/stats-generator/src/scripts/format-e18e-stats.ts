import { readFileSync } from 'node:fs'
import { z } from 'zod'
import { DependencyCountBenchmark } from '@framework-performance/results/benchmark-schemas'
import { writeJsonFile } from '../utils/files.ts'
import { countTransitiveDependencies } from '../utils/pnpm-lockfile.ts'

export const e18eStats = z
  .object({
    stats: z.object({
      dependencyCount: z.object({
        production: z.number(),
        development: z.number(),
      }),
      installSize: z.number(),
      extraStats: z
        .array(
          z.object({
            name: z.string(),
            value: z.union([z.number(), z.string()]),
          }),
        )
        .optional(),
    }),
  })
  .transform(({ stats }) => ({
    dependencyCounts: {
      starterDev: { value: stats.dependencyCount.development },
      starterProd: { value: stats.dependencyCount.production },
      starterDuplicate: {
        value: stats.extraStats?.find(
          ({ name }) => name === 'duplicateDependencyCount',
        )?.value,
      },
      starterDependencyInstallSize: { value: stats.installSize },
    },
  }))
  .pipe(
    z.object({
      dependencyCounts: DependencyCountBenchmark.pick({
        starterDev: true,
        starterProd: true,
        starterDuplicate: true,
        starterDependencyInstallSize: true,
      }),
    }),
  )

if (import.meta.main) {
  const { dependencyCounts } = e18eStats.parse(
    JSON.parse(readFileSync(0, 'utf8')),
  )
  // Runs from the starter package directory, next to its lockfile.
  const starterTransitive =
    DependencyCountBenchmark.shape.starterTransitive.parse({
      value: countTransitiveDependencies(
        readFileSync('pnpm-lock.yaml', 'utf8'),
      ),
    })
  writeJsonFile(process.argv[2], {
    dependencyCounts: { ...dependencyCounts, starterTransitive },
  })
}
