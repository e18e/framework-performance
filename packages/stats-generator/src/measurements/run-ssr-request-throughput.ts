import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { runSSRRequestThroughput } from '../benchmarks/ssr-request-throughput/run-ssr-request-throughput.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import { writeJsonFile } from '../utils/files.ts'

async function main() {
  const { packageName, framework, projectConfig, frameworkVersion } =
    getBenchmarkContext({ project: 'app' })
  requireMeasurements(framework, ['ssrThroughput'])

  const config = measurementsConfig.ssrThroughput

  console.info(
    `Running SSR request throughput benchmark for ${packageName} (${config.runs} runs)...\n`,
  )

  const ssrThroughput = await runSSRRequestThroughput(
    framework,
    projectConfig,
    config,
  )

  writeJsonFile(benchmarkOutputPath(packageName, 'ssrThroughput-stats.json'), {
    frameworkVersion,
    ssrThroughput,
  })

  console.info(
    `\n✓ Saved ${packageName} v${frameworkVersion} (SSR Request Throughput)`,
  )
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
