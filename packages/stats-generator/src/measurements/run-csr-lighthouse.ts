import { measurementsConfig } from '@framework-performance/results/measurements-config'
import { runCSRLighthouse } from '../benchmarks/csr-lighthouse/run-csr-lighthouse.ts'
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
  requireMeasurements(framework, ['csrLighthouse'])

  const { path, runs, scenario } = measurementsConfig.csrLighthouse
  const csrLighthouse = await runCSRLighthouse(framework, projectConfig, {
    path,
    runs,
    scenario: interactionScenarios[scenario]('csr'),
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
