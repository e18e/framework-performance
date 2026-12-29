import { SSRLoadStageOptions } from '@framework-performance/results/benchmark-types'
import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { SSRLoadBenchmark } from '@framework-performance/results/benchmark-schemas'
import { getLoadPeakStage } from '@framework-performance/results/selection'
import { runSSRLoad } from '../benchmarks/ssr-load/run-ssr-load.ts'
import { validateSSRLoadTableResponse } from '../benchmarks/ssr-load/verify-table.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import { writeJsonFile } from '../utils/files.ts'
import { getSSRLoadPath } from './ssr-load-config.ts'

async function main() {
  const { packageName, framework, projectConfig, frameworkVersion } =
    getBenchmarkContext({ project: 'app' })
  requireMeasurements(framework, ['ssrLoad'])

  console.info(`Running SSR Load Test for ${packageName}...\n`)

  const stats = await runSSRLoad(
    framework,
    projectConfig,
    {
      ...measurementsConfig.ssrLoad,
      path: getSSRLoadPath(framework, 'ssrLoad'),
      validateResponse: validateSSRLoadTableResponse,
    },
    process.env.SSR_LOAD_TARGET_URL,
  )

  const ssrLoad = SSRLoadBenchmark.parse({
    ...stats,
    name: 'ssrLoad',
    project: 'app',
    runner: process.env.RUNNER_OVERRIDE,
  })
  writeJsonFile(benchmarkOutputPath(packageName, 'ssrLoad-stats.json'), {
    frameworkVersion,
    ssrLoad,
  })

  const sweep =
    ssrLoad.iterations.iterations[ssrLoad.representativeIterationIndex]!
  const peak = getLoadPeakStage(SSRLoadStageOptions.map((key) => sweep[key]))
  console.info(
    `\n✓ Saved SSR Load Test stats for ${packageName}: ${peak.requestsPerSecond.value} req/s at ${peak.connections} connections`,
  )
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
