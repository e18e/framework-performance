import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { runLighthouse } from '../benchmarks/lighthouse/run-lighthouse.ts'
import { interactionScenarios } from '../benchmarks/lighthouse/interaction-scenarios.ts'
import { measuredSSRLighthouse } from '../benchmarks/lighthouse/lighthouse-metrics.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import { writeJsonFile } from '../utils/files.ts'

async function main() {
  const { packageName, framework, projectConfig, frameworkVersion } =
    getBenchmarkContext({ project: 'app' })
  requireMeasurements(framework, ['ssrLighthouse'])

  const { path, runs, scenario } = measurementsConfig.ssrLighthouse
  const metrics = await runLighthouse(framework, projectConfig, {
    port: 3002,
    path,
    runs,
    scenario: interactionScenarios[scenario]('ssr'),
  })
  const ssrLighthouse = measuredSSRLighthouse.parse({
    name: 'ssrLighthouse',
    project: 'app',
    ...metrics,
  })

  writeJsonFile(benchmarkOutputPath(packageName, 'ssrLighthouse-stats.json'), {
    frameworkVersion,
    ssrLighthouse,
  })

  console.info(`\n✓ Saved ${packageName} v${frameworkVersion} (SSR Lighthouse)`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
