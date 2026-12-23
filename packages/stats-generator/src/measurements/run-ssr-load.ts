import { SSRLoadStageOptions } from '@framework-performance/results/benchmark-types'
import { measurementsConfig } from '@framework-performance/results/measurements-config'
import {
  SSRLoadBenchmark,
  SSRLoadRouterLinksBenchmark,
} from '@framework-performance/results/benchmark-schemas'
import { getLoadPeakStage } from '@framework-performance/results/selection'
import {
  getSSRLoadKind,
  getSSRLoadPath,
} from '../benchmarks/ssr-load/config.ts'
import { runSSRLoad } from '../benchmarks/ssr-load/run-ssr-load.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import { writeJsonFile } from '../utils/files.ts'

async function main() {
  const { packageName, framework, projectConfig, frameworkVersion } =
    getBenchmarkContext({ project: 'app' })
  const kind = getSSRLoadKind()
  requireMeasurements(framework, [kind])

  const label =
    kind === 'ssrLoad' ? 'SSR Load Test' : 'SSR Router Link Load Test'
  console.info(`Running ${label} for ${packageName}...\n`)

  const stats = await runSSRLoad(
    framework,
    projectConfig,
    {
      ...measurementsConfig[kind],
      path: getSSRLoadPath(framework, kind),
    },
    process.env.SSR_LOAD_TARGET_URL,
  )

  const schema =
    kind === 'ssrLoad' ? SSRLoadBenchmark : SSRLoadRouterLinksBenchmark
  const measurement = schema.parse({
    ...stats,
    name: kind,
    project: 'app',
    runner: process.env.RUNNER_OVERRIDE,
  })
  writeJsonFile(
    benchmarkOutputPath(packageName, `${measurement.name}-stats.json`),
    {
      frameworkVersion,
      [measurement.name]: measurement,
    },
  )

  const sweep =
    measurement.iterations.iterations[measurement.representativeIterationIndex]!
  const peak = getLoadPeakStage(SSRLoadStageOptions.map((key) => sweep[key]))
  console.info(
    `\n✓ Saved ${label} stats for ${packageName}: ${peak.requestsPerSecond.value} req/s at ${peak.connections} connections`,
  )
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
