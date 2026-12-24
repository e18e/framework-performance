import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { runSSRLighthouse } from '../benchmarks/ssr-lighthouse/run-ssr-lighthouse.ts'
import { interactionScenarios } from '../benchmarks/shared/interaction-scenarios.ts'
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
  const ssrLighthouse = await runSSRLighthouse(framework, projectConfig, {
    path,
    runs,
    scenario: interactionScenarios[scenario]('ssr'),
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
