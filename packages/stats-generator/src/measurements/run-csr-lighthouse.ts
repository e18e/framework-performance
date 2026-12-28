import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { runLighthouse } from '../benchmarks/lighthouse/run-lighthouse.ts'
import { interactionScenarios } from '../benchmarks/lighthouse/interaction-scenarios.ts'
import { measuredCSRLighthouse } from '../benchmarks/lighthouse/lighthouse-metrics.ts'
import { benchmarkOutputPath } from '../utils/paths.ts'
import {
  getBenchmarkContext,
  requireMeasurements,
} from '../utils/benchmark-context.ts'
import { writeJsonFile } from '../utils/files.ts'

async function main() {
  const { packageName, framework, projectConfig, frameworkVersion } =
    getBenchmarkContext({ project: 'app' })
  requireMeasurements(framework, ['csrLighthouse'])

  const { path, runs, scenario } = measurementsConfig.csrLighthouse
  const metrics = await runLighthouse(framework, projectConfig, {
    port: 3001,
    path,
    runs,
    scenario: interactionScenarios[scenario]('csr'),
  })
  const csrLighthouse = measuredCSRLighthouse.parse({
    name: 'csrLighthouse',
    project: 'app',
    ...metrics,
  })

  writeJsonFile(benchmarkOutputPath(packageName, 'csrLighthouse-stats.json'), {
    frameworkVersion,
    csrLighthouse,
  })

  console.info(`\n✓ Saved ${packageName} v${frameworkVersion} (CSR Lighthouse)`)
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
