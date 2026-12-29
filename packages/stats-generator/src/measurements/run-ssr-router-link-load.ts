import { SSRLoadStageOptions } from '@framework-performance/results/benchmark-types'
import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { SSRLoadRouterLinksBenchmark } from '@framework-performance/results/benchmark-schemas'
import { getLoadPeakStage } from '@framework-performance/results/selection'
import { runSSRLoad } from '../benchmarks/ssr-load/run-ssr-load.ts'
import { validateSSRLoadTableResponse } from '../benchmarks/ssr-load/verify-table.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import { writeJsonFile } from '../utils/files.ts'

async function main() {
  const { packageName, framework, projectConfig, frameworkVersion } =
    getBenchmarkContext({ project: 'app' })
  requireMeasurements(framework, ['ssrLoadRouterLinks'])

  console.info(`Running SSR Router Link Load Test for ${packageName}...\n`)

  const stats = await runSSRLoad(
    framework,
    projectConfig,
    {
      ...measurementsConfig.ssrLoadRouterLinks,
      validateResponse: validateSSRLoadTableResponse,
    },
    process.env.SSR_LOAD_TARGET_URL,
  )

  const ssrLoadRouterLinks = SSRLoadRouterLinksBenchmark.parse({
    ...stats,
    name: 'ssrLoadRouterLinks',
    project: 'app',
    runner: process.env.RUNNER_OVERRIDE,
  })
  writeJsonFile(
    benchmarkOutputPath(packageName, 'ssrLoadRouterLinks-stats.json'),
    {
      frameworkVersion,
      ssrLoadRouterLinks,
    },
  )

  const sweep =
    ssrLoadRouterLinks.iterations.iterations[
      ssrLoadRouterLinks.representativeIterationIndex
    ]!
  const peak = getLoadPeakStage(SSRLoadStageOptions.map((key) => sweep[key]))
  console.info(
    `\n✓ Saved SSR Router Link Load Test stats for ${packageName}: ${peak.requestsPerSecond.value} req/s at ${peak.connections} connections`,
  )
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
